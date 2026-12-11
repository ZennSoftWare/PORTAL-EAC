/* ============================================================
   EAC — QUIZZ OBSERVATORY
   Engine · motion · gameplay · Firebase realtime leaderboard
   ============================================================ */
(() => {
    'use strict';

    const DB_URL = 'https://quizzastronomi-default-rtdb.asia-southeast1.firebasedatabase.app';
    const QUESTION_TIME = 30;
    const TIMER_CIRCUMFERENCE = 2 * Math.PI * 34;
    const SCORE_CIRCUMFERENCE = 2 * Math.PI * 103;
    const EASE = 'cubic-bezier(.16,1,.3,1)';
    const EASE_FLUID = 'cubic-bezier(.25,1,.5,1)';
    const EASE_SPRING = 'cubic-bezier(.34,1.56,.64,1)';
    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
    const STORAGE = {
        name: 'eac-quiz-player-name',
        sound: 'eac-quiz-sound',
        board: 'eac-quiz-board-cache'
    };

    const CATEGORY_LABELS = {
        all: 'Semua materi',
        astronomi: 'Astronomi',
        fisika: 'Fisika',
        biologi: 'Biologi',
        sejarah: 'Sejarah',
        arkeologi: 'Arkeologi',
        matematika: 'Matematika'
    };
    const DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
    const BANK_FILES = Array.from({ length: 10 }, (_, i) => `questions/Q%26A${i + 1}.js`);

    const $ = id => document.getElementById(id);

    const els = {
        views: {
            home: $('view-home'),
            setup: $('view-setup'),
            quiz: $('view-quiz'),
            result: $('view-result'),
            leaderboard: $('view-leaderboard')
        },
        canvas: $('quizParticles'),
        headerLive: $('headerLive'),
        soundToggle: $('soundToggle'),
        startQuizBtn: $('startQuizBtn'),
        leaderboardBtn: $('leaderboardBtn'),
        setupBack: $('setupBack'),
        setupForm: $('setupForm'),
        playerName: $('playerName'),
        nameState: $('nameState'),
        nameError: $('nameError'),
        questionCount: $('questionCount'),
        questionCountValue: $('questionCountValue'),
        setupSummary: $('setupSummary'),
        bankState: $('bankState'),
        readyBtn: $('readyBtn'),
        readyLabel: $('readyLabel'),

        quizProgress: $('quizProgress'),
        quizTotal: $('quizTotal'),
        timer: $('timer'),
        timerRing: $('timerRing'),
        timerValue: $('timerValue'),
        endQuizBtn: $('endQuizBtn'),
        quizProgressFill: $('quizProgressFill'),
        questionCard: $('questionCard'),
        questionCategory: $('questionCategory'),
        questionDifficulty: $('questionDifficulty'),
        answerSigil: $('answerSigil'),
        questionText: $('questionText'),
        options: $('options'),
        feedbackText: $('feedbackText'),
        nextBtn: $('nextBtn'),
        nextLabel: $('nextLabel'),
        giveUpBtn: $('giveUpBtn'),

        resultRing: $('resultRing'),
        resultScore: $('resultScore'),
        resultCorrect: $('resultCorrect'),
        resultTotal: $('resultTotal'),
        resultRank: $('resultRank'),
        resultTop5: $('resultTop5'),
        resultUserRow: $('resultUserRow'),
        resultInitial: $('resultInitial'),
        resultName: $('resultName'),
        resultMeta: $('resultMeta'),
        resultUserScore: $('resultUserScore'),
        resultUserRank: $('resultUserRank'),
        resultSync: $('resultSync'),
        checkLeaderboardBtn: $('checkLeaderboardBtn'),
        resultLeaderboardBtn: $('resultLeaderboardBtn'),
        resultHomeBtn: $('resultHomeBtn'),

        leaderboardBack: $('leaderboardBack'),
        boardLive: $('boardLive'),
        boardUpdated: $('boardUpdated'),
        leaderboardList: $('leaderboardList'),
        boardEmpty: $('boardEmpty'),

        warningDialog: $('warningDialog'),
        warningOk: $('warningOk'),
        warningCount: $('warningCount'),
        warningBar: $('warningBar'),
        endDialog: $('endDialog'),
        endCancel: $('endCancel'),
        endConfirm: $('endConfirm'),
        toast: $('toast'),
        liveRegion: $('liveRegion')
    };

    const state = {
        view: 'home',
        bank: [],
        bankReady: false,
        bankError: false,
        bankPromise: null,
        config: null,
        questions: [],
        index: 0,
        total: 0,
        correct: 0,
        answered: 0,
        locked: true,
        transitioning: false,
        finished: false,
        startedAt: 0,
        endedAt: 0,
        autoNext: 0,
        autoDelay: 0,
        timer: {
            raf: 0,
            interval: 0,
            deadline: 0,
            remaining: QUESTION_TIME * 1000,
            paused: false,
            running: false,
            lastTick: QUESTION_TIME,
            warned: false
        },
        warningActive: false,
        warningRaf: 0,
        warningTimer: 0,
        warningDeadline: 0,
        endOpen: false,
        leaderboardReturn: 'home',
        board: [],
        boardFetchedAt: 0,
        boardSource: '',
        entry: null,
        entryKey: '',
        saved: false,
        resultRendered: false,
        es: null,
        poll: 0,
        sound: true,
        soundCtx: null,
        toastTimer: 0,
        particles: null,
        lastFocus: null
    };

    /* ────────────────────────────────────────────────────────
       BOOT
       ──────────────────────────────────────────────────────── */
    function init() {
        loadSettings();
        bindEvents();
        updateRange();
        updateSummary();
        initParticles();
        initReveal();
        loadBoardCache();
        renderBoard();
        requestAnimationFrame(() => requestAnimationFrame(initAssembly));
        loadBank().catch(() => {});
        setFirebaseState('idle');
    }

    /* ────────────────────────────────────────────────────────
       UTILITIES
       ──────────────────────────────────────────────────────── */
    function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

    function formatNumber(n) {
        try { return Number(n).toLocaleString('id-ID'); }
        catch (err) { return String(n); }
    }

    function shuffle(list) {
        const arr = list.slice();
        for (let i = arr.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function initials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        return parts.slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
    }

    function categoryLabel(key) {
        return CATEGORY_LABELS[key] || String(key || 'Semua materi');
    }

    function difficultyLabel(key) {
        return DIFFICULTY_LABELS[key] || String(key || 'Medium');
    }

    function formatDuration(seconds) {
        const sec = Math.max(0, Math.round(Number(seconds) || 0));
        if (sec < 60) return `${sec} dtk`;
        const min = Math.floor(sec / 60);
        const rest = sec % 60;
        return `${min}m ${String(rest).padStart(2, '0')}s`;
    }

    function formatClock(value) {
        const date = value ? new Date(value) : new Date();
        try {
            return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        } catch (err) {
            return '—';
        }
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function readStorage(key, fallback) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : value;
        } catch (err) { return fallback; }
    }

    function writeStorage(key, value) {
        try { localStorage.setItem(key, value); } catch (err) { /* storage penuh */ }
    }

    function isReduced() { return REDUCED.matches; }

    function showToast(message) {
        if (!els.toast) return;
        window.clearTimeout(state.toastTimer);
        els.toast.textContent = message;
        els.toast.classList.add('is-visible');
        state.toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 2800);
    }

    function announce(message) {
        if (els.liveRegion) els.liveRegion.textContent = message;
    }

    /* ────────────────────────────────────────────────────────
       VIEW ROUTING
       ──────────────────────────────────────────────────────── */
    function showView(name) {
        if (!els.views[name]) return;
        state.view = name;
        Object.entries(els.views).forEach(([key, view]) => {
            if (!view) return;
            if (key === name) {
                view.hidden = false;
                view.classList.remove('is-entering');
                void view.offsetWidth;
                view.classList.add('is-entering');
                window.setTimeout(() => view.classList.remove('is-entering'), 900);
                if (key === 'setup' || key === 'result' || key === 'leaderboard') {
                    stageView(view);
                }
            } else {
                view.hidden = true;
            }
        });

        if (name !== 'leaderboard') disconnectLeaderboard();
        window.scrollTo(0, 0);

        if (name === 'setup') {
            window.setTimeout(() => {
                if (state.view !== 'setup') return;
                if (els.playerName && !els.playerName.value) els.playerName.focus();
                syncReady();
            }, 520);
        }
        if (name === 'leaderboard') openLeaderboard();
    }

    function stageView(view) {
        const items = Array.from(view.querySelectorAll('[data-view-stagger]'));
        items.forEach((item, index) => item.style.setProperty('--stagger-index', String(index)));
        view.classList.remove('is-staged');
        if (isReduced()) {
            view.classList.add('is-staged');
            return;
        }
        requestAnimationFrame(() => requestAnimationFrame(() => view.classList.add('is-staged')));
    }

    /* ────────────────────────────────────────────────────────
       INITIAL ASSEMBLY — from one central point
       ──────────────────────────────────────────────────────── */
    function initAssembly() {
        const items = Array.from(document.querySelectorAll('[data-assemble]'))
            .filter(el => el.offsetParent !== null);

        if (isReduced() || !items.length) {
            document.body.classList.remove('is-assembling');
            return;
        }

        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const animations = items.map((el, index) => {
            const rect = el.getBoundingClientRect();
            const dx = (cx - (rect.left + rect.width / 2)) * 0.62;
            const dy = (cy - (rect.top + rect.height / 2)) * 0.62;
            return el.animate([
                { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.84)`, opacity: 0, filter: 'blur(7px)' },
                { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, filter: 'blur(0)' }
            ], {
                duration: 1120,
                delay: 180 + index * 96,
                easing: EASE,
                fill: 'both'
            });
        });

        Promise.all(animations.map(anim => anim.finished.catch(() => {}))).then(() => {
            document.body.classList.remove('is-assembling');
            animations.forEach(anim => {
                try { anim.cancel(); } catch (err) { /* noop */ }
            });
        });
        window.setTimeout(() => document.body.classList.remove('is-assembling'), 2800);
    }

    /* ────────────────────────────────────────────────────────
       SCROLL REVEAL — bidirectional, direction aware
       ──────────────────────────────────────────────────────── */
    function initReveal() {
        const items = Array.from(document.querySelectorAll('[data-reveal]'));
        if (!items.length) return;

        if (isReduced()) {
            items.forEach(el => el.classList.add('is-revealed'));
            return;
        }

        let lastY = window.scrollY;
        let ticking = false;
        document.body.dataset.scrollDirection = 'down';

        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                const y = window.scrollY;
                const direction = y > lastY + 2 ? 'down' : y < lastY - 2 ? 'up' : document.body.dataset.scrollDirection;
                document.body.dataset.scrollDirection = direction;
                lastY = y;
                ticking = false;
            });
        }, { passive: true });

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                const el = entry.target;
                if (entry.isIntersecting) {
                    const group = el.parentElement
                        ? Array.from(el.parentElement.querySelectorAll(':scope > [data-reveal]'))
                        : [el];
                    const index = Math.max(0, group.indexOf(el));
                    const direction = document.body.dataset.scrollDirection;
                    const delay = isReduced() ? 0 : (direction === 'up' ? Math.min(index, 2) * 45 : index * 85);
                    el.style.setProperty('--reveal-delay', `${delay}ms`);
                    el.classList.add('is-revealed');
                } else {
                    el.classList.remove('is-revealed');
                }
            });
        }, { threshold: 0.14, rootMargin: '0px 0px -7% 0px' });

        items.forEach(el => observer.observe(el));
    }

    /* ────────────────────────────────────────────────────────
       PARTICLES — drifting astral dust
       ──────────────────────────────────────────────────────── */
    function initParticles() {
        const canvas = els.canvas;
        if (!canvas || isReduced()) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let dots = [];
        let raf = 0;

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = clamp(window.devicePixelRatio || 1, 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = width < 680 ? 34 : width < 1100 ? 56 : 82;
            dots = Array.from({ length: count }, () => {
                const depth = Math.random();
                return {
                    x: Math.random() * width,
                    y: Math.random() * height,
                    r: .45 + depth * 1.35,
                    vx: (Math.random() - .5) * .16 * (depth + .4),
                    vy: -.05 - Math.random() * .13 * (depth + .4),
                    alpha: .12 + depth * .4,
                    phase: Math.random() * Math.PI * 2,
                    speed: .004 + Math.random() * .008,
                    warm: Math.random() > .66
                };
            });
            state.particles = { dots };
        }

        function draw() {
            ctx.clearRect(0, 0, width, height);
            for (const dot of dots) {
                dot.phase += dot.speed;
                dot.x += dot.vx;
                dot.y += dot.vy;
                if (dot.y < -8) { dot.y = height + 8; dot.x = Math.random() * width; }
                if (dot.x < -8) dot.x = width + 8;
                if (dot.x > width + 8) dot.x = -8;
                const twinkle = .72 + Math.sin(dot.phase) * .28;
                const alpha = dot.alpha * twinkle;
                const color = dot.warm ? `rgba(214, 190, 151, ${alpha})` : `rgba(176, 200, 214, ${alpha})`;
                if (dot.r > 1.2) {
                    ctx.beginPath();
                    ctx.fillStyle = dot.warm ? `rgba(214, 190, 151, ${alpha * .16})` : `rgba(176, 200, 214, ${alpha * .16})`;
                    ctx.arc(dot.x, dot.y, dot.r * 3.6, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.fillStyle = color;
                ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
                ctx.fill();
            }
            raf = requestAnimationFrame(draw);
        }

        resize();
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', () => {
            cancelAnimationFrame(raf);
            if (!document.hidden) raf = requestAnimationFrame(draw);
        });
        raf = requestAnimationFrame(draw);
    }

    /* ────────────────────────────────────────────────────────
       SETTINGS
       ──────────────────────────────────────────────────────── */
    function loadSettings() {
        const storedName = readStorage(STORAGE.name, '');
        if (storedName && els.playerName) els.playerName.value = storedName.slice(0, 24);

        const storedSound = readStorage(STORAGE.sound, 'on');
        state.sound = storedSound !== 'off';
        updateSoundToggle();
        updateNameState();
    }

    function updateSoundToggle() {
        if (!els.soundToggle) return;
        els.soundToggle.setAttribute('aria-pressed', state.sound ? 'false' : 'true');
        els.soundToggle.setAttribute('aria-label', state.sound ? 'Matikan suara dan getar' : 'Nyalakan suara dan getar');
    }

    /* ────────────────────────────────────────────────────────
       QUESTION BANK
       ──────────────────────────────────────────────────────── */
    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = () => resolve(src);
            script.onerror = () => {
                script.remove();
                reject(new Error(`Gagal memuat ${src}`));
            };
            document.head.appendChild(script);
        });
    }

    function loadBank() {
        if (state.bankReady) return Promise.resolve(state.bank);
        if (state.bankPromise) return state.bankPromise;

        state.bankError = false;
        setBankState('loading', 'Memuat bank soal...');
        syncReady();

        try { window.EAC_QUIZ_BANK = []; } catch (err) { /* noop */ }

        state.bankPromise = Promise.all(BANK_FILES.map(loadScript))
            .then(() => {
                const raw = Array.isArray(window.EAC_QUIZ_BANK) ? window.EAC_QUIZ_BANK : [];
                const seen = new Set();
                const bank = [];
                raw.forEach(item => {
                    if (!item || typeof item.q !== 'string' || !Array.isArray(item.o) || item.o.length !== 4) return;
                    if (!Number.isInteger(item.a) || item.a < 0 || item.a > 3) return;
                    if (item.o.some(option => typeof option !== 'string' || !option.trim())) return;
                    if (!CATEGORY_LABELS[item.c] || item.c === 'all') return;
                    if (!DIFFICULTY_LABELS[item.d]) return;
                    const fingerprint = item.q.trim().toLowerCase();
                    if (seen.has(fingerprint)) return;
                    seen.add(fingerprint);
                    bank.push(item);
                });

                if (bank.length < 1000) throw new Error(`Bank soal belum lengkap (${bank.length}/1000)`);
                state.bank = bank;
                state.bankReady = true;
                state.bankError = false;
                updateBankCounts();
                setBankState('ready', `${formatNumber(bank.length)} soal tersedia`);
                syncReady();
                return bank;
            })
            .catch(error => {
                state.bankReady = false;
                state.bankError = true;
                setBankState('error', 'Bank gagal dimuat · coba lagi');
                syncReady();
                throw error;
            })
            .finally(() => {
                state.bankPromise = null;
            });

        return state.bankPromise;
    }

    function updateBankCounts() {
        const counts = state.bank.reduce((acc, item) => {
            acc[item.c] = (acc[item.c] || 0) + 1;
            return acc;
        }, {});
        document.querySelectorAll('[data-bank-count]').forEach(el => {
            const key = el.dataset.bankCount;
            if (counts[key]) el.textContent = formatNumber(counts[key]);
        });
        const allCount = document.querySelector('.choice--all .choice__count');
        if (allCount) allCount.textContent = formatNumber(state.bank.length);
    }

    function setBankState(kind, text) {
        if (!els.bankState) return;
        els.bankState.classList.remove('is-ready', 'is-error');
        if (kind === 'ready') els.bankState.classList.add('is-ready');
        if (kind === 'error') els.bankState.classList.add('is-error');
        els.bankState.innerHTML = `<i aria-hidden="true"></i> ${escapeHtml(text)}`;
    }

    function syncReady() {
        if (!els.readyBtn) return;
        const ready = state.bankReady && validName();
        els.readyBtn.disabled = state.bankError ? !validName() : !ready;
        if (els.readyLabel) {
            els.readyLabel.textContent = state.bankError ? 'Coba Muat Ulang' : 'Siap Quizz!';
        }
    }

    /* ────────────────────────────────────────────────────────
       SETUP FORM
       ──────────────────────────────────────────────────────── */
    function validName() {
        return Boolean(els.playerName && els.playerName.value.trim().length > 0);
    }

    function updateNameState() {
        if (!els.playerName) return;
        const value = els.playerName.value.trim();
        const valid = value.length > 0;
        if (els.nameState) {
            els.nameState.textContent = valid ? 'SIAP' : 'WAJIB';
            els.nameState.classList.toggle('is-valid', valid);
        }
        if (valid) setNameError('');
        syncReady();
    }

    function setNameError(message) {
        if (!els.nameError) return;
        els.nameError.textContent = message;
        els.nameError.classList.toggle('is-visible', Boolean(message));
    }

    function selectedRadio(name) {
        const input = document.querySelector(`input[name="${name}"]:checked`);
        return input ? input.value : '';
    }

    function collectConfig() {
        const name = els.playerName ? els.playerName.value.trim().replace(/\s+/g, ' ') : '';
        if (!name) {
            setNameError('Tulis nama penjelajah terlebih dahulu.');
            if (els.playerName) els.playerName.focus();
            return null;
        }
        if (name.length > 24) {
            setNameError('Nama maksimal 24 karakter.');
            return null;
        }
        return {
            name,
            category: selectedRadio('category') || 'all',
            difficulty: selectedRadio('difficulty') || 'medium',
            count: clamp(Number(els.questionCount ? els.questionCount.value : 20) || 20, 10, 50)
        };
    }

    function updateRange() {
        if (!els.questionCount) return;
        const value = clamp(Number(els.questionCount.value) || 20, 10, 50);
        const progress = ((value - 10) / 40) * 100;
        els.questionCount.style.setProperty('--range-progress', `${progress}%`);
        if (els.questionCountValue) els.questionCountValue.textContent = String(value);
        updateSummary();
    }

    function updateSummary() {
        if (!els.setupSummary) return;
        const count = els.questionCount ? els.questionCount.value : '20';
        const category = categoryLabel(selectedRadio('category') || 'all');
        const difficulty = difficultyLabel(selectedRadio('difficulty') || 'medium');
        els.setupSummary.textContent = `${count} soal · ${category} · ${difficulty}`;
    }

    function persistName() {
        const name = els.playerName ? els.playerName.value.trim() : '';
        writeStorage(STORAGE.name, name.slice(0, 24));
    }

    /* ────────────────────────────────────────────────────────
       WARNING MODAL
       ──────────────────────────────────────────────────────── */
    function openWarning() {
        state.warningActive = true;
        state.warningDeadline = performance.now() + 5000;
        if (els.warningCount) els.warningCount.textContent = '5';
        if (els.warningBar) els.warningBar.style.transform = 'scaleX(1)';
        openModalLayer(els.warningDialog);
        window.setTimeout(() => { if (els.warningOk) els.warningOk.focus(); }, 120);
        window.clearTimeout(state.warningTimer);
        state.warningTimer = window.setTimeout(() => {
            if (state.warningActive) dismissWarning();
        }, 5000);
        warningFrame();
    }

    function warningFrame() {
        if (!state.warningActive) return;
        const remaining = Math.max(0, state.warningDeadline - performance.now()) / 1000;
        if (els.warningCount) els.warningCount.textContent = String(Math.ceil(remaining));
        if (els.warningBar) els.warningBar.style.transform = `scaleX(${clamp(remaining / 5, 0, 1)})`;
        if (remaining <= 0) {
            dismissWarning();
            return;
        }
        state.warningRaf = requestAnimationFrame(warningFrame);
    }

    function dismissWarning() {
        if (!state.warningActive) return;
        state.warningActive = false;
        window.clearTimeout(state.warningTimer);
        cancelAnimationFrame(state.warningRaf);
        closeModalLayer(els.warningDialog);
        launchQuiz();
    }

    async function launchQuiz() {
        if (!state.bankReady) {
            showToast('Menyiapkan bank soal...');
            try {
                await loadBank();
            } catch (error) {
                showToast('Bank soal gagal dimuat. Periksa koneksi lalu coba lagi.');
                showView('setup');
                return;
            }
        }
        startQuiz();
    }

    function startQuiz() {
        const config = collectConfig();
        if (!config) {
            showView('setup');
            return;
        }
        const pool = state.bank.filter(item => (
            (config.category === 'all' || item.c === config.category) &&
            item.d === config.difficulty
        ));
        if (!pool.length) {
            showToast('Tidak ada soal untuk kombinasi ini.');
            return;
        }

        const count = Math.min(config.count, pool.length);
        state.config = { ...config, count };
        state.questions = shuffle(pool).slice(0, count);
        state.total = count;
        state.index = 0;
        state.correct = 0;
        state.answered = 0;
        state.locked = false;
        state.transitioning = false;
        state.finished = false;
        state.startedAt = Date.now();
        state.endedAt = 0;
        state.entry = null;
        state.entryKey = '';
        state.saved = false;
        state.submitted = false;
        state.result = null;
        state.resultRendered = false;
        window.clearTimeout(state.autoNext);
        persistName();

        if (els.quizTotal) els.quizTotal.textContent = String(count);
        if (els.quizProgressFill) els.quizProgressFill.style.width = '0%';
        showView('quiz');
        renderQuestion();
        announce(`Quizz dimulai. ${count} soal, ${categoryLabel(config.category)}, tingkat ${difficultyLabel(config.difficulty)}.`);
    }

    /* ────────────────────────────────────────────────────────
       TIMER
       ──────────────────────────────────────────────────────── */
    function setTimerRing(ratio) {
        if (!els.timerRing) return;
        const r = clamp(ratio, 0, 1);
        els.timerRing.style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * (1 - r));
    }

    function setTimerLabel(seconds) {
        if (els.timerValue) els.timerValue.textContent = String(Math.max(0, Math.ceil(seconds)));
        if (els.timer) els.timer.setAttribute('aria-label', `Waktu tersisa ${Math.max(0, Math.ceil(seconds))} detik`);
    }

    function startTimer() {
        stopTimer();
        const t = state.timer;
        t.remaining = QUESTION_TIME * 1000;
        t.deadline = performance.now() + t.remaining;
        t.paused = false;
        t.running = true;
        t.lastTick = QUESTION_TIME;
        t.warned = false;
        if (els.timer) els.timer.classList.remove('is-warning', 'is-critical');
        setTimerRing(1);
        setTimerLabel(QUESTION_TIME);
        t.raf = requestAnimationFrame(timerFrame);
        t.interval = window.setInterval(timerFallback, 200);
    }

    function timerTick(now) {
        const t = state.timer;
        if (!t.running || t.paused || state.locked || state.finished) return false;
        const remaining = Math.min(QUESTION_TIME * 1000, Math.max(0, t.deadline - now));
        t.remaining = remaining;
        setTimerRing(remaining / (QUESTION_TIME * 1000));

        const seconds = Math.ceil(remaining / 1000);
        if (seconds !== t.lastTick) {
            t.lastTick = seconds;
            setTimerLabel(seconds);
            if (seconds <= 5 && seconds > 0) {
                if (els.timer) els.timer.classList.add('is-warning');
                if (seconds <= 3 && els.timer) els.timer.classList.add('is-critical');
                playTick(seconds);
                haptic(seconds <= 2 ? 28 : 14);
            }
        }

        if (remaining <= 0) {
            setTimerLabel(0);
            setTimerRing(0);
            stopTimer();
            resolveAnswer({ selected: null, reason: 'timeout' });
            return false;
        }
        return true;
    }

    function timerFrame(now) {
        if (!timerTick(now)) return;
        if (!state.timer.running) return;
        state.timer.raf = requestAnimationFrame(timerFrame);
    }

    function timerFallback() {
        if (!state.timer.running || state.timer.paused) return;
        timerTick(performance.now());
    }

    function stopTimer() {
        const t = state.timer;
        if (t.raf) cancelAnimationFrame(t.raf);
        if (t.interval) window.clearInterval(t.interval);
        t.raf = 0;
        t.interval = 0;
        t.running = false;
        t.paused = false;
    }

    function pauseTimer() {
        const t = state.timer;
        if (!t.running || t.paused) return;
        t.remaining = Math.min(QUESTION_TIME * 1000, Math.max(0, t.deadline - performance.now()));
        t.paused = true;
        if (t.raf) cancelAnimationFrame(t.raf);
        t.raf = 0;
    }

    function resumeTimer() {
        const t = state.timer;
        if (!t.running || !t.paused || state.locked || state.finished) return;
        t.paused = false;
        t.deadline = performance.now() + t.remaining;
        t.raf = requestAnimationFrame(timerFrame);
    }

    /* ────────────────────────────────────────────────────────
       QUESTION RENDERING
       ──────────────────────────────────────────────────────── */
    function updateQuizProgress() {
        if (els.quizProgress) els.quizProgress.textContent = String(Math.min(state.index + 1, state.total));
        if (els.quizTotal) els.quizTotal.textContent = String(state.total);
        if (els.quizProgressFill) {
            const ratio = state.total ? state.answered / state.total : 0;
            els.quizProgressFill.style.width = `${clamp(ratio * 100, 0, 100)}%`;
        }
    }

    function renderQuestion() {
        if (state.finished) return;
        const question = state.questions[state.index];
        if (!question) {
            finishQuiz('complete');
            return;
        }

        window.clearTimeout(state.autoNext);
        stopTimer();
        state.locked = true;

        if (els.questionCategory) els.questionCategory.textContent = categoryLabel(question.c);
        if (els.questionDifficulty) els.questionDifficulty.textContent = difficultyLabel(question.d);
        if (els.questionText) els.questionText.textContent = question.q;

        if (els.feedbackText) {
            els.feedbackText.textContent = '';
            els.feedbackText.classList.remove('is-correct', 'is-wrong');
        }
        if (els.nextBtn) els.nextBtn.hidden = true;
        if (els.giveUpBtn) els.giveUpBtn.disabled = false;

        renderOptions(question);
        resetSigil();
        state.locked = false;
        state.transitioning = false;
        updateQuizProgress();

        if (els.questionCard && !isReduced()) {
            els.questionCard.getAnimations().forEach(anim => {
                try { anim.cancel(); } catch (err) { /* noop */ }
            });
            els.questionCard.animate([
                { transform: 'translate3d(0, 22px, 0) scale(.992)', opacity: 0 },
                { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 }
            ], { duration: 680, easing: EASE });
        }

        const delay = isReduced() ? 0 : 200;
        window.setTimeout(() => {
            if (state.view === 'quiz' && !state.locked && !state.finished) startTimer();
        }, delay);
    }

    function renderOptions(question) {
        if (!els.options) return;
        els.options.innerHTML = '';
        const keys = ['A', 'B', 'C', 'D'];
        question.o.forEach((option, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'option';
            button.dataset.index = String(index);

            const key = document.createElement('span');
            key.className = 'option__key';
            key.textContent = keys[index] || String(index + 1);

            const text = document.createElement('span');
            text.className = 'option__text';
            text.textContent = option;

            button.append(key, text);
            button.addEventListener('click', () => resolveAnswer({ selected: index, reason: 'choice' }));
            els.options.appendChild(button);
        });
    }

    function resetSigil() {
        const stage = els.answerSigil;
        if (!stage) return;
        const questionIcon = stage.querySelector('.answer-icon--question');
        stage.classList.remove('is-correct', 'is-wrong');
        stage.querySelectorAll('.answer-icon').forEach(icon => {
            icon.getAnimations().forEach(anim => {
                try { anim.cancel(); } catch (err) { /* noop */ }
            });
        });
        if (questionIcon && !isReduced()) {
            questionIcon.animate([
                { transform: 'translateX(-165%) rotate(-9deg)' },
                { transform: 'translateX(0) rotate(0)' }
            ], { duration: 760, easing: EASE_SPRING });
        }
    }

    function animateSigil(kind) {
        const stage = els.answerSigil;
        if (!stage) return;
        const questionIcon = stage.querySelector('.answer-icon--question');
        const target = stage.querySelector(kind === 'correct' ? '.answer-icon--correct' : '.answer-icon--wrong');
        if (!questionIcon || !target) return;

        if (isReduced()) {
            stage.classList.remove('is-correct', 'is-wrong');
            stage.classList.add(kind === 'correct' ? 'is-correct' : 'is-wrong');
            return;
        }

        questionIcon.getAnimations().forEach(anim => {
            try { anim.cancel(); } catch (err) { /* noop */ }
        });
        questionIcon.animate([
            { transform: 'translateX(0) rotate(0)' },
            { transform: 'translateX(160%) rotate(9deg)' }
        ], { duration: 330, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' });

        window.setTimeout(() => {
            stage.classList.remove('is-correct', 'is-wrong');
            stage.classList.add(kind === 'correct' ? 'is-correct' : 'is-wrong');
            target.getAnimations().forEach(anim => {
                try { anim.cancel(); } catch (err) { /* noop */ }
            });
            target.animate([
                { transform: 'translateX(-165%) rotate(-9deg)' },
                { transform: 'translateX(0) rotate(0)' }
            ], { duration: 720, easing: EASE_SPRING, fill: 'both' });
        }, 190);
    }

    /* ────────────────────────────────────────────────────────
       ANSWER FLOW
       ──────────────────────────────────────────────────────── */
    function resolveAnswer({ selected, reason }) {
        if (state.locked || state.finished || state.view !== 'quiz') return;
        const question = state.questions[state.index];
        if (!question) return;

        state.locked = true;
        stopTimer();
        window.clearTimeout(state.autoNext);
        state.answered += 1;

        const isCorrect = selected !== null && selected === question.a;
        if (isCorrect) state.correct += 1;

        const buttons = Array.from(els.options.querySelectorAll('.option'));
        buttons.forEach((button, index) => {
            button.disabled = true;
            button.classList.remove('is-correct', 'is-wrong', 'is-dimmed');
            if (index === question.a) button.classList.add('is-correct');
            else if (selected !== null && index === selected) button.classList.add('is-wrong');
            else button.classList.add('is-dimmed');
        });

        const correctText = question.o[question.a];
        let feedback = 'Correct';
        if (!isCorrect) {
            if (reason === 'timeout') feedback = `Waktu habis! Jawaban benar: ${correctText}`;
            else if (reason === 'giveup') feedback = `Nyerah! Jawaban benar: ${correctText}`;
            else feedback = `Wrong! Jawaban benar: ${correctText}`;
        }

        if (els.feedbackText) {
            els.feedbackText.textContent = feedback;
            els.feedbackText.classList.toggle('is-correct', isCorrect);
            els.feedbackText.classList.toggle('is-wrong', !isCorrect);
        }
        if (els.giveUpBtn) els.giveUpBtn.disabled = true;

        animateSigil(isCorrect ? 'correct' : 'wrong');
        updateQuizProgress();

        if (isCorrect) {
            playCorrect();
            haptic(18);
        } else if (reason === 'timeout') {
            playTimeout();
            haptic([160, 80, 160]);
            shakeCard();
        } else if (reason === 'giveup') {
            playGiveUp();
            haptic([90, 60, 90]);
            shakeCard();
        } else {
            playWrong();
            haptic([55, 40, 75]);
        }

        const last = state.index >= state.total - 1;
        setNextButton(last);
        if (els.nextBtn) els.nextBtn.hidden = false;

        const delay = last ? 3200 : isCorrect ? 1650 : reason === 'timeout' ? 2500 : 2250;
        scheduleAutoNext(delay);
        announce(isCorrect ? 'Jawaban benar.' : `Jawaban salah. Jawaban benar ${correctText}.`);
    }

    function setNextButton(last) {
        if (els.nextLabel) els.nextLabel.textContent = last ? 'Finish 🏁' : 'Lanjut';
        const svg = els.nextBtn ? els.nextBtn.querySelector('svg') : null;
        if (svg) {
            svg.innerHTML = last
                ? '<path d="M5 21V4m0 1h11l-2 4 2 4H5"></path>'
                : '<path d="M5 12h14M13 6l6 6-6 6"></path>';
        }
    }

    function shakeCard() {
        if (!els.questionCard || isReduced()) return;
        els.questionCard.animate([
            { transform: 'translateX(0)' },
            { transform: 'translateX(-7px)' },
            { transform: 'translateX(6px)' },
            { transform: 'translateX(-4px)' },
            { transform: 'translateX(2px)' },
            { transform: 'translateX(0)' }
        ], { duration: 480, easing: 'cubic-bezier(.36,.07,.19,.97)' });
    }

    function scheduleAutoNext(delay) {
        window.clearTimeout(state.autoNext);
        state.autoDelay = delay;
        state.autoNext = window.setTimeout(() => {
            if (document.querySelector('.modal-layer.is-open')) {
                scheduleAutoNext(900);
                return;
            }
            if (state.view === 'quiz' && !state.finished) advanceQuestion();
        }, delay);
    }

    function advanceQuestion() {
        if (state.finished || state.transitioning) return;
        window.clearTimeout(state.autoNext);
        if (state.index >= state.total - 1) {
            finishQuiz('complete');
            return;
        }

        state.transitioning = true;
        state.locked = true;
        stopTimer();
        const card = els.questionCard;
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            state.index += 1;
            renderQuestion();
            state.transitioning = false;
        };

        if (!card || isReduced()) {
            finish();
            return;
        }

        card.getAnimations().forEach(anim => {
            try { anim.cancel(); } catch (err) { /* noop */ }
        });
        const animation = card.animate([
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            { transform: 'translate3d(0, -16px, 0) scale(.988)', opacity: 0 }
        ], { duration: 240, easing: 'cubic-bezier(.55,0,.8,.4)' });
        animation.finished.catch(() => {}).then(finish);
        // Jaring pengaman: tetap lanjut walau frame/compositor tertahan.
        window.setTimeout(finish, 420);
    }

    function handleGiveUp() {
        if (state.locked || state.finished || state.view !== 'quiz') return;
        resolveAnswer({ selected: null, reason: 'giveup' });
    }

    function finishQuiz(reason) {
        if (state.finished) return;
        state.finished = true;
        state.locked = true;
        stopTimer();
        window.clearTimeout(state.autoNext);
        state.endedAt = Date.now();

        const total = state.total || state.questions.length;
        const correct = state.correct;
        const percent = total ? Math.round((correct / total) * 100) : 0;
        const duration = Math.max(0, Math.round((state.endedAt - state.startedAt) / 1000));

        state.result = {
            name: state.config ? state.config.name : 'Penjelajah',
            category: state.config ? state.config.category : 'all',
            difficulty: state.config ? state.config.difficulty : 'medium',
            total,
            correct,
            percent,
            duration,
            reason: reason || 'complete',
            createdAt: state.endedAt
        };

        if (els.quizProgressFill) els.quizProgressFill.style.width = '100%';
        renderResult();
        showView('result');
        if (reason === 'complete') playFinish();
        announce(`Quizz selesai. Skor ${percent} persen, ${correct} benar dari ${total} soal.`);
        submitScore();
    }

    /* ────────────────────────────────────────────────────────
       RESULT
       ──────────────────────────────────────────────────────── */
    function animateCounter(el, target, suffix = '', duration = 1200) {
        if (!el) return;
        if (isReduced()) {
            el.textContent = `${target}${suffix}`;
            return;
        }
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            el.textContent = `${target}${suffix}`;
        };
        const start = performance.now();
        const step = now => {
            if (done) return;
            const progress = clamp((now - start) / duration, 0, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = `${Math.round(target * eased)}${suffix}`;
            if (progress < 1) requestAnimationFrame(step);
            else finish();
        };
        requestAnimationFrame(step);
        window.setTimeout(finish, duration + 120);
    }

    function renderResult() {
        const result = state.result;
        if (!result) return;
        state.resultRendered = true;

        if (els.resultCorrect) els.resultCorrect.textContent = String(result.correct);
        if (els.resultTotal) els.resultTotal.textContent = String(result.total);
        if (els.resultRank) els.resultRank.textContent = '#—';
        if (els.resultName) els.resultName.textContent = result.name;
        if (els.resultInitial) els.resultInitial.textContent = initials(result.name);
        if (els.resultMeta) {
            els.resultMeta.textContent = `${result.total} soal · ${categoryLabel(result.category)} · ${difficultyLabel(result.difficulty)}`;
        }
        if (els.resultUserScore) els.resultUserScore.textContent = `${result.percent}%`;
        if (els.resultUserRank) els.resultUserRank.textContent = '#—';
        if (els.resultUserRow) els.resultUserRow.dataset.key = '';
        if (els.resultSync) {
            els.resultSync.textContent = 'Menyinkronkan skor ke Firebase...';
            els.resultSync.classList.remove('is-live', 'is-error');
        }
        if (els.resultTop5) {
            els.resultTop5.innerHTML = '<li class="leader-placeholder">Menyiapkan papan peringkat...</li>';
        }

        if (els.resultRing) {
            els.resultRing.getAnimations().forEach(anim => {
                try { anim.cancel(); } catch (err) { /* noop */ }
            });
            els.resultRing.style.transition = 'none';
            els.resultRing.style.strokeDashoffset = String(SCORE_CIRCUMFERENCE);
            void els.resultRing.getBoundingClientRect();
            requestAnimationFrame(() => {
                els.resultRing.style.transition = `stroke-dashoffset 1550ms ${EASE}`;
                els.resultRing.style.strokeDashoffset = String(SCORE_CIRCUMFERENCE * (1 - result.percent / 100));
            });
        }
        if (els.resultScore) {
            els.resultScore.textContent = '0%';
            animateCounter(els.resultScore, result.percent, '%', 1450);
        }

        renderResultBoard();
    }

    function combinedBoard() {
        const list = state.board.slice();
        if (state.entryKey && state.entry && !list.some(entry => entry.key === state.entryKey)) {
            list.push({ ...state.entry, key: state.entryKey });
        }
        return sortBoard(list);
    }

    function renderResultBoard() {
        if (!state.resultRendered) return;
        const list = combinedBoard();
        const top = list.slice(0, 5);
        if (els.resultTop5) {
            els.resultTop5.innerHTML = '';
            if (!top.length) {
                const placeholder = document.createElement('li');
                placeholder.className = 'leader-placeholder';
                placeholder.textContent = 'Belum ada penjelajah lain di papan peringkat.';
                els.resultTop5.appendChild(placeholder);
            } else {
                top.forEach((entry, index) => {
                    els.resultTop5.appendChild(buildBoardRow(entry, index + 1, entry.key === state.entryKey));
                });
            }
        }

        let rank = 0;
        if (state.saved && state.entryKey) {
            const found = list.findIndex(entry => entry.key === state.entryKey);
            rank = found >= 0 ? found + 1 : 0;
        }
        if (els.resultRank) els.resultRank.textContent = rank ? `#${rank}` : '#—';
        if (els.resultUserRank) els.resultUserRank.textContent = rank ? `#${rank}` : '#—';
        if (state.result) {
            if (els.resultName) els.resultName.textContent = state.result.name;
            if (els.resultInitial) els.resultInitial.textContent = initials(state.result.name);
            if (els.resultUserScore) els.resultUserScore.textContent = `${state.result.percent}%`;
        }
    }

    /* ────────────────────────────────────────────────────────
       FIREBASE — score submission
       ──────────────────────────────────────────────────────── */
    async function submitScore() {
        if (!state.result || state.submitted) return;
        state.submitted = true;
        const result = state.result;
        const entry = {
            name: result.name,
            score: result.percent,
            correct: result.correct,
            total: result.total,
            category: result.category,
            difficulty: result.difficulty,
            duration: result.duration,
            createdAt: result.createdAt
        };
        state.entry = entry;
        state.entryKey = '';
        state.saved = false;
        renderResultBoard();
        setFirebaseState('connecting');

        try {
            const response = await fetch(`${DB_URL}/leaderboard.json`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            });
            if (!response.ok) throw new Error(`Firebase HTTP ${response.status}`);
            const data = await response.json();
            if (!data || !data.name) throw new Error('Firebase tidak mengembalikan kunci skor.');
            state.entryKey = data.name;
            state.saved = true;
            if (els.resultSync) {
                els.resultSync.textContent = 'Skor tersinkron ke Firebase.';
                els.resultSync.classList.remove('is-error');
                els.resultSync.classList.add('is-live');
            }
            renderResultBoard();
        } catch (error) {
            state.saved = false;
            setFirebaseState('offline');
            if (els.resultSync) {
                els.resultSync.textContent = 'Offline — skor belum tersinkron ke Firebase.';
                els.resultSync.classList.remove('is-live');
                els.resultSync.classList.add('is-error');
            }
            renderResultBoard();
            return;
        }

        try {
            await fetchBoard();
            setFirebaseState('live');
        } catch (error) {
            setFirebaseState('offline');
            loadBoardCache();
            renderBoard();
            renderResultBoard();
        }
    }

    /* ────────────────────────────────────────────────────────
       FIREBASE — realtime board
       ──────────────────────────────────────────────────────── */
    function normalizeEntry(value, key) {
        if (!value || typeof value !== 'object') return null;
        const name = String(value.name || '').trim().slice(0, 24);
        const score = Number(value.score);
        const correct = Number(value.correct);
        const total = Number(value.total);
        if (!name || !Number.isFinite(score) || !Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return null;
        return {
            key: String(key || ''),
            name,
            score: clamp(Math.round(score), 0, 100),
            correct: clamp(Math.round(correct), 0, Math.round(total)),
            total: Math.round(total),
            category: CATEGORY_LABELS[value.category] ? value.category : 'all',
            difficulty: DIFFICULTY_LABELS[value.difficulty] ? value.difficulty : 'medium',
            duration: Math.max(0, Number(value.duration) || 0),
            createdAt: Number(value.createdAt) || 0
        };
    }

    function parseBoard(data) {
        if (!data || typeof data !== 'object') return [];
        return sortBoard(Object.entries(data)
            .map(([key, value]) => normalizeEntry(value, key))
            .filter(Boolean));
    }

    function sortBoard(list) {
        return list.slice().sort((a, b) => (
            b.score - a.score ||
            b.correct - a.correct ||
            a.duration - b.duration ||
            a.createdAt - b.createdAt ||
            a.name.localeCompare(b.name)
        ));
    }

    async function fetchBoard() {
        const response = await fetch(`${DB_URL}/leaderboard.json`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`Firebase HTTP ${response.status}`);
        const data = await response.json();
        state.board = parseBoard(data);
        state.boardFetchedAt = Date.now();
        state.boardSource = 'firebase';
        cacheBoard();
        renderBoard();
        if (state.resultRendered) renderResultBoard();
        return state.board;
    }

    function cacheBoard() {
        try {
            localStorage.setItem(STORAGE.board, JSON.stringify({
                at: state.boardFetchedAt || Date.now(),
                board: state.board.slice(0, 50)
            }));
        } catch (err) { /* storage penuh */ }
    }

    function loadBoardCache() {
        try {
            const raw = localStorage.getItem(STORAGE.board);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            const list = Array.isArray(parsed && parsed.board) ? parsed.board : Array.isArray(parsed) ? parsed : [];
            const clean = list.map((item, index) => normalizeEntry(item, item.key || `cache-${index}`)).filter(Boolean);
            if (clean.length) {
                state.board = sortBoard(clean);
                state.boardFetchedAt = Number(parsed && parsed.at) || 0;
                state.boardSource = 'cache';
            }
        } catch (err) { /* cache rusak */ }
    }

    function buildBoardRow(entry, rank, highlight) {
        const li = document.createElement('li');
        li.className = 'leader-row';
        li.dataset.rank = String(rank);
        if (highlight) li.classList.add('is-user');

        const rankEl = document.createElement('span');
        rankEl.className = 'leader-row__rank';
        rankEl.textContent = String(rank);

        const avatar = document.createElement('span');
        avatar.className = 'leader-row__avatar';
        avatar.textContent = initials(entry.name);

        const identity = document.createElement('span');
        identity.className = 'leader-row__identity';
        const name = document.createElement('strong');
        name.textContent = entry.name;
        const meta = document.createElement('small');
        meta.textContent = `${categoryLabel(entry.category)} · ${difficultyLabel(entry.difficulty)}`;
        identity.append(name, meta);

        const score = document.createElement('span');
        score.className = 'leader-row__score';
        const percent = document.createElement('strong');
        percent.textContent = `${entry.score}%`;
        const detail = document.createElement('small');
        detail.textContent = `${entry.correct}/${entry.total} · ${formatDuration(entry.duration)}`;
        score.append(percent, detail);

        li.append(rankEl, avatar, identity, score);
        return li;
    }

    function renderBoard() {
        if (!els.leaderboardList) return;
        const list = state.board.slice(0, 10);
        els.leaderboardList.innerHTML = '';
        list.forEach((entry, index) => {
            els.leaderboardList.appendChild(buildBoardRow(entry, index + 1, entry.key === state.entryKey));
        });
        if (els.boardEmpty) els.boardEmpty.hidden = list.length > 0;
        if (els.boardUpdated) {
            els.boardUpdated.textContent = state.boardFetchedAt
                ? `Diperbarui ${formatClock(state.boardFetchedAt)}`
                : 'Menunggu data';
        }
    }

    function openLeaderboard() {
        setFirebaseState('connecting');
        renderBoard();
        fetchBoard()
            .then(() => setFirebaseState('live'))
            .catch(() => {
                setFirebaseState('offline');
                loadBoardCache();
                renderBoard();
            });
        connectLeaderboard();
    }

    function connectLeaderboard() {
        disconnectLeaderboard();
        if (!('EventSource' in window)) {
            startPolling();
            return;
        }
        try {
            const source = new EventSource(`${DB_URL}/leaderboard.json`);
            state.es = source;

            source.addEventListener('open', () => {
                setFirebaseState('live');
                stopPolling();
            });

            source.addEventListener('put', event => {
                try {
                    const payload = JSON.parse(event.data);
                    applyStreamPayload(payload);
                    setFirebaseState('live');
                } catch (err) { /* payload parsial */ }
            });

            source.addEventListener('patch', () => {
                fetchBoard().catch(() => {});
            });

            source.onerror = () => {
                setFirebaseState('offline');
                try { source.close(); } catch (err) { /* noop */ }
                if (state.es === source) state.es = null;
                startPolling();
            };
        } catch (error) {
            startPolling();
        }
    }

    function applyStreamPayload(payload) {
        if (!payload || typeof payload !== 'object') return;
        const path = typeof payload.path === 'string' ? payload.path : '/';
        const segments = path.split('/').filter(Boolean);
        if (!segments.length) {
            state.board = parseBoard(payload.data);
        } else if (segments.length === 1) {
            const key = segments[0];
            const entry = normalizeEntry(payload.data, key);
            const next = state.board.filter(item => item.key !== key);
            if (entry) next.push(entry);
            state.board = sortBoard(next);
        } else {
            fetchBoard().catch(() => {});
            return;
        }
        state.boardFetchedAt = Date.now();
        state.boardSource = 'firebase';
        cacheBoard();
        renderBoard();
        if (state.resultRendered) renderResultBoard();
    }

    function disconnectLeaderboard() {
        if (state.es) {
            try { state.es.close(); } catch (err) { /* noop */ }
            state.es = null;
        }
        stopPolling();
    }

    function startPolling() {
        if (state.poll) return;
        state.poll = window.setInterval(() => {
            fetchBoard()
                .then(() => setFirebaseState('live'))
                .catch(() => setFirebaseState('offline'));
        }, 15000);
    }

    function stopPolling() {
        if (state.poll) {
            window.clearInterval(state.poll);
            state.poll = 0;
        }
    }

    function setFirebaseState(kind) {
        const headerText = {
            idle: 'FIREBASE',
            connecting: 'MENGHUBUNGKAN',
            live: 'FIREBASE LIVE',
            offline: 'FIREBASE OFFLINE'
        }[kind] || 'FIREBASE';
        if (els.headerLive) {
            els.headerLive.classList.toggle('is-live', kind === 'live');
            els.headerLive.classList.toggle('is-offline', kind === 'offline');
            const label = els.headerLive.querySelector('span');
            if (label) label.textContent = headerText;
        }
        if (els.boardLive) {
            els.boardLive.classList.toggle('is-live', kind === 'live');
            els.boardLive.classList.toggle('is-offline', kind === 'offline');
            const label = els.boardLive.querySelector('span');
            if (label) {
                label.textContent = {
                    idle: 'Menunggu',
                    connecting: 'Menghubungkan',
                    live: 'Realtime aktif',
                    offline: 'Mode offline'
                }[kind] || 'Menunggu';
            }
        }
    }

    /* ────────────────────────────────────────────────────────
       AUDIO & HAPTIC
       ──────────────────────────────────────────────────────── */
    function ensureAudio() {
        if (!state.sound) return null;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            if (!state.soundCtx) state.soundCtx = new Ctx();
            if (state.soundCtx.state === 'suspended') state.soundCtx.resume().catch(() => {});
            return state.soundCtx;
        } catch (err) {
            return null;
        }
    }

    function tone(frequency, duration, options = {}) {
        const ctx = ensureAudio();
        if (!ctx) return;
        const {
            type = 'sine',
            gain = .04,
            delay = 0,
            slide = 0
        } = options;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, frequency), start);
        if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), start + duration);
        amp.gain.setValueAtTime(0.0001, start);
        amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.012);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(amp).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.04);
    }

    function playCorrect() {
        tone(659.25, .13, { gain: .05 });
        tone(987.77, .24, { gain: .045, delay: .115 });
        tone(1318.51, .28, { gain: .026, delay: .22 });
    }

    function playWrong() {
        tone(196, .18, { type: 'sawtooth', gain: .028, slide: 132 });
        tone(146.83, .26, { type: 'square', gain: .018, delay: .14, slide: 92 });
    }

    function playTimeout() {
        tone(440, .16, { type: 'triangle', gain: .04, slide: 330 });
        tone(330, .2, { type: 'triangle', gain: .035, delay: .17, slide: 247 });
        tone(220, .34, { type: 'triangle', gain: .032, delay: .36, slide: 165 });
    }

    function playGiveUp() {
        tone(260, .24, { type: 'sine', gain: .032, slide: 170 });
        tone(130, .34, { type: 'triangle', gain: .026, delay: .2, slide: 95 });
    }

    function playTick(seconds) {
        tone(seconds <= 2 ? 1180 : 920, .045, { type: 'square', gain: .012 });
    }

    function playFinish() {
        [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
            tone(frequency, .32, { gain: .038, delay: index * .115 });
        });
    }

    function haptic(pattern) {
        if (!state.sound) return;
        if (navigator.vibrate) {
            try { navigator.vibrate(pattern); } catch (err) { /* noop */ }
        }
    }

    function toggleSound() {
        state.sound = !state.sound;
        writeStorage(STORAGE.sound, state.sound ? 'on' : 'off');
        updateSoundToggle();
        if (state.sound) {
            ensureAudio();
            tone(660, .1, { gain: .03 });
            tone(880, .16, { gain: .025, delay: .08 });
        }
    }

    /* ────────────────────────────────────────────────────────
       MODAL LAYERS
       ──────────────────────────────────────────────────────── */
    function openModalLayer(layer) {
        if (!layer) return;
        state.lastFocus = document.activeElement;
        layer.classList.add('is-open');
        layer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeModalLayer(layer) {
        if (!layer) return;
        layer.classList.remove('is-open');
        layer.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.modal-layer.is-open')) {
            document.body.classList.remove('modal-open');
        }
        if (state.lastFocus && typeof state.lastFocus.focus === 'function' && state.lastFocus.offsetParent !== null) {
            window.setTimeout(() => {
                try { state.lastFocus.focus(); } catch (err) { /* noop */ }
            }, 80);
        }
    }

    function openEndDialog() {
        if (state.view !== 'quiz' || state.finished || state.endOpen) return;
        state.endOpen = true;
        pauseTimer();
        window.clearTimeout(state.autoNext);
        openModalLayer(els.endDialog);
        window.setTimeout(() => { if (els.endCancel) els.endCancel.focus(); }, 130);
    }

    function closeEndDialog(resume) {
        if (!state.endOpen) return;
        state.endOpen = false;
        closeModalLayer(els.endDialog);
        if (!resume || state.finished) return;
        if (state.locked) {
            if (els.nextBtn && !els.nextBtn.hidden) scheduleAutoNext(1400);
        } else {
            resumeTimer();
        }
    }

    /* ────────────────────────────────────────────────────────
       EVENTS
       ──────────────────────────────────────────────────────── */
    function bindEvents() {
        if (els.startQuizBtn) els.startQuizBtn.addEventListener('click', () => showView('setup'));
        if (els.leaderboardBtn) {
            els.leaderboardBtn.addEventListener('click', () => {
                state.leaderboardReturn = 'home';
                showView('leaderboard');
            });
        }
        if (els.setupBack) els.setupBack.addEventListener('click', () => showView('home'));
        if (els.soundToggle) els.soundToggle.addEventListener('click', toggleSound);

        if (els.playerName) {
            els.playerName.addEventListener('input', () => {
                setNameError('');
                updateNameState();
            });
        }
        if (els.questionCount) els.questionCount.addEventListener('input', updateRange);
        if (els.setupForm) {
            els.setupForm.addEventListener('change', updateSummary);
            els.setupForm.addEventListener('submit', event => {
                event.preventDefault();
                if (!validName()) {
                    setNameError('Tulis nama penjelajah terlebih dahulu.');
                    if (els.playerName) els.playerName.focus();
                    return;
                }
                persistName();
                if (state.bankError) {
                    loadBank()
                        .then(() => showToast('Bank soal siap. Tekan Siap Quizz lagi.'))
                        .catch(() => showToast('Bank soal masih gagal dimuat. Periksa koneksi.'));
                    return;
                }
                openWarning();
            });
        }
        if (els.warningOk) els.warningOk.addEventListener('click', dismissWarning);

        if (els.nextBtn) {
            els.nextBtn.addEventListener('click', () => {
                if (state.transitioning) return;
                window.clearTimeout(state.autoNext);
                advanceQuestion();
            });
        }
        if (els.giveUpBtn) els.giveUpBtn.addEventListener('click', handleGiveUp);
        if (els.endQuizBtn) els.endQuizBtn.addEventListener('click', openEndDialog);
        if (els.endCancel) els.endCancel.addEventListener('click', () => closeEndDialog(true));
        if (els.endConfirm) {
            els.endConfirm.addEventListener('click', () => {
                closeEndDialog(false);
                finishQuiz('ended');
            });
        }
        if (els.endDialog) {
            els.endDialog.addEventListener('click', event => {
                if (event.target === els.endDialog) closeEndDialog(true);
            });
        }

        if (els.checkLeaderboardBtn) {
            els.checkLeaderboardBtn.addEventListener('click', () => {
                state.leaderboardReturn = 'result';
                showView('leaderboard');
            });
        }
        if (els.resultLeaderboardBtn) {
            els.resultLeaderboardBtn.addEventListener('click', () => {
                state.leaderboardReturn = 'result';
                showView('leaderboard');
            });
        }
        if (els.resultHomeBtn) els.resultHomeBtn.addEventListener('click', () => showView('home'));
        if (els.leaderboardBack) {
            els.leaderboardBack.addEventListener('click', () => {
                showView(state.leaderboardReturn === 'result' ? 'result' : 'home');
            });
        }

        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('online', () => {
            if (state.view === 'leaderboard') openLeaderboard();
        });
        window.addEventListener('offline', () => setFirebaseState('offline'));
    }

    function onKeyDown(event) {
        if (event.key === 'Escape') {
            if (state.endOpen) {
                event.preventDefault();
                closeEndDialog(true);
                return;
            }
            if (state.warningActive) return;
            if (state.view === 'quiz' && !state.finished) {
                event.preventDefault();
                openEndDialog();
                return;
            }
        }

        const openLayer = document.querySelector('.modal-layer.is-open');
        if (openLayer) {
            if (event.key === 'Tab') {
                const focusables = Array.from(openLayer.querySelectorAll('button:not(:disabled), [href], input, [tabindex]:not([tabindex="-1"])'))
                    .filter(el => el.offsetParent !== null);
                if (!focusables.length) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
            return;
        }

        if (state.view !== 'quiz' || state.finished) return;
        if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;

        if (!state.locked) {
            const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
            const key = event.key.toLowerCase();
            if (Object.prototype.hasOwnProperty.call(keyMap, key)) {
                event.preventDefault();
                resolveAnswer({ selected: keyMap[key], reason: 'choice' });
                return;
            }
        }

        if ((event.key === 'Enter' || event.key === ' ') && els.nextBtn && !els.nextBtn.hidden) {
            event.preventDefault();
            window.clearTimeout(state.autoNext);
            advanceQuestion();
        }
    }

    function onVisibilityChange() {
        if (document.hidden) {
            if (state.view === 'quiz' && state.timer.running) pauseTimer();
            return;
        }
        if (state.view === 'quiz' && state.timer.running && state.timer.paused && !state.locked && !state.finished && !state.endOpen && !state.warningActive) {
            resumeTimer();
        }
    }

    /* ────────────────────────────────────────────────────────
       GO
       ──────────────────────────────────────────────────────── */
    init();
})();
