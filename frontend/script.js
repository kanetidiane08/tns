'use strict';

// --- Gestion de la Navigation ---
const navLinks = document.querySelectorAll('.nav-link');
const pages    = document.querySelectorAll('.page');

function navigateTo(pageName) {
    // On change l'état des liens (couleur, etc.)
    navLinks.forEach(l => l.classList.remove('active'));
    const link = document.querySelector(`.nav-link[data-page="${pageName}"]`);
    if (link) link.classList.add('active');

    // On cache les pages et on affiche la bonne
    pages.forEach(p => p.classList.remove('active'));
    const target = document.getElementById(`${pageName}-page`);
    if (target) target.classList.add('active');

    // On met à jour l'URL sans recharger
    history.replaceState(null, '', `#${pageName}`);

    // Initialisation spécifique selon la page
    if (pageName === 'numerisation') initNumerisation();
    if (pageName === 'filtrage')     initFiltrage();
}

navLinks.forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(link.dataset.page);
    });
});

document.querySelectorAll('.home-card').forEach(card => {
    card.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(card.dataset.page);
    });
});

// Au chargement, on check le hash (#)
window.addEventListener('load', () => {
    const hash = window.location.hash.slice(1);
    if (hash && document.getElementById(`${hash}-page`)) {
        navigateTo(hash);
    } else {
        navigateTo('home');
    }
});

// --- Thème Sombre / Clair ---
const themeToggle = document.getElementById('themeToggle');
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode');
    themeToggle.querySelector('.sun-icon').classList.toggle('hidden');
    themeToggle.querySelector('.moon-icon').classList.toggle('hidden');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
});

if (localStorage.getItem('theme') === 'light') themeToggle.click();

// --- Petit effet textuel sur l'accueil ---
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

// --- Audio & Visualisation ---
let audioCtx, analyser, micStream, animId;
let isRecording = false;

// --- Logique de la page NUMERISATION ---
function initNumerisation() {
    if (document.getElementById('recordBtn')._ready) return;
    document.getElementById('recordBtn')._ready = true;

    // Gestion des petits boutons (Toggle)
    document.querySelectorAll('.toggle-group').forEach(group => {
        group.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    });

    // Mise à jour des sliders
    document.querySelectorAll('.slider').forEach(slider => {
        const display = slider.nextElementSibling;
        const update = () => {
            const unit = parseFloat(slider.max) <= 1 ? '' : ' ms';
            display.textContent = parseFloat(slider.value).toFixed(2) + unit;
        };
        slider.addEventListener('input', update);
        update();
    });

    // Visualiseur (Canvas)
    startWaveformLoop();

    // Boutons Action
    document.getElementById('recordBtn').addEventListener('click', async () => {
        if (!isRecording) await goRecord();
        else doneRecording();
    });

    document.getElementById('segmentBtn').addEventListener('click', async () => {
        const btn = document.getElementById('segmentBtn');
        btn.textContent = 'En cours...';
        btn.disabled = true;
        await window.segmentAudio();
        btn.textContent = 'SEGMENTER';
        btn.disabled = false;
    });
}

async function goRecord() {
    try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = audioCtx.createMediaStreamSource(micStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;
        src.connect(analyser);

        const fs   = parseFloat(document.querySelector('.toggle-group .toggle-btn.active').dataset.value) * 1000;
        const bits = parseInt(document.querySelectorAll('.toggle-group')[1].querySelector('.toggle-btn.active').dataset.value);
        const dur  = parseInt(document.getElementById('duration').value) || 5;

        // On lance l'enregistrement réel
        window.startRecordingIntegrated(micStream, fs, bits, dur);

        isRecording = true;
        const btn = document.getElementById('recordBtn');
        btn.textContent = 'STOP';
        btn.style.color = 'red';
        
        document.querySelector('.status-indicator').classList.add('recording');

        // Stop auto
        setTimeout(doneRecording, dur * 1000);
    } catch (e) {
        alert('Erreur Micro : ' + e.message);
    }
}

function doneRecording() {
    if(!isRecording) return;
    window.stopRecordingIntegrated();
    if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
    isRecording = false;

    const btn = document.getElementById('recordBtn');
    btn.textContent = 'ENREGISTRER';
    btn.style.color = '';
    document.querySelector('.status-indicator').classList.remove('recording');
}

function startWaveformLoop() {
    const canvas = document.getElementById('waveformCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    function draw() {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Fond
        ctx.strokeStyle = 'rgba(0,255,178,0.1)';
        ctx.strokeRect(0, 0, w, h);

        if (isRecording && analyser) {
            const data = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(data);
            ctx.beginPath();
            ctx.strokeStyle = '#00ffb2';
            ctx.lineWidth = 2;
            const slice = w / data.length;
            data.forEach((v, i) => {
                const x = i * slice;
                const y = (v / 255) * h;
                if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            });
            ctx.stroke();
        } else {
            // Ligne plate quand on ne fait rien
            ctx.beginPath();
            ctx.strokeStyle = 'gray';
            ctx.moveTo(0, h/2);
            ctx.lineTo(w, h/2);
            ctx.stroke();
        }
        requestAnimationFrame(draw);
    }
    draw();
}

// --- Logique de la page FILTRAGE ---
function initFiltrage() {
    const zone = document.getElementById('uploadZone');
    const input = document.getElementById('audioFileInput');
    const btn = document.getElementById('applyFilterBtn');

    if (zone._init) return;
    zone._init = true;

    zone.onclick = () => input.click();

    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            zone.classList.add('hidden');
            document.getElementById('filteringSection').classList.remove('hidden');
            await window.analyzeAudio(file);
        }
    };

    btn.onclick = async () => {
        btn.textContent = 'Traitement...';
        btn.disabled = true;
        await window.applyFilter();
        btn.textContent = 'APPLIQUER LE FILTRE';
        btn.disabled = false;
    };
}

console.log('App ready');
