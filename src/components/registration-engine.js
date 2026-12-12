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
    const CARD_VERSION = 3;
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
            let profileData = '';
            let storedProfile = '';
            if (profileFile) {
                const prepared = await prepareProfile(profileFile);
                profileData = prepared.card;
                storedProfile = prepared.stored;
            }
            const data = {
                nama: values.nama,
                umur: values.umur,
                status: values.status,
                tiktok: values.tiktok,
                alasan: values.alasan,
                foto: storedProfile,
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
                cardVersion: CARD_VERSION,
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
        const card = canvas.toDataURL('image/jpeg', .92);

        // Versi ringkas untuk disimpan ke database dan ditampilkan di admin.
        const stored = document.createElement('canvas');
        stored.width = 360;
        stored.height = 408;
        const storedCtx = stored.getContext('2d');
        if (!storedCtx) throw new Error('Foto tidak bisa diproses.');
        storedCtx.fillStyle = '#0a0c0f';
        storedCtx.fillRect(0, 0, stored.width, stored.height);
        drawImageCover(storedCtx, image, 0, 0, stored.width, stored.height);

        return {
            card: card,
            stored: stored.toDataURL('image/jpeg', .8)
        };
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

    function setFont(ctx, weight, size, family) {
        ctx.font = weight + ' ' + size + 'px ' + family;
    }

    function drawTrackedText(ctx, text, x, y, tracking, align) {
        const value = String(text == null ? '' : text);
        if (!value) return 0;
        const chars = Array.from(value);
        const widths = chars.map(char => ctx.measureText(char).width);
        const total = widths.reduce((sum, width) => sum + width, 0) + tracking * Math.max(0, chars.length - 1);
        let cursor = x;
        if (align === 'right') cursor -= total;
        else if (align === 'center') cursor -= total / 2;
        const previousAlign = ctx.textAlign;
        ctx.textAlign = 'left';
        chars.forEach((char, index) => {
            if (char !== ' ') ctx.fillText(char, cursor, y);
            cursor += widths[index] + tracking;
        });
        ctx.textAlign = previousAlign;
        return total;
    }

    function fitText(ctx, text, x, y, maxWidth, weight, size, family, align) {
        const value = String(text == null ? '' : text);
        let fontSize = size;
        const minSize = Math.max(13, size - 6);
        while (fontSize > minSize) {
            setFont(ctx, weight, fontSize, family);
            if (ctx.measureText(value).width <= maxWidth) break;
            fontSize -= 1;
        }
        setFont(ctx, weight, fontSize, family);
        const previousAlign = ctx.textAlign;
        ctx.textAlign = align || 'left';
        ctx.fillText(value, x, y);
        ctx.textAlign = previousAlign;
    }

    function clampText(value, max) {
        const text = String(value == null ? '' : value).trim();
        return text.length > max ? text.slice(0, max - 1).trim() + '…' : text;
    }

    function formatCardDate(value) {
        if (!value) return '';
        const date = new Date(String(value) + 'T00:00:00');
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).replace(/\./g, '').toUpperCase();
    }

    function drawPortraitPlaceholder(ctx, x, y, w, h) {
        const background = ctx.createLinearGradient(x, y, x, y + h);
        background.addColorStop(0, '#16191e');
        background.addColorStop(1, '#080a0d');
        ctx.fillStyle = background;
        ctx.fillRect(x, y, w, h);

        const glow = ctx.createRadialGradient(x + w / 2, y + h * .34, 8, x + w / 2, y + h * .34, w * .70);
        glow.addColorStop(0, 'rgba(200, 174, 131, .11)');
        glow.addColorStop(1, 'rgba(200, 174, 131, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x, y, w, h);

        const cx = x + w / 2;
        const cy = y + h * .37;
        const radius = Math.min(w, h) * .15;

        const head = ctx.createRadialGradient(cx, cy - radius * .3, 2, cx, cy, radius);
        head.addColorStop(0, 'rgba(238, 233, 223, .18)');
        head.addColorStop(1, 'rgba(238, 233, 223, .06)');
        ctx.fillStyle = head;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        const shoulders = ctx.createLinearGradient(cx, y + h * .68, cx, y + h * .92);
        shoulders.addColorStop(0, 'rgba(238, 233, 223, .10)');
        shoulders.addColorStop(1, 'rgba(238, 233, 223, .02)');
        ctx.fillStyle = shoulders;
        ctx.beginPath();
        ctx.ellipse(cx, y + h * .83, radius * 2.15, radius * 1.25, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(200, 174, 131, .40)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, y + h * .83, radius * 2.15, radius * 1.25, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(238, 233, 223, .34)';
        setFont(ctx, '400', 7.5, '"IBM Plex Mono", monospace');
        drawTrackedText(ctx, 'FOTO PROFIL', cx, y + h - 26, 1.8, 'center');
    }

    function drawBarcode(ctx, x, y, w, h, seed) {
        let state = (Number(seed) || 1) >>> 0;
        const random = () => {
            state = (state * 1664525 + 1013904223) >>> 0;
            return state / 4294967296;
        };
        ctx.fillStyle = 'rgba(238, 233, 223, .56)';
        let cursor = x;
        while (cursor < x + w - 1) {
            const bar = 1 + Math.floor(random() * 3);
            const gap = 2 + Math.floor(random() * 3);
            if (cursor + bar > x + w) break;
            ctx.fillRect(cursor, y, bar, h);
            cursor += bar + gap;
        }
        ctx.fillStyle = 'rgba(238, 233, 223, .075)';
        ctx.fillRect(x, y + h + 8, w, 1);
    }

    async function renderCard(data, profileData) {
        const canvas = $('id-card');
        if (!canvas) throw new Error('Kanvas kartu tidak ditemukan.');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Kanvas kartu tidak bisa digunakan.');

        await waitForFonts();

        const [background, logo, profile] = await Promise.all([
            loadImage('../../assets/card-blackhole.jpg'),
            loadImage('../../assets/favicon-eac.jpg'),
            profileData ? loadImage(profileData) : Promise.resolve(null)
        ]);

        const W = canvas.width;
        const H = canvas.height;
        const serif = '"Instrument Serif", Georgia, "Times New Roman", serif';
        const sans = '"Manrope", Arial, sans-serif';
        const mono = '"IBM Plex Mono", ui-monospace, monospace';

        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#05070c';
        ctx.fillRect(0, 0, W, H);

        // Latar blackhole tetap, tanpa dekorasi biru.
        if (background) drawImageCover(ctx, background, 0, 0, W, H);

        const veil = ctx.createLinearGradient(0, 0, W, 0);
        veil.addColorStop(0, 'rgba(4, 5, 8, .94)');
        veil.addColorStop(.40, 'rgba(4, 5, 8, .87)');
        veil.addColorStop(.60, 'rgba(4, 5, 8, .65)');
        veil.addColorStop(.80, 'rgba(4, 5, 8, .34)');
        veil.addColorStop(1, 'rgba(4, 5, 8, .14)');
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, W, H);

        const shade = ctx.createLinearGradient(0, H * .46, 0, H);
        shade.addColorStop(0, 'rgba(4, 5, 8, 0)');
        shade.addColorStop(.70, 'rgba(4, 5, 8, .28)');
        shade.addColorStop(1, 'rgba(4, 5, 8, .68)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, W, H);

        const topShade = ctx.createLinearGradient(0, 0, 0, 182);
        topShade.addColorStop(0, 'rgba(4, 5, 8, .58)');
        topShade.addColorStop(1, 'rgba(4, 5, 8, 0)');
        ctx.fillStyle = topShade;
        ctx.fillRect(0, 0, W, 182);

        // Foto profil dengan bingkai tipis champagne, tanpa kotak neon.
        const px = 64, py = 146, pw = 270, ph = 326, pr = 12;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, .62)';
        ctx.shadowBlur = 34;
        ctx.shadowOffsetY = 16;
        ctx.fillStyle = '#0a0c10';
        roundedPath(ctx, px, py, pw, ph, pr);
        ctx.fill();
        ctx.restore();

        ctx.save();
        roundedPath(ctx, px, py, pw, ph, pr);
        ctx.clip();
        if (profile) drawImageCover(ctx, profile, px, py, pw, ph);
        else drawPortraitPlaceholder(ctx, px, py, pw, ph);
        ctx.restore();

        ctx.strokeStyle = 'rgba(238, 233, 223, .22)';
        ctx.lineWidth = 1;
        roundedPath(ctx, px + .5, py + .5, pw - 1, ph - 1, pr - .5);
        ctx.stroke();

        // Barcode halus di bawah foto.
        const bx = 64, by = 516, bw = 270, bh = 42;
        ctx.fillStyle = 'rgba(238, 233, 223, .38)';
        setFont(ctx, '400', 7.5, mono);
        drawTrackedText(ctx, 'MEMBER ID', bx, 505, 1.9);
        drawBarcode(ctx, bx, by, bw, bh, data.id);
        ctx.fillStyle = 'rgba(238, 233, 223, .46)';
        setFont(ctx, '400', 8.5, mono);
        drawTrackedText(ctx, 'EAC  /  DIVISI ' + DIVISI_LABEL, bx, 588, 1.4);

        // Branding kiri atas, tanpa pill atau blok gradient.
        const logoX = 64, logoY = 46, logoSize = 56;
        ctx.save();
        ctx.beginPath();
        ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
        ctx.clip();
        if (logo) {
            ctx.filter = 'grayscale(1) contrast(1.06)';
            drawImageCover(ctx, logo, logoX, logoY, logoSize, logoSize);
            ctx.filter = 'none';
        } else {
            ctx.fillStyle = '#15181d';
            ctx.fillRect(logoX, logoY, logoSize, logoSize);
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(238, 233, 223, .24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2 + .5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f4efe6';
        setFont(ctx, '600', 20, sans);
        drawTrackedText(ctx, 'EAC', logoX + logoSize + 16, logoY + 27, 5);

        ctx.fillStyle = 'rgba(196, 188, 176, .72)';
        setFont(ctx, '400', 8.5, mono);
        drawTrackedText(ctx, 'EDUKASI ASTRONOMI CREATOR', logoX + logoSize + 16, logoY + 48, 1.55);

        // Judul editorial, ditengahkan di area data kartu.
        const titleCx = 764;
        ctx.fillStyle = '#c8ae83';
        setFont(ctx, '400', 9, mono);
        drawTrackedText(ctx, 'MEMBER CARD  /  MMXXVI', titleCx, 140, 2.15, 'center');

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f4efe6';
        setFont(ctx, '400', 67, serif);
        ctx.fillText('Kartu', titleCx, 213);

        ctx.fillStyle = '#c8ae83';
        setFont(ctx, 'italic 400', 67, serif);
        ctx.fillText('Anggota', titleCx, 279);
        ctx.restore();

        const divisionText = 'EAC  /  DIVISI ' + DIVISI_LABEL;
        setFont(ctx, '400', 9.5, mono);
        const divisionWidth = ctx.measureText(divisionText).width + 2.2 * Math.max(0, Array.from(divisionText).length - 1);
        ctx.fillStyle = 'rgba(238, 233, 223, .26)';
        ctx.fillRect(titleCx - divisionWidth / 2 - 40, 309, 16, 1);
        ctx.fillRect(titleCx + divisionWidth / 2 + 24, 309, 16, 1);
        ctx.fillStyle = '#d8c8aa';
        drawTrackedText(ctx, divisionText, titleCx, 313, 2.2, 'center');

        // Data anggota, dua kolom dengan garis rambut hangat.
        const rows = [
            ['NAMA', clampText(data.nama, 38)],
            ['UMUR', clampText(data.umur + ' Tahun', 16)],
            ['STATUS', clampText(data.status, 18)],
            ['AKUN TIKTOK', clampText(data.tiktok || '—', 38)],
            ['ALASAN', clampText(data.alasan, 46)]
        ];
        const labelX = 392;
        const valueX = 644;
        const rowTop = 368;
        const rowGap = 52;
        const valueWidth = 1136 - valueX;
        const valueSizes = [26, 22, 22, 22, 20];

        rows.forEach((row, index) => {
            const y = rowTop + index * rowGap;
            ctx.fillStyle = 'rgba(240, 235, 226, .76)';
            setFont(ctx, '400', 12.5, mono);
            drawTrackedText(ctx, row[0], labelX, y, 1.35);

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, .52)';
            ctx.shadowBlur = 9;
            ctx.shadowOffsetY = 1;
            ctx.fillStyle = index === 0 ? '#f7f2e9' : '#eee9df';
            fitText(ctx, row[1], valueX, y, valueWidth, index === 0 ? '600' : '500', valueSizes[index], sans);
            ctx.restore();

            if (index < rows.length - 1) {
                ctx.fillStyle = 'rgba(238, 233, 223, .075)';
                ctx.fillRect(labelX, y + 22, 744, 1);
            }
        });

        // Footer kartu.
        ctx.fillStyle = 'rgba(238, 233, 223, .30)';
        setFont(ctx, '400', 7.5, mono);
        drawTrackedText(ctx, 'PORTAL EAC  /  MEMBER CARD', 64, 642, 1.6);

        ctx.fillStyle = 'rgba(238, 233, 223, .50)';
        setFont(ctx, '400', 9, mono);
        drawTrackedText(ctx, '#' + data.id + '  ·  ' + formatCardDate(data.tanggal), 1136, 642, 1.1, 'right');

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
            lastResult.cardVersion = CARD_VERSION;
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
        if (result.card && result.cardVersion === CARD_VERSION) {
            cardDataUrl = result.card;
            paintCanvasFromDataUrl(result.card);
        } else if (result.cardVersion !== CARD_VERSION) {
            // Kartu dari versi desain lama tidak ditampilkan lagi.
            cardDataUrl = '';
            ensureCard();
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
