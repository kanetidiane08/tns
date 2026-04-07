# 📡 API Documentation — Signal Processor

## Base URL
```
http://localhost:5000
```

## Table des matières
1. [Pages statiques](#pages-statiques)
2. [Enregistrement audio](#enregistrement-audio)
3. [Segmentation](#segmentation)
4. [Analyse FFT](#analyse-fft)
5. [Filtrage](#filtrage)
6. [Téléchargement](#téléchargement)
7. [Codes d'erreur](#codes-derreur)

---

## Pages statiques

### GET /
Retourne la page d'accueil de l'application.

**Response:**
- `200 OK` : HTML de la page principale

### GET /styles.css
Retourne la feuille de styles CSS.

**Response:**
- `200 OK` : Fichier CSS

### GET /script.js
Retourne le script JavaScript principal.

**Response:**
- `200 OK` : Fichier JavaScript

### GET /api-integration.js
Retourne le script d'intégration API.

**Response:**
- `200 OK` : Fichier JavaScript

---

## Enregistrement audio

### POST /save_audio
Sauvegarde un enregistrement audio sur le serveur.

**Request:**
- **Content-Type:** `multipart/form-data`
- **Body:**
  - `audio_data` (file, required) : Blob audio depuis MediaRecorder
  - `fs` (int, required) : Fréquence d'échantillonnage (16000 | 22050 | 44100)
  - `bits` (int, required) : Résolution de codage (16 | 32)
  - `locuteur` (string, optional) : Identifiant du locuteur (défaut: "01")
  - `session` (string, optional) : Identifiant de session (défaut: "01")

**Response:**
```json
{
  "success": true,
  "filename": "enreg_001_44kHz_16b.wav",
  "path": "database/locuteur_01/session_01/enreg_001_44kHz_16b.wav"
}
```

**Errors:**
- `400 Bad Request` : Paramètres invalides
  ```json
  {
    "error": "Fréquence d'échantillonnage invalide : 48000. Valeurs acceptées : 16000, 22050, 44100."
  }
  ```
- `500 Internal Server Error` : Erreur serveur
  ```json
  {
    "error": "Erreur lors de la sauvegarde"
  }
  ```

**Example:**
```javascript
const formData = new FormData();
formData.append('audio_data', audioBlob, 'recording.webm');
formData.append('fs', 44100);
formData.append('bits', 16);
formData.append('locuteur', '01');
formData.append('session', '01');

const response = await fetch('http://localhost:5000/save_audio', {
  method: 'POST',
  body: formData
});

const data = await response.json();
console.log(data.filename);
```

---

## Segmentation

### POST /segmenter
Segmente un fichier audio en retirant les silences.

**Request:**
- **Content-Type:** `multipart/form-data`
- **Body:**
  - `filename` (string, required) : Nom du fichier WAV dans database/
  - `top_db` (float, optional) : Seuil de silence en dB (défaut: 30)
  - `min_silence_ms` (int, optional) : Durée minimale de silence en ms (défaut: 100)

**Response:**
```json
{
  "segments": [
    {
      "nom": "segment_001.wav",
      "duree_s": 2.3456,
      "chemin": "segments/segment_001.wav"
    },
    {
      "nom": "segment_002.wav",
      "duree_s": 1.8923,
      "chemin": "segments/segment_002.wav"
    }
  ]
}
```

**Errors:**
- `404 Not Found` : Fichier introuvable
  ```json
  {
    "error": "Fichier 'enreg_001.wav' introuvable dans database/"
  }
  ```
- `500 Internal Server Error` : Erreur serveur

**Example:**
```javascript
const formData = new FormData();
formData.append('filename', 'enreg_001_44kHz_16b.wav');
formData.append('top_db', 30);
formData.append('min_silence_ms', 200);

const response = await fetch('http://localhost:5000/segmenter', {
  method: 'POST',
  body: formData
});

const data = await response.json();
console.log(`${data.segments.length} segments détectés`);
```

---

## Analyse FFT

### POST /analyser_fft
Calcule la FFT d'un signal audio et retourne les graphiques.

**Request:**
- **Content-Type:** `multipart/form-data`
- **Body:**
  - `audio_file` (file, required) : Fichier audio (WAV, MP3, OGG, FLAC)

**Response:**
```json
{
  "signal_plot": "iVBORw0KGgoAAAANSUhEUgAA...",
  "fft_plot": "iVBORw0KGgoAAAANSUhEUgAA..."
}
```

Les valeurs sont des images PNG encodées en base64.

**Errors:**
- `415 Unsupported Media Type` : Format audio non supporté
  ```json
  {
    "error": "Format audio non reconnu : 'fichier.xyz'"
  }
  ```
- `400 Bad Request` : Erreur de traitement

**Example:**
```javascript
const formData = new FormData();
formData.append('audio_file', fileInput.files[0]);

const response = await fetch('http://localhost:5000/analyser_fft', {
  method: 'POST',
  body: formData
});

const data = await response.json();
imgSignal.src = 'data:image/png;base64,' + data.signal_plot;
imgFFT.src = 'data:image/png;base64,' + data.fft_plot;
```

---

## Filtrage

### POST /filtrer
Applique un masque rectangulaire fréquentiel sur un signal audio.

**Request:**
- **Content-Type:** `multipart/form-data`
- **Body:**
  - `audio_file` (file, required) : Fichier audio (WAV, MP3, OGG, FLAC)
  - `fmin` (float, required) : Fréquence minimale du masque en Hz
  - `fmax` (float, required) : Fréquence maximale du masque en Hz
  - `type_filtre` (string, required) : "passe_bande" ou "coupe_bande"

**Response:**
```json
{
  "original_signal_plot": "iVBORw0KGgoAAAANSUhEUgAA...",
  "original_fft_plot": "iVBORw0KGgoAAAANSUhEUgAA...",
  "filtered_signal_plot": "iVBORw0KGgoAAAANSUhEUgAA...",
  "filtered_fft_plot": "iVBORw0KGgoAAAANSUhEUgAA...",
  "download_url": "/download/filtered_1712345678.wav"
}
```

**Errors:**
- `400 Bad Request` : Paramètres invalides
  ```json
  {
    "error": "fmin (500 Hz) doit être strictement inférieur à fmax (300 Hz)."
  }
  ```
- `415 Unsupported Media Type` : Format audio non supporté

**Example:**
```javascript
const formData = new FormData();
formData.append('audio_file', fileInput.files[0]);
formData.append('fmin', 300);
formData.append('fmax', 3400);
formData.append('type_filtre', 'passe_bande');

const response = await fetch('http://localhost:5000/filtrer', {
  method: 'POST',
  body: formData
});

const data = await response.json();
// Afficher les 4 graphiques
imgOrigSignal.src = 'data:image/png;base64,' + data.original_signal_plot;
imgOrigFFT.src = 'data:image/png;base64,' + data.original_fft_plot;
imgFiltSignal.src = 'data:image/png;base64,' + data.filtered_signal_plot;
imgFiltFFT.src = 'data:image/png;base64,' + data.filtered_fft_plot;

// Télécharger le fichier filtré
window.open(data.download_url);
```

---

## Téléchargement

### GET /download/<filename>
Télécharge un fichier audio généré par le système.

**Parameters:**
- `filename` (string, required) : Nom du fichier à télécharger

**Response:**
- `200 OK` : Fichier audio en pièce jointe
- `404 Not Found` : Fichier introuvable
  ```json
  {
    "error": "Fichier non trouvé"
  }
  ```

**Example:**
```javascript
// Téléchargement direct
window.open('http://localhost:5000/download/segment_001.wav');

// Ou avec un lien
<a href="/download/filtered_1712345678.wav" download>Télécharger</a>
```

---

## Codes d'erreur

### 200 OK
Requête réussie.

### 400 Bad Request
Paramètres invalides ou manquants.

**Causes courantes :**
- Fréquence d'échantillonnage invalide
- fmin >= fmax
- Paramètres manquants

### 404 Not Found
Ressource introuvable.

**Causes courantes :**
- Fichier audio inexistant
- Mauvais nom de fichier

### 415 Unsupported Media Type
Format de fichier non supporté.

**Causes courantes :**
- Format audio non reconnu
- Fichier corrompu

### 500 Internal Server Error
Erreur serveur interne.

**Causes courantes :**
- Erreur de traitement du signal
- Problème d'écriture disque
- Erreur matplotlib

---

## Limites et contraintes

### Fréquences d'échantillonnage
Valeurs acceptées : `16000`, `22050`, `44100` Hz

### Résolutions de codage
Valeurs acceptées : `16`, `32` bits

### Formats audio supportés
- WAV (natif, recommandé)
- MP3 (nécessite ffmpeg)
- OGG (nécessite ffmpeg)
- FLAC (nécessite ffmpeg)

### Taille maximale des fichiers
- Enregistrement : Limité par la durée configurée (max 300s)
- Upload : Pas de limite explicite (dépend de Flask)

### Filtrage
- Type de filtre : Masque rectangulaire uniquement
- Pas de filtre Butterworth, Hanning, Hamming

---

## Pipeline de traitement

### Enregistrement
```
Microphone → MediaRecorder → Blob WebM → POST /save_audio → Conversion → WAV
```

### Segmentation
```
WAV → Librosa → Détection silences → Extraction segments → WAV segments
```

### Analyse FFT
```
Audio → NumPy → FFT → Matplotlib → PNG base64 → JSON
```

### Filtrage
```
Audio → FFT → Masque rectangulaire → IFFT → WAV filtré + Graphiques
```

---

## Exemples complets

### Workflow complet : Enregistrement → Segmentation

```javascript
// 1. Enregistrer
const audioBlob = await recordAudio(5000); // 5 secondes

const formData1 = new FormData();
formData1.append('audio_data', audioBlob);
formData1.append('fs', 44100);
formData1.append('bits', 16);

const res1 = await fetch('/save_audio', { method: 'POST', body: formData1 });
const data1 = await res1.json();
console.log('Fichier sauvegardé:', data1.filename);

// 2. Segmenter
const formData2 = new FormData();
formData2.append('filename', data1.filename);
formData2.append('top_db', 30);
formData2.append('min_silence_ms', 200);

const res2 = await fetch('/segmenter', { method: 'POST', body: formData2 });
const data2 = await res2.json();
console.log(`${data2.segments.length} segments détectés`);

// 3. Télécharger les segments
data2.segments.forEach(seg => {
  window.open(`/download/${seg.nom}`);
});
```

### Workflow complet : Upload → Analyse → Filtrage

```javascript
// 1. Analyser
const formData1 = new FormData();
formData1.append('audio_file', fileInput.files[0]);

const res1 = await fetch('/analyser_fft', { method: 'POST', body: formData1 });
const data1 = await res1.json();

// Afficher les graphiques
imgSignal.src = 'data:image/png;base64,' + data1.signal_plot;
imgFFT.src = 'data:image/png;base64,' + data1.fft_plot;

// 2. Filtrer
const formData2 = new FormData();
formData2.append('audio_file', fileInput.files[0]);
formData2.append('fmin', 300);
formData2.append('fmax', 3400);
formData2.append('type_filtre', 'passe_bande');

const res2 = await fetch('/filtrer', { method: 'POST', body: formData2 });
const data2 = await res2.json();

// Afficher les 4 graphiques
imgOrigSignal.src = 'data:image/png;base64,' + data2.original_signal_plot;
imgOrigFFT.src = 'data:image/png;base64,' + data2.original_fft_plot;
imgFiltSignal.src = 'data:image/png;base64,' + data2.filtered_signal_plot;
imgFiltFFT.src = 'data:image/png;base64,' + data2.filtered_fft_plot;

// 3. Télécharger le résultat
window.open(data2.download_url);
```

---

## Notes de sécurité

### Validation côté serveur
Tous les paramètres sont validés côté serveur :
- Fréquences d'échantillonnage
- Résolutions de codage
- Noms de fichiers (secure_filename)
- Fréquences de filtrage

### CORS
CORS est activé pour permettre les requêtes depuis le frontend.

### Uploads
Les fichiers uploadés sont traités en mémoire ou dans des dossiers sécurisés.

---

**Version de l'API :** 1.0.0  
**Dernière mise à jour :** 7 avril 2026  
**Contact :** ESP/UCAD — DIC2 Génie Informatique
