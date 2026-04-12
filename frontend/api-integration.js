'use strict';

// --- Adresse du serveur ---
const API_BASE = window.location.origin;

// Variables pour l'enregistrement
let recorder = null;
let chunks = [];
let params = null;

// --- Démarrer l'enregistrement ---
function startRecordingIntegrated(stream, fs, bits, duration) {
    params = { fs, bits, duration };
    chunks = [];
    recorder = new MediaRecorder(stream);

    recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        await uploadAudio(audioBlob);
    };

    recorder.start();

    // On arrête tout seul après le temps imparti
    setTimeout(() => {
        if (recorder && recorder.state === 'recording') {
            recorder.stop();
        }
    }, duration * 1000);
}

// Pour arrêter l'enregistrement si on clique sur le bouton
function stopRecordingIntegrated() {
    if (recorder && recorder.state === 'recording') {
        recorder.stop();
    }
}

// Fonction d'envoi du fichier au backend Flask
async function uploadAudio(blob) {
    const btn = document.getElementById('segmentBtn');
    if (btn) btn.textContent = 'Envoi...';

    const formData = new FormData();
    formData.append('audio_data', blob, 'son.webm');
    formData.append('fs', String(params.fs));
    formData.append('bits', String(params.bits));

    try {
        const res = await fetch(`${API_BASE}/save_audio`, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success) {
            window.lastFile = data.filename;
            // On met à jour l'affichage des infos du fichier
            document.getElementById('fileName').textContent = data.filename;
            document.getElementById('savedFileInfo').classList.remove('hidden');
            if (btn) { btn.disabled = false; btn.textContent = 'SEGMENTER'; }
        } else {
            alert('Erreur : ' + data.error);
        }
    } catch (e) {
        console.error('Erreur upload', e);
        alert('Impossible de contacter le serveur.');
    }
}

// --- Segmentation ---
async function segmentAudio() {
    if (!window.lastFile) return alert('Pas de fichier enregistré.');

    const sliders = document.querySelectorAll('.slider');
    const thres = sliders[0] ? parseFloat(sliders[0].value) : 0.3;
    const db = Math.round(thres * 100);

    const fd = new FormData();
    fd.append('filename', window.lastFile);
    fd.append('top_db', db);

    try {
        const res = await fetch(`${API_BASE}/segmenter`, { method: 'POST', body: fd });
        const data = await res.json();

        if (data.segments && data.segments.length > 0) {
            showSegments(data.segments);
        } else {
            alert('Aucun segment trouvé.');
        }
    } catch (e) {
        alert('Erreur segmentation.');
    }
}

// Affiche les segments dans la liste
function showSegments(list) {
    const container = document.getElementById('segmentsList');
    if (!container) return;
    container.innerHTML = '';

    list.forEach((s, i) => {
        const div = document.createElement('div');
        div.className = 'segment-row';
        div.innerHTML = `
            <span>#${i+1}</span>
            <span>${s.duree_s.toFixed(2)}s</span>
            <button onclick="window.playSegment('${s.nom}')">Play</button>
            <button onclick="window.downloadSegment('${s.nom}')">Save</button>
        `;
        container.appendChild(div);
    });
    document.getElementById('segmentsContainer').classList.remove('hidden');
}

window.playSegment = (name) => {
    new Audio(`${API_BASE}/download/${name}`).play();
};

window.downloadSegment = (name) => {
    const link = document.createElement('a');
    link.href = `${API_BASE}/download/${name}`;
    link.download = name;
    link.click();
};

// --- Analyse spectrale ---
let fileToAnalyze = null;

async function analyzeAudio(file) {
    fileToAnalyze = file;
    const fd = new FormData();
    fd.append('audio_file', file);

    try {
        const res = await fetch(`${API_BASE}/analyser_fft`, { method: 'POST', body: fd });
        const data = await res.json();
        
        document.getElementById('originalSignal').src = 'data:image/png;base64,' + data.signal_plot;
        document.getElementById('originalFFT').src = 'data:image/png;base64,' + data.fft_plot;
    } catch (e) {
        alert('Erreur FFT.');
    }
}

// --- Filtrage ---
async function applyFilter() {
    if (!fileToAnalyze) return alert('Choisissez un fichier.');

    const fmin = document.getElementById('fmin').value;
    const fmax = document.getElementById('fmax').value;
    const mode = document.querySelector('input[name="filterType"]:checked').value;

    const fd = new FormData();
    fd.append('audio_file', fileToAnalyze);
    fd.append('fmin', fmin);
    fd.append('fmax', fmax);
    fd.append('type_filtre', mode === 'bandpass' ? 'passe_bande' : 'coupe_bande');

    try {
        const res = await fetch(`${API_BASE}/filtrer`, { method: 'POST', body: fd });
        const data = await res.json();

        document.getElementById('filteredSignal').src = 'data:image/png;base64,' + data.filtered_signal_plot;
        document.getElementById('filteredFFT').src = 'data:image/png;base64,' + data.filtered_fft_plot;
        document.getElementById('filteredSection').classList.remove('hidden');
        
        // On rajoute un lien pour écouter le résultat
        let player = document.getElementById('resPlayer');
        if(!player) {
            player = document.createElement('audio');
            player.id = 'resPlayer';
            player.controls = true;
            document.getElementById('filteredSection').appendChild(player);
        }
        player.src = API_BASE + data.download_url;
    } catch (e) {
        alert('Erreur filtrage.');
    }
}

// On expose les fonctions pour qu'elles soient utilisables dans l'index
window.startRecordingIntegrated = startRecordingIntegrated;
window.stopRecordingIntegrated = stopRecordingIntegrated;
window.segmentAudio = segmentAudio;
window.analyzeAudio = analyzeAudio;
window.applyFilter = applyFilter;
