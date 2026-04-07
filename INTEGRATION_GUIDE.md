# Guide d'intégration Frontend-Backend

## Architecture intégrée

L'application est maintenant complètement intégrée avec :
- **Frontend moderne** : Interface utilisateur élégante avec design futuriste
- **Backend Flask** : API REST complète pour le traitement du signal

## Structure du projet

```
projet/
├── frontend/
│   ├── index.html              # Interface principale (3 pages)
│   ├── styles.css              # Design moderne
│   ├── script.js               # Logique UI
│   └── api-integration.js      # Connexion avec le backend
└── backend/
    ├── app.py                  # Serveur Flask + API
    ├── requirements.txt        # Dépendances Python
    ├── database/               # Fichiers audio enregistrés
    ├── segments/               # Segments audio
    ├── static/                 # Assets backend (anciens templates)
    └── templates/              # Templates backend (anciens)
```

## Installation

### 1. Installer les dépendances Python

```bash
cd backend
python -m venv venv
venv\Scripts\activate  # Windows
pip install -r requirements.txt
```

### 2. Installer ffmpeg (requis pour pydub)

**Windows :**
1. Télécharger depuis https://ffmpeg.org/download.html
2. Extraire dans `C:\ffmpeg\`
3. Ajouter `C:\ffmpeg\bin` au PATH système
4. Vérifier : `ffmpeg -version`

## Lancement de l'application

### Démarrer le serveur Flask

```bash
cd backend
venv\Scripts\activate  # Windows
python app.py
```

Le serveur démarre sur `http://localhost:5000`

### Accéder à l'application

Ouvrir dans le navigateur : **http://localhost:5000**

## Fonctionnalités intégrées

### Page 1 : SIGNAL HUB (Accueil)
- Navigation vers les deux modules principaux
- Design moderne avec effet de typing

### Page 2 : CAPTURE & SEGMENT (Numérisation)

**Enregistrement audio :**
1. Configurer la fréquence d'échantillonnage (16/22.05/44.1 kHz)
2. Choisir le codage (16/32 bits)
3. Définir la durée (1-60 secondes)
4. Cliquer sur "ENREGISTRER"
5. Autoriser l'accès au microphone
6. Le fichier est automatiquement sauvegardé sur le serveur

**Segmentation :**
1. Après l'enregistrement, cliquer sur "SEGMENTER"
2. Ajuster le seuil d'amplitude (0-1)
3. Définir la durée minimale de silence (50-1000 ms)
4. Les segments sont affichés avec possibilité d'écoute et téléchargement

### Page 3 : SPECTRUM LAB (Filtrage)

**Analyse FFT :**
1. Glisser-déposer un fichier audio (WAV, MP3, OGG, FLAC)
2. Visualiser le signal temporel x(t)
3. Visualiser le spectre FFT |X(f)|

**Filtrage fréquentiel :**
1. Définir fmin et fmax (Hz)
2. Choisir le type de filtre :
   - PASSE-BANDE : conserve [fmin, fmax]
   - COUPE-BANDE : supprime [fmin, fmax]
3. Cliquer sur "APPLIQUER LE FILTRE"
4. Visualiser les 4 graphiques :
   - Signal original x(t)
   - FFT originale |X(f)|
   - Signal filtré x'(t)
   - FFT filtrée |X'(f)|
5. Écouter et télécharger le signal filtré

## API Endpoints

### POST /save_audio
Sauvegarde un enregistrement audio
- **Body :** FormData avec audio_data, fs, bits, locuteur, session
- **Response :** `{success: true, filename: "...", path: "..."}`

### POST /segmenter
Segmente un fichier audio en retirant les silences
- **Body :** FormData avec filename, top_db, min_silence_ms
- **Response :** `{segments: [{nom, duree_s, chemin}]}`

### POST /analyser_fft
Analyse FFT d'un fichier audio
- **Body :** FormData avec audio_file
- **Response :** `{signal_plot: "base64...", fft_plot: "base64..."}`

### POST /filtrer
Applique un filtre rectangulaire
- **Body :** FormData avec audio_file, fmin, fmax, type_filtre
- **Response :** `{original_signal_plot, original_fft_plot, filtered_signal_plot, filtered_fft_plot, download_url}`

### GET /download/<filename>
Télécharge un fichier audio généré

## Technologies utilisées

### Frontend
- HTML5 + CSS3 (design moderne avec variables CSS)
- JavaScript ES6+ (async/await, Fetch API)
- Web Audio API (visualisation en temps réel)
- MediaRecorder API (enregistrement audio)

### Backend
- Flask (serveur web + API REST)
- NumPy (calcul numérique, FFT)
- SciPy (traitement du signal)
- Librosa (analyse audio, segmentation)
- Matplotlib (génération de graphiques)
- Pydub (conversion de formats audio)

## Résolution de problèmes

### Erreur CORS
Si vous voyez des erreurs CORS dans la console :
- Vérifier que `flask-cors` est installé
- Redémarrer le serveur Flask

### Microphone non accessible
- Autoriser l'accès au microphone dans les paramètres du navigateur
- Utiliser HTTPS ou localhost (requis pour getUserMedia)

### Erreur ffmpeg
- Vérifier que ffmpeg est dans le PATH : `ffmpeg -version`
- Redémarrer le terminal après modification du PATH

### Port 5000 déjà utilisé
Modifier dans `backend/app.py` :
```python
app.run(debug=True, port=5001)
```

Et dans `frontend/api-integration.js` :
```javascript
const API_BASE = 'http://localhost:5001';
```

## Développement

### Mode debug
Le serveur Flask est en mode debug par défaut :
- Rechargement automatique lors des modifications
- Messages d'erreur détaillés

### Logs
Les logs du serveur s'affichent dans le terminal où Flask est lancé.

### Tests
```bash
cd backend
pytest tests/
```

## Prochaines étapes

- [ ] Ajouter l'authentification utilisateur
- [ ] Implémenter le stockage en base de données
- [ ] Ajouter plus de types de filtres
- [ ] Améliorer la visualisation en temps réel
- [ ] Ajouter l'export en différents formats

## Support

Pour toute question ou problème :
1. Vérifier les logs du serveur Flask
2. Ouvrir la console du navigateur (F12)
3. Consulter la documentation des bibliothèques utilisées
