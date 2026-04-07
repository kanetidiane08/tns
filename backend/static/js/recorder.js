/**
 * recorder.js — Module d'enregistrement audio via Web Audio API / MediaRecorder
 * Exigences couvertes : 3.1, 3.2, 9.4
 */

'use strict';

// ── Variables globales du module ──────────────────────────────
let mediaRecorder  = null;
let audioChunks    = [];
let recordingTimer = null;

// ── Références DOM (initialisées au chargement) ───────────────
let btnStart     = null;
let btnStop      = null;
let statusEnreg  = null;
let errorEnreg   = null;
let recordingIndicator = null;
let progressBar = null;
let progressBarInner = null;

document.addEventListener('DOMContentLoaded', () => {
  btnStart    = document.getElementById('btnStart');
  btnStop     = document.getElementById('btnStop');
  statusEnreg = document.getElementById('statusEnreg');
  errorEnreg  = document.getElementById('errorEnreg');
  recordingIndicator = document.getElementById('recordingIndicator');
  progressBar = document.getElementById('progressBar');
  progressBarInner = document.getElementById('progressBarInner');
});

// ── Helpers DOM ───────────────────────────────────────────────

/**
 * Affiche un message de statut (succès / info).
 * @param {string} msg - Message à afficher.
 */
function setStatus(msg) {
  if (statusEnreg) statusEnreg.textContent = msg;
}

/**
 * Affiche un message d'erreur.
 * @param {string} msg - Message d'erreur à afficher.
 */
function setError(msg) {
  if (errorEnreg) errorEnreg.textContent = msg;
}

/**
 * Efface les zones de statut et d'erreur.
 */
function clearMessages() {
  setStatus('');
  setError('');
}

/**
 * Active ou désactive les boutons Démarrer / Arrêter.
 * @param {boolean} recording - true si un enregistrement est en cours.
 */
function setButtonState(recording) {
  if (btnStart) btnStart.disabled = recording;
  if (btnStop)  btnStop.disabled  = !recording;
  if (recordingIndicator) {
    if (recording) {
      recordingIndicator.classList.remove('d-none');
    } else {
      recordingIndicator.classList.add('d-none');
    }
  }
  if (progressBar) {
    if (recording) {
      progressBar.classList.remove('d-none');
    } else {
      progressBar.classList.add('d-none');
    }
  }
}

// ── Compte à rebours ──────────────────────────────────────────

/**
 * Démarre un compte à rebours affiché dans la zone de statut.
 * @param {number} duree - Durée totale en secondes.
 * @returns {number} L'identifiant de l'intervalle (pour annulation).
 */
function startCountdown(duree) {
  let remaining = duree;
  setStatus(`Enregistrement en cours… ${remaining}s`);

  const interval = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      setStatus(`Enregistrement en cours… ${remaining}s`);
      if (progressBarInner) {
        const percent = ((duree - remaining) / duree) * 100;
        progressBarInner.style.width = percent + '%';
      }
    } else {
      if (progressBarInner) progressBarInner.style.width = '100%';
      clearInterval(interval);
    }
  }, 1000);

  return interval;
}

// ── API publique ──────────────────────────────────────────────

/**
 * Démarre l'enregistrement audio depuis le microphone.
 *
 * @param {number} fs       - Fréquence d'échantillonnage (16000 | 22050 | 44100).
 * @param {number} bits     - Résolution de codage (16 | 32).
 * @param {number} duree    - Durée d'enregistrement en secondes.
 * @param {string} locuteur - Identifiant du locuteur (ex : "01").
 * @param {string} session  - Identifiant de session (ex : "01").
 */
async function startRecording(fs, bits, duree, locuteur, session) {
  clearMessages();

  // Vérification de la disponibilité de l'API
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setError('Votre navigateur ne supporte pas l\'accès au microphone.');
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      setError('Permission microphone refusée. Veuillez autoriser l\'accès au microphone dans les paramètres du navigateur.');
    } else if (err.name === 'NotFoundError') {
      setError('Aucun microphone détecté. Vérifiez que votre microphone est connecté.');
    } else {
      setError(`Erreur d'accès au microphone : ${err.message}`);
    }
    return;
  }

  // Réinitialisation des chunks
  audioChunks = [];

  // Création du MediaRecorder
  mediaRecorder = new MediaRecorder(stream);

  mediaRecorder.addEventListener('dataavailable', (event) => {
    if (event.data && event.data.size > 0) {
      audioChunks.push(event.data);
    }
  });

  mediaRecorder.addEventListener('stop', () => {
    // Arrêt des pistes du flux pour libérer le microphone
    stream.getTracks().forEach(track => track.stop());

    const blob = new Blob(audioChunks, { type: 'audio/webm' });
    sendAudio(blob, fs, bits, locuteur, session);
  });

  // Démarrage de l'enregistrement
  mediaRecorder.start();
  setButtonState(true);

  // Compte à rebours + arrêt automatique
  const countdownInterval = startCountdown(duree);

  recordingTimer = setTimeout(() => {
    clearInterval(countdownInterval);
    stopRecording();
  }, duree * 1000);
}

/**
 * Arrête l'enregistrement en cours.
 * Annule le timer automatique et réactive les boutons.
 */
function stopRecording() {
  if (recordingTimer) {
    clearTimeout(recordingTimer);
    recordingTimer = null;
  }

  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }

  setButtonState(false);
  setStatus('Enregistrement terminé. Envoi en cours…');
}

/**
 * Envoie le blob audio au serveur Flask via POST /save_audio.
 *
 * @param {Blob}   blob     - Blob audio capturé par MediaRecorder.
 * @param {number} fs       - Fréquence d'échantillonnage.
 * @param {number} bits     - Résolution de codage.
 * @param {string} locuteur - Identifiant du locuteur.
 * @param {string} session  - Identifiant de session.
 */
async function sendAudio(blob, fs, bits, locuteur, session) {
  const formData = new FormData();
  formData.append('audio_data', blob, 'enregistrement.webm');
  formData.append('fs',         String(fs));
  formData.append('bits',       String(bits));
  formData.append('locuteur',   String(locuteur));
  formData.append('session',    String(session));

  try {
    const response = await fetch('/save_audio', {
      method: 'POST',
      body:   formData,
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      setError(`Erreur serveur : ${data.error || response.statusText}`);
      setStatus('');
    } else {
      setStatus(`Fichier sauvegardé : ${data.filename}`);
      setError('');
    }
  } catch (err) {
    setError(`Erreur réseau : ${err.message}`);
    setStatus('');
  }
}
