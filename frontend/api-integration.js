'use strict';

// ── Configuration ─────────────────────────────────────────────
const API_BASE = window.location.origin; // même origine que le serveur Flask

// ── État global ───────────────────────────────────────────────
let _mediaRecorder = null;
let _audioChunks   = [];
let _recParams     = null;

// ── ENREGISTREMENT ────────────────────────────────────────────

/**
 * Démarre l'enregistrement sur le stream fourni par script.js.
 * @param {MediaStream} stream  - stream micro déjà ouvert
 * @param {number}      fs      - fréquence d'échantillonnage (Hz)
 * @param {number}      bits    - résolution (16 | 32)
 * @param {number}      duration - durée en secondes
 */
function startRecordingIntegrated(stream, fs, bits, duration) {
    _recParams   = { fs, bits, duration };
    _audioChunks = [];

    _mediaRecorder = new MediaRecorder(stream);

    _mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) _audioChunks.push(e.data);
    };

    _mediaRecorder.onstop = async () => {
        const blob = new Blob(_audioChunks, { type: 'audio/webm' });
        await _saveToServer(blob);
    };

    _mediaRecorder.start();

    // Arrêt automatique après la durée
    setTimeout(() => {
        if (_mediaRecorder && _mediaRecorder.state === 'recording') {
            _mediaRecorder.stop();
        }
    }, duration * 1000);
}

/** Arrête l'enregistrement manuellement */
function stopRecordingIntegrated() {
    if (_mediaRecorder && _mediaRecorder.state === 'recording') {
        _mediaRecorder.stop();
    }
}

async function _saveToServer(blob) {
    const segBtn = document.getElementById('segmentBtn');
    if (segBtn) { segBtn.disabled = true; segBtn.textContent = 'SAUVEGARDE...'; }

    const fd = new FormData();
    fd.append('audio_data', blob, 'recording.webm');
    fd.append('fs',       String(_recParams.fs));
    fd.append('bits',     String(_recParams.bits));
    fd.append('locuteur', '01');
    fd.append('session',  '01');

    try {
        const res  = await fetch(`${API_BASE}/save_audio`, { method: 'POST', body: fd });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { data = { error: text }; }

        if (data.success) {
            console.log('[save] OK:', data.filename);
            window.lastRecordedFile = data.filename;

            // Mettre à jour l'UI
            const el = (id) => document.getElementById(id);
            if (el('fileName'))     el('fileName').textContent     = data.filename;
            if (el('fileDuration')) el('fileDuration').textContent = _recParams.duration;
            if (el('fileSampleRate')) el('fileSampleRate').textContent = `${_recParams.fs / 1000} kHz`;
            if (el('fileBits'))     el('fileBits').textContent     = `${_recParams.bits} bits`;
            if (el('savedFileInfo')) el('savedFileInfo').classList.remove('hidden');

            if (segBtn) { segBtn.disabled = false; segBtn.textContent = 'SEGMENTER'; }
        } else {
            alert('Erreur sauvegarde: ' + (data.error || 'inconnue'));
            if (segBtn) { segBtn.disabled = true; segBtn.textContent = 'SEGMENTER'; }
        }
    } catch (err) {
        console.error('[save] fetch error:', err);
        alert('Erreur réseau (sauvegarde): ' + err.message + '\n\nVérifiez que le serveur Flask est démarré.');
        if (segBtn) { segBtn.disabled = true; segBtn.textContent = 'SEGMENTER'; }
    }
}

// ── SEGMENTATION ──────────────────────────────────────────────

async function segmentAudio() {
    if (!window.lastRecordedFile) {
        alert('Veuillez d\'abord enregistrer un fichier audio.');
        return;
    }

    const sliders    = document.querySelectorAll('.slider');
    const threshold  = sliders[0] ? parseFloat(sliders[0].value) : 0.3;
    const minSilence = sliders[1] ? parseInt(sliders[1].value)   : 200;
    const top_db     = Math.round(threshold * 100);

    console.log('[segment] file:', window.lastRecordedFile, 'top_db:', top_db, 'min_silence_ms:', minSilence);

    const fd = new FormData();
    fd.append('filename',       window.lastRecordedFile);
    fd.append('top_db',         top_db);
    fd.append('min_silence_ms', minSilence);

    try {
        const res  = await fetch(`${API_BASE}/segmenter`, { method: 'POST', body: fd });
        const text = await res.text();
        console.log('[segment] status:', res.status, 'body:', text.substring(0, 200));

        let data;
        try { data = JSON.parse(text); } catch { alert('Réponse invalide:\n' + text.substring(0, 300)); return; }

        if (data.error) { alert('Erreur segmentation: ' + data.error); return; }

        if (!data.segments || data.segments.length === 0) {
            alert('Aucun segment détecté. Diminuez le seuil d\'amplitude.');
            return;
        }

        _displaySegments(data.segments);
    } catch (err) {
        console.error('[segment] fetch error:', err);
        alert('Erreur réseau (segmentation): ' + err.message + '\n\nVérifiez que le serveur Flask est démarré.');
    }
}

function _displaySegments(segments) {
    const list      = document.getElementById('segmentsList');
    const container = document.getElementById('segmentsContainer');
    if (!list || !container) return;

    list.innerHTML = '';
    segments.forEach((seg, i) => {
        const row = document.createElement('div');
        row.className = 'segment-row';
        row.innerHTML = `
            <span>${String(i + 1).padStart(2, '0')}</span>
            <span>${seg.duree_s.toFixed(2)}s</span>
            <span>—</span>
            <button onclick="window.playSegment('${seg.nom}')">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
            </button>
            <button class="download" onclick="window.downloadSegment('${seg.nom}')">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
            </button>`;
        list.appendChild(row);
    });

    document.getElementById('segmentCount').textContent = segments.length;
    container.classList.remove('hidden');
}

function playSegment(filename) {
    new Audio(`${API_BASE}/download/${filename}`).play();
}

function downloadSegment(filename) {
    const a = document.createElement('a');
    a.href     = `${API_BASE}/download/${filename}`;
    a.download = filename;
    a.click();
}

// ── ANALYSE FFT ───────────────────────────────────────────────

let _currentFile = null;

async function analyzeAudio(file) {
    _currentFile = file;
    const fd = new FormData();
    fd.append('audio_file', file);

    try {
        const res  = await fetch(`${API_BASE}/analyser_fft`, { method: 'POST', body: fd });
        const data = await res.json();
        if (data.error) { alert('Erreur analyse: ' + data.error); return; }
        _setImage('originalSignal', data.signal_plot);
        _setImage('originalFFT',    data.fft_plot);
    } catch (err) {
        console.error('[analyzeAudio]', err);
        alert('Erreur réseau (analyse FFT): ' + err.message);
    }
}

// ── FILTRAGE ──────────────────────────────────────────────────

async function applyFilter() {
    if (!_currentFile) { alert('Chargez d\'abord un fichier audio.'); return; }

    const fmin = document.getElementById('fmin').value;
    const fmax = document.getElementById('fmax').value;
    const type = document.querySelector('input[name="filterType"]:checked').value;

    const fd = new FormData();
    fd.append('audio_file',  _currentFile);
    fd.append('fmin',        fmin);
    fd.append('fmax',        fmax);
    fd.append('type_filtre', type === 'bandpass' ? 'passe_bande' : 'coupe_bande');

    try {
        const res  = await fetch(`${API_BASE}/filtrer`, { method: 'POST', body: fd });
        const data = await res.json();
        if (data.error) { alert('Erreur filtrage: ' + data.error); return; }

        _setImage('filteredSignal', data.filtered_signal_plot);
        _setImage('filteredFFT',    data.filtered_fft_plot);
        document.getElementById('filteredSection').classList.remove('hidden');

        if (data.download_url) {
            // Lecteur audio
            let player = document.getElementById('_filteredPlayer');
            if (!player) {
                player = document.createElement('audio');
                player.id       = '_filteredPlayer';
                player.controls = true;
                player.style.cssText = 'width:100%;margin-top:1rem;';
                document.getElementById('filteredSection').appendChild(player);
            }
            player.src = `${API_BASE}${data.download_url}`;

            // Bouton téléchargement
            let dlBtn = document.getElementById('_filteredDl');
            if (!dlBtn) {
                dlBtn = document.createElement('a');
                dlBtn.id        = '_filteredDl';
                dlBtn.className = 'btn btn-gradient';
                dlBtn.style.cssText = 'display:inline-block;margin-top:.5rem;';
                dlBtn.textContent = 'TÉLÉCHARGER';
                document.getElementById('filteredSection').appendChild(dlBtn);
            }
            dlBtn.href     = `${API_BASE}${data.download_url}`;
            dlBtn.download = true;
        }
    } catch (err) {
        console.error('[applyFilter]', err);
        alert('Erreur réseau (filtrage): ' + err.message);
    }
}

// ── Utilitaire ────────────────────────────────────────────────

function _setImage(elementId, base64) {
    let el = document.getElementById(elementId);
    if (!el) return;
    if (el.tagName === 'CANVAS') {
        const img = document.createElement('img');
        img.id        = elementId;
        img.className = el.className;
        img.style.cssText = 'width:100%;height:auto;';
        el.parentNode.replaceChild(img, el);
        el = img;
    }
    el.src = 'data:image/png;base64,' + base64;
}

// ── Exports globaux ───────────────────────────────────────────
window.startRecordingIntegrated = startRecordingIntegrated;
window.stopRecordingIntegrated  = stopRecordingIntegrated;
window.segmentAudio             = segmentAudio;
window.analyzeAudio             = analyzeAudio;
window.applyFilter              = applyFilter;
window.playSegment              = playSegment;
window.downloadSegment          = downloadSegment;
