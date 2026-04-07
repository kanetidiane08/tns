# ⚡ Démarrage rapide — Signal Processor

## 🎯 En 3 étapes

### 1️⃣ Installer les dépendances

**Windows :**
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

**Linux/Mac :**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 2️⃣ Installer ffmpeg

**Windows :**
1. Télécharger : https://ffmpeg.org/download.html
2. Extraire dans `C:\ffmpeg\`
3. Ajouter `C:\ffmpeg\bin` au PATH
4. Vérifier : `ffmpeg -version`

**Linux :**
```bash
sudo apt install ffmpeg
```

**Mac :**
```bash
brew install ffmpeg
```

### 3️⃣ Lancer l'application

**Méthode 1 (Windows) :**
Double-cliquer sur `start_app.bat`

**Méthode 2 (Tous) :**
```bash
cd backend
python app.py
```

**Ouvrir dans le navigateur :**
http://localhost:5000

---

## ✅ Vérifier l'installation

```bash
python check_setup.py
```

---

## 🎮 Utilisation

### Page 1 : SIGNAL HUB
Page d'accueil avec navigation

### Page 2 : CAPTURE & SEGMENT
1. Configurer : fréquence, codage, durée
2. Cliquer "ENREGISTRER"
3. Autoriser le microphone
4. Parler pendant la durée configurée
5. Cliquer "SEGMENTER" pour extraire les segments

### Page 3 : SPECTRUM LAB
1. Glisser-déposer un fichier audio
2. Visualiser le signal et la FFT
3. Définir fmin et fmax
4. Choisir passe-bande ou coupe-bande
5. Cliquer "APPLIQUER LE FILTRE"
6. Écouter et télécharger le résultat

---

## 🐛 Problèmes courants

### Microphone non accessible
- Autoriser dans les paramètres du navigateur
- Utiliser localhost (pas 192.168.x.x)

### Port 5000 déjà utilisé
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac
lsof -i :5000
kill -9 <PID>
```

### Erreur ffmpeg
```bash
# Vérifier l'installation
ffmpeg -version

# Redémarrer le terminal après installation
```

---

## 📚 Documentation complète

- [README.md](README.md) — Guide utilisateur
- [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md) — Guide technique
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — Dépannage
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) — API REST

---

## 🎓 Projet académique

**ESP/UCAD — DIC2 Génie Informatique — 2025-2026**  
**Encadrant :** Dr. Moustapha MBAYE

---

**C'est tout ! Profitez de l'application ! 🎉**
