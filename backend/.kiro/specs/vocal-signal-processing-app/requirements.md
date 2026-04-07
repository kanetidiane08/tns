# Document de Requirements

## Introduction

Application web de Traitement Numérique du Signal vocal (TNS) développée en Python 3.x avec Flask.
Le système offre deux interfaces distinctes : `/partie1` pour la numérisation et la segmentation du signal vocal, et `/partie2` pour l'analyse FFT et le filtrage rectangulaire.
Ce projet académique est réalisé en binôme dans le cadre du cours DIC2 (4ème année Génie Informatique, ESP/UCAD, Dr. Moustapha MBAYE, 2025-2026).

---

## Glossaire

- **Application** : L'application web Flask de traitement numérique du signal vocal.
- **Serveur** : Le serveur Flask Python qui traite les requêtes HTTP.
- **Interface_1** : La page web accessible via `/partie1`, dédiée à la numérisation et la segmentation.
- **Interface_2** : La page web accessible via `/partie2`, dédiée à l'analyse FFT et au filtrage.
- **Enregistreur** : Le module JavaScript (`recorder.js`) utilisant la Web Audio API / MediaRecorder pour capturer l'audio depuis le microphone du navigateur.
- **Validateur** : Le composant Flask qui vérifie la conformité des paramètres reçus.
- **Segmenteur** : Le composant Python utilisant `librosa.effects.split()` pour détecter les segments non-silencieux.
- **Analyseur_FFT** : Le composant Python qui calcule la transformée de Fourier rapide via `scipy.fft`.
- **Filtre** : Le composant Python qui applique un masque fréquentiel rectangulaire sur le spectre FFT.
- **Visualiseur** : Le composant Python utilisant `matplotlib` (mode Agg) pour générer les graphiques encodés en base64.
- **Convertisseur** : Le composant Python utilisant `pydub` pour convertir les fichiers audio en WAV mono.
- **Signal_Original** : Le signal audio chargé avant tout traitement.
- **Signal_Filtré** : Le signal audio reconstruit après application du masque fréquentiel et IFFT.
- **Masque_Rectangulaire** : Le filtre fréquentiel H(f) défini uniquement par des valeurs 0 ou 1 (np.zeros / np.ones), sans aucune fenêtre de pondération.
- **Segment** : Une portion du signal vocal correspondant à une plage non-silencieuse détectée.
- **fs** : La fréquence d'échantillonnage, exprimée en Hz. Valeurs valides : 16000, 22050, 44100.
- **bits** : La résolution de codage du signal numérique. Valeurs valides : 16, 32.

---

## Requirements

### Requirement 1 : Navigation et accueil

**User Story :** En tant qu'utilisateur, je veux accéder à une page d'accueil claire, afin de naviguer facilement vers les deux parties de l'application.

#### Critères d'acceptation

1. THE Application SHALL exposer une route `GET /` retournant la page d'accueil `index.html`.
2. THE Application SHALL exposer une route `GET /partie1` retournant l'interface de numérisation et segmentation.
3. THE Application SHALL exposer une route `GET /partie2` retournant l'interface d'analyse FFT et de filtrage.
4. THE Application SHALL créer automatiquement les dossiers `database/` et `segments/` au démarrage via `os.makedirs(..., exist_ok=True)`.

---

### Requirement 2 : Configuration des paramètres de numérisation

**User Story :** En tant qu'utilisateur, je veux configurer les paramètres de numérisation avant tout enregistrement, afin de contrôler la qualité du signal capturé.

#### Critères d'acceptation

1. THE Interface_1 SHALL présenter une liste déroulante (`select`) permettant de choisir la fréquence d'échantillonnage parmi les valeurs : 16 kHz, 22,05 kHz, 44,1 kHz.
2. THE Interface_1 SHALL présenter des boutons radio permettant de choisir le codage parmi : 16 bits, 32 bits.
3. THE Interface_1 SHALL afficher le format de sortie WAV comme valeur fixe non modifiable par l'utilisateur.
4. THE Interface_1 SHALL présenter un champ numérique permettant à l'utilisateur de saisir la durée d'enregistrement en secondes.
5. IF l'utilisateur soumet une fréquence d'échantillonnage absente de la liste [16000, 22050, 44100], THEN THE Validateur SHALL rejeter la requête et retourner un message d'erreur visible dans l'interface.
6. IF l'utilisateur soumet une valeur de codage absente de la liste [16, 32], THEN THE Validateur SHALL rejeter la requête et retourner un message d'erreur visible dans l'interface.

---

### Requirement 3 : Enregistrement vocal depuis le navigateur

**User Story :** En tant qu'utilisateur, je veux enregistrer ma voix directement depuis le navigateur, afin de capturer un signal vocal sans logiciel externe.

#### Critères d'acceptation

1. THE Enregistreur SHALL capturer l'audio depuis le microphone de l'utilisateur via la Web Audio API (`MediaRecorder`) dans le fichier `static/js/recorder.js`.
2. WHEN l'enregistrement est terminé, THE Enregistreur SHALL envoyer le fichier audio au Serveur via une requête `POST /save_audio` encodée en `FormData`.
3. WHEN le Serveur reçoit une requête `POST /save_audio`, THE Validateur SHALL vérifier que les paramètres `fs` et `bits` sont strictement présents et valides avant toute sauvegarde.
4. WHEN les paramètres sont valides, THE Serveur SHALL sauvegarder le fichier audio au format WAV dans le chemin `database/locuteur_XX/session_XX/enreg_NNN_XXkHz_XXb.wav`.
5. THE Serveur SHALL encoder les paramètres `fs` et `bits` dans le nom du fichier selon le format `enreg_NNN_XXkHz_XXb.wav` (ex : `enreg_001_44kHz_32b.wav`).
6. THE Serveur SHALL créer automatiquement les sous-dossiers nécessaires via `os.makedirs(..., exist_ok=True)`.
7. IF une erreur survient lors de la sauvegarde, THEN THE Serveur SHALL retourner une réponse JSON avec un champ `error` décrivant l'erreur.

---

### Requirement 4 : Segmentation automatique par silence

**User Story :** En tant qu'utilisateur, je veux segmenter automatiquement un enregistrement vocal en retirant les silences, afin d'isoler les portions significatives du signal.

#### Critères d'acceptation

1. THE Interface_1 SHALL présenter un champ numérique pour saisir le seuil d'amplitude de détection du silence (en dB).
2. THE Interface_1 SHALL présenter un champ numérique pour saisir la durée minimale de silence en millisecondes.
3. WHEN l'utilisateur soumet une requête `POST /segmenter`, THE Segmenteur SHALL utiliser `librosa.effects.split()` avec les paramètres fournis pour détecter les intervalles non-silencieux.
4. WHEN la segmentation est terminée, THE Segmenteur SHALL sauvegarder chaque segment au format WAV dans le dossier `segments/` avec le nommage `segment_001.wav`, `segment_002.wav`, etc.
5. WHEN la segmentation est terminée, THE Serveur SHALL retourner une réponse JSON contenant la liste des segments avec leurs métadonnées (nom, durée, chemin).
6. THE Interface_1 SHALL afficher la liste des segments dans un tableau HTML avec un lecteur audio HTML5 inline et un lien de téléchargement pour chaque segment.
7. IF aucun segment non-silencieux n'est détecté, THEN THE Serveur SHALL retourner une réponse JSON avec un message informatif indiquant qu'aucun segment n'a été trouvé.

---

### Requirement 5 : Chargement et conversion de fichier audio

**User Story :** En tant qu'utilisateur, je veux charger un fichier audio dans différents formats, afin de l'analyser sans contrainte de format source.

#### Critères d'acceptation

1. THE Interface_2 SHALL présenter un champ de téléversement (`input type="file"`) acceptant les formats WAV, MP3 et OGG.
2. WHEN un fichier audio non-WAV est reçu par le Serveur, THE Convertisseur SHALL convertir automatiquement le fichier en WAV via `pydub`.
3. WHEN le fichier audio chargé est stéréo, THE Convertisseur SHALL extraire le canal gauche via `signal = signal[:, 0]` pour obtenir un signal mono.
4. IF le fichier fourni n'est pas un format audio reconnu, THEN THE Serveur SHALL retourner une réponse JSON avec un champ `error` décrivant le format non supporté.

---

### Requirement 6 : Affichage du signal temporel et du spectre FFT

**User Story :** En tant qu'utilisateur, je veux visualiser le signal temporel et son spectre fréquentiel, afin d'analyser les caractéristiques du signal vocal chargé.

#### Critères d'acceptation

1. WHEN l'utilisateur soumet une requête `POST /analyser_fft`, THE Analyseur_FFT SHALL calculer la transformée de Fourier rapide du signal via `scipy.fft`.
2. THE Visualiseur SHALL générer un graphique du signal temporel avec l'amplitude `x(t)` en ordonnée et le temps en secondes en abscisse.
3. THE Visualiseur SHALL générer un graphique du spectre FFT avec l'amplitude `|X(f)|` en ordonnée et la fréquence en Hz en abscisse, en affichant uniquement les fréquences positives.
4. THE Visualiseur SHALL utiliser `matplotlib.use('Agg')` déclaré en tout début de fichier avant tout import de `pyplot`, afin d'éviter tout conflit avec le serveur Flask.
5. THE Visualiseur SHALL encoder chaque graphique en PNG base64 et les retourner dans une réponse JSON, sans écriture de fichier sur le disque.
6. THE Interface_2 SHALL afficher les graphiques reçus en base64 dans des balises `<img>` sans rechargement de page.

---

### Requirement 7 : Filtrage rectangulaire par masque fréquentiel

**User Story :** En tant qu'utilisateur, je veux appliquer un filtre passe-bande ou coupe-bande sur le signal vocal, afin d'isoler ou supprimer une plage de fréquences spécifique.

#### Critères d'acceptation

1. THE Interface_2 SHALL présenter deux champs numériques pour saisir `fmin` et `fmax` en Hz.
2. THE Interface_2 SHALL présenter un sélecteur permettant de choisir le type de filtre : passe-bande ou coupe-bande.
3. WHEN l'utilisateur soumet une requête `POST /filtrer`, THE Filtre SHALL construire un masque rectangulaire `H(f)` tel que `H(f) = 1` si `fmin <= |f| <= fmax`, sinon `H(f) = 0`, en utilisant exclusivement `np.zeros` et `np.ones`.
4. WHEN le type de filtre est coupe-bande, THE Filtre SHALL calculer `H_barre(f) = 1 - H(f)`.
5. THE Filtre SHALL appliquer le pipeline suivant dans l'ordre : `Signal x(t) → FFT → X(f) × H(f) → IFFT → Signal filtré x'(t)`.
6. THE Filtre SHALL appliquer `np.real(ifft(...))` pour extraire la partie réelle du signal reconstruit après IFFT.
7. THE Filtre SHALL convertir le Signal_Filtré en entiers 16 bits via `signal.astype(np.int16)` avant toute écriture ou transmission.
8. IF `fmin` est supérieur ou égal à `fmax`, THEN THE Validateur SHALL retourner une réponse JSON avec un message d'erreur indiquant que `fmin` doit être strictement inférieur à `fmax`.
9. IF `fmin` ou `fmax` est négatif, THEN THE Validateur SHALL retourner une réponse JSON avec un message d'erreur indiquant que les fréquences doivent être positives.
10. THE Application SHALL interdire l'utilisation de tout filtre Butterworth, Hanning, Hamming ou de toute fonction `scipy.signal.*` dans le pipeline de filtrage.

---

### Requirement 8 : Restitution et téléchargement du signal filtré

**User Story :** En tant qu'utilisateur, je veux visualiser, écouter et télécharger le signal filtré, afin de comparer le résultat avec le signal original et de réutiliser le fichier traité.

#### Critères d'acceptation

1. WHEN le filtrage est terminé, THE Visualiseur SHALL générer 4 graphiques côte à côte : signal original, FFT originale, signal filtré, FFT filtrée.
2. THE Interface_2 SHALL afficher les 4 graphiques dans la même page sans rechargement.
3. THE Interface_2 SHALL présenter un lecteur audio HTML5 permettant d'écouter le Signal_Filtré directement dans le navigateur.
4. THE Interface_2 SHALL présenter un lien de téléchargement du fichier WAV filtré.
5. THE Application SHALL exposer une route `GET /download/<filename>` permettant le téléchargement de tout fichier audio généré par le système.

---

### Requirement 9 : Qualité du code et structure du projet

**User Story :** En tant que développeur, je veux que le code respecte les standards académiques et professionnels, afin de garantir la lisibilité, la maintenabilité et la conformité aux exigences du cours.

#### Critères d'acceptation

1. THE Application SHALL organiser les fichiers selon la structure : `app.py`, `requirements.txt`, `README.md`, `templates/` (index.html, partie1.html, partie2.html), `static/css/style.css`, `static/js/recorder.js`.
2. THE Application SHALL inclure une docstring sur chaque fonction Python décrivant les paramètres, le retour et le comportement.
3. THE Application SHALL lister dans `requirements.txt` les dépendances suivantes : `flask`, `numpy`, `scipy`, `librosa`, `sounddevice`, `matplotlib`, `pydub`.
4. THE Application SHALL présenter une interface utilisateur avec un design moderne et professionnel via `static/css/style.css`.
