/* ============================================================
   PORTAL REGISTRASI EAC — engine bersama registrasi 1 & 2
   Starfield + form + Firebase + kartu + transisi halaman hasil
   ============================================================ */
(function () {
    'use strict';

    const DIVISI = document.body.dataset.divisi || '1';
    const DIVISI_LABEL = DIVISI === '2' ? '02' : '01';
    const DB = window.EAC_DB || null;
    const WA_LINK = document.body.dataset.wa || '#';
    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RESULT_KEY = 'eac-registration-result-' + DIVISI;
    const PAGE_TITLE = 'Registrasi Divisi ' + DIVISI_LABEL + ' — EAC';

    const $ = id => document.getElementById(id);

    let cardDataUrl = '';
    let lastResult = null;
    let submitting = false;
    let successVisible = false;
    let registrationScrollY = 0;
    let profileFile = null;

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        initStarfield();
        wireNavigation();
        wireForm();
        wireResultActions();
        wireHistory();
        watchDatabase();
        restoreSuccessIfNeeded();
    }

    /* ── Starfield ───────────────────────────────────────── */
    function initStarfield() {
        const canvas = $('starfield');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        let width = window.innerWidth;
        let height = window.innerHeight;
        let stars = [];
        let rafId = 0;
        let running = false;
        let lastTime = 0;

        function makeStars() {
            const count = Math.min(230, Math.max(88, Math.round((width * height) / 7600)));
            stars = Array.from({ length: count }, () => {
                const depth = 0.28 + Math.random() * 0.72;
                return {
                    x: Math.random() * width,
                    y: Math.random() * height,
                    z: depth,
                    r: 0.28 + Math.random() * (0.55 + depth * 0.75),
                    vx: (0.018 + Math.random() * 0.075) * depth,
                    vy: (0.006 + Math.random() * 0.030) * depth,
                    alpha: 0.10 + Math.random() * 0.40,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.00035 + Math.random() * 0.00075,
                    warm: Math.random() < 0.08
                };
            });
        }

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            makeStars();
            if (REDUCED) drawStill();
        }

        function paintStar(star, time, moving) {
            if (moving) {
                const frame = Math.min(3, Math.max(0.2, (time - lastTime) / 16.667));
                star.x += star.vx * frame;
                star.y -= star.vy * frame;
                if (star.x > width + 2) star.x = -2;
                if (star.y < -2) star.y = height + 2;
            }
            const pulse = moving ? (0.72 + 0.28 * Math.sin(time * star.speed + star.phase)) : 1;
            const alpha = star.alpha * pulse;
            ctx.fillStyle = star.warm
                ? 'rgba(200,174,131,' + alpha.toFixed(3) + ')'
                : 'rgba(238,233,223,' + alpha.toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
            ctx.fill();
        }

        function drawStill() {
            ctx.clearRect(0, 0, width, height);
            stars.forEach(star => paintStar(star, 0, false));
        }

        function loop(time) {
            if (!running) return;
            if (!lastTime) lastTime = time;
            ctx.clearRect(0, 0, width, height);
            stars.forEach(star => paintStar(star, time, true));
            lastTime = time;
            rafId = window.requestAnimationFrame(loop);
        }

        function start() {
            if (REDUCED) { drawStill(); return; }
            if (running) return;
            running = true;
            lastTime = 0;
            rafId = window.requestAnimationFrame(loop);
        }

        function stop() {
            running = false;
            window.cancelAnimationFrame(rafId);
        }

        resize();
        start();

        window.addEventListener('resize', resize, { passive: true });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stop();
            else start();
        });
    }

    /* ── Navigation ──────────────────────────────────────── */
    function wireNavigation() {
        const back = $('back-btn');
        if (back) back.addEventListener('click', () => {
            window.location.href = '../../index.html';
        });

        const daftar = $('btn-daftar');
        if (daftar) daftar.addEventListener('click', () => {
            const target = $('form-section');
            if (target) target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        });

        const successBack = $('success-back');
        if (successBack) successBack.addEventListener('click', leaveSuccess);

        const cue = $('scroll-cue');
        if (cue) cue.addEventListener('click', () => {
            const target = $('card-section');
            if (target) target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        });
    }

    /* ── Form ────────────────────────────────────────────── */
    function wireForm() {
        const form = $('reg-form');
        if (!form) return;

        const profile = $('in-profile');
        const fileName = $('file-name');

        if (profile) {
            profile.addEventListener('change', () => {
                const file = profile.files && profile.files[0];
                clearFieldError('in-profile');
                if (!file) {
                    profileFile = null;
                    if (fileName) fileName.textContent = 'Belum ada file dipilih';
                    return;
                }
                if (!/^image\//.test(file.type)) {
                    profileFile = null;
                    profile.value = '';
                    if (fileName) fileName.textContent = 'Belum ada file dipilih';
                    setFieldError('in-profile', 'File harus berupa gambar (JPG, PNG, atau WEBP).');
                    return;
                }
                if (file.size > 8 * 1024 * 1024) {
                    profileFile = null;
                    profile.value = '';
                    if (fileName) fileName.textContent = 'Belum ada file dipilih';
                    setFieldError('in-profile', 'Ukuran foto maksimal 8 MB.');
                    return;
                }
                profileFile = file;
                if (fileName) fileName.textContent = file.name;
            });
        }

        form.querySelectorAll('input, select, textarea').forEach(input => {
            const clear = () => clearFieldError(input.id);
            input.addEventListener('input', clear);
            input.addEventListener('change', clear);
            input.addEventListener('blur', () => {
                if (input.value.trim()) clear();
            });
        });

        form.addEventListener('submit', handleSubmit);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (submitting) return;

        const form = $('reg-form');
        const submitBtn = $('submit-btn');
        const submitLabel = submitBtn ? submitBtn.querySelector('.submit-label') : null;
        const formAlert = $('form-alert');

        hideFormAlert();
        const values = readFormValues();
        const errors = validate(values);

        if (Object.keys(errors).length) {
            applyErrors(errors);
            return;
        }

        submitting = true;
        if (submitBtn) submitBtn.setAttribute('aria-busy', 'true');
        if (submitLabel) submitLabel.textContent = 'Mengirim pendaftaran';

        try {
            const profileData = profileFile ? await prepareProfile(profileFile) : '';
            const data = {
                nama: values.nama,
                umur: values.umur,
                status: values.status,
                tiktok: values.tiktok,
                alasan: values.alasan,
                tanggal: new Date().toISOString().slice(0, 10),
                id: String(Math.floor(Math.random() * 900) + 100)
            };

            await saveRegistration(data);

            try {
                await renderCard(data, profileData);
            } catch (cardError) {
                console.error('Kartu gagal dibuat:', cardError);
                cardDataUrl = '';
            }

            const result = Object.assign({}, data, {
                card: cardDataUrl,
                wa: WA_LINK
            });

            lastResult = result;
            persistResult(result);
            await enterSuccess(result);
        } catch (error) {
            console.error('Pendaftaran gagal:', error);
            if (error && error.field) {
                setFieldError(error.field, error.message);
            } else {
                showFormAlert('Pendaftaran belum terkirim. Periksa koneksi internet lalu coba lagi.');
            }
        } finally {
            submitting = false;
            document.body.classList.remove('is-transitioning');
            if (submitBtn) {
                submitBtn.removeAttribute('aria-busy');
                submitBtn.disabled = false;
                if (submitLabel) submitLabel.textContent = 'Kirim pendaftaran';
            }
        }
    }

    function readFormValues() {
        const value = id => {
            const el = $(id);
            return el ? String(el.value || '').trim() : '';
        };
        return {
            nama: value('in-nama').replace(/\s+/g, ' '),
            umur: value('in-umur'),
            status: value('in-status'),
            tiktok: value('in-tiktok'),
            alasan: value('in-alasan').replace(/\s+/g, ' ')
        };
    }

    function validate(values) {
        const errors = {};
        if (values.nama.length < 2) {
            errors['in-nama'] = 'Nama lengkap wajib diisi minimal 2 karakter.';
        } else if (values.nama.length > 60) {
            errors['in-nama'] = 'Nama lengkap maksimal 60 karakter.';
        } else if (!/^[\p{L}\p{M}.'’\- ]+$/u.test(values.nama)) {
            errors['in-nama'] = 'Nama hanya boleh berisi huruf, spasi, titik, atau tanda hubung.';
        }

        const age = Number(values.umur);
        if (!values.umur) {
            errors['in-umur'] = 'Umur wajib diisi.';
        } else if (!Number.isInteger(age) || age < 1 || age > 120) {
            errors['in-umur'] = 'Masukkan umur yang valid (1–120).';
        }

        if (!values.status) errors['in-status'] = 'Pilih status kamu.';
        if (values.tiktok.length > 70) errors['in-tiktok'] = 'Nama akun maksimal 70 karakter.';
        if (values.alasan.length < 5) {
            errors['in-alasan'] = 'Tulis alasan bergabung minimal 5 karakter.';
        } else if (values.alasan.length > 280) {
            errors['in-alasan'] = 'Alasan bergabung maksimal 280 karakter.';
        }

        return errors;
    }

    function fieldErrorId(fieldId) {
        return 'err-' + fieldId.replace(/^in-/, '');
    }

    function setFieldError(fieldId, message) {
        const input = $(fieldId);
        if (!input) return;
        const wrapper = input.closest('[data-field]');
        const error = $(fieldErrorId(fieldId));
        if (wrapper) wrapper.classList.add('invalid');
        if (error) error.textContent = message;
        input.setAttribute('aria-invalid', 'true');
    }

    function clearFieldError(fieldId) {
        const input = $(fieldId);
        if (!input) return;
        const wrapper = input.closest('[data-field]');
        const error = $(fieldErrorId(fieldId));
        if (wrapper) wrapper.classList.remove('invalid');
        if (error) error.textContent = '';
        input.removeAttribute('aria-invalid');
    }

    function applyErrors(errors) {
        document.querySelectorAll('[data-field]').forEach(field => field.classList.remove('invalid'));
        document.querySelectorAll('.field-error').forEach(error => { error.textContent = ''; });
        document.querySelectorAll('[aria-invalid="true"]').forEach(field => field.removeAttribute('aria-invalid'));

        let first = null;
        Object.keys(errors).forEach(id => {
            setFieldError(id, errors[id]);
            if (!first) first = $(id);
        });
        if (first) {
            first.focus({ preventScroll: true });
            first.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
        }
    }

    function showFormAlert(message) {
        const alert = $('form-alert');
        if (!alert) return;
        alert.textContent = message;
        alert.hidden = false;
        alert.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
    }

    function hideFormAlert() {
        const alert = $('form-alert');
        if (!alert) return;
        alert.hidden = true;
        alert.textContent = '';
    }

    function saveRegistration(data) {
        if (!DB) {
            return Promise.reject(new Error('Database pendaftaran belum siap.'));
        }
        const ref = DB.ref('pendaftar').push();
        const write = ref.set(data);
        return Promise.race([
            write,
            new Promise((resolve, reject) => {
                window.setTimeout(() => reject(new Error('Koneksi ke server pendaftaran terlalu lama.')), 15000);
            })
        ]);
    }

    /* ── Foto profil ─────────────────────────────────────── */
    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Foto tidak bisa dibaca.'));
            reader.readAsDataURL(file);
        });
    }

    function loadImage(src) {
        return new Promise(resolve => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = src;
        });
    }

    async function prepareProfile(file) {
        const raw = await readFileAsDataUrl(file);
        const image = await loadImage(raw);
        if (!image) throw new Error('Foto tidak bisa dibuka.');

        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 680;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Foto tidak bisa diproses.');
        ctx.fillStyle = '#0a0c0f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawImageCover(ctx, image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', .92);
    }

    function drawImageCover(ctx, image, x, y, w, h) {
        const imageRatio = image.width / image.height;
        const boxRatio = w / h;
        let sx = 0, sy = 0, sw = image.width, sh = image.height;
        if (imageRatio > boxRatio) {
            sw = image.height * boxRatio;
            sx = (image.width - sw) / 2;
        } else {
            sh = image.width / boxRatio;
            sy = (image.height - sh) / 2;
        }
        ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
    }

    /* ── Kartu anggota ───────────────────────────────────── */
    function roundedPath(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function waitForFonts() {
        if (!document.fonts || !document.fonts.ready) return Promise.resolve();
        return Promise.race([
            document.fonts.ready.catch(() => {}),
            new Promise(resolve => window.setTimeout(resolve, 1200))
        ]);
    }

    function fitText(ctx, text, x, y, maxWidth, weight, size) {
        let fontSize = size;
        do {
            ctx.font = weight + ' ' + fontSize + 'px Manrope, Arial, sans-serif';
            if (ctx.measureText(text).width <= maxWidth) break;
            fontSize -= 1;
        } while (fontSize > 15);
        ctx.fillText(text, x, y);
    }

    async function renderCard(data, profileData) {
        const canvas = $('id-card');
        if (!canvas) throw new Error('Kanvas kartu tidak ditemukan.');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Kanvas kartu tidak bisa digunakan.');

        await waitForFonts();

        const [template, emptyAvatar, profile] = await Promise.all([
            loadImage('../../assets/card-template.png'),
            loadImage('../../assets/avatar-empty.png'),
            profileData ? loadImage(profileData) : Promise.resolve(null)
        ]);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (template) {
            ctx.drawImage(template, 0, 0, canvas.width, canvas.height);
        } else {
            ctx.fillStyle = '#05070c';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Foto profil, dipotong mengikuti rasio bingkai kartu.
        ctx.save();
        roundedPath(ctx, 70, 170, 300, 340, 18);
        ctx.clip();
        const pic = profile || emptyAvatar;
        if (pic) {
            drawImageCover(ctx, pic, 70, 170, 300, 340);
        } else {
            ctx.fillStyle = '#151820';
            ctx.fillRect(70, 170, 300, 340);
        }
        ctx.restore();

        // Barcode acak mengikuti referensi kartu.
        const bx = 70, by = 540, bw = 300, bh = 80;
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#05070c';
        let px = bx + 8;
        while (px < bx + bw - 8) {
            const bar = 1 + Math.floor(Math.random() * 4);
            const barHeight = bh - 10 - (Math.random() < .15 ? Math.random() * 18 : 0);
            ctx.fillRect(px, by + 5, bar, barHeight);
            px += bar + 1 + Math.floor(Math.random() * 3);
        }

        // Divisi dan data anggota.
        ctx.fillStyle = '#00e5ff';
        ctx.font = '600 22px Manrope, Arial, sans-serif';
        ctx.fillText('DIVISI ' + DIVISI_LABEL, 565, 269);

        const values = [
            data.nama,
            data.umur + ' Tahun',
            data.status,
            data.tiktok || '-',
            data.alasan && data.alasan.length > 38 ? data.alasan.slice(0, 37) + '…' : data.alasan
        ];
        ctx.fillStyle = '#ffffff';
        values.forEach((value, index) => {
            fitText(ctx, String(value || ''), 640, 344 + index * 52, 485, '500', 24);
        });

        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.font = '500 15px Manrope, Arial, sans-serif';
        ctx.fillText('#' + data.id + '  //  ' + (data.tanggal || ''), 880, 635);

        try {
            cardDataUrl = canvas.toDataURL('image/png');
        } catch (error) {
            cardDataUrl = '';
            throw error;
        }
        return cardDataUrl;
    }

    function paintCanvasFromDataUrl(dataUrl) {
        const canvas = $('id-card');
        if (!canvas || !dataUrl) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const image = new Image();
        image.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        };
        image.src = dataUrl;
    }

    async function ensureCard() {
        if (cardDataUrl) return true;
        if (!lastResult) return false;
        try {
            await renderCard(lastResult, '');
            lastResult.card = cardDataUrl;
            persistResult(lastResult);
            return Boolean(cardDataUrl);
        } catch (error) {
            console.error('Gagal menyiapkan kartu:', error);
            return false;
        }
    }

    /* ── Hasil & modal ───────────────────────────────────── */
    function wireResultActions() {
        const preview = $('btn-preview');
        const download = $('btn-download');
        const join = $('btn-join');
        const modal = $('preview-modal');
        const modalImg = $('preview-img');
        const close = $('preview-close');

        if (preview) preview.addEventListener('click', async () => {
            const ready = await ensureCard();
            if (!ready || !modal || !modalImg) return;
            modalImg.src = cardDataUrl;
            modal.classList.add('open');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('modal-open');
        });

        if (download) download.addEventListener('click', async () => {
            const ready = await ensureCard();
            if (!ready) return;
            const link = document.createElement('a');
            link.download = 'EAC_KARTU_DIVISI_' + DIVISI + '.png';
            link.href = cardDataUrl;
            document.body.appendChild(link);
            link.click();
            link.remove();
        });

        if (join) join.addEventListener('click', () => {
            const opened = window.open(WA_LINK, '_blank', 'noopener,noreferrer');
            if (!opened) window.location.href = WA_LINK;
        });

        if (close && modal) close.addEventListener('click', closePreview);
        if (modal) modal.addEventListener('click', event => {
            if (event.target === modal) closePreview();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closePreview();
        });
    }

    function closePreview() {
        const modal = $('preview-modal');
        if (!modal || !modal.classList.contains('open')) return;
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
    }

    /* ── Transisi ke halaman hasil ───────────────────────── */
    function wait(ms) {
        return new Promise(resolve => window.setTimeout(resolve, ms));
    }

    async function enterSuccess(result) {
        lastResult = result;
        populateSuccess(result);

        if (REDUCED) {
            showSuccess({ push: true });
            window.scrollTo(0, 0);
            return;
        }

        document.body.classList.add('is-transitioning');
        await wait(420);
        showSuccess({ push: true });
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                document.body.classList.remove('is-transitioning');
            });
        });
    }

    function populateSuccess(result) {
        if (!result) return;
        const name = $('success-name');
        const id = $('success-id');
        const date = $('success-date');
        if (name) name.textContent = result.nama || 'Anggota EAC';
        if (id) id.textContent = result.id ? '#' + result.id : '#---';
        if (date) date.textContent = result.tanggal || '----';
        if (result.card) {
            cardDataUrl = result.card;
            paintCanvasFromDataUrl(result.card);
        }
    }

    function showSuccess(options) {
        const opts = options || {};
        if (successVisible) return;
        const regView = $('reg-view');
        const successView = $('success-view');
        if (!regView || !successView) return;

        registrationScrollY = window.scrollY;
        successVisible = true;
        regView.hidden = true;
        successView.hidden = false;
        document.body.classList.add('success-mode');
        document.title = 'Pendaftaran berhasil — EAC Divisi ' + DIVISI_LABEL;

        if (opts.push) {
            try {
                history.pushState({ view: 'success' }, '', '#kartu');
            } catch (error) { /* abaikan */ }
        } else if (location.hash !== '#kartu') {
            try {
                history.replaceState({ view: 'success' }, '', '#kartu');
            } catch (error) { /* abaikan */ }
        }

        window.scrollTo({ top: 0, behavior: 'auto' });
    }

    function showRegistration(options) {
        const opts = options || {};
        const regView = $('reg-view');
        const successView = $('success-view');
        if (!regView || !successView) return;

        successVisible = false;
        successView.hidden = true;
        regView.hidden = false;
        document.body.classList.remove('success-mode');
        closePreview();
        document.title = PAGE_TITLE;

        if (opts.push) {
            try {
                history.pushState({ view: 'registration' }, '', location.pathname + location.search);
            } catch (error) { /* abaikan */ }
        } else if (location.hash === '#kartu') {
            try {
                history.replaceState({ view: 'registration' }, '', location.pathname + location.search);
            } catch (error) { /* abaikan */ }
        }

        const target = opts.restoreScroll === false ? 0 : registrationScrollY;
        window.scrollTo({ top: target, behavior: 'auto' });
    }

    function leaveSuccess() {
        if (history.state && history.state.view === 'success') {
            history.back();
            return;
        }
        showRegistration({ push: false, restoreScroll: true });
    }

    function wireHistory() {
        window.addEventListener('popstate', () => {
            if (location.hash === '#kartu') {
                const stored = lastResult || readStoredResult();
                if (stored) {
                    lastResult = stored;
                    populateSuccess(stored);
                    if (!stored.card) ensureCard();
                    showSuccess({ push: false });
                    return;
                }
            }
            showRegistration({ push: false, restoreScroll: true });
        });
    }

    function restoreSuccessIfNeeded() {
        if (location.hash !== '#kartu') return;
        const stored = readStoredResult();
        if (!stored) {
            try {
                history.replaceState({ view: 'registration' }, '', location.pathname + location.search);
            } catch (error) { /* abaikan */ }
            return;
        }
        lastResult = stored;
        populateSuccess(stored);
        if (!stored.card) ensureCard();
        showSuccess({ push: false });
    }

    function persistResult(result) {
        try {
            sessionStorage.setItem(RESULT_KEY, JSON.stringify(result));
        } catch (error) {
            try {
                sessionStorage.setItem(RESULT_KEY, JSON.stringify(Object.assign({}, result, { card: '' })));
            } catch (secondError) { /* storage bisa diblokir */ }
        }
    }

    function readStoredResult() {
        try {
            const raw = sessionStorage.getItem(RESULT_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && parsed.nama ? parsed : null;
        } catch (error) {
            return null;
        }
    }

    /* ── Database aktivitas ──────────────────────────────── */
    function maskName(name) {
        const clean = String(name || '').trim();
        if (!clean) return '••••';
        const keep = Math.max(2, Math.ceil(clean.length / 2));
        return clean.slice(0, keep) + '•'.repeat(Math.max(1, clean.length - keep));
    }

    function escapeHTML(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    function watchDatabase() {
        const body = $('db-list');
        if (!body) return;

        const empty = message => {
            body.innerHTML = '<tr><td colspan="2" class="db-empty">' + escapeHTML(message) + '</td></tr>';
        };

        if (!DB) {
            empty('Aktivitas belum tersedia.');
            return;
        }

        window.setTimeout(() => {
            if (body.dataset.loaded !== 'true') empty('Aktivitas belum tersedia.');
        }, 9000);

        try {
            DB.ref('pendaftar').limitToLast(10).on('value', snapshot => {
                const rows = [];
                snapshot.forEach(child => {
                    const value = child.val() || {};
                    rows.push({ nama: value.nama });
                });
                body.dataset.loaded = 'true';
                if (!rows.length) {
                    empty('Belum ada aktivitas pendaftaran.');
                    return;
                }
                body.innerHTML = rows.reverse().map(row =>
                    '<tr><td>' + escapeHTML(maskName(row.nama)) + '</td>' +
                    '<td><span class="db-status">' + CHECK_SVG + ' Terverifikasi</span></td></tr>'
                ).join('');
            }, () => {
                empty('Aktivitas belum tersedia.');
            });
        } catch (error) {
            empty('Aktivitas belum tersedia.');
        }
    }
})();
