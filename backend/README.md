# Traitement Numérique du Signal (TNS)
## Application Web de Traitement du Signal Vocal

**Institution :** ESP/UCAD (École Supérieure Polytechnique / Université Cheikh Anta Diop)  
**Filière :** DIC2 — Diplôme d'Ingénieur de Conception, 2ème année  
**Encadrant :** Dr. Moustapha MBAYE  
**Année académique :** 2025-2026

---

## Description

Application web Flask permettant l'enregistrement, la segmentation, l'analyse spectrale (FFT) et le filtrage de signaux vocaux. Elle est divisée en deux parties :

- **Partie 1 :** Enregistrement audio via le microphone et segmentation du signal
- **Partie 2 :** Chargement d'un fichier audio, analyse FFT, filtrage rectangulaire et écoute/téléchargement du signal filtré

---

## Prérequis

### 1. Python 3.x
Télécharger et installer Python 3 depuis : https://www.python.org/downloads/

> Cocher **"Add Python to PATH"** lors de l'installation.

### 2. ffmpeg (obligatoire pour pydub)

`pydub` nécessite `ffmpeg` pour lire et écrire des fichiers audio.

**Installation sur Windows :**

1. Télécharger ffmpeg depuis : https://ffmpeg.org/download.html  
   (choisir la version Windows, par exemple depuis https://www.gyan.dev/ffmpeg/builds/)
2. Extraire l'archive (ex. dans `C:\ffmpeg\`)
3. Ajouter `C:\ffmpeg\bin` au PATH système :
   - Ouvrir **Paramètres Windows** → **Système** → **Informations système** → **Paramètres système avancés**
   - Cliquer sur **Variables d'environnement**
   - Dans **Variables système**, sélectionner `Path` → **Modifier** → **Nouveau**
   - Ajouter `C:\ffmpeg\bin`
   - Valider avec OK
4. Vérifier l'installation dans un nouveau terminal :
   ```
   ffmpeg -version
   ```

### 3. VSCode (optionnel mais recommandé)
Télécharger depuis : https://code.visualstudio.com/

Extensions recommandées : Python, Pylance

---

## Installation pas à pas

```bash
# 1. Cloner ou télécharger le projet
#    (placer le dossier projet_tns/ dans votre répertoire de travail)

# 2. Ouvrir un terminal dans le dossier projet_tns/
#    Sous VSCode : Terminal → Nouveau terminal

# 3. Créer un environnement virtuel
python -m venv venv

# 4. Activer l'environnement virtuel (Windows)
venv\Scripts\activate

# 5. Installer les dépendances
pip install -r requirements.txt

# 6. Lancer l'application
python app.py

# 7. Ouvrir dans le navigateur
#    http://localhost:5000
```

---

## Structure du projet

```
projet_tns/
├── app.py                  # Application Flask principale
├── requirements.txt        # Dépendances Python
├── README.md               # Ce fichier
├── static/
│   ├── css/
│   │   └── style.css       # Feuille de styles
│   └── js/
│       └── recorder.js     # Enregistrement audio (MediaRecorder API)
├── templates/
│   ├── index.html          # Page d'accueil
│   ├── partie1.html        # Interface Partie 1 (enregistrement/segmentation)
│   └── partie2.html        # Interface Partie 2 (FFT/filtrage)
└── tests/
    └── ...                 # Tests unitaires et property-based tests
```

---

## Utilisation

### Partie 1 — Enregistrement et segmentation

1. Accéder à **Partie 1** depuis la page d'accueil
2. Configurer les **paramètres** :
   - Fréquence d'échantillonnage : `16000`, `22050` ou `44100` Hz
   - Durée de l'enregistrement
   - Nombre de segments souhaités
3. Cliquer sur **Enregistrer** et autoriser l'accès au microphone
4. Une fois l'enregistrement terminé, cliquer sur **Segmenter**
5. Les segments sont affichés avec leur forme d'onde respective

### Partie 2 — Analyse FFT et filtrage

1. Accéder à **Partie 2** depuis la page d'accueil
2. **Charger un fichier audio** (WAV recommandé)
3. Visualiser le **spectre FFT** du signal
4. Définir les **fréquences de coupure** (basse et haute) pour le filtre rectangulaire
5. Cliquer sur **Filtrer** pour appliquer le filtre
6. **Écouter** le signal filtré directement dans le navigateur ou le **télécharger**

---

## Contraintes techniques importantes

- **Filtrage UNIQUEMENT par masque rectangulaire numpy** : le filtre est appliqué directement dans le domaine fréquentiel en mettant à zéro les composantes hors bande. Les filtres de type Butterworth, Hanning ou Hamming ne sont pas utilisés.
- **`matplotlib.use('Agg')`** est obligatoire en début de `app.py` pour générer les graphiques sans interface graphique (mode serveur).
- **Fréquences d'échantillonnage valides :** `16000 Hz`, `22050 Hz`, `44100 Hz` uniquement.

---

## Dépendances

| Bibliothèque    | Rôle                                                        |
|-----------------|-------------------------------------------------------------|
| `flask`         | Framework web pour servir l'application                     |
| `numpy`         | Calcul numérique, FFT, masque rectangulaire de filtrage     |
| `scipy`         | Traitement du signal (lecture/écriture WAV, utilitaires)    |
| `librosa`       | Chargement et analyse de fichiers audio                     |
| `sounddevice`   | Enregistrement audio depuis le microphone (côté serveur)    |
| `matplotlib`    | Génération des graphiques (formes d'onde, spectres FFT)     |
| `pydub`         | Manipulation de fichiers audio (conversion, export)         |
| `pytest`        | Framework de tests unitaires                                |
| `pytest-flask`  | Intégration Flask pour les tests                            |
| `hypothesis`    | Tests basés sur les propriétés (property-based testing)     |

---

## Résolution des problèmes courants

**`No module named pydub`**
```bash
pip install pydub
```

**`ffmpeg not found` ou erreur pydub à l'exécution**
- Installer ffmpeg et s'assurer que `ffmpeg.exe` est accessible dans le PATH
- Vérifier avec : `ffmpeg -version` dans un nouveau terminal
- Redémarrer VSCode après modification du PATH

**`Permission microphone refusée`**
- Dans le navigateur, cliquer sur l'icône de cadenas dans la barre d'adresse
- Autoriser l'accès au microphone pour `localhost`
- Ou aller dans les paramètres du navigateur → Confidentialité → Microphone

**`Port 5000 déjà utilisé`**
- Modifier la dernière ligne de `app.py` :
  ```python
  app.run(debug=True, port=5001)
  ```
- Ou libérer le port avec :
  ```bash
  netstat -ano | findstr :5000
  taskkill /PID <PID> /F
  ```

**`venv\Scripts\activate` ne fonctionne pas (PowerShell)**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

*Projet réalisé dans le cadre du cours de Traitement Numérique du Signal — ESP/UCAD, 2025-2026*
