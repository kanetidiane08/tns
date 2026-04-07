# Document de Conception Technique — vocal-signal-processing-app

## Vue d'ensemble

L'application est un système web de Traitement Numérique du Signal (TNS) vocal développé en Python 3.x avec Flask. Elle expose deux interfaces distinctes :

- `/partie1` : numérisation (configuration fs/bits), enregistrement depuis le navigateur, et segmentation automatique par silence.
- `/partie2` : chargement de fichier audio, analyse FFT, filtrage rectangulaire, visualisation et téléchargement.

Le serveur Flask orchestre les traitements DSP (scipy, librosa, numpy) et renvoie les résultats (graphiques base64, JSON, fichiers WAV) au client sans rechargement de page. Toute génération de graphique utilise `matplotlib` en mode non-interactif (`Agg`) pour éviter les conflits avec le serveur WSGI.

---

## Architecture

### Vue globale

```mermaid
graph TD
    Browser["Navigateur (HTML5 + JS)"]
    Flask["Serveur Flask (app.py)"]
    DSP["Couche DSP (numpy / scipy / librosa)"]
    Viz["Visualiseur (matplotlib Agg)"]
    FS["Système de fichiers (database/ segments/)"]

    Browser -- "GET /, /partie1, /partie2" --> Flask
    Browser -- "POST /save_audio" --> Flask
    Browser -- "POST /segmenter" --> Flask
    Browser -- "POST /analyser_fft" --> Flask
    Browser -- "POST /filtrer" --> Flask
    Browser -- "GET /download/<filename>" --> Flask

    Flask --> DSP
    Flask --> Viz
    Flask --> FS
    DSP --> Viz
    Viz -- "PNG base64" --> Flask
    FS -- "WAV files" --> Flask
```

### Flux de données par route

```mermaid
sequenceDiagram
    participant C as Client (JS)
    participant F as Flask
    participant V as Validateur
    participant D as DSP
    participant Viz as Visualiseur
    participant FS as Fichiers

    Note over C,FS: POST /save_audio
    C->>F: FormData(audio_blob, fs, bits)
    F->>V: valider(fs, bits)
    V-->>F: OK / erreur
    F->>FS: sauvegarder WAV (database/locuteur_XX/session_XX/)
    F-->>C: JSON {success, filename}

    Note over C,FS: POST /segmenter
    C->>F: FormData(filename, top_db, min_silence_ms)
    F->>D: librosa.effects.split()
    D-->>F: intervalles
    F->>FS: sauvegarder segments WAV
    F-->>C: JSON {segments: [{nom, durée, chemin}]}

    Note over C,FS: POST /analyser_fft
    C->>F: FormData(audio_file)
    F->>D: scipy.fft.fft()
    D-->>F: X(f), freqs
    F->>Viz: générer graphiques x(t) et |X(f)|
    Viz-->>F: PNG base64 × 2
    F-->>C: JSON {signal_plot, fft_plot}

    Note over C,FS: POST /filtrer
    C->>F: FormData(audio_file, fmin, fmax, type_filtre)
    F->>V: valider(fmin, fmax)
    V-->>F: OK / erreur
    F->>D: construire H(f), appliquer FFT×H(f), IFFT
    D-->>F: signal filtré
    F->>Viz: générer 4 graphiques
    Viz-->>F: PNG base64 × 4
    F->>FS: sauvegarder WAV filtré
    F-->>C: JSON {plots×4, download_url}
```

---

## Composants et Interfaces

### 1. `app.py` — Serveur Flask

Point d'entrée unique. Contient toutes les routes, la logique de validation et orchestre les appels DSP/Visualiseur.

```
Initialisation :
  - matplotlib.use('Agg')   ← DOIT être la toute première ligne avant tout import pyplot
  - os.makedirs('database', exist_ok=True)
  - os.makedirs('segments', exist_ok=True)
```

#### Signatures des fonctions

```python
def index() -> str:
    """Retourne la page d'accueil index.html.
    Returns:
        str: Rendu du template index.html.
    """

def partie1() -> str:
    """Retourne l'interface de numérisation et segmentation (partie1.html).
    Returns:
        str: Rendu du template partie1.html.
    """

def partie2() -> str:
    """Retourne l'interface d'analyse FFT et filtrage (partie2.html).
    Returns:
        str: Rendu du template partie2.html.
    """

def save_audio() -> Response:
    """Valide et sauvegarde un enregistrement audio WAV.

    Reçoit un FormData contenant :
      - audio_data (file) : blob audio depuis MediaRecorder
      - fs (int)          : fréquence d'échantillonnage (16000 | 22050 | 44100)
      - bits (int)        : résolution de codage (16 | 32)
      - locuteur (str)    : identifiant du locuteur (ex: "01")
      - session (str)     : identifiant de session (ex: "01")

    Returns:
        Response: JSON {success: bool, filename: str} ou {error: str}.
    """

def segmenter() -> Response:
    """Segmente un fichier WAV en retirant les silences via librosa.

    Reçoit un FormData contenant :
      - filename (str)         : nom du fichier WAV dans database/
      - top_db (float)         : seuil de silence en dB (ex: 30)
      - min_silence_ms (int)   : durée minimale de silence en ms

    Returns:
        Response: JSON {segments: [{nom, duree_s, chemin}]} ou {error: str}.
    """

def analyser_fft() -> Response:
    """Calcule la FFT d'un signal audio et retourne les graphiques en base64.

    Reçoit un FormData contenant :
      - audio_file (file) : fichier audio (WAV, MP3, OGG)

    Returns:
        Response: JSON {signal_plot: str, fft_plot: str} ou {error: str}.
        Les valeurs sont des images PNG encodées en base64.
    """

def filtrer() -> Response:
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

def download(filename: str) -> Response:
    """Permet le téléchargement d'un fichier audio généré par le système.

    Args:
        filename (str): Nom du fichier à télécharger (dans database/ ou segments/).

    Returns:
        Response: Fichier audio en pièce jointe ou JSON {error: str} si introuvable.
    """
```

### 2. Module DSP (fonctions internes à `app.py`)

```python
def valider_parametres(fs: int, bits: int) -> tuple[bool, str]:
    """Vérifie que fs ∈ {16000, 22050, 44100} et bits ∈ {16, 32}.

    Args:
        fs (int)   : fréquence d'échantillonnage candidate.
        bits (int) : résolution de codage candidate.

    Returns:
        tuple[bool, str]: (True, "") si valide, (False, message_erreur) sinon.
    """

def valider_frequences(fmin: float, fmax: float) -> tuple[bool, str]:
    """Vérifie que 0 <= fmin < fmax.

    Args:
        fmin (float): borne inférieure du masque en Hz.
        fmax (float): borne supérieure du masque en Hz.

    Returns:
        tuple[bool, str]: (True, "") si valide, (False, message_erreur) sinon.
    """

def convertir_en_mono_wav(file_storage) -> tuple[np.ndarray, int]:
    """Charge un fichier audio (WAV/MP3/OGG) et retourne un signal mono numpy.

    Convertit via pydub si nécessaire. Extrait le canal gauche si stéréo :
      signal = signal[:, 0]

    Args:
        file_storage: Objet FileStorage Flask contenant le fichier audio.

    Returns:
        tuple[np.ndarray, int]: (signal_mono, sample_rate).

    Raises:
        ValueError: Si le format audio n'est pas reconnu.
    """

def construire_masque(n: int, fs: int, fmin: float, fmax: float,
                      type_filtre: str) -> np.ndarray:
    """Construit un masque rectangulaire H(f) de longueur n.

    Utilise exclusivement np.zeros et np.ones.
    Pour passe_bande : H(f) = 1 si fmin <= |f| <= fmax, sinon 0.
    Pour coupe_bande : H(f) = 1 - H_passe_bande(f).

    Args:
        n (int)           : longueur du signal (nombre d'échantillons).
        fs (int)          : fréquence d'échantillonnage en Hz.
        fmin (float)      : fréquence minimale en Hz.
        fmax (float)      : fréquence maximale en Hz.
        type_filtre (str) : "passe_bande" ou "coupe_bande".

    Returns:
        np.ndarray: Masque H(f) de forme (n,), valeurs dans {0, 1}.
    """

def appliquer_filtrage(signal: np.ndarray, fs: int, fmin: float,
                       fmax: float, type_filtre: str) -> np.ndarray:
    """Applique le pipeline de filtrage rectangulaire complet.

    Pipeline : x(t) → FFT → X(f) × H(f) → IFFT → np.real() → astype(np.int16)

    Args:
        signal (np.ndarray) : signal d'entrée (mono, entiers).
        fs (int)            : fréquence d'échantillonnage en Hz.
        fmin (float)        : fréquence minimale du masque en Hz.
        fmax (float)        : fréquence maximale du masque en Hz.
        type_filtre (str)   : "passe_bande" ou "coupe_bande".

    Returns:
        np.ndarray: Signal filtré de type np.int16.
    """
```

### 3. Module Visualiseur (fonctions internes à `app.py`)

```python
def generer_graphique_signal(signal: np.ndarray, fs: int,
                              titre: str) -> str:
    """Génère un graphique temporel x(t) encodé en PNG base64.

    Args:
        signal (np.ndarray) : signal audio mono.
        fs (int)            : fréquence d'échantillonnage en Hz.
        titre (str)         : titre du graphique.

    Returns:
        str: Image PNG encodée en base64 (sans écriture disque).
    """

def generer_graphique_fft(signal: np.ndarray, fs: int,
                           titre: str) -> str:
    """Génère un graphique spectral |X(f)| encodé en PNG base64.

    Affiche uniquement les fréquences positives (0 à fs/2).

    Args:
        signal (np.ndarray) : signal audio mono.
        fs (int)            : fréquence d'échantillonnage en Hz.
        titre (str)         : titre du graphique.

    Returns:
        str: Image PNG encodée en base64 (sans écriture disque).
    """
```

### 4. `static/js/recorder.js` — Enregistreur navigateur

Utilise la Web Audio API (`MediaRecorder`) pour capturer l'audio depuis le microphone et envoyer le blob au serveur via `POST /save_audio` en `FormData`.

Fonctions clés :
- `startRecording(fs, bits, duree)` : démarre la capture avec les paramètres de numérisation.
- `stopRecording()` : arrête la capture et déclenche l'envoi.
- `sendAudio(blob, fs, bits)` : construit le `FormData` et effectue le `fetch POST /save_audio`.

---

## Modèles de données

### Paramètres de numérisation

```python
@dataclass
class ParamsNumerisation:
    fs: int      # Fréquence d'échantillonnage : 16000 | 22050 | 44100
    bits: int    # Résolution : 16 | 32
    format: str  # Toujours "WAV" (non modifiable)
    duree: float # Durée d'enregistrement en secondes (> 0)
```

### Métadonnées d'un segment

```python
@dataclass
class MetadataSegment:
    nom: str       # ex: "segment_001.wav"
    duree_s: float # Durée en secondes
    chemin: str    # Chemin relatif depuis la racine du projet
```

### Réponse JSON — save_audio (succès)

```json
{
  "success": true,
  "filename": "enreg_001_44kHz_32b.wav",
  "path": "database/locuteur_01/session_01/enreg_001_44kHz_32b.wav"
}
```

### Réponse JSON — segmenter (succès)

```json
{
  "segments": [
    { "nom": "segment_001.wav", "duree_s": 1.23, "chemin": "segments/segment_001.wav" },
    { "nom": "segment_002.wav", "duree_s": 0.87, "chemin": "segments/segment_002.wav" }
  ]
}
```

### Réponse JSON — analyser_fft (succès)

```json
{
  "signal_plot": "<base64 PNG>",
  "fft_plot": "<base64 PNG>"
}
```

### Réponse JSON — filtrer (succès)

```json
{
  "original_signal_plot": "<base64 PNG>",
  "original_fft_plot": "<base64 PNG>",
  "filtered_signal_plot": "<base64 PNG>",
  "filtered_fft_plot": "<base64 PNG>",
  "download_url": "/download/filtered_signal.wav"
}
```

### Réponse JSON — erreur (toutes routes)

```json
{
  "error": "Description de l'erreur"
}
```

### Convention de nommage des fichiers WAV

| Contexte | Format | Exemple |
|---|---|---|
| Enregistrement | `enreg_NNN_XXkHz_XXb.wav` | `enreg_001_44kHz_32b.wav` |
| Segment | `segment_NNN.wav` | `segment_003.wav` |
| Signal filtré | `filtered_<timestamp>.wav` | `filtered_1720000000.wav` |

### Structure du système de fichiers

```
projet_tns/
├── app.py
├── requirements.txt
├── README.md
├── templates/
│   ├── index.html
│   ├── partie1.html
│   └── partie2.html
├── static/
│   ├── css/style.css
│   └── js/recorder.js
├── database/                          ← créé par os.makedirs au démarrage
│   └── locuteur_XX/
│       └── session_XX/
│           └── enreg_NNN_XXkHz_XXb.wav
└── segments/                          ← créé par os.makedirs au démarrage
    ├── segment_001.wav
    └── segment_002.wav
```

---

## Propriétés de correction (Correctness Properties)

*Une propriété est une caractéristique ou un comportement qui doit être vrai pour toutes les exécutions valides d'un système — c'est-à-dire un énoncé formel sur ce que le système doit faire. Les propriétés servent de pont entre les spécifications lisibles par l'humain et les garanties de correction vérifiables automatiquement.*

---

### Propriété 1 : Validation des paramètres de numérisation

*Pour tout* couple `(fs, bits)` où `fs` n'appartient pas à `{16000, 22050, 44100}` ou `bits` n'appartient pas à `{16, 32}`, la fonction `valider_parametres` doit retourner `(False, message)` avec un message non vide, et toute requête `POST /save_audio` contenant ces paramètres doit retourner une réponse JSON avec un champ `error`.

**Valide : Requirements 2.5, 2.6, 3.3**

---

### Propriété 2 : Sauvegarde avec nommage correct

*Pour tout* enregistrement valide avec des paramètres `(fs, bits)` valides, le nom de fichier retourné par `POST /save_audio` doit correspondre au format `enreg_NNN_XXkHz_XXb.wav` et le fichier doit exister sur le système de fichiers au chemin `database/locuteur_XX/session_XX/`.

**Valide : Requirements 3.4, 3.5**

---

### Propriété 3 : Réponse d'erreur JSON structurée

*Pour toute* requête invalide (paramètres manquants, format audio non reconnu, fichier corrompu), toutes les routes POST doivent retourner une réponse JSON contenant un champ `error` avec une description non vide, et ne jamais lever une exception non gérée.

**Valide : Requirements 3.7, 5.4**

---

### Propriété 4 : Segmentation retourne des métadonnées complètes

*Pour tout* fichier audio valide soumis à `POST /segmenter`, chaque élément de la liste `segments` dans la réponse JSON doit contenir les trois champs `nom`, `duree_s` et `chemin`, avec `duree_s > 0` et `chemin` pointant vers un fichier existant dans `segments/`.

**Valide : Requirements 4.3, 4.4, 4.5**

---

### Propriété 5 : Conversion stéréo vers mono

*Pour tout* signal audio stéréo (ndim == 2) passé à `convertir_en_mono_wav`, le signal retourné doit être mono (ndim == 1) et sa longueur doit être égale au nombre de lignes du signal d'entrée.

**Valide : Requirements 5.3**

---

### Propriété 6 : Génération de graphiques base64 valides

*Pour tout* signal audio valide et toute fréquence d'échantillonnage valide, les fonctions `generer_graphique_signal` et `generer_graphique_fft` doivent retourner une chaîne non vide décodable en base64, dont le contenu décodé est un fichier PNG valide (magic bytes `\x89PNG`).

**Valide : Requirements 6.2, 6.3, 6.5**

---

### Propriété 7 : Masque rectangulaire strictement binaire

*Pour tout* appel à `construire_masque(n, fs, fmin, fmax, type_filtre)` avec des paramètres valides, chaque valeur du tableau retourné doit appartenir à `{0, 1}` (aucune valeur intermédiaire), et la longueur du masque doit être égale à `n`.

**Valide : Requirements 7.3**

---

### Propriété 8 : Complémentarité passe-bande / coupe-bande

*Pour tout* ensemble de paramètres `(n, fs, fmin, fmax)` valides, la somme élément par élément du masque passe-bande et du masque coupe-bande doit être un vecteur de 1 : `H_passe(f) + H_coupe(f) = np.ones(n)`.

**Valide : Requirements 7.4**

---

### Propriété 9 : Pipeline identité (masque passe-tout)

*Pour tout* signal audio mono `x` de longueur `n`, si on applique `appliquer_filtrage` avec un masque `H(f) = 1` pour toutes les fréquences (fmin=0, fmax=fs/2, type="passe_bande"), le signal filtré doit être numériquement équivalent au signal original converti en `np.int16` (à la précision de la conversion entière près).

**Valide : Requirements 7.5**

---

### Propriété 10 : Signal filtré en int16

*Pour tout* signal audio valide soumis au pipeline de filtrage via `appliquer_filtrage`, le tableau numpy retourné doit avoir le dtype `np.int16`.

**Valide : Requirements 7.7**

---

### Propriété 11 : Validation des fréquences du masque

*Pour tout* couple `(fmin, fmax)` tel que `fmin >= fmax` ou `fmin < 0` ou `fmax < 0`, la fonction `valider_frequences` doit retourner `(False, message)` avec un message non vide, et `POST /filtrer` doit retourner une réponse JSON avec un champ `error`.

**Valide : Requirements 7.8, 7.9**

---

### Propriété 12 : Réponse complète du filtrage

*Pour tout* fichier audio valide et paramètres de filtrage valides soumis à `POST /filtrer`, la réponse JSON doit contenir exactement les quatre clés de graphiques (`original_signal_plot`, `original_fft_plot`, `filtered_signal_plot`, `filtered_fft_plot`), chacune étant une chaîne base64 non vide, ainsi qu'un champ `download_url` non vide.

**Valide : Requirements 8.1, 8.4**

---

## Gestion des erreurs

### Stratégie globale

Toutes les routes POST retournent systématiquement du JSON. Les erreurs sont capturées par des blocs `try/except` et retournées avec le code HTTP approprié :

| Situation | Code HTTP | Champ JSON |
|---|---|---|
| Paramètres manquants ou invalides | 400 | `error` |
| Format audio non reconnu | 415 | `error` |
| Fichier introuvable | 404 | `error` |
| Erreur interne de traitement | 500 | `error` |

### Cas d'erreur par route

**POST /save_audio**
- `fs` absent ou hors de `{16000, 22050, 44100}` → 400
- `bits` absent ou hors de `{16, 32}` → 400
- Échec d'écriture disque → 500

**POST /segmenter**
- Fichier WAV introuvable → 404
- Aucun segment détecté → 200 avec `{"segments": [], "message": "Aucun segment non-silencieux détecté"}`

**POST /analyser_fft**
- Format audio non reconnu → 415
- Fichier corrompu → 400

**POST /filtrer**
- `fmin >= fmax` → 400
- `fmin` ou `fmax` négatif → 400
- Format audio non reconnu → 415

**GET /download/<filename>**
- Fichier introuvable → 404

### Contraintes de sécurité

- Validation stricte des noms de fichiers dans `/download/<filename>` pour éviter les traversées de répertoire (`path traversal`).
- Utilisation de `werkzeug.utils.secure_filename` pour tous les noms de fichiers reçus.

---

## Stratégie de test

### Approche duale

Les tests combinent deux approches complémentaires :

1. **Tests unitaires** : vérifient des exemples spécifiques, les cas limites et les conditions d'erreur.
2. **Tests basés sur les propriétés (PBT)** : vérifient les propriétés universelles sur un grand nombre d'entrées générées aléatoirement.

### Tests unitaires

Bibliothèque : `pytest` + `pytest-flask`

Exemples de cas couverts :
- `GET /` retourne HTTP 200 et contient le HTML attendu.
- `GET /partie1` et `GET /partie2` retournent HTTP 200.
- `POST /save_audio` avec `fs=99999` retourne HTTP 400 avec champ `error`.
- `POST /filtrer` avec `fmin=500, fmax=200` retourne HTTP 400.
- Signal stéréo → `convertir_en_mono_wav` → signal mono.
- Signal entièrement silencieux → `POST /segmenter` → `segments: []`.
- `GET /download/fichier_inexistant.wav` → HTTP 404.

### Tests basés sur les propriétés (PBT)

Bibliothèque : `hypothesis` (Python)

Configuration : minimum 100 itérations par test (`@settings(max_examples=100)`).

Chaque test de propriété est annoté avec un commentaire de traçabilité :

```
# Feature: vocal-signal-processing-app, Property N: <texte de la propriété>
```

#### Mapping propriétés → tests PBT

| Propriété | Test PBT | Stratégie Hypothesis |
|---|---|---|
| P1 : Validation paramètres numérisation | `test_validation_fs_bits_invalides` | `st.integers()` hors de `{16000, 22050, 44100}` |
| P2 : Sauvegarde avec nommage correct | `test_nommage_fichier_wav` | `st.sampled_from([16000, 22050, 44100])` × `st.sampled_from([16, 32])` |
| P3 : Réponse d'erreur JSON structurée | `test_erreur_json_structuree` | `st.binary()` (données aléatoires non-audio) |
| P4 : Segmentation métadonnées complètes | `test_segmentation_metadonnees` | Signaux audio synthétiques générés par numpy |
| P5 : Conversion stéréo vers mono | `test_stereo_vers_mono` | `st.arrays(dtype=np.int16, shape=st.tuples(st.integers(100,10000), st.just(2)))` |
| P6 : Graphiques base64 valides | `test_graphiques_base64_valides` | Signaux numpy aléatoires + `st.sampled_from([16000, 22050, 44100])` |
| P7 : Masque binaire | `test_masque_rectangulaire_binaire` | `st.integers(100, 10000)` × fréquences valides |
| P8 : Complémentarité masques | `test_complementarite_masques` | Mêmes stratégies que P7 |
| P9 : Pipeline identité | `test_pipeline_identite` | Signaux numpy aléatoires mono |
| P10 : Signal filtré int16 | `test_signal_filtre_dtype_int16` | Signaux numpy aléatoires + paramètres valides |
| P11 : Validation fréquences masque | `test_validation_frequences_invalides` | `st.floats()` avec `fmin >= fmax` ou valeurs négatives |
| P12 : Réponse complète filtrage | `test_reponse_filtrage_complete` | Signaux audio synthétiques + paramètres valides |

#### Exemple de test PBT (P7 — Masque binaire)

```python
from hypothesis import given, settings, strategies as st
import numpy as np

# Feature: vocal-signal-processing-app, Property 7: Masque rectangulaire strictement binaire
@given(
    n=st.integers(min_value=100, max_value=10000),
    fs=st.sampled_from([16000, 22050, 44100]),
    fmin=st.floats(min_value=0, max_value=5000),
    fmax=st.floats(min_value=5001, max_value=8000),
    type_filtre=st.sampled_from(["passe_bande", "coupe_bande"])
)
@settings(max_examples=100)
def test_masque_rectangulaire_binaire(n, fs, fmin, fmax, type_filtre):
    masque = construire_masque(n, fs, fmin, fmax, type_filtre)
    assert masque.shape == (n,)
    assert set(np.unique(masque)).issubset({0, 1})
```

#### Exemple de test PBT (P8 — Complémentarité)

```python
# Feature: vocal-signal-processing-app, Property 8: Complémentarité passe-bande / coupe-bande
@given(
    n=st.integers(min_value=100, max_value=10000),
    fs=st.sampled_from([16000, 22050, 44100]),
    fmin=st.floats(min_value=0, max_value=5000),
    fmax=st.floats(min_value=5001, max_value=8000),
)
@settings(max_examples=100)
def test_complementarite_masques(n, fs, fmin, fmax):
    h_passe = construire_masque(n, fs, fmin, fmax, "passe_bande")
    h_coupe = construire_masque(n, fs, fmin, fmax, "coupe_bande")
    np.testing.assert_array_equal(h_passe + h_coupe, np.ones(n))
```

### Organisation des fichiers de test

```
projet_tns/
└── tests/
    ├── test_routes.py          # Tests unitaires des routes Flask
    ├── test_dsp.py             # Tests unitaires des fonctions DSP
    ├── test_visualiseur.py     # Tests unitaires du visualiseur
    ├── test_pbt_validation.py  # PBT : P1, P3, P11
    ├── test_pbt_dsp.py         # PBT : P5, P7, P8, P9, P10
    ├── test_pbt_visualiseur.py # PBT : P6
    └── test_pbt_routes.py      # PBT : P2, P4, P12
```
