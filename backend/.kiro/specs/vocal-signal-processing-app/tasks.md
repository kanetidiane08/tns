# Plan d'implémentation : vocal-signal-processing-app

## Vue d'ensemble

Implémentation d'une application web Flask de Traitement Numérique du Signal (TNS) vocal en Python 3.x.
Le plan suit une progression incrémentale : structure → validation → DSP → visualisation → routes → frontend → tests.

**Contraintes absolues (rappel) :**
- `matplotlib.use('Agg')` doit être la toute première ligne de `app.py`, avant tout import de `pyplot`
- Le filtrage utilise UNIQUEMENT un masque rectangulaire `np.zeros` / `np.ones` (aucun filtre scipy.signal)
- `np.real(ifft(...))` est obligatoire pour extraire la partie réelle après IFFT
- `signal.astype(np.int16)` est obligatoire avant toute écriture ou transmission WAV
- `signal = signal[:, 0]` pour convertir stéréo → mono
- Chaque fonction Python doit avoir une docstring complète (paramètres, retour, comportement)

---

## Tâches

- [x] 1. Mettre en place la structure du projet et les fichiers de configuration
  - Créer l'arborescence : `templates/`, `static/css/`, `static/js/`, `tests/`
  - Créer `requirements.txt` avec : `flask`, `numpy`, `scipy`, `librosa`, `sounddevice`, `matplotlib`, `pydub`, `pytest`, `pytest-flask`, `hypothesis`
  - Créer le squelette `app.py` : `matplotlib.use('Agg')` en première ligne, imports, `Flask(__name__)`, `os.makedirs('database', exist_ok=True)`, `os.makedirs('segments', exist_ok=True)`, bloc `if __name__ == '__main__'`
  - _Requirements: 1.4, 9.1, 9.3_

- [x] 2. Implémenter les fonctions de validation
  - [x] 2.1 Implémenter `valider_parametres(fs, bits)` dans `app.py`
    - Vérifier `fs ∈ {16000, 22050, 44100}` et `bits ∈ {16, 32}`
    - Retourner `(True, "")` si valide, `(False, message_erreur)` sinon
    - Ajouter la docstring complète
    - _Requirements: 2.5, 2.6, 3.3_

  - [x] 2.2 Implémenter `valider_frequences(fmin, fmax)` dans `app.py`
    - Vérifier `fmin >= 0`, `fmax >= 0`, `fmin < fmax`
    - Retourner `(True, "")` si valide, `(False, message_erreur)` sinon
    - Ajouter la docstring complète
    - _Requirements: 7.8, 7.9_

  - [ ]* 2.3 Écrire les tests unitaires pour les fonctions de validation
    - Créer `tests/test_dsp.py`
    - Tester `valider_parametres` avec des valeurs valides et invalides
    - Tester `valider_frequences` avec `fmin >= fmax`, valeurs négatives, cas valides
    - _Requirements: 2.5, 2.6, 7.8, 7.9_

  - [ ]* 2.4 Écrire le test PBT pour la Propriété 1 (validation paramètres numérisation)
    - Créer `tests/test_pbt_validation.py`
    - **Propriété 1 : Validation des paramètres de numérisation**
    - Stratégie : `st.integers()` hors de `{16000, 22050, 44100}` pour `fs`, `st.integers()` hors de `{16, 32}` pour `bits`
    - `@settings(max_examples=100)`
    - **Valide : Requirements 2.5, 2.6, 3.3**

  - [ ]* 2.5 Écrire le test PBT pour la Propriété 11 (validation fréquences masque)
    - Dans `tests/test_pbt_validation.py`
    - **Propriété 11 : Validation des fréquences du masque**
    - Stratégie : `st.floats()` avec `fmin >= fmax` ou valeurs négatives
    - `@settings(max_examples=100)`
    - **Valide : Requirements 7.8, 7.9**

- [x] 3. Implémenter les fonctions DSP
  - [x] 3.1 Implémenter `convertir_en_mono_wav(file_storage)` dans `app.py`
    - Charger le fichier audio (WAV/MP3/OGG) via `librosa.load` ou `pydub`
    - Si stéréo (`ndim == 2`) : extraire le canal gauche via `signal = signal[:, 0]`
    - Retourner `(signal_mono, sample_rate)`
    - Ajouter la docstring complète
    - _Requirements: 5.2, 5.3_

  - [x] 3.2 Implémenter `construire_masque(n, fs, fmin, fmax, type_filtre)` dans `app.py`
    - Utiliser exclusivement `np.zeros` et `np.ones`
    - Passe-bande : `H(f) = 1` si `fmin <= |f| <= fmax`, sinon `0`
    - Coupe-bande : `H(f) = 1 - H_passe_bande(f)`
    - Ajouter la docstring complète
    - _Requirements: 7.3, 7.4, 7.10_

  - [x] 3.3 Implémenter `appliquer_filtrage(signal, fs, fmin, fmax, type_filtre)` dans `app.py`
    - Pipeline strict : `FFT → X(f) × H(f) → IFFT → np.real() → astype(np.int16)`
    - Utiliser `scipy.fft.fft` et `scipy.fft.ifft`
    - Appliquer `np.real(ifft(...))` obligatoirement
    - Convertir via `signal.astype(np.int16)` avant retour
    - Ajouter la docstring complète
    - _Requirements: 7.5, 7.6, 7.7, 7.10_

  - [ ]* 3.4 Écrire les tests unitaires pour les fonctions DSP
    - Dans `tests/test_dsp.py`
    - Tester `convertir_en_mono_wav` avec un signal stéréo synthétique → vérifier `ndim == 1`
    - Tester `construire_masque` : longueur, valeurs binaires, complémentarité
    - Tester `appliquer_filtrage` : dtype `np.int16`, longueur conservée
    - _Requirements: 5.3, 7.3, 7.4, 7.7_

  - [ ]* 3.5 Écrire le test PBT pour la Propriété 5 (conversion stéréo → mono)
    - Dans `tests/test_pbt_dsp.py`
    - **Propriété 5 : Conversion stéréo vers mono**
    - Stratégie : `st.arrays(dtype=np.int16, shape=st.tuples(st.integers(100, 10000), st.just(2)))`
    - `@settings(max_examples=100)`
    - **Valide : Requirements 5.3**

  - [ ]* 3.6 Écrire le test PBT pour la Propriété 7 (masque rectangulaire binaire)
    - Dans `tests/test_pbt_dsp.py`
    - **Propriété 7 : Masque rectangulaire strictement binaire**
    - Stratégie : `st.integers(100, 10000)` × `st.sampled_from([16000, 22050, 44100])` × fréquences valides × type filtre
    - `@settings(max_examples=100)`
    - **Valide : Requirements 7.3**

  - [ ]* 3.7 Écrire le test PBT pour la Propriété 8 (complémentarité passe-bande / coupe-bande)
    - Dans `tests/test_pbt_dsp.py`
    - **Propriété 8 : Complémentarité passe-bande / coupe-bande**
    - Vérifier `H_passe(f) + H_coupe(f) == np.ones(n)` pour tout `(n, fs, fmin, fmax)` valide
    - `@settings(max_examples=100)`
    - **Valide : Requirements 7.4**

  - [ ]* 3.8 Écrire le test PBT pour la Propriété 9 (pipeline identité)
    - Dans `tests/test_pbt_dsp.py`
    - **Propriété 9 : Pipeline identité (masque passe-tout)**
    - Appliquer `appliquer_filtrage` avec `fmin=0, fmax=fs/2, type="passe_bande"` et vérifier équivalence avec signal original converti en `np.int16`
    - `@settings(max_examples=100)`
    - **Valide : Requirements 7.5**

  - [ ]* 3.9 Écrire le test PBT pour la Propriété 10 (signal filtré en int16)
    - Dans `tests/test_pbt_dsp.py`
    - **Propriété 10 : Signal filtré en int16**
    - Vérifier `dtype == np.int16` pour tout signal valide passé à `appliquer_filtrage`
    - `@settings(max_examples=100)`
    - **Valide : Requirements 7.7**

- [ ] 4. Checkpoint — Vérifier les fonctions DSP et de validation
  - Vérifier que tous les tests unitaires et PBT des tâches 2 et 3 passent, demander à l'utilisateur si des questions se posent.

- [x] 5. Implémenter les fonctions du Visualiseur
  - [x] 5.1 Implémenter `generer_graphique_signal(signal, fs, titre)` dans `app.py`
    - Générer un graphique temporel `x(t)` avec `matplotlib` (mode Agg déjà activé)
    - Encoder en PNG base64 via `io.BytesIO` sans écriture disque
    - Retourner la chaîne base64
    - Ajouter la docstring complète
    - _Requirements: 6.2, 6.4, 6.5_

  - [x] 5.2 Implémenter `generer_graphique_fft(signal, fs, titre)` dans `app.py`
    - Calculer `scipy.fft.fft(signal)` et afficher uniquement les fréquences positives (0 à fs/2)
    - Encoder en PNG base64 via `io.BytesIO` sans écriture disque
    - Retourner la chaîne base64
    - Ajouter la docstring complète
    - _Requirements: 6.3, 6.4, 6.5_

  - [ ]* 5.3 Écrire les tests unitaires pour le Visualiseur
    - Créer `tests/test_visualiseur.py`
    - Vérifier que les fonctions retournent une chaîne non vide
    - Vérifier que le contenu décodé commence par les magic bytes PNG (`\x89PNG`)
    - _Requirements: 6.2, 6.3, 6.5_

  - [ ]* 5.4 Écrire le test PBT pour la Propriété 6 (graphiques base64 valides)
    - Créer `tests/test_pbt_visualiseur.py`
    - **Propriété 6 : Génération de graphiques base64 valides**
    - Stratégie : signaux numpy aléatoires + `st.sampled_from([16000, 22050, 44100])`
    - Vérifier magic bytes PNG sur le contenu décodé
    - `@settings(max_examples=100)`
    - **Valide : Requirements 6.2, 6.3, 6.5**

- [x] 6. Implémenter les routes Flask
  - [x] 6.1 Implémenter les routes GET (`/`, `/partie1`, `/partie2`) dans `app.py`
    - Retourner les templates correspondants via `render_template`
    - Ajouter la docstring sur chaque fonction de route
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 6.2 Implémenter la route `POST /save_audio` dans `app.py`
    - Extraire `audio_data`, `fs`, `bits`, `locuteur`, `session` depuis `request.files` / `request.form`
    - Appeler `valider_parametres(fs, bits)` ; retourner JSON `{error}` HTTP 400 si invalide
    - Sauvegarder le WAV dans `database/locuteur_XX/session_XX/enreg_NNN_XXkHz_XXb.wav`
    - Retourner JSON `{success, filename, path}`
    - Gérer les erreurs avec `try/except` → JSON `{error}` HTTP 500
    - Ajouter la docstring complète
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 6.3 Implémenter la route `POST /segmenter` dans `app.py`
    - Extraire `filename`, `top_db`, `min_silence_ms` depuis `request.form`
    - Appeler `librosa.effects.split()` avec les paramètres fournis
    - Sauvegarder chaque segment dans `segments/segment_NNN.wav`
    - Retourner JSON `{segments: [{nom, duree_s, chemin}]}`
    - Si aucun segment : retourner `{segments: [], message: "Aucun segment non-silencieux détecté"}`
    - Ajouter la docstring complète
    - _Requirements: 4.3, 4.4, 4.5, 4.7_

  - [x] 6.4 Implémenter la route `POST /analyser_fft` dans `app.py`
    - Extraire `audio_file` depuis `request.files`
    - Appeler `convertir_en_mono_wav`, puis `generer_graphique_signal` et `generer_graphique_fft`
    - Retourner JSON `{signal_plot, fft_plot}`
    - Gérer format non reconnu → HTTP 415 ; fichier corrompu → HTTP 400
    - Ajouter la docstring complète
    - _Requirements: 6.1, 6.2, 6.3, 5.4_

  - [x] 6.5 Implémenter la route `POST /filtrer` dans `app.py`
    - Extraire `audio_file`, `fmin`, `fmax`, `type_filtre` depuis `request.files` / `request.form`
    - Appeler `valider_frequences(fmin, fmax)` ; retourner JSON `{error}` HTTP 400 si invalide
    - Appeler `convertir_en_mono_wav`, puis `appliquer_filtrage`
    - Générer les 4 graphiques via `generer_graphique_signal` et `generer_graphique_fft`
    - Sauvegarder le WAV filtré dans `database/filtered_<timestamp>.wav`
    - Retourner JSON `{original_signal_plot, original_fft_plot, filtered_signal_plot, filtered_fft_plot, download_url}`
    - Ajouter la docstring complète
    - _Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 7.7, 7.8, 7.9, 8.1, 8.4_

  - [x] 6.6 Implémenter la route `GET /download/<filename>` dans `app.py`
    - Utiliser `werkzeug.utils.secure_filename` pour valider le nom de fichier
    - Chercher le fichier dans `database/` puis `segments/`
    - Retourner le fichier en pièce jointe via `send_file`
    - Si introuvable : retourner JSON `{error}` HTTP 404
    - Ajouter la docstring complète
    - _Requirements: 8.5_

  - [ ]* 6.7 Écrire les tests unitaires pour les routes Flask
    - Créer `tests/test_routes.py` avec le client de test `pytest-flask`
    - Tester `GET /`, `GET /partie1`, `GET /partie2` → HTTP 200
    - Tester `POST /save_audio` avec `fs=99999` → HTTP 400 avec champ `error`
    - Tester `POST /filtrer` avec `fmin=500, fmax=200` → HTTP 400
    - Tester `GET /download/fichier_inexistant.wav` → HTTP 404
    - _Requirements: 1.1, 1.2, 1.3, 2.5, 7.8, 8.5_

  - [ ]* 6.8 Écrire le test PBT pour la Propriété 3 (réponse d'erreur JSON structurée)
    - Dans `tests/test_pbt_validation.py`
    - **Propriété 3 : Réponse d'erreur JSON structurée**
    - Stratégie : `st.binary()` (données aléatoires non-audio) envoyées aux routes POST
    - Vérifier que la réponse contient toujours un champ `error` non vide
    - `@settings(max_examples=100)`
    - **Valide : Requirements 3.7, 5.4**

  - [ ]* 6.9 Écrire le test PBT pour la Propriété 2 (sauvegarde avec nommage correct)
    - Dans `tests/test_pbt_routes.py`
    - **Propriété 2 : Sauvegarde avec nommage correct**
    - Stratégie : `st.sampled_from([16000, 22050, 44100])` × `st.sampled_from([16, 32])`
    - Vérifier que le nom de fichier retourné correspond au format `enreg_NNN_XXkHz_XXb.wav`
    - `@settings(max_examples=100)`
    - **Valide : Requirements 3.4, 3.5**

  - [ ]* 6.10 Écrire le test PBT pour la Propriété 4 (segmentation métadonnées complètes)
    - Dans `tests/test_pbt_routes.py`
    - **Propriété 4 : Segmentation retourne des métadonnées complètes**
    - Stratégie : signaux audio synthétiques générés par numpy
    - Vérifier que chaque segment contient `nom`, `duree_s > 0`, `chemin` pointant vers un fichier existant
    - `@settings(max_examples=100)`
    - **Valide : Requirements 4.3, 4.4, 4.5**

  - [ ]* 6.11 Écrire le test PBT pour la Propriété 12 (réponse complète du filtrage)
    - Dans `tests/test_pbt_routes.py`
    - **Propriété 12 : Réponse complète du filtrage**
    - Stratégie : signaux audio synthétiques + paramètres de filtrage valides
    - Vérifier la présence des 4 clés de graphiques et de `download_url` non vide
    - `@settings(max_examples=100)`
    - **Valide : Requirements 8.1, 8.4**

- [ ] 7. Checkpoint — Vérifier toutes les routes et les tests associés
  - Vérifier que tous les tests unitaires et PBT des tâches 2 à 6 passent, demander à l'utilisateur si des questions se posent.

- [x] 8. Créer les templates HTML
  - [x] 8.1 Créer `templates/index.html`
    - Page d'accueil avec liens vers `/partie1` et `/partie2`
    - Structure HTML5 sémantique, lien vers `static/css/style.css`
    - _Requirements: 1.1_

  - [x] 8.2 Créer `templates/partie1.html`
    - Formulaire de configuration : `select` pour `fs` (16kHz, 22.05kHz, 44.1kHz), boutons radio pour `bits` (16/32), champ WAV fixe non modifiable, champ durée
    - Section enregistrement : boutons Démarrer / Arrêter, zone de statut
    - Section segmentation : champs `top_db` et `min_silence_ms`, bouton Segmenter
    - Tableau d'affichage des segments avec lecteur audio HTML5 inline et lien de téléchargement
    - Lien vers `static/js/recorder.js`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 4.1, 4.2, 4.6_

  - [x] 8.3 Créer `templates/partie2.html`
    - Champ de téléversement acceptant WAV, MP3, OGG
    - Bouton Analyser FFT → affichage des 2 graphiques base64 dans des `<img>` sans rechargement
    - Champs `fmin`, `fmax`, sélecteur type filtre (passe-bande / coupe-bande), bouton Filtrer
    - Zone d'affichage des 4 graphiques base64
    - Lecteur audio HTML5 pour le signal filtré
    - Lien de téléchargement du WAV filtré
    - _Requirements: 5.1, 6.6, 7.1, 7.2, 8.2, 8.3, 8.4_

- [x] 9. Créer le CSS et le JavaScript
  - [x] 9.1 Créer `static/css/style.css`
    - Design moderne et professionnel : palette de couleurs cohérente, typographie lisible
    - Mise en page responsive pour les formulaires et les grilles de graphiques
    - Styles pour les tableaux de segments, les lecteurs audio et les boutons
    - _Requirements: 9.4_

  - [x] 9.2 Créer `static/js/recorder.js`
    - Implémenter `startRecording(fs, bits, duree)` : demander permission microphone, créer `MediaRecorder`, démarrer la capture
    - Implémenter `stopRecording()` : arrêter la capture, déclencher l'envoi
    - Implémenter `sendAudio(blob, fs, bits)` : construire `FormData` avec `audio_data`, `fs`, `bits`, `locuteur`, `session` et effectuer `fetch POST /save_audio`
    - Gérer les erreurs de permission microphone et les réponses d'erreur du serveur
    - _Requirements: 3.1, 3.2_

- [x] 10. Créer le README.md
  - Rédiger les instructions d'installation et de lancement pour Windows / VSCode
  - Inclure : création d'environnement virtuel (`python -m venv`), installation des dépendances (`pip install -r requirements.txt`), lancement (`python app.py`), accès via `http://localhost:5000`
  - Mentionner les prérequis : Python 3.x, `ffmpeg` pour pydub
  - _Requirements: 9.1_

- [ ] 11. Checkpoint final — Vérifier l'intégration complète
  - Vérifier que tous les tests passent (`pytest tests/`), que les templates se chargent correctement et que les routes répondent comme attendu. Demander à l'utilisateur si des questions se posent.

---

## Notes

- Les tâches marquées `*` sont optionnelles et peuvent être ignorées pour un MVP rapide
- Chaque tâche référence les requirements spécifiques pour la traçabilité
- Les tests PBT utilisent `@settings(max_examples=100)` et le commentaire de traçabilité `# Feature: vocal-signal-processing-app, Property N: ...`
- Les checkpoints garantissent une validation incrémentale à chaque étape clé
