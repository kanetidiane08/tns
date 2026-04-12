# Signal Processor - Projet TNS

Ce projet est une application web permettant d'enregistrer, d'analyser et de filtrer des signaux audio en temps réel. Il a été développé dans le cadre du cours de Traitement Numérique du Signal (TNS).

## Fonctionnalités
- Enregistrement audio via le micro avec choix de la fréquence d'échantillonnage.
- Segmentation automatique des sons pour séparer les mots ou les phrases.
- Analyse spectrale (FFT) pour visualiser le contenu fréquentiel des signaux.
- Filtrage numérique (Passe-bande et Coupe-bande) utilisant des masques rectangulaires.

## Installation
1. Installer les dépendances Python :
   ```bash
   pip install -r backend/requirements.txt
   ```
2. Installer FFMPEG (nécessaire pour la manipulation des fichiers MP3/OGG).
3. Lancer le serveur :
   ```bash
   python backend/app.py
   ```
4. Ouvrir le navigateur sur `http://localhost:5000`.

## Structure du projet
- `backend/` : Serveur Flask et logique de traitement du signal (FFT, filtrage).
- `frontend/` : Interface utilisateur (HTML/CSS/JS).
- `backend/database/` : Stockage des enregistrements bruts.
- `backend/segments/` : Stockage des segments extraits.

## Technologies utilisées
- **Backend** : Flask, NumPy, SciPy, Matplotlib, Pydub.
- **Frontend** : HTML5, CSS3, JavaScript (Web Audio API).

Développé par l'équipe DIC2 - ESP/UCAD.
