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
    loadNasaData();
    startClocks();
    attachSfxListeners();
}

function cacheElements() {
    const ids = [
        'introScreen', 'introVideo', 'skipIntro', 'themeVideo',
        'portal-content', 'routeOverlay', 'routeText', 'notifStack',
        'audio-sfx', 'audio-ambient', 'eac-time', 'ping-val',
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
        intro.muted = true;
        intro.disablePictureInPicture = true;
        intro.load();
    }

    if (theme) {
        theme.src = mediaPath('assets', 'tema', 'tema.mp4');
        theme.muted = true;
        theme.loop = true;
        theme.disablePictureInPicture = true;
        theme.load();
        playTheme();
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
        if (e.target.closest && e.target.closest('.intro-video, .theme-video')) e.preventDefault();
    });
    [intro, theme].forEach(v => {
        if (!v) return;
        v.addEventListener('dragstart', e => e.preventDefault());
        v.addEventListener('pointerdown', e => e.preventDefault());
    });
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
let introFallbackTimer = null;
let introMaxTimer = null;

function wireIntro() {
    const screen = els.introScreen;
    const video = els.introVideo;
    const skip = els.skipIntro;
    if (!screen) { revealPortal(); return; }

    const revealSkip = () => screen.classList.add('intro-ready');

    if (video) {
        video.addEventListener('loadeddata', () => {
            revealSkip();
            const p = video.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        }, { once: true });

        video.addEventListener('ended', () => finishIntro(), { once: true });

        video.addEventListener('error', () => {
            revealSkip();
            clearTimeout(introFallbackTimer);
            introFallbackTimer = setTimeout(() => finishIntro(), 1400);
        }, { once: true });
    }

    // Tampilkan SKIP paling lambat 2,5 detik walau video masih buffering
    introFallbackTimer = setTimeout(revealSkip, 2500);

    // Pengaman: intro tidak boleh menggantung walau video bermasalah
    introMaxTimer = window.setTimeout(() => finishIntro(), 52000);

    if (skip) skip.addEventListener('click', finishIntro, { once: true });
}

function finishIntro() {
    if (introFinished) return;
    introFinished = true;
    clearTimeout(introFallbackTimer);
    clearTimeout(introMaxTimer);

    const screen = els.introScreen;
    const video = els.introVideo;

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
function showNotifications() {
    const items = document.querySelectorAll('[data-notif]');
    items.forEach((el, i) => {
        window.setTimeout(() => el.classList.add('show'), 260 + i * 130);
    });
}

function wireNotifications() {
    const stack = els.notifStack;
    if (!stack) return;
    stack.addEventListener('click', e => {
        const btn = e.target.closest('.notif-close');
        if (!btn) return;
        playSfx();
        const notif = btn.closest('[data-notif]');
        if (!notif) return;
        notif.classList.remove('show');
        notif.classList.add('closing');           // bergeser masuk ke pojok kiri
        window.setTimeout(() => { notif.style.display = 'none'; }, 620);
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

    const clearClasses = el => {
        el.classList.remove('rv-in', 'rv-hidden-down', 'rv-hidden-up', 'rv-exit-up', 'rv-exit-down');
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
            clearClasses(el);

            if (visible) {
                el.classList.add('rv-in');
            } else if (dir >= 0) {
                el.classList.add(rect.top < 0 ? 'rv-exit-up' : 'rv-hidden-down');
            } else {
                el.classList.add(rect.top < 0 ? 'rv-hidden-up' : 'rv-exit-down');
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
        const el = els['ping-val'];
        if (el) {
            el.innerText = p;
            el.style.color = p < 50 ? '#38e3ad' : '#f0b866';
        }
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

/* ── Navigasi dengan transisi ringan ──────────────────────── */
function goto(url, target) {
    playSfx();
    const overlay = els.routeOverlay;
    if (!overlay) { window.location.href = url; return; }

    const text = els.routeText;
    if (text) text.textContent = 'CONNECTING TO ' + String(target || '').toUpperCase();
    overlay.classList.add('open');
    window.setTimeout(() => { window.location.href = url; }, 560);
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
        if (notif) {
            notif.classList.remove('show');
            notif.classList.add('closing');
            window.setTimeout(() => { notif.style.display = 'none'; }, 620);
        }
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
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(() => {});
        });
    }
}
