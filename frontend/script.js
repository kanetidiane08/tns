'use strict';

// ── Navigation ────────────────────────────────────────────────
const navLinks = document.querySelectorAll('.nav-link');
const pages    = document.querySelectorAll('.page');

function navigateTo(pageName) {
    // Mettre à jour les liens actifs
    navLinks.forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`.nav-link[data-page="${pageName}"]`);
    if (activeLink) activeLink.classList.add('active');

    // Afficher la bonne page
    pages.forEach(p => p.classList.remove('active'));
    const targetPage = document.getElementById(`${pageName}-page`);
    if (targetPage) targetPage.classList.add('active');

    // Mettre à jour le hash
    history.replaceState(null, '', `#${pageName}`);

    // Initialiser la page si nécessaire
    if (pageName === 'numerisation') initNumerisation();
    if (pageName === 'filtrage')     initFiltrage();
}

// Liens de navigation
navLinks.forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(link.dataset.page);
    });
});

// Cartes de la page d'accueil
document.querySelectorAll('.home-card').forEach(card => {
    card.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(card.dataset.page);
    });
});

// Hash initial au chargement
window.addEventListener('load', () => {
    const hash = window.location.hash.slice(1);
    if (hash && document.getElementById(`${hash}-page`)) {
        navigateTo(hash);
    } else {
        navigateTo('home');
    }
});

// ── Thème ─────────────────────────────────────────────────────
const themeToggle = document.getElementById('themeToggle');
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode');
    themeToggle.querySelector('.sun-icon').classList.toggle('hidden');
    themeToggle.querySelector('.moon-icon').classList.toggle('hidden');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
});

if (localStorage.getItem('theme') === 'light') themeToggle.click();

// ── Effet de frappe (page d'accueil) ─────────────────────────
const typedTextEl = document.getElementById('typedText');
if (typedTextEl) {
    const text = 'SIGNAL PROCESSOR';
    let i = 0;
    const type = () => {
        if (i < text.length) {
            typedTextEl.textContent += text[i++];
            setTimeout(type, 100);
        }
    };
    type();
}

// ── Variables globales enregistrement ────────────────────────
let audioCtx, analyserNode, micStream, animId;
let isRecording = false;
let waveformInitialized = false;

// ── PAGE NUMÉRISATION ─────────────────────────────────────────
function initNumerisation() {
    // Éviter la double-initialisation des listeners
    if (document.getElementById('recordBtn')._initialized) return;
    document.getElementById('recordBtn')._initialized = true;

    // Toggle buttons
    document.querySelectorAll('.toggle-group').forEach(group => {
        group.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    });

    // Sliders
    document.querySelectorAll('.slider').forEach(slider => {
        const display = slider.nextElementSibling;
        const update = () => {
            const unit = parseFloat(slider.max) <= 1 ? '' : ' ms';
            display.textContent = parseFloat(slider.value).toFixed(2) + unit;
        };
        slider.addEventListener('input', update);
        update();
    });

    // Canvas waveform
    initWaveformCanvas();

    // Bouton ENREGISTRER
    document.getElementById('recordBtn').addEventListener('click', async () => {
        if (!isRecording) {
            await startRecording();
        } else {
            stopRecording();
        }
    });

    // Bouton SAUVEGARDER
    document.getElementById('saveBtn').addEventListener('click', () => {
        const freq = document.querySelector('.toggle-group .toggle-btn.active').dataset.value;
        const bits = document.querySelectorAll('.toggle-group')[1].querySelector('.toggle-btn.active').dataset.value;
        const duration = document.getElementById('duration').value;

        document.getElementById('fileName').textContent = `enreg_001_${freq}kHz_${bits}b.wav`;
        document.getElementById('fileDuration').textContent = duration;
        document.getElementById('fileSampleRate').textContent = `${freq} kHz`;
        document.getElementById('fileBits').textContent = `${bits} bits`;
        const size = Math.round(duration * parseFloat(freq) * parseInt(bits) / 8);
        document.getElementById('fileSize').textContent = size;

        document.getElementById('savedFileInfo').classList.remove('hidden');
        document.getElementById('saveBtn').disabled = true;
    });

    // Bouton SEGMENTER
    document.getElementById('segmentBtn').addEventListener('click', async () => {
        const btn = document.getElementById('segmentBtn');
        btn.textContent = 'SEGMENTATION EN COURS...';
        btn.disabled = true;
        try {
            await window.segmentAudio();
        } catch (err) {
            console.error(err);
            alert('Erreur lors de la segmentation');
        } finally {
            btn.textContent = 'SEGMENTER';
            btn.disabled = false;
        }
    });
}

async function startRecording() {
    try {
        // Un seul getUserMedia — utilisé à la fois pour la visualisation ET l'enregistrement
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });

        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioCtx.createMediaStreamSource(micStream);
        analyserNode = audioCtx.createAnalyser();
        analyserNode.fftSize = 2048;
        source.connect(analyserNode);

        const fs       = Math.round(parseFloat(document.querySelector('.toggle-group .toggle-btn.active').dataset.value) * 1000);
        const bits     = parseInt(document.querySelectorAll('.toggle-group')[1].querySelector('.toggle-btn.active').dataset.value);
        const duration = parseInt(document.getElementById('duration').value) || 5;

        // Passer le stream à api-integration (pas de second getUserMedia)
        window.startRecordingIntegrated(micStream, fs, bits, duration);

        isRecording = true;

        const btn = document.getElementById('recordBtn');
        btn.innerHTML = `<span style="width:8px;height:8px;background:var(--warm);border-radius:50%;display:inline-block;animation:pulse 1s infinite;"></span> EN COURS...`;
        btn.style.borderColor = 'var(--destructive)';
        btn.style.color       = 'var(--destructive)';

        document.querySelector('.status-indicator').classList.add('recording');
        document.querySelector('.visualizer-header span').textContent = 'SIGNAL LIVE';

        setTimeout(stopRecording, duration * 1000);

    } catch (err) {
        console.error(err);
        alert('Erreur: Impossible d\'accéder au microphone.\n' + err.message);
    }
}

function stopRecording() {
    // Arrêter le MediaRecorder côté api-integration
    if (window.stopRecordingIntegrated) window.stopRecordingIntegrated();

    // Libérer le stream micro
    if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
    isRecording = false;

    const btn = document.getElementById('recordBtn');
    if (!btn) return;
    btn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
        </svg>
        ENREGISTRER`;
    btn.style.borderColor = 'var(--primary)';
    btn.style.color       = 'var(--primary)';

    const si = document.querySelector('.status-indicator');
    if (si) si.classList.remove('recording');
    const vh = document.querySelector('.visualizer-header span');
    if (vh) vh.textContent = 'VISUALISEUR — EN ATTENTE';

    document.getElementById('saveBtn').disabled = false;
    // segmentBtn activé par _saveToServer dans api-integration.js
}

function initWaveformCanvas() {
    const canvas = document.getElementById('waveformCanvas');
    if (!canvas || waveformInitialized) return;
    waveformInitialized = true;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    function resize() {
        const rect = canvas.getBoundingClientRect();
        canvas.width  = rect.width  * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
    }
    resize();
    window.addEventListener('resize', resize);

    function draw() {
        const w = canvas.width  / dpr;
        const h = canvas.height / dpr;
        ctx.clearRect(0, 0, w, h);

        // Grille
        ctx.strokeStyle = 'rgba(0,255,178,0.05)';
        ctx.lineWidth = 0.5;
        for (let y = 0; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
        for (let x = 0; x < w; x += 50) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); }

        ctx.fillStyle = 'rgba(74,122,109,0.6)';
        ctx.font = '10px "Share Tech Mono"';
        ctx.fillText('Amplitude', 4, 14);
        ctx.fillText('Temps (s)', w - 60, h - 4);

        if (isRecording && analyserNode) {
            const buf = new Uint8Array(analyserNode.fftSize);
            analyserNode.getByteTimeDomainData(buf);
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(0,255,178,0.9)';
            ctx.lineWidth = 2;
            ctx.shadowColor = 'hsla(160,100%,50%,0.5)';
            ctx.shadowBlur = 10;
            const sw = w / buf.length;
            buf.forEach((v, i) => {
                const x = i * sw;
                const y = (v / 255) * h;
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            });
            ctx.stroke();
            ctx.shadowBlur = 0;
        } else {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(0,255,178,0.3)';
            ctx.lineWidth = 1;
            for (let x = 0; x < w; x++) {
                const y = h / 2 + (Math.random() * 2 - 1);
                x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        animId = requestAnimationFrame(draw);
    }
    draw();
}

// ── PAGE FILTRAGE ─────────────────────────────────────────────
function initFiltrage() {
    const uploadZone    = document.getElementById('uploadZone');
    const fileInput     = document.getElementById('audioFileInput');
    const applyBtn      = document.getElementById('applyFilterBtn');
    const overlayBtn    = document.getElementById('overlayBtn');

    if (uploadZone._initialized) return;
    uploadZone._initialized = true;

    uploadZone.addEventListener('click', () => fileInput.click());

    uploadZone.addEventListener('dragover', e => {
        e.preventDefault();
        uploadZone.style.borderColor = 'var(--secondary)';
        uploadZone.style.background  = 'hsla(195,100%,50%,0.05)';
    });
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.style.borderColor = '';
        uploadZone.style.background  = '';
    });
    uploadZone.addEventListener('drop', e => {
        e.preventDefault();
        uploadZone.style.borderColor = '';
        uploadZone.style.background  = '';
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('audio/')) handleAudioFile(file);
    });

    fileInput.addEventListener('change', e => {
        const file = e.target.files[0];
        if (file) handleAudioFile(file);
    });

    // Masque H(f)
    ['fmin', 'fmax'].forEach(id => {
        document.getElementById(id).addEventListener('input', drawFilterMask);
    });
    document.querySelectorAll('input[name="filterType"]').forEach(r => {
        r.addEventListener('change', drawFilterMask);
    });

    applyBtn.addEventListener('click', async () => {
        applyBtn.textContent = 'FILTRAGE EN COURS...';
        applyBtn.disabled = true;
        try {
            await window.applyFilter();
        } catch (err) {
            console.error(err);
            alert('Erreur lors du filtrage');
        } finally {
            applyBtn.textContent = 'APPLIQUER LE FILTRE';
            applyBtn.disabled = false;
        }
    });

    if (overlayBtn) {
        overlayBtn.addEventListener('click', () => overlayBtn.classList.toggle('active'));
    }
}

async function handleAudioFile(file) {
    document.getElementById('uploadZone').classList.add('hidden');
    document.getElementById('filteringSection').classList.remove('hidden');
    drawFilterMask();
    await window.analyzeAudio(file);
}

function drawFilterMask() {
    const canvas = document.getElementById('maskCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width  = rect.width  * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    ctx.fillStyle = 'rgba(74,122,109,0.15)';
    ctx.fillRect(0, 0, w, h);

    const fmin = parseInt(document.getElementById('fmin').value) || 300;
    const fmax = parseInt(document.getElementById('fmax').value) || 3400;
    const maxF = 8000;
    const x0 = (fmin / maxF) * w;
    const x1 = (fmax / maxF) * w;

    const type = document.querySelector('input[name="filterType"]:checked').value;

    ctx.fillStyle = 'rgba(0,255,178,0.2)';
    ctx.strokeStyle = 'rgba(0,255,178,0.6)';
    ctx.lineWidth = 1;

    if (type === 'bandpass') {
        ctx.fillRect(x0, 0, x1 - x0, h);
        ctx.strokeRect(x0, 0, x1 - x0, h);
    } else {
        ctx.fillRect(0, 0, x0, h);
        ctx.fillRect(x1, 0, w - x1, h);
        ctx.strokeRect(0, 0, x0, h);
        ctx.strokeRect(x1, 0, w - x1, h);
    }

    ctx.fillStyle = 'rgba(0,255,178,0.6)';
    ctx.font = '9px "Share Tech Mono"';
    ctx.fillText(`${fmin}Hz`, x0 + 2, h - 3);
    ctx.fillText(`${fmax}Hz`, x1 + 2, h - 3);
}

console.log('Signal Processor initialized');
