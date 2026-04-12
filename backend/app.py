import matplotlib
matplotlib.use('Agg')  # Indispensable pour tourner sur un serveur sans interface graphique
import matplotlib.pyplot as plt

from flask import Flask, request, jsonify, render_template, send_file, Response, send_from_directory
from flask_cors import CORS
import numpy as np
from scipy.fft import fft, ifft
from scipy.io import wavfile
import os
import io
import base64
import time
from werkzeug.utils import secure_filename

# Gestion de audioop pour les versions récentes de Python
try:
    import audioop
except ImportError:
    try:
        import audioop_lts as audioop
        import sys
        sys.modules['audioop'] = audioop
    except ImportError:
        pass

# Setup FFMPEG si nécessaire
try:
    from static_ffmpeg import add_paths
    add_paths()
except Exception:
    pass

from pydub import AudioSegment

app = Flask(__name__)
CORS(app) # On autorise les requêtes depuis le frontend

# Dossiers pour stocker les sons et les segments
BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
DATABASE_DIR = os.path.join(BASE_DIR, 'database')
SEGMENTS_DIR = os.path.join(BASE_DIR, 'segments')

os.makedirs(DATABASE_DIR, exist_ok=True)
os.makedirs(SEGMENTS_DIR, exist_ok=True)

# --- Petites fonctions de vérification ---

def check_params(fs, bits):
    # On vérifie que les valeurs envoyées sont correctes
    fs_ok = {16000, 22050, 44100}
    bits_ok = {16, 32}
    if fs not in fs_ok:
        return False, f"Fréquence {fs} non supportée."
    if bits not in bits_ok:
        return False, f"Bits {bits} non supportés."
    return True, ""

def check_freqs(fmin, fmax):
    # La fréquence min doit être < fréquence max
    if fmin < 0 or fmax < 0:
        return False, "Fréquences négatives interdites."
    if fmin >= fmax:
        return False, "fmin doit être inférieur à fmax."
    return True, ""

# --- Traitement du signal ---

def load_audio_to_mono(file_storage):
    # Charge le son et le force en mono
    filename = file_storage.filename.lower() if file_storage.filename else ""
    raw_data = file_storage.read()

    try:
        if filename.endswith(".wav"):
            buf = io.BytesIO(raw_data)
            sr, signal = wavfile.read(buf)
        else:
            # Pour le MP3 ou OGG, on passe par pydub
            buf = io.BytesIO(raw_data)
            ext = filename.split(".")[-1]
            audio = AudioSegment.from_file(buf, format=ext)
            wav_buf = io.BytesIO()
            audio.export(wav_buf, format="wav")
            wav_buf.seek(0)
            sr, signal = wavfile.read(wav_buf)
    except Exception as e:
        raise ValueError(f"Erreur de lecture audio : {e}")

    # Si c'est du stéréo, on ne garde qu'un canal
    if signal.ndim == 2:
        signal = signal[:, 0]

    # On s'assure d'avoir du int16 pour plus de stabilité
    if signal.dtype != np.int16:
        signal = (signal / np.max(np.abs(signal)) * 32767).astype(np.int16)

    return signal, sr

def get_mask(n, fs, fmin, fmax, mode):
    # On crée une fenêtre rectangulaire dans le domaine fréquentiel
    from scipy.fft import fftfreq
    freqs = fftfreq(n, d=1.0 / fs)
    abs_f = np.abs(freqs)

    mask = np.zeros(n)
    mask[(abs_f >= fmin) & (abs_f <= fmax)] = 1.0

    if mode == "coupe_bande":
        mask = 1.0 - mask
    return mask

def do_filter(signal, fs, fmin, fmax, mode):
    # Le coeur du filtrage : FFT -> Masque -> IFFT
    X = fft(signal.astype(float))
    H = get_mask(len(signal), fs, fmin, fmax, mode)
    X_f = X * H
    # On repasse en temporel
    filtered = np.real(ifft(X_f))
    return filtered.astype(np.int16)

# --- Sorties graphiques ---

def plot_signal_to_base64(signal, fs, title):
    # Dessine le signal temporel et le transforme en image pour le web
    plt.style.use('fast') # Style simple
    fig, ax = plt.subplots(figsize=(8, 3))
    t = np.arange(len(signal)) / fs
    ax.plot(t, signal, color='blue', linewidth=0.5)
    ax.set_title(title)
    ax.set_xlabel("Temps (s)")
    fig.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=80)
    plt.close()
    return base64.b64encode(buf.getvalue()).decode('utf-8')

def plot_fft_to_base64(signal, fs, title):
    # Dessine le spectre (FFT)
    X = fft(signal.astype(float))
    freqs = np.fft.fftfreq(len(signal), d=1/fs)
    n_half = len(signal) // 2

    plt.style.use('fast')
    fig, ax = plt.subplots(figsize=(8, 3))
    ax.plot(freqs[:n_half], np.abs(X[:n_half]), color='red', linewidth=0.5)
    ax.set_title(title)
    ax.set_xlabel("Fréquence (Hz)")
    fig.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=80)
    plt.close()
    return base64.b64encode(buf.getvalue()).decode('utf-8')

# --- Les points d'entrée de l'API ---

@app.route('/')
def home():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)

@app.route('/save_audio', methods=['POST'])
def save_audio():
    # Sauvegarde l'enregistrement reçu du micro
    try:
        file = request.files.get('audio_data')
        fs = int(request.form.get('fs', 44100))
        bits = int(request.form.get('bits', 16))
        
        ok, err = check_params(fs, bits)
        if not ok: return jsonify({'error': err}), 400

        # Dossier de sauvegarde
        save_path = os.path.join(DATABASE_DIR, 'enreg_bruts')
        os.makedirs(save_path, exist_ok=True)
        
        count = len([f for f in os.listdir(save_path) if f.endswith('.wav')]) + 1
        name = f'son_{count:02d}_{fs}Hz.wav'
        full_path = os.path.join(save_path, name)

        # On convertit le blob reçu en WAV propre
        buf = io.BytesIO(file.read())
        audio = AudioSegment.from_file(buf)
        audio = audio.set_frame_rate(fs).set_channels(1)
        audio.export(full_path, format="wav")

        return jsonify({'success': True, 'filename': name, 'path': full_path})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/segmenter', methods=['POST'])
def segmenter():
    # Découpe le fichier en plusieurs morceaux basés sur le silence
    name = request.form.get('filename')
    top_db = float(request.form.get('top_db', 30))
    
    # On cherche le fichier dans nos dossiers
    target = None
    for r, d, f in os.walk(DATABASE_DIR):
        if name in f:
            target = os.path.join(r, name)
            break
    
    if not target: return jsonify({'error': 'Fichier introuvable'}), 404

    try:
        sr, sig = wavfile.read(target)
        if sig.ndim == 2: sig = sig[:, 0]
        
        # algo simple de détection de silence
        threshold = np.max(np.abs(sig)) * (10 ** (-top_db / 20.0))
        is_active = np.abs(sig) > threshold
        
        # On regroupe les zones actives (simplifié)
        pos = np.where(is_active)[0]
        if len(pos) == 0: return jsonify({'segments': []})
        
        # Extraction d'un seul gros segment pour l'exemple (on pourrait faire plus fin)
        # Mais on va faire une boucle pour séparer les mots
        diff = np.diff(pos)
        split_at = np.where(diff > (sr * 0.2))[0] # silence de 200ms
        
        starts = np.insert(pos[split_at + 1], 0, pos[0])
        ends = np.append(pos[split_at], pos[-1])
        
        results = []
        for i, (s, e) in enumerate(zip(starts, ends)):
            seg_name = f'segment_{i+1}.wav'
            wavfile.write(os.path.join(SEGMENTS_DIR, seg_name), sr, sig[s:e])
            results.append({'nom': seg_name, 'duree_s': (e-s)/sr})
            
        return jsonify({'segments': results})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/analyser_fft', methods=['POST'])
def analyse():
    # Analyse spectrale d'un fichier téléchargé
    try:
        f = request.files.get('audio_file')
        sig, sr = load_audio_to_mono(f)
        img1 = plot_signal_to_base64(sig, sr, "Signal temporel")
        img2 = plot_fft_to_base64(sig, sr, "Spectre fréquenciel")
        return jsonify({'signal_plot': img1, 'fft_plot': img2})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/filtrer', methods=['POST'])
def filtrer():
    # Application des filtres
    try:
        fmin = float(request.form.get('fmin', 0))
        fmax = float(request.form.get('fmax', 3000))
        mode = request.form.get('type_filtre', 'passe_bande')
        
        f = request.files.get('audio_file')
        sig, sr = load_audio_to_mono(f)
        
        sig_f = do_filter(sig, sr, fmin, fmax, mode)
        
        # Generation des images
        orig_s = plot_signal_to_base64(sig, sr, "Signal Original")
        orig_f = plot_fft_to_base64(sig, sr, "FFT Originale")
        filt_s = plot_signal_to_base64(sig_f, sr, "Signal Filtré")
        filt_f = plot_fft_to_base64(sig_f, sr, "FFT Filtrée")
        
        out_name = f'filtre_{int(time.time())}.wav'
        wavfile.write(os.path.join(DATABASE_DIR, out_name), sr, sig_f)
        
        return jsonify({
            'original_signal_plot': orig_s, 'original_fft_plot': orig_f,
            'filtered_signal_plot': filt_s, 'filtered_fft_plot': filt_f,
            'download_url': f'/download/{out_name}'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/download/<name>')
def download(name):
    # Envoi du fichier au navigateur
    for d in [DATABASE_DIR, SEGMENTS_DIR]:
        for r, ds, fs in os.walk(d):
            if name in fs:
                return send_file(os.path.join(r, name), as_attachment=True)
    return "Fichier non trouvé", 404

if __name__ == '__main__':
    app.run(debug=True, port=5000)
