# 🔧 Guide de dépannage — Signal Processor

## Table des matières
1. [Problèmes de démarrage](#problèmes-de-démarrage)
2. [Erreurs d'enregistrement audio](#erreurs-denregistrement-audio)
3. [Problèmes de segmentation](#problèmes-de-segmentation)
4. [Erreurs de filtrage](#erreurs-de-filtrage)
5. [Problèmes réseau/CORS](#problèmes-réseaucors)
6. [Erreurs ffmpeg](#erreurs-ffmpeg)
7. [Problèmes de performance](#problèmes-de-performance)

---

## Problèmes de démarrage

### Le serveur ne démarre pas

**Symptôme :** `python app.py` échoue

**Solutions :**

1. **Vérifier Python**
   ```bash
   python --version  # Doit être 3.8+
   ```

2. **Activer l'environnement virtuel**
   ```bash
   cd backend
   venv\Scripts\activate  # Windows
   source venv/bin/activate  # Linux/Mac
   ```

3. **Installer les dépendances**
   ```bash
   pip install -r requirements.txt
   ```

4. **Vérifier les imports**
   ```bash
   python -c "import flask, numpy, scipy, librosa"
   ```

### Port 5000 déjà utilisé

**Symptôme :** `Address already in use`

**Solutions :**

1. **Trouver le processus**
   ```bash
   # Windows
   netstat -ano | findstr :5000
   taskkill /PID <PID> /F
   
   # Linux/Mac
   lsof -i :5000
   kill -9 <PID>
   ```

2. **Changer le port**
   
   Dans `backend/app.py` :
   ```python
   app.run(debug=True, port=5001)
   ```
   
   Dans `frontend/api-integration.js` :
   ```javascript
   const API_BASE = 'http://localhost:5001';
   ```

### Page blanche dans le navigateur

**Symptôme :** La page ne charge rien

**Solutions :**

1. **Vérifier la console du navigateur** (F12)
   - Erreurs JavaScript ?
   - Erreurs de chargement de fichiers ?

2. **Vérifier les logs Flask**
   - Regarder le terminal où Flask tourne
   - Erreurs 404 pour les fichiers statiques ?

3. **Vérifier les chemins**
   ```bash
   # Les fichiers doivent exister
   frontend/index.html
   frontend/styles.css
   frontend/script.js
   frontend/api-integration.js
   ```

---

## Erreurs d'enregistrement audio

### Microphone non accessible

**Symptôme :** "Impossible d'accéder au microphone"

**Solutions :**

1. **Autoriser dans le navigateur**
   - Cliquer sur l'icône de cadenas dans la barre d'adresse
   - Autoriser le microphone pour localhost

2. **Vérifier les paramètres système**
   - Windows : Paramètres → Confidentialité → Microphone
   - Autoriser l'accès au microphone pour le navigateur

3. **Utiliser HTTPS ou localhost**
   - getUserMedia() nécessite HTTPS ou localhost
   - Ne fonctionne pas avec une IP locale (192.168.x.x)

4. **Tester le microphone**
   ```javascript
   // Dans la console du navigateur
   navigator.mediaDevices.getUserMedia({ audio: true })
     .then(stream => console.log('OK', stream))
     .catch(err => console.error('Erreur', err));
   ```

### Enregistrement ne démarre pas

**Symptôme :** Bouton cliqué mais rien ne se passe

**Solutions :**

1. **Vérifier la console JavaScript** (F12)
   - Erreurs dans api-integration.js ?

2. **Vérifier que le serveur répond**
   ```bash
   curl -X POST http://localhost:5000/save_audio
   ```

3. **Vérifier les paramètres**
   - Fréquence d'échantillonnage valide ?
   - Durée > 0 ?

### Fichier non sauvegardé

**Symptôme :** Enregistrement OK mais pas de fichier

**Solutions :**

1. **Vérifier les logs Flask**
   - Erreur lors de la sauvegarde ?

2. **Vérifier les permissions**
   ```bash
   # Le dossier database doit être accessible en écriture
   ls -la backend/database
   ```

3. **Vérifier l'espace disque**
   ```bash
   df -h  # Linux/Mac
   ```

---

## Problèmes de segmentation

### Aucun segment détecté

**Symptôme :** "Aucun segment non-silencieux détecté"

**Solutions :**

1. **Ajuster le seuil**
   - Diminuer le seuil d'amplitude (0.1 au lieu de 0.3)
   - Augmenter la durée minimale de silence

2. **Vérifier le fichier audio**
   - Le fichier contient-il du son ?
   - Écouter le fichier original

3. **Vérifier les paramètres librosa**
   ```python
   # Dans app.py, augmenter top_db
   top_db = 20  # Au lieu de 30
   ```

### Trop de segments

**Symptôme :** Des dizaines de segments très courts

**Solutions :**

1. **Augmenter le seuil**
   - Seuil d'amplitude plus élevé (0.5)
   - Durée minimale de silence plus longue (300 ms)

2. **Filtrer les segments courts**
   ```python
   # Ajouter dans app.py
   segments = [s for s in segments if s['duree_s'] > 0.5]
   ```

### Erreur "Fichier introuvable"

**Symptôme :** "Fichier 'xxx.wav' introuvable dans database/"

**Solutions :**

1. **Vérifier le nom du fichier**
   - Copier-coller le nom exact depuis l'interface
   - Respecter la casse (majuscules/minuscules)

2. **Vérifier le chemin**
   ```bash
   ls backend/database/locuteur_01/session_01/
   ```

3. **Enregistrer d'abord**
   - Faire un enregistrement avant de segmenter

---

## Erreurs de filtrage

### Graphiques ne s'affichent pas

**Symptôme :** Zone vide après "Appliquer le filtre"

**Solutions :**

1. **Vérifier la console** (F12)
   - Erreur de décodage base64 ?
   - Erreur réseau ?

2. **Vérifier les logs Flask**
   - Erreur lors de la génération des graphiques ?
   - Matplotlib fonctionne ?

3. **Tester matplotlib**
   ```python
   import matplotlib
   matplotlib.use('Agg')
   import matplotlib.pyplot as plt
   plt.plot([1,2,3])
   plt.savefig('test.png')
   ```

### Erreur "fmin >= fmax"

**Symptôme :** "fmin doit être strictement inférieur à fmax"

**Solutions :**

1. **Vérifier les valeurs**
   - fmin < fmax
   - Exemple : fmin=300, fmax=3400

2. **Valeurs par défaut**
   - Voix humaine : 300-3400 Hz
   - Musique : 20-20000 Hz

### Signal filtré identique à l'original

**Symptôme :** Aucune différence visible

**Solutions :**

1. **Vérifier le type de filtre**
   - Passe-bande : conserve [fmin, fmax]
   - Coupe-bande : supprime [fmin, fmax]

2. **Vérifier la bande de fréquences**
   - La bande couvre-t-elle le signal ?
   - Essayer une bande plus restrictive

3. **Vérifier le fichier audio**
   - Le signal contient-il des fréquences hors bande ?

---

## Problèmes réseau/CORS

### Erreur CORS dans la console

**Symptôme :** "Access-Control-Allow-Origin"

**Solutions :**

1. **Vérifier flask-cors**
   ```bash
   pip install flask-cors
   ```

2. **Vérifier app.py**
   ```python
   from flask_cors import CORS
   app = Flask(__name__)
   CORS(app)
   ```

3. **Redémarrer Flask**
   ```bash
   # Ctrl+C puis
   python app.py
   ```

### Requête bloquée par le navigateur

**Symptôme :** "Mixed content" ou "Blocked"

**Solutions :**

1. **Utiliser le même protocole**
   - Frontend et backend sur http://
   - Ou les deux sur https://

2. **Désactiver les extensions**
   - Bloqueurs de pub
   - Extensions de sécurité

3. **Tester en navigation privée**

---

## Erreurs ffmpeg

### "ffmpeg not found"

**Symptôme :** Erreur pydub lors de la conversion

**Solutions :**

1. **Installer ffmpeg**
   
   **Windows :**
   - Télécharger : https://ffmpeg.org/download.html
   - Extraire dans `C:\ffmpeg\`
   - Ajouter `C:\ffmpeg\bin` au PATH
   
   **Linux :**
   ```bash
   sudo apt install ffmpeg
   ```
   
   **Mac :**
   ```bash
   brew install ffmpeg
   ```

2. **Vérifier l'installation**
   ```bash
   ffmpeg -version
   ```

3. **Redémarrer le terminal**
   - Fermer et rouvrir après modification du PATH

### Erreur de conversion audio

**Symptôme :** "Unable to convert audio file"

**Solutions :**

1. **Vérifier le format**
   - Formats supportés : WAV, MP3, OGG, FLAC
   - Fichier corrompu ?

2. **Tester avec ffmpeg**
   ```bash
   ffmpeg -i fichier.mp3 test.wav
   ```

3. **Utiliser WAV directement**
   - Format natif, pas de conversion nécessaire

---

## Problèmes de performance

### Serveur lent

**Symptôme :** Temps de réponse > 5 secondes

**Solutions :**

1. **Vérifier la taille des fichiers**
   - Fichiers audio > 10 MB ?
   - Réduire la durée ou la qualité

2. **Désactiver le debug**
   ```python
   # Dans app.py
   app.run(debug=False)
   ```

3. **Optimiser matplotlib**
   ```python
   # Réduire la résolution
   plt.savefig(buf, dpi=80)  # Au lieu de 100
   ```

### Navigateur ralenti

**Symptôme :** Interface qui lag

**Solutions :**

1. **Vider le cache**
   - Ctrl+Shift+Delete
   - Vider le cache du navigateur

2. **Fermer les autres onglets**

3. **Désactiver les animations**
   ```css
   /* Dans styles.css */
   * { animation: none !important; }
   ```

### Mémoire saturée

**Symptôme :** "Out of memory"

**Solutions :**

1. **Limiter la durée d'enregistrement**
   - Max 60 secondes

2. **Nettoyer les fichiers temporaires**
   ```bash
   rm backend/database/*.wav
   rm backend/segments/*.wav
   ```

3. **Redémarrer Flask**

---

## Commandes de diagnostic

### Vérification complète

```bash
# Lancer le script de vérification
python check_setup.py
```

### Logs détaillés

```bash
# Activer les logs Flask
export FLASK_ENV=development  # Linux/Mac
set FLASK_ENV=development     # Windows

python app.py
```

### Test des endpoints

```bash
# Test de la page d'accueil
curl http://localhost:5000

# Test des fichiers statiques
curl http://localhost:5000/styles.css
curl http://localhost:5000/script.js
```

### Nettoyage

```bash
# Supprimer les fichiers temporaires
rm -rf backend/database/*
rm -rf backend/segments/*
rm -rf backend/__pycache__
rm -rf backend/venv
```

---

## Obtenir de l'aide

Si le problème persiste :

1. **Consulter les logs**
   - Terminal Flask
   - Console navigateur (F12)

2. **Vérifier la documentation**
   - [README.md](README.md)
   - [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)

3. **Créer une issue**
   - Décrire le problème
   - Copier les logs d'erreur
   - Indiquer la version de Python et du navigateur

4. **Contacter l'équipe**
   - ESP/UCAD — DIC2 Génie Informatique
   - Dr. Moustapha MBAYE

---

**Dernière mise à jour :** 7 avril 2026
