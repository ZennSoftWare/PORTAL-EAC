/* ============================================================
   PORTAL EAC — script.js (rombakan: intro + halaman utama)
   - Intro video + SKIP + transisi smooth
   - Dark neumorphism / liquid glass background video
   - Ultra-smooth motion: assembly + bidirectional scroll reveal
   - Backsound otomatis + sistem caching
   Fungsi lama (search, FAB, modal, goto, pengaturan) dipertahankan.
   ============================================================ */

'use strict';

/* ── Konstanta & utilitas ──────────────────────────────────── */
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mediaPath = (...parts) => parts.join('/');          // path media dirangkai saat runtime
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const els = {};                                            // in-memory DOM cache
const animState = new WeakMap();

/* ── Audio elements ────────────────────────────────────────── */
let sfxAudio = null;
let ambientAudio = null;

/* ============================================================
   INISIALISASI UTAMA
   ============================================================ */
document.addEventListener('DOMContentLoaded', init);

function init() {
    cacheElements();
    wireMedia();
    wireIntro();
    wireNotifications();
    wireGlobalEffects();
    wireCaching();
    attachSfxListeners();
}

function cacheElements() {
    const ids = [
        'introScreen', 'introVideo', 'skipIntro', 'introGate', 'gateStart', 'themeVideo',
        'routeVideo',
        'portal-content', 'routeOverlay', 'routeText', 'notifStack',
        'audio-sfx', 'audio-ambient', 'eac-time', 'ping-val', 'ping-icon',
        'nasa-data', 'portalSearch', 'fabWrapper', 'toggle-sfx',
        'toggle-music', 'battery-val'
    ];
    ids.forEach(id => { els[id] = document.getElementById(id); });

    sfxAudio = els['audio-sfx'];
    ambientAudio = els['audio-ambient'];
}

/* ============================================================
   MEDIA — path dirangkai di JS, tanpa kontrol / tanpa nama file
   ============================================================ */
function wireMedia() {
    const intro = els.introVideo;
    const theme = els.themeVideo;
    const ambient = ambientAudio;

    if (intro) {
        intro.src = mediaPath('assets', 'intro', 'intro.mp4');
        intro.disablePictureInPicture = true;
        intro.volume = 0.6;
        intro.load();
        playIntroWithSound(intro);
    }

    if (theme) {
        theme.src = mediaPath('assets', 'tema', 'tema.mp4');
        theme.muted = true;
        theme.loop = true;
        theme.disablePictureInPicture = true;
        theme.load();
        playTheme();
    }

    // Video blackhole di gate: path dirangkai saat runtime, tanpa kontrol &
    // tanpa nama file. Berputar terus (loop) selama gate tampil.
    const gateVideo = document.querySelector('.gate-blackhole');
    if (gateVideo) {
        gateVideo.muted = true;
        gateVideo.loop = true;
        gateVideo.playsInline = true;
        gateVideo.disablePictureInPicture = true;
        gateVideo.draggable = false;

        const playGate = () => {
            const p = gateVideo.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        };

        // Pakai blob URL agar nama file tidak tampil di markup/DOM
        fetch(mediaPath('assets', 'gate-blackhole.mp4'))
            .then(r => r.blob())
            .then(blob => { gateVideo.src = URL.createObjectURL(blob); playGate(); })
            .catch(() => { gateVideo.src = mediaPath('assets', 'gate-blackhole.mp4'); playGate(); });

        // Pengaman: bila browser menjeda video, putar lagi selama gate aktif.
        gateVideo.addEventListener('pause', () => { if (gateActive) playGate(); });
        gateVideo.addEventListener('ended', playGate);
    }

    // Video loading pembuka portal: path dirangkai saat runtime, tanpa kontrol
    // & tanpa nama file. Dipakai oleh goto() untuk semua portal.
    const routeVideo = els.routeVideo;
    if (routeVideo) {
        routeVideo.muted = true;
        routeVideo.loop = false;
        routeVideo.playsInline = true;
        routeVideo.disablePictureInPicture = true;
        routeVideo.draggable = false;
        fetch(mediaPath('assets', 'loadingScreen', 'loadingScreen.mp4'))
            .then(r => r.blob())
            .then(blob => {
                routeVideo.src = URL.createObjectURL(blob);
                return blob;
            })
            .catch(() => { routeVideo.src = mediaPath('assets', 'loadingScreen', 'loadingScreen.mp4'); });

        // Master sudah 9:16 (frame 16:9 asli diberi padding, tidak diregang).
        routeVideo.addEventListener('loadedmetadata', () => {
            if (routeVideo.videoWidth && routeVideo.videoHeight) {
                routeVideo.style.aspectRatio = routeVideo.videoWidth + ' / ' + routeVideo.videoHeight;
            }
        });
    }

    if (ambient) {
        ambient.src = mediaPath('assets', 'interstellar.mp3');
        ambient.loop = true;
        ambient.preload = 'auto';
        ambient.volume = 0.38;
        ambient.addEventListener('error', () => {
            // Fallback bila file lokal gagal dimuat
            ambient.src = 'https://image2url.com/r2/default/files/1775920457054-bdd61149-463b-4acc-8a8f-7e17bb5d10fa.interstellar theme';
            ambient.load();
        }, { once: true });
    }

    // Media tidak bisa diklik, di-drag, atau dibuka via context menu
    document.addEventListener('contextmenu', e => {
        if (e.target.closest && e.target.closest('.intro-video, .theme-video, .gate-blackhole, .route-video')) e.preventDefault();
    });
    // Video & gambar tidak boleh merespons sentuhan/klik sama sekali. CSS
    // pointer-events:none sudah menangani ini; hindari preventDefault pada
    // pointerdown karena pada iOS dapat mengganggu gesture & tombol SKIP.
    [intro, theme, gateVideo, routeVideo].forEach(v => {
        if (!v) return;
        v.addEventListener('dragstart', e => e.preventDefault());
    });
}

/* Suara intro dipertahankan. Browser yang melarang autoplay bersuara
   akan diputar muted dulu, lalu dimunyikan pada interaksi pertama. */
function playIntroWithSound(video) {
    if (!video) return;

    const gate = els.introGate;
    const startBtn = els.gateStart;
    let started = false;

    const showGate = () => {
        gateActive = true;
        if (gate) {
            gate.classList.add('show');
            gate.setAttribute('aria-hidden', 'false');
        }
        video.pause();
    };

    const hideGate = () => {
        gateActive = false;
        if (gate) {
            gate.classList.remove('show');
            gate.setAttribute('aria-hidden', 'true');
        }
    };

    // Dipanggil dari gesture nyata pengguna → autoplay bersuara diizinkan.
    const start = () => {
        if (started) return;
        started = true;
        hideGate();
        video.muted = false;
        video.volume = 0.6;
        video.currentTime = 0;
        const p = video.play();
        if (p && typeof p.catch === 'function') {
            p.catch(() => {
                // Sangat jarang: tetap putar muted agar intro tidak mati.
                video.muted = true;
                video.play().catch(() => {});
            });
        }
    };

    if (startBtn) startBtn.addEventListener('click', start, { once: true });
    if (gate) {
        gate.addEventListener('pointerup', () => { if (gateActive) start(); }, { passive: true });
    }

    video.volume = 0.6;
    video.muted = false;
    const p = video.play();

    if (p && typeof p.then === 'function') {
        p.then(hideGate).catch(showGate);
    } else if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy(video) === 'allowed-muted') {
        showGate();
    }
}

function playTheme() {
    const v = els.themeVideo;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.catch === 'function') {
        p.catch(() => {
            v.muted = true;
            v.play().catch(() => {});
        });
    }
}

/* ============================================================
   INTRO — SKIP, selesai alami, transisi ke portal
   ============================================================ */
let introFinished = false;
let gateActive = false;
let introFallbackTimer = null;
let introMaxTimer = null;
let introWatchTimer = null;
let skipShown = false;

// Teks UNIVERSE X EAC (~0-3s) + EAC (~6-7s) selesai, lalu klip luar
// angkasa dimulai ~8s. Tombol SKIP baru muncul setelah titik itu.
const SKIP_AT = 8;

function wireIntro() {
    const screen = els.introScreen;
    const video = els.introVideo;
    const skip = els.skipIntro;
    if (!screen) { revealPortal(); return; }

    const revealSkip = () => {
        if (skipShown) return;
        skipShown = true;
        screen.classList.add('intro-ready');
    };

    const checkSkip = () => {
        if (video && video.currentTime >= SKIP_AT) revealSkip();
    };

    if (video) {
        ['timeupdate', 'seeked', 'playing', 'loadeddata'].forEach(evt => {
            video.addEventListener(evt, checkSkip, { passive: true });
        });

        video.addEventListener('ended', () => {
            revealSkip();
            finishIntro();
        }, { once: true });

        video.addEventListener('error', () => {
            revealSkip();
            clearTimeout(introFallbackTimer);
            introFallbackTimer = setTimeout(() => finishIntro(), 1400);
        }, { once: true });

        // Jika suatu gesture membuat video berhenti, putar lagi otomatis
        // selama intro belum selesai (maksimal 3 kali).
        let pauseRetries = 0;
        video.addEventListener('pause', () => {
            if (introFinished || gateActive || pauseRetries >= 3) return;
            pauseRetries++;
            window.setTimeout(() => {
                if (!introFinished) video.play().catch(() => {});
            }, 140);
        });
    }

    // Watch ringan: jaga agar SKIP tetap muncul walau event video tidak firing
    introWatchTimer = window.setInterval(checkSkip, 250);

    // Pengaman: intro tidak boleh menggantung walau video bermasalah
    introMaxTimer = window.setTimeout(() => finishIntro(), 52000);

    if (skip) skip.addEventListener('click', finishIntro, { once: true });
}

function finishIntro() {
    if (introFinished) return;
    introFinished = true;
    clearTimeout(introFallbackTimer);
    clearTimeout(introMaxTimer);
    window.clearInterval(introWatchTimer);

    const screen = els.introScreen;
    const video = els.introVideo;
    const gate = els.introGate;
    if (gate) {
        gate.classList.remove('show');
        gate.setAttribute('aria-hidden', 'true');
    }
    gateActive = false;

    if (screen) {
        screen.classList.add('is-leaving');
        window.setTimeout(() => {
            screen.classList.add('is-gone');
            if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
        }, 1150);
    }

    revealPortal();
}

function revealPortal() {
    const portal = els['portal-content'];
    if (!portal) return;

    portal.style.display = 'block';
    document.body.classList.add('portal-ready');

    playTheme();
    startAmbient();
    attachSfxListeners();

    // Kerja berat ditunda sampai intro selesai agar intro ringan
    window.setTimeout(() => { loadNasaData(); startClocks(); }, 350);

    runAssembly().then(initScrollReveal);
    showNotifications();
}

/* ============================================================
   BACKSOUND — aktif otomatis setelah intro
   ============================================================ */
function startAmbient() {
    const audio = ambientAudio;
    if (!audio) return;
    audio.volume = 0.38;

    const attempt = () => {
        const p = audio.play();
        if (p && typeof p.then === 'function') {
            p.then(() => { document.body.classList.add('audio-on'); })
             .catch(() => waitForGesture());
        }
    };

    const waitForGesture = () => {
        const resume = () => {
            audio.play().then(() => document.body.classList.add('audio-on')).catch(() => {});
            document.removeEventListener('pointerdown', resume);
            document.removeEventListener('keydown', resume);
        };
        document.addEventListener('pointerdown', resume, { once: true });
        document.addEventListener('keydown', resume, { once: true });
    };

    attempt();
}

/* ============================================================
   NOTIFIKASI — 3 notif di kiri atas, tiap punya tombol ×
   ============================================================ */
const notifTimers = new WeakMap();

function closeNotif(el) {
    if (!el || el.dataset.closed === 'true') return;
    el.dataset.closed = 'true';
    const timer = notifTimers.get(el);
    if (timer) window.clearTimeout(timer);
    notifTimers.delete(el);

    el.classList.remove('show');
    el.classList.add('closing');                  // bergeser masuk ke pojok kiri
    window.setTimeout(() => { el.style.display = 'none'; }, 620);
}

function showNotifications() {
    const items = document.querySelectorAll('[data-notif]');
    items.forEach((el, i) => {
        window.setTimeout(() => {
            if (el.dataset.closed === 'true') return;
            el.classList.add('show');
            // Otomatis tutup ~3,6 detik setelah muncul
            notifTimers.set(el, window.setTimeout(() => closeNotif(el), 3600));
        }, 260 + i * 130);
    });
}

function wireNotifications() {
    const stack = els.notifStack;
    if (!stack) return;
    stack.addEventListener('click', e => {
        const btn = e.target.closest('.notif-close');
        if (!btn) return;
        playSfx();
        closeNotif(btn.closest('[data-notif]'));
    });
}

/* ============================================================
   ANIMASI 1 — INITIAL ASSEMBLY (WAAPI, staggered)
   ============================================================ */
function runAssembly() {
    if (REDUCED_MOTION || document.body.classList.contains('power-save')) {
        return Promise.resolve();
    }

    const nodes = Array.prototype.slice.call(document.querySelectorAll('[data-assemble]'));
    if (!nodes.length) return Promise.resolve();

    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    document.body.classList.add('animating');

    const animations = nodes.map((el, i) => {
        const rect = el.getBoundingClientRect();
        const dx = cx - (rect.left + rect.width / 2);
        const dy = cy - (rect.top + rect.height / 2);
        const springy = el.classList.contains('card') || el.classList.contains('title-portal') ||
                        el.classList.contains('status-capsule');

        const frames = springy ? [
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.55)`, opacity: 0, offset: 0, easing: 'cubic-bezier(.16, 1, .3, 1)' },
            { transform: 'translate3d(0, 0, 0) scale(1.025)', opacity: 1, offset: .78, easing: 'cubic-bezier(.34, 1.56, .64, 1)' },
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 1 }
        ] : [
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.72)`, opacity: 0 },
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 }
        ];

        return el.animate(frames, {
            duration: springy ? 1220 : 1040,
            delay: 110 + i * 105,
            easing: 'cubic-bezier(.16, 1, .3, 1)',
            fill: 'both'
        });
    });

    const settled = Promise.all(animations.map(a => a.finished.catch(() => {})));
    const safety = new Promise(resolve => window.setTimeout(resolve, 2400));

    return Promise.race([settled, safety]).then(() => {
        animations.forEach(a => a.cancel());
        document.body.classList.remove('animating');
    });
}

/* ============================================================
   ANIMASI 2 — BIDIRECTIONAL SCROLL REVEAL
   IntersectionObserver + arah scroll + rAF + CSS transition
   ============================================================ */
function initScrollReveal() {
    document.body.classList.add('reveal-ready');
    if (REDUCED_MOTION) return;

    const targets = Array.prototype.slice.call(
        document.querySelectorAll('[data-reveal], [data-reveal-item]')
    );
    if (!targets.length || !('IntersectionObserver' in window)) return;

    // Stagger konsisten di dalam setiap group
    targets.forEach(el => {
        const group = el.closest('[data-reveal-group]');
        if (!group) return;
        const siblings = Array.prototype.slice.call(group.querySelectorAll(':scope > [data-reveal-item]'));
        const idx = siblings.indexOf(el);
        if (idx > -1) el.style.transitionDelay = (idx % 6) * 70 + 'ms';
    });

    let lastY = window.scrollY;
    let direction = 1;                 // 1 = ke bawah, -1 = ke atas
    let ticking = false;
    const revealState = new WeakMap(); // hindari style churn tiap frame

    const applyState = (el, state) => {
        if (revealState.get(el) === state) return;
        revealState.set(el, state);
        el.classList.remove('rv-in', 'rv-hidden-down', 'rv-hidden-up', 'rv-exit-up', 'rv-exit-down');
        el.classList.add(state);
    };

    // Hitung ulang status tiap elemen dari posisi aktual sehingga animasi
    // benar-benar bidirectional dan bisa diulang mengikuti arah scroll.
    const flush = () => {
        ticking = false;
        const dir = direction;
        const limit = window.innerHeight * 0.94;

        targets.forEach(el => {
            if (el.style.display === 'none') return;
            const rect = el.getBoundingClientRect();
            const visible = rect.bottom > 0 && rect.top < limit;

            if (visible) {
                applyState(el, 'rv-in');
            } else if (dir >= 0) {
                applyState(el, rect.top < 0 ? 'rv-exit-up' : 'rv-hidden-down');
            } else {
                applyState(el, rect.top < 0 ? 'rv-hidden-up' : 'rv-exit-down');
            }
        });
    };

    const schedule = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(flush);
    };

    // IntersectionObserver dipakai sebagai pemicu saat elemen masuk/keluar
    // viewport; flush tetap menghitung ulang agar tidak ada state yang macet.
    const io = new IntersectionObserver(() => schedule(), {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.08
    });

    targets.forEach(el => io.observe(el));

    window.addEventListener('scroll', () => {
        const y = window.scrollY;
        const delta = y - lastY;
        if (Math.abs(delta) > 3) direction = delta > 0 ? 1 : -1;
        lastY = y;
        schedule();
    }, { passive: true });
}

/* ============================================================
   EFEK GLOBAL — visibility, power save, bfcache
   ============================================================ */
function wireGlobalEffects() {
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        playTheme();
        if (ambientAudio && document.body.classList.contains('audio-on')) {
            ambientAudio.play().catch(() => {});
        }
    });

    window.addEventListener('pagehide', () => {
        if (sfxAudio) sfxAudio.pause();
    });
}

/* ============================================================
   FUNGSI LAMA — dipertahankan
   ============================================================ */

// SFX klik
function playSfx() {
    const toggle = els['toggle-sfx'];
    if (toggle && toggle.checked && sfxAudio) {
        sfxAudio.currentTime = 0;
        sfxAudio.play().catch(() => {});
    }
}

function attachSfxListeners() {
    const selectors = [
        '.card', '.fab-item', '.fab-main', '.fab-icon', '.fab-label',
        '.modal-close', '.btn-paham', '.toggle-switch', '.notif-close'
    ];
    selectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
            if (el.dataset.sfxAttached) return;
            el.dataset.sfxAttached = 'true';
            el.addEventListener('click', playSfx, { passive: true });
        });
    });
}

function toggleFab() {
    if (els.fabWrapper) els.fabWrapper.classList.toggle('active');
}

function searchMenu() {
    const input = (els.portalSearch ? els.portalSearch.value : '').toLowerCase();
    const cards = document.getElementsByClassName('card');
    for (let i = 0; i < cards.length; i++) {
        const h = cards[i].querySelector('h3');
        const title = h ? h.innerText.toLowerCase() : '';
        cards[i].style.display = title.includes(input) ? '' : 'none';
    }
}

function startClocks() {
    setInterval(() => {
        if (document.hidden) return;
        const el = els['eac-time'];
        if (el) el.innerText = new Date().toLocaleTimeString('en-GB') + ' // EAC-TIME';
    }, 1000);

    setInterval(() => {
        if (document.hidden) return;
        const p = Math.floor(Math.random() * 100) + 10;

        // Hijau = sinyal bagus, kuning = sedang, merah = lemah
        const color = p <= 45 ? '#38e3ad' : p <= 75 ? '#f0b866' : '#ff6b6b';

        const val = els['ping-val'];
        if (val) {
            val.innerText = p;
            val.style.color = color;
        }
        const icon = els['ping-icon'];
        if (icon) icon.style.color = color;
    }, 3000);
}

window.onpageshow = function (event) {
    if (event.persisted) window.location.reload();
};

/* ── NASA APOD (di-cache 1 jam di localStorage) ───────────── */
const NASA_CACHE_KEY = 'eac-apod-cache-v1';

function renderNasa(data) {
    const host = els['nasa-data'];
    if (!host) return;
    host.innerHTML = '';

    const img = document.createElement('img');
    img.src = data.url;
    img.alt = data.title || 'NASA Astronomy Picture of the Day';

    const info = document.createElement('div');
    info.className = 'nasa-info';

    const label = document.createElement('h4');
    label.textContent = 'NASA DAILY:';

    const title = document.createElement('p');
    title.textContent = data.title || '';

    info.appendChild(label);
    info.appendChild(title);
    host.appendChild(img);
    host.appendChild(info);
}

function loadNasaData() {
    try {
        const cached = JSON.parse(localStorage.getItem(NASA_CACHE_KEY));
        if (cached && cached.t && Date.now() - cached.t < 3600000) {
            renderNasa(cached.d);
            return;
        }
    } catch (err) { /* abaikan cache rusak */ }

    fetch('https://api.nasa.gov/planetary/apod?api_key=JMcJ1UGIgdFUs4qDWRaPEONheF5zazhnIdMhs4eH')
        .then(res => res.json())
        .then(data => {
            renderNasa(data);
            try { localStorage.setItem(NASA_CACHE_KEY, JSON.stringify({ t: Date.now(), d: data })); }
            catch (err) { /* storage penuh */ }
        })
        .catch(() => {
            const host = els['nasa-data'];
            if (host) host.innerHTML = '<div style="padding:20px;color:#7b849c;font-size:12px;text-align:center;">Gagal memuat data NASA</div>';
        });
}

/* ── Navigasi dengan video loading (pembuka saja, bukan penutup) ── */
let routeNavigationActive = false;

function goto(url, target) {
    playSfx();
    if (routeNavigationActive) return;              // cegah dobel tap / klik berulang
    const overlay = els.routeOverlay;
    if (!overlay) { window.location.href = url; return; }

    routeNavigationActive = true;
    const text = els.routeText;
    if (text) text.textContent = 'MEMUAT ' + String(target || 'PORTAL').toUpperCase();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');

    let navigated = false;
    const finish = () => {
        if (navigated) return;
        navigated = true;
        // Penanda untuk portal tujuan agar tidak memutar loading dua kali.
        try { sessionStorage.setItem('eac-route-loading-done', String(Date.now())); }
        catch (err) { /* storage pribadi bisa diblokir */ }
        window.location.href = url;
    };

    const video = els.routeVideo;
    if (!video) { window.setTimeout(finish, 560); return; }

    let playTries = 0;
    const start = () => {
        try { video.currentTime = 0; } catch (err) {}
        const p = video.play();
        if (p && typeof p.catch === 'function') {
            p.catch(() => {
                playTries++;
                if (playTries < 3) {
                    video.muted = true;
                    window.setTimeout(start, 160);
                } else {
                    // Video benar-benar gagal: lanjut agar tidak menggantung.
                    window.setTimeout(finish, 500);
                }
            });
        }
    };

    // Navigasi HANYA setelah video mencapai akhir, bukan dipotong.
    video.addEventListener('ended', finish, { once: true });
    video.addEventListener('error', () => window.setTimeout(finish, 600), { once: true });

    // Pengaman: memberi tambahan di luar durasi asli, jadi tidak memotong video.
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5.866667;
    window.setTimeout(finish, dur * 1000 + 2500);

    // Langsung coba putar; ulangi saat data siap bila sempat tertahan.
    start();
    ['loadeddata', 'canplay'].forEach(evt => {
        video.addEventListener(evt, () => { if (video.paused) start(); }, { once: true });
    });
}

/* ── Modal ─────────────────────────────────────────────────── */
function openModal(id) {
    playSfx();
    if (els.fabWrapper) els.fabWrapper.classList.remove('active');
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
}

function closeModal(id) {
    playSfx();
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('open');
}

function closeModalOverlay(id, event) {
    if (event && event.target === document.getElementById(id)) closeModal(id);
}

/* ── Pengaturan ────────────────────────────────────────────── */
function toggleMusic(el) {
    if (!ambientAudio) return;
    if (el.checked) {
        startAmbient();
    } else {
        ambientAudio.pause();
        document.body.classList.remove('audio-on');
        const notif = document.getElementById('sys-notif-3');
        if (notif) closeNotif(notif);
    }
}

function toggleFullscreen(el) {
    if (el.checked) {
        if (document.documentElement.requestFullscreen)
            document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    }
}

function toggleLightMode(el) {
    document.body.classList.toggle('light-mode', el.checked);
}

function togglePowerSave(el) {
    document.body.classList.toggle('power-save', el.checked);
    if (el.checked) {
        const theme = els.themeVideo;
        if (theme) theme.pause();
    } else {
        playTheme();
    }
}

function adjustFontSize(val) {
    const scale = val / 100;
    const portal = els['portal-content'];
    if (portal) {
        const set = (selector, base) => {
            portal.querySelectorAll(selector).forEach(node => {
                node.style.fontSize = (base * scale) + 'px';
            });
        };
        set('.title-portal', 32);
        set('.card h3', 18);
        set('.card p', 13);
        set('.time-display', 12);
        set('.welcome-greet', 14);
    }
    const label = document.getElementById('font-size-label');
    if (label) label.innerText = Math.round(val) + '%';
}

if (navigator.getBattery) {
    navigator.getBattery().then(bat => {
        const update = () => {
            const el = els['battery-val'];
            if (!el) return;
            const p = Math.floor(bat.level * 100);
            el.innerText = p + '%';
            el.style.color = p < 20 ? '#ff6b6b' : p < 50 ? '#f0b866' : '#38e3ad';
        };
        update();
        bat.addEventListener('levelchange', update);
    }).catch(() => {});
}

/* ============================================================
   CACHING — service worker + cache API hints
   ============================================================ */
function wireCaching() {
    // Buka ?reset=1 sekali untuk menghapus service worker & cache lama
    if (new URLSearchParams(window.location.search).has('reset')) {
        const jobs = [];
        if ('serviceWorker' in navigator) {
            jobs.push(
                navigator.serviceWorker.getRegistrations()
                    .then(rs => Promise.all(rs.map(r => r.unregister())))
                    .catch(() => {})
            );
        }
        if (window.caches) {
            jobs.push(
                caches.keys()
                    .then(ks => Promise.all(ks.map(k => caches.delete(k))))
                    .catch(() => {})
            );
        }
        Promise.all(jobs).then(() => {
            window.location.replace(window.location.pathname + window.location.hash);
        });
        return;
    }

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            // Versi query membuat browser selalu mengambil sw.js terbaru
            navigator.serviceWorker.register('sw.js?v=13').catch(() => {});
        });
    }
}
