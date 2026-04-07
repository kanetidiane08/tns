# 🎙️ Signal Processor — TNS ESP/UCAD

Application web moderne de traitement numérique du signal vocal avec interface futuriste et backend Flask performant.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Python](https://img.shields.io/badge/python-3.8+-green)
![Flask](https://img.shields.io/badge/flask-3.0+-red)
![License](https://img.shields.io/badge/license-MIT-yellow)

## 🎯 Fonctionnalités

### 📊 CAPTURE & SEGMENT
- **Enregistrement audio en temps réel** depuis le microphone
- Configuration flexible : 16/22.05/44.1 kHz, 16/32 bits
- **Visualisation en direct** de la forme d'onde
- **Segmentation automatique** avec détection de silences
- Export des segments individuels

### 🔬 SPECTRUM LAB
- **Analyse FFT** complète du signal
- Visualisation temporelle et fréquentielle
- **Filtrage rectangulaire** passe-bande/coupe-bande
- Comparaison avant/après filtrage
- Écoute et téléchargement du signal filtré

## 🚀 Démarrage rapide

### Windows (méthode simple)

Double-cliquez sur `start_app.bat` — c'est tout ! 🎉

Le script va :
1. Créer l'environnement virtuel Python
2. Installer les dépendances
3. Démarrer le serveur Flask
4. Ouvrir l'application sur http://localhost:5000

### Installation manuelle

```bash
# 1. Cloner le projet
git clone <repo-url>
cd signal-processor

# 2. Installer les dépendances Python
cd backend
python -m venv venv
venv\Scripts\activate  # Windows
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt

# 3. Installer ffmpeg (requis)
# Windows: Télécharger depuis https://ffmpeg.org
# Linux: sudo apt install ffmpeg
# Mac: brew install ffmpeg

# 4. Démarrer le serveur
python app.py

# 5. Ouvrir dans le navigateur
# http://localhost:5000
```

## 📁 Structure du projet

```
signal-processor/
├── frontend/                    # Interface utilisateur moderne
│   ├── index.html              # Page principale (SPA)
│   ├── styles.css              # Design futuriste
│   ├── script.js               # Logique UI
│   └── api-integration.js      # Connexion backend
│
├── backend/                     # Serveur Flask + API
│   ├── app.py                  # Application principale
│   ├── requirements.txt        # Dépendances Python
│   ├── database/               # Enregistrements audio
│   ├── segments/               # Segments extraits
│   ├── static/                 # Assets (anciens templates)
│   └── templates/              # Templates Bootstrap (anciens)
│
├── start_app.bat               # Script de démarrage Windows
├── config.json                 # Configuration
├── README.md                   # Ce fichier
└── INTEGRATION_GUIDE.md        # Guide technique détaillé
```

## 🛠️ Technologies

### Frontend
- **HTML5 + CSS3** — Design moderne avec variables CSS
- **JavaScript ES6+** — Async/await, Fetch API
- **Web Audio API** — Visualisation temps réel
- **MediaRecorder API** — Enregistrement audio

### Backend
- **Flask** — Serveur web + API REST
- **NumPy** — Calcul numérique, FFT
- **SciPy** — Traitement du signal
- **Librosa** — Analyse audio, segmentation
- **Matplotlib** — Génération de graphiques
- **Pydub** — Conversion de formats

## 📖 Guide d'utilisation

### 1. SIGNAL HUB (Accueil)
Page d'accueil avec navigation vers les deux modules principaux.

### 2. CAPTURE & SEGMENT

**Enregistrement :**
1. Configurer les paramètres (fréquence, codage, durée)
2. Cliquer sur "ENREGISTRER"
3. Autoriser l'accès au microphone
4. Parler pendant la durée configurée
5. Le fichier est automatiquement sauvegardé

**Segmentation :**
1. Après l'enregistrement, cliquer sur "SEGMENTER"
2. Ajuster le seuil d'amplitude (0-1)
3. Définir la durée minimale de silence (ms)
4. Les segments sont affichés avec lecture et téléchargement

### 3. SPECTRUM LAB

**Analyse :**
1. Glisser-déposer un fichier audio (WAV, MP3, OGG, FLAC)
2. Visualiser le signal temporel x(t)
3. Visualiser le spectre FFT |X(f)|

**Filtrage :**
1. Définir fmin et fmax (Hz)
2. Choisir PASSE-BANDE ou COUPE-BANDE
3. Cliquer sur "APPLIQUER LE FILTRE"
4. Comparer les 4 graphiques (avant/après)
5. Écouter et télécharger le résultat

## 🔧 Configuration

Modifier `config.json` pour personnaliser :
- Port du serveur
- Fréquences d'échantillonnage disponibles
- Paramètres de segmentation par défaut
- Chemins de stockage

## 🧪 Tests

```bash
cd backend
pytest tests/                    # Tests unitaires
python test_integration.py       # Test d'intégration
```

## 🐛 Résolution de problèmes

### Microphone non accessible
- Autoriser l'accès dans les paramètres du navigateur
- Utiliser HTTPS ou localhost (requis pour getUserMedia)

### Erreur ffmpeg
```bash
# Vérifier l'installation
ffmpeg -version

# Windows: Ajouter au PATH
# C:\ffmpeg\bin
```

### Port 5000 déjà utilisé
Modifier dans `backend/app.py` :
```python
app.run(debug=True, port=5001)
```

Et dans `frontend/api-integration.js` :
```javascript
const API_BASE = 'http://localhost:5001';
```

### Erreur CORS
- Vérifier que `flask-cors` est installé
- Redémarrer le serveur Flask

## 📚 Documentation

- [Guide d'intégration technique](INTEGRATION_GUIDE.md)
- [Documentation backend](backend/README.md)
- [API Reference](INTEGRATION_GUIDE.md#api-endpoints)

## 🎓 Contexte académique

**Institution :** ESP/UCAD (École Supérieure Polytechnique / Université Cheikh Anta Diop)  
**Filière :** DIC2 — Diplôme d'Ingénieur de Conception, 2ème année  
**Encadrant :** Dr. Moustapha MBAYE  
**Année académique :** 2025-2026

## 📝 Licence

MIT License — Libre d'utilisation pour l'éducation et la recherche.

## 🤝 Contribution

Les contributions sont les bienvenues ! N'hésitez pas à :
1. Fork le projet
2. Créer une branche (`git checkout -b feature/AmazingFeature`)
3. Commit vos changements (`git commit -m 'Add AmazingFeature'`)
4. Push vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrir une Pull Request

## 📧 Support

Pour toute question ou problème :
1. Consulter [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)
2. Vérifier les logs du serveur Flask
3. Ouvrir la console du navigateur (F12)
4. Créer une issue sur GitHub

---

**Fait avec ❤️ pour l'ESP/UCAD — DIC2 Génie Informatique 2025-2026**
