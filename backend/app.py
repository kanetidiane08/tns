import matplotlib
matplotlib.use('Agg')  # DOIT être appelé avant tout import de pyplot
import matplotlib.pyplot as plt

from flask import Flask, request, jsonify, render_template, send_file, Response, send_from_directory
from flask_cors import CORS
import numpy as np
from scipy.fft import fft, ifft
from scipy.io import wavfile
from pydub import AudioSegment
import os
import io
import base64
import time
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)

# Chemins absolus indépendants du CWD
BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
DATABASE_DIR = os.path.join(BASE_DIR, 'database')
SEGMENTS_DIR = os.path.join(BASE_DIR, 'segments')

os.makedirs(DATABASE_DIR, exist_ok=True)
os.makedirs(SEGMENTS_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Fonctions de validation
# ---------------------------------------------------------------------------

def valider_parametres(fs: int, bits: int) -> tuple[bool, str]:
    """Vérifie que fs ∈ {16000, 22050, 44100} et bits ∈ {16, 32}.

    Args:
        fs (int)   : fréquence d'échantillonnage candidate.
        bits (int) : résolution de codage candidate.

    Returns:
        tuple[bool, str]: (True, "") si valide, (False, message_erreur) sinon.
    """
    fs_valides = {16000, 22050, 44100}
    bits_valides = {16, 32}

    if fs not in fs_valides:
        return (False, f"Fréquence d'échantillonnage invalide : {fs}. Valeurs acceptées : 16000, 22050, 44100.")
    if bits not in bits_valides:
        return (False, f"Résolution de codage invalide : {bits}. Valeurs acceptées : 16, 32.")
    return (True, "")


def valider_frequences(fmin: float, fmax: float) -> tuple[bool, str]:
    """Vérifie que 0 <= fmin < fmax.

    Args:
        fmin (float): borne inférieure du masque en Hz.
        fmax (float): borne supérieure du masque en Hz.

    Returns:
        tuple[bool, str]: (True, "") si valide, (False, message_erreur) sinon.
    """
    if fmin < 0 or fmax < 0:
        return (False, "Les fréquences fmin et fmax doivent être positives ou nulles.")
    if fmin >= fmax:
        return (False, f"fmin ({fmin} Hz) doit être strictement inférieur à fmax ({fmax} Hz).")
    return (True, "")

# ---------------------------------------------------------------------------
# Fonctions DSP
# ---------------------------------------------------------------------------

def convertir_en_mono_wav(file_storage) -> tuple[np.ndarray, int]:
    """Charge un fichier audio (WAV/MP3/OGG) et retourne un signal mono numpy int16.

    Si le fichier est au format WAV, il est lu directement via scipy.io.wavfile.read
    depuis un buffer en mémoire. Pour les autres formats (MP3, OGG, etc.), la conversion
    est effectuée via pydub (AudioSegment) puis exportée en WAV en mémoire.
    Si le signal est stéréo (ndim == 2), seul le canal gauche est conservé via
    signal = signal[:, 0].

    Args:
        file_storage: Objet FileStorage Flask contenant le fichier audio.

    Returns:
        tuple[np.ndarray, int]: (signal_mono, sample_rate) où signal_mono est un
            tableau numpy de dtype int16 et sample_rate est la fréquence
            d'échantillonnage en Hz.

    Raises:
        ValueError: Si le format audio n'est pas reconnu ou si la lecture échoue.
    """
    filename = file_storage.filename.lower() if file_storage.filename else ""
    file_bytes = file_storage.read()

    try:
        if filename.endswith(".wav"):
            buf = io.BytesIO(file_bytes)
            sample_rate, signal = wavfile.read(buf)
        elif filename.endswith(".mp3"):
            buf = io.BytesIO(file_bytes)
            audio_seg = AudioSegment.from_file(buf, format="mp3")
            wav_buf = io.BytesIO()
            audio_seg.export(wav_buf, format="wav")
            wav_buf.seek(0)
            sample_rate, signal = wavfile.read(wav_buf)
        elif filename.endswith(".ogg"):
            buf = io.BytesIO(file_bytes)
            audio_seg = AudioSegment.from_file(buf, format="ogg")
            wav_buf = io.BytesIO()
            audio_seg.export(wav_buf, format="wav")
            wav_buf.seek(0)
            sample_rate, signal = wavfile.read(wav_buf)
        else:
            # Tentative générique via pydub
            ext = filename.rsplit(".", 1)[-1] if "." in filename else ""
            if not ext:
                raise ValueError(f"Format audio non reconnu : '{file_storage.filename}'.")
            buf = io.BytesIO(file_bytes)
            try:
                audio_seg = AudioSegment.from_file(buf, format=ext)
            except Exception:
                raise ValueError(f"Format audio non reconnu : '{file_storage.filename}'.")
            wav_buf = io.BytesIO()
            audio_seg.export(wav_buf, format="wav")
            wav_buf.seek(0)
            sample_rate, signal = wavfile.read(wav_buf)
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f"Impossible de lire le fichier audio : {e}")

    # Conversion stéréo → mono (canal gauche)
    if signal.ndim == 2:
        signal = signal[:, 0]

    # Assurer le dtype int16
    if signal.dtype != np.int16:
        # Normaliser en float32 puis reconvertir en int16
        signal_float = signal.astype(np.float32)
        max_val = np.max(np.abs(signal_float))
        if max_val > 0:
            signal_float = signal_float / max_val
        signal = (signal_float * 32767).astype(np.int16)

    return (signal, sample_rate)


def construire_masque(n: int, fs: int, fmin: float, fmax: float,
                      type_filtre: str) -> np.ndarray:
    """Construit un masque rectangulaire H(f) de longueur n.

    Utilise exclusivement np.zeros et np.ones (aucun filtre scipy.signal).
    Les fréquences sont calculées via scipy.fft.fftfreq(n, d=1/fs).

    Pour passe_bande : H(f) = 1 si fmin <= |f| <= fmax, sinon H(f) = 0.
    Pour coupe_bande : H(f) = 1 - H_passe_bande(f).

    Args:
        n (int)           : longueur du signal (nombre d'échantillons).
        fs (int)          : fréquence d'échantillonnage en Hz.
        fmin (float)      : fréquence minimale du masque en Hz.
        fmax (float)      : fréquence maximale du masque en Hz.
        type_filtre (str) : "passe_bande" ou "coupe_bande".

    Returns:
        np.ndarray: Masque H(f) de forme (n,), valeurs dans {0, 1}.
    """
    from scipy.fft import fftfreq

    freqs = fftfreq(n, d=1.0 / fs)
    abs_freqs = np.abs(freqs)

    H = np.zeros(n)
    H[(abs_freqs >= fmin) & (abs_freqs <= fmax)] = 1.0

    if type_filtre == "coupe_bande":
        H = np.ones(n) - H

    return H


def appliquer_filtrage(signal: np.ndarray, fs: int, fmin: float,
                       fmax: float, type_filtre: str) -> np.ndarray:
    """Applique le pipeline de filtrage rectangulaire complet sur un signal audio.

    Pipeline strict dans l'ordre suivant :
      1. X = scipy.fft.fft(signal.astype(float))
      2. H = construire_masque(len(signal), fs, fmin, fmax, type_filtre)
      3. X_filtre = X * H
      4. signal_filtre = np.real(scipy.fft.ifft(X_filtre))
      5. return signal_filtre.astype(np.int16)

    Aucun filtre Butterworth, Hanning, Hamming ou scipy.signal.* n'est utilisé.

    Args:
        signal (np.ndarray) : signal d'entrée mono (entiers).
        fs (int)            : fréquence d'échantillonnage en Hz.
        fmin (float)        : fréquence minimale du masque en Hz.
        fmax (float)        : fréquence maximale du masque en Hz.
        type_filtre (str)   : "passe_bande" ou "coupe_bande".

    Returns:
        np.ndarray: Signal filtré de dtype np.int16.
    """
    from scipy.fft import fft, ifft

    X = fft(signal.astype(float))
    H = construire_masque(len(signal), fs, fmin, fmax, type_filtre)
    X_filtre = X * H
    signal_filtre = np.real(ifft(X_filtre))
    return signal_filtre.astype(np.int16)

# ---------------------------------------------------------------------------
# Fonctions Visualiseur
# ---------------------------------------------------------------------------

def generer_graphique_signal(signal: np.ndarray, fs: int, titre: str) -> str:
    """Génère un graphique temporel x(t) encodé en PNG base64.

    Calcule l'axe temporel via np.arange(len(signal)) / fs, trace le signal
    en bleu avec un style professionnel, puis encode le résultat en PNG base64
    sans écriture disque.

    Args:
        signal (np.ndarray) : signal audio mono.
        fs (int)            : fréquence d'échantillonnage en Hz.
        titre (str)         : titre du graphique.

    Returns:
        str: Image PNG encodée en base64 (sans écriture disque).
    """
    plt.style.use('seaborn-v0_8-darkgrid')
    fig, ax = plt.subplots(figsize=(10, 4))
    t = np.arange(len(signal)) / fs
    ax.plot(t, signal, color='blue', linewidth=0.8)
    ax.set_title(titre)
    ax.set_xlabel("Temps (s)")
    ax.set_ylabel("Amplitude")
    fig.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight', dpi=100)
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    plt.close()
    return img_base64


def generer_graphique_fft(signal: np.ndarray, fs: int, titre: str) -> str:
    """Génère un graphique spectral |X(f)| encodé en PNG base64.

    Calcule la FFT via scipy.fft.fft, extrait uniquement les fréquences positives
    (0 à fs/2), trace le spectre en orange avec un style professionnel, puis encode
    le résultat en PNG base64 sans écriture disque.

    Args:
        signal (np.ndarray) : signal audio mono.
        fs (int)            : fréquence d'échantillonnage en Hz.
        titre (str)         : titre du graphique.

    Returns:
        str: Image PNG encodée en base64 (sans écriture disque).
    """
    import scipy.fft as sp_fft

    plt.style.use('seaborn-v0_8-darkgrid')
    X = sp_fft.fft(signal.astype(float))
    freqs = sp_fft.fftfreq(len(signal), d=1 / fs)
    n_pos = len(signal) // 2

    fig, ax = plt.subplots(figsize=(10, 4))
    ax.plot(freqs[:n_pos], np.abs(X[:n_pos]), color='orange', linewidth=0.8)
    ax.set_title(titre)
    ax.set_xlabel("Fréquence (Hz)")
    ax.set_ylabel("|X(f)|")
    fig.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight', dpi=100)
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    plt.close()
    return img_base64

# ---------------------------------------------------------------------------
# Routes Flask
# ---------------------------------------------------------------------------

@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/styles.css')
def styles():
    return send_from_directory(FRONTEND_DIR, 'styles.css')


@app.route('/script.js')
def script():
    return send_from_directory(FRONTEND_DIR, 'script.js')


@app.route('/api-integration.js')
def api_integration():
    return send_from_directory(FRONTEND_DIR, 'api-integration.js')


@app.route('/save_audio', methods=['POST'])
def save_audio():
    """Valide et sauvegarde un enregistrement audio WAV.

    Reçoit un FormData contenant :
      - audio_data (file) : blob audio depuis MediaRecorder
      - fs (int)          : fréquence d'échantillonnage (16000 | 22050 | 44100)
      - bits (int)        : résolution de codage (16 | 32)
      - locuteur (str)    : identifiant du locuteur (ex: "01"), défaut "01"
      - session (str)     : identifiant de session (ex: "01"), défaut "01"

    Returns:
        Response: JSON {success: bool, filename: str, path: str} ou {error: str}.
    """
    try:
        audio_data = request.files.get('audio_data')
        fs = int(request.form.get('fs', 0))
        bits = int(request.form.get('bits', 0))
        locuteur = request.form.get('locuteur', '01')
        session = request.form.get('session', '01')

        valide, msg = valider_parametres(fs, bits)
        if not valide:
            return jsonify({'error': msg}), 400

        dossier = os.path.join(DATABASE_DIR, f'locuteur_{locuteur}', f'session_{session}')
        os.makedirs(dossier, exist_ok=True)

        # Compter les fichiers existants pour le numéro séquentiel
        fichiers_existants = [f for f in os.listdir(dossier) if f.endswith('.wav')]
        nnn = len(fichiers_existants) + 1

        nom_fichier = f'enreg_{nnn:03d}_{fs // 1000}kHz_{bits}b.wav'
        chemin_complet = os.path.join(dossier, nom_fichier)

        # Lire le blob audio et le convertir en signal numpy int16
        file_bytes = audio_data.read()
        buf = io.BytesIO(file_bytes)
        try:
            _, signal_array = wavfile.read(buf)
            actual_fs = fs  # Assume it matches
        except Exception:
            # Tentative de conversion via pydub si le format n'est pas WAV natif
            buf.seek(0)
            audio_seg = AudioSegment.from_file(buf)
            actual_fs = audio_seg.frame_rate
            wav_buf = io.BytesIO()
            audio_seg.export(wav_buf, format='wav')
            wav_buf.seek(0)
            _, signal_array = wavfile.read(wav_buf)

        # Conversion stéréo → mono
        if signal_array.ndim == 2:
            signal_array = signal_array[:, 0]

        # Assurer le dtype basé sur bits
        if bits == 32:
            # Convertir en float32
            if signal_array.dtype != np.float32:
                signal_float = signal_array.astype(np.float32)
                max_val = np.max(np.abs(signal_float))
                if max_val > 0:
                    signal_float = signal_float / max_val
                signal_array = signal_float
        else:
            # Assurer int16
            if signal_array.dtype != np.int16:
                signal_float = signal_array.astype(np.float32)
                max_val = np.max(np.abs(signal_float))
                if max_val > 0:
                    signal_float = signal_float / max_val
                signal_array = (signal_float * 32767).astype(np.int16)

        # Utiliser actual_fs pour l'écriture
        wavfile.write(chemin_complet, actual_fs, signal_array)

        chemin_relatif = chemin_complet.replace(os.sep, '/')
        return jsonify({'success': True, 'filename': nom_fichier, 'path': chemin_relatif})

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/segmenter', methods=['POST'])
def segmenter():
    filename = request.form.get('filename', '')
    top_db = float(request.form.get('top_db', 30))
    min_silence_ms = int(request.form.get('min_silence_ms', 100))

    app.logger.info(f'[segmenter] filename={filename} top_db={top_db} min_silence_ms={min_silence_ms}')

    if not filename:
        return jsonify({'error': 'Paramètre filename manquant'}), 400

    # Recherche récursive du fichier dans DATABASE_DIR
    chemin_fichier = None
    for racine, _, fichiers in os.walk(DATABASE_DIR):
        if filename in fichiers:
            chemin_fichier = os.path.join(racine, filename)
            break

    app.logger.info(f'[segmenter] chemin_fichier={chemin_fichier}')

    if chemin_fichier is None:
        return jsonify({'error': f"Fichier '{filename}' introuvable dans {DATABASE_DIR}"}), 404

    try:
        # Charger le signal avec scipy (sans librosa/numba)
        sample_rate, signal_raw = wavfile.read(chemin_fichier)

        # Convertir en mono float32
        if signal_raw.ndim == 2:
            signal_raw = signal_raw[:, 0]
        signal_float = signal_raw.astype(np.float32)
        max_val = np.max(np.abs(signal_float))
        if max_val > 0:
            signal_float = signal_float / max_val

        sr = sample_rate
        app.logger.info(f'[segmenter] signal chargé: {len(signal_float)} samples, sr={sr}')

        # Segmentation par détection d'énergie (sans librosa)
        # Calculer l'énergie par fenêtre
        hop = 512
        frame_len = max(2048, int(min_silence_ms / 1000 * sr))

        # Seuil d'amplitude en linéaire depuis top_db
        threshold_linear = 10 ** (-top_db / 20.0)

        # Calculer l'énergie RMS par frame
        n_frames = (len(signal_float) - frame_len) // hop + 1
        if n_frames <= 0:
            # Signal trop court : retourner comme un seul segment
            nom_segment = 'segment_001.wav'
            chemin_segment = os.path.join(SEGMENTS_DIR, nom_segment)
            wavfile.write(chemin_segment, sr, signal_raw)
            return jsonify({'segments': [{'nom': nom_segment, 'duree_s': round(len(signal_float) / sr, 4), 'chemin': chemin_segment.replace(os.sep, '/')}]})

        rms = np.array([
            np.sqrt(np.mean(signal_float[i*hop : i*hop + frame_len] ** 2))
            for i in range(n_frames)
        ])

        # Masque binaire : 1 = non-silencieux
        is_active = rms > threshold_linear

        # Trouver les intervalles actifs (en samples)
        intervals = []
        in_segment = False
        start_frame = 0
        for i, active in enumerate(is_active):
            if active and not in_segment:
                start_frame = i
                in_segment = True
            elif not active and in_segment:
                intervals.append((start_frame * hop, min(i * hop + frame_len, len(signal_float))))
                in_segment = False
        if in_segment:
            intervals.append((start_frame * hop, len(signal_float)))

        app.logger.info(f'[segmenter] {len(intervals)} intervalles détectés')

        if len(intervals) == 0:
            return jsonify({'segments': [], 'message': 'Aucun segment non-silencieux détecté'})

        segments = []
        for i, (start, end) in enumerate(intervals):
            segment = signal_raw[start:end]
            nom_segment = f'segment_{i + 1:03d}.wav'
            chemin_segment = os.path.join(SEGMENTS_DIR, nom_segment)
            wavfile.write(chemin_segment, sr, segment)
            duree = (end - start) / sr
            segments.append({
                'nom': nom_segment,
                'duree_s': round(duree, 4),
                'chemin': chemin_segment.replace(os.sep, '/')
            })

        return jsonify({'segments': segments})

    except Exception as e:
        app.logger.error(f'[segmenter] Exception: {e}', exc_info=True)
        return jsonify({'error': str(e)}), 500


@app.route('/analyser_fft', methods=['POST'])
def analyser_fft():
    """Calcule la FFT d'un signal audio et retourne les graphiques en base64.

    Reçoit un FormData contenant :
      - audio_file (file) : fichier audio (WAV, MP3, OGG)

    Returns:
        Response: JSON {signal_plot: str, fft_plot: str} ou {error: str}.
        Les valeurs sont des images PNG encodées en base64.
    """
    try:
        audio_file = request.files.get('audio_file')
        signal, fs = convertir_en_mono_wav(audio_file)
        signal_plot = generer_graphique_signal(signal, fs, 'Signal temporel x(t)')
        fft_plot = generer_graphique_fft(signal, fs, 'Spectre FFT |X(f)|')
        return jsonify({'signal_plot': signal_plot, 'fft_plot': fft_plot})
    except ValueError as e:
        return jsonify({'error': str(e)}), 415
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/filtrer', methods=['POST'])
def filtrer():
    """Applique un masque rectangulaire fréquentiel sur un signal audio.

    Reçoit un FormData contenant :
      - audio_file (file)   : fichier audio (WAV, MP3, OGG)
      - fmin (float)        : fréquence minimale du masque en Hz
      - fmax (float)        : fréquence maximale du masque en Hz
      - type_filtre (str)   : "passe_bande" ou "coupe_bande"

    Pipeline appliqué :
      x(t) → FFT → X(f) × H(f) → IFFT → np.real() → astype(np.int16)

    Returns:
        Response: JSON {
            original_signal_plot: str,
            original_fft_plot: str,
            filtered_signal_plot: str,
            filtered_fft_plot: str,
            download_url: str
        } ou {error: str}.
    """
    try:
        fmin = float(request.form.get('fmin', 0))
        fmax = float(request.form.get('fmax', 0))
        type_filtre = request.form.get('type_filtre', 'passe_bande')

        valide, msg = valider_frequences(fmin, fmax)
        if not valide:
            return jsonify({'error': msg}), 400

        audio_file = request.files.get('audio_file')
        signal, fs = convertir_en_mono_wav(audio_file)
        signal_filtre = appliquer_filtrage(signal, fs, fmin, fmax, type_filtre)

        original_signal_plot = generer_graphique_signal(signal, fs, 'Signal original x(t)')
        original_fft_plot = generer_graphique_fft(signal, fs, 'FFT originale |X(f)|')
        filtered_signal_plot = generer_graphique_signal(signal_filtre, fs, "Signal filtré x'(t)")
        filtered_fft_plot = generer_graphique_fft(signal_filtre, fs, "FFT filtrée |X'(f)|")

        nom_filtre = f'filtered_{int(time.time())}.wav'
        chemin_filtre = os.path.join(DATABASE_DIR, nom_filtre)
        wavfile.write(chemin_filtre, fs, signal_filtre)

        return jsonify({
            'original_signal_plot': original_signal_plot,
            'original_fft_plot': original_fft_plot,
            'filtered_signal_plot': filtered_signal_plot,
            'filtered_fft_plot': filtered_fft_plot,
            'download_url': f'/download/{nom_filtre}'
        })
    except ValueError as e:
        return jsonify({'error': str(e)}), 415
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/download/<filename>')
def download(filename: str):
    """Permet le téléchargement d'un fichier audio généré par le système.

    Recherche le fichier dans database/ puis segments/ de façon récursive.
    Utilise secure_filename pour éviter les traversées de répertoire.

    Args:
        filename (str): Nom du fichier à télécharger.

    Returns:
        Response: Fichier audio en pièce jointe ou JSON {error: str} HTTP 404 si introuvable.
    """
    safe_name = secure_filename(filename)

    for dossier_racine in (DATABASE_DIR, SEGMENTS_DIR):
        for racine, _, fichiers in os.walk(dossier_racine):
            if safe_name in fichiers:
                chemin_complet = os.path.join(racine, safe_name)
                return send_file(chemin_complet, as_attachment=True)

    return jsonify({'error': 'Fichier non trouvé'}), 404

# ---------------------------------------------------------------------------

if __name__ == '__main__':
    app.run(debug=True)
