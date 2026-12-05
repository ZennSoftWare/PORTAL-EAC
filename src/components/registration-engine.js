/* ============================================================
   PORTAL REGISTRASI EAC — engine bersama registrasi 1 & 2
   Starfield + assembly + bidirectional reveal + Firebase + Canvas
   ============================================================ */
(function () {
    'use strict';

    const DIVISI = document.body.dataset.divisi || '1';
    const DB = window.EAC_DB;
    const WA_LINK = document.body.dataset.wa || '#';
    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const EASE = {
        smooth: 'cubic-bezier(.16, 1, .3, 1)',
        spring: 'cubic-bezier(.34, 1.56, .64, 1)',
        fluid: 'cubic-bezier(.25, 1, .5, 1)'
    };

    let cardDataUrl = '';

    /* ── Starfield ───────────────────────────────────────── */
    function initStarfield() {
        const canvas = document.getElementById('starfield');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let stars = [];
        const seed = Math.random;

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = Math.min(150, Math.floor(window.innerWidth * window.innerHeight / 9000));
            stars = Array.from({ length: count }, () => ({
                x: seed() * window.innerWidth,
                y: seed() * window.innerHeight,
                r: seed() * 1.1 + .25,
                vx: (seed() - .5) * .09,
                vy: (seed() - .5) * .09,
                a: seed() * .55 + .12,
                tw: seed() * Math.PI * 2
            }));
            draw(0);
        }

        function draw(t) {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            stars.forEach(s => {
                if (!REDUCED) {
                    s.x += s.vx; s.y += s.vy;
                    if (s.x < 0) s.x = window.innerWidth;
                    if (s.x > window.innerWidth) s.x = 0;
                    if (s.y < 0) s.y = window.innerHeight;
                    if (s.y > window.innerHeight) s.y = 0;
                }
                const alpha = s.a * (REDUCED ? 1 : (.72 + .28 * Math.sin(t / 900 + s.tw)));
                ctx.fillStyle = 'rgba(200,225,255,' + alpha.toFixed(3) + ')';
                ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
            });
            if (!REDUCED) requestAnimationFrame(draw);
        }

        resize();
        window.addEventListener('resize', resize, { passive: true });
    }

    /* ── Initial assembly ────────────────────────────────── */
    function runAssembly() {
        const nodes = Array.prototype.slice.call(document.querySelectorAll('[data-assemble]'));
        if (REDUCED || !nodes.length || !Element.prototype.animate) {
            document.body.classList.add('reveal-ready');
            return Promise.resolve();
        }
        document.body.classList.add('animating');
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;

        const animations = nodes.map((el, i) => {
            const r = el.getBoundingClientRect();
            const dx = cx - (r.left + r.width / 2);
            const dy = cy - (r.top + r.height / 2);
            const springy = el.classList.contains('glass') || el.classList.contains('hero-title');
            const frames = springy ? [
                { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.52)`, opacity: 0, offset: 0, easing: EASE.smooth },
                { transform: 'translate3d(0, 0, 0) scale(1.025)', opacity: 1, offset: .78, easing: EASE.spring },
                { transform: 'none', opacity: 1, offset: 1 }
            ] : [
                { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.74)`, opacity: 0, easing: EASE.fluid },
                { transform: 'none', opacity: 1 }
            ];
            return el.animate(frames, {
                duration: springy ? 1220 : 1040,
                delay: 110 + i * 105,
                easing: EASE.smooth,
                fill: 'both'
            });
        });

        const settled = Promise.all(animations.map(a => a.finished.catch(() => {})));
        const safety = new Promise(resolve => window.setTimeout(resolve, 2600));
        return Promise.race([settled, safety]).then(() => {
            animations.forEach(a => a.cancel());
            document.body.classList.remove('animating');
        });
    }

    /* ── Bidirectional scroll reveal ────────────────────── */
    function initReveal() {
        document.body.classList.add('reveal-ready');
        if (REDUCED || !('IntersectionObserver' in window)) return;

        const targets = Array.prototype.slice.call(
            document.querySelectorAll('[data-reveal], [data-reveal-item]')
        );
        if (!targets.length) return;

        targets.forEach(el => {
            const group = el.closest('[data-reveal-group]');
            if (!group) return;
            const siblings = Array.prototype.slice.call(group.querySelectorAll(':scope > [data-reveal-item]'));
            const idx = siblings.indexOf(el);
            if (idx > -1) el.style.transitionDelay = (idx % 6) * 70 + 'ms';
        });

        const state = new WeakMap();
        let lastY = window.scrollY;
        let direction = 1;
        let ticking = false;

        function apply(el, next) {
            if (state.get(el) === next) return;
            state.set(el, next);
            el.classList.remove('rv-in', 'rv-hidden-down', 'rv-hidden-up', 'rv-exit-up', 'rv-exit-down');
            el.classList.add(next);
        }

        function flush() {
            ticking = false;
            const limit = window.innerHeight + 4;
            targets.forEach(el => {
                if (el.style.display === 'none') return;
                const r = el.getBoundingClientRect();
                const visible = r.bottom > 0 && r.top < limit;
                if (visible) apply(el, 'rv-in');
                else if (direction >= 0) apply(el, r.top < 0 ? 'rv-exit-up' : 'rv-hidden-down');
                else apply(el, r.top < 0 ? 'rv-hidden-up' : 'rv-exit-down');
            });
        }

        function schedule() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(flush);
        }

        const io = new IntersectionObserver(schedule, { rootMargin: '0px', threshold: .08 });
        targets.forEach(el => io.observe(el));
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            const delta = y - lastY;
            if (Math.abs(delta) > 3) direction = delta > 0 ? 1 : -1;
            lastY = y;
            schedule();
        }, { passive: true });
    }

    /* ── Database aktivitas (maks 10, nama disensor) ─────── */
    function maskName(name) {
        const n = String(name || '').trim();
        if (!n) return '••••';
        const keep = Math.max(2, Math.ceil(n.length / 2));
        return n.slice(0, keep) + '•'.repeat(Math.max(1, n.length - keep));
    }

    function escapeHTML(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    function watchDatabase() {
        const body = document.getElementById('db-list');
        if (!DB || !body) return;
        DB.ref('pendaftar').on('value', snapshot => {
            const rows = [];
            snapshot.forEach(child => {
                const v = child.val() || {};
                rows.push({ nama: v.nama, status: v.status });
            });
            const last = rows.slice(-10).reverse();
            body.innerHTML = last.map(r =>
                '<tr><td>' + escapeHTML(maskName(r.nama)) + '</td>' +
                '<td><span class="db-status">' + CHECK_SVG + ' TERVERIFIKASI</span></td></tr>'
            ).join('');
        });
    }

    /* ── Submit ──────────────────────────────────────────── */
    function wireForm() {
        const form = document.getElementById('reg-form');
        const loader = document.getElementById('reg-loader');
        const profile = document.getElementById('in-profile');
        if (!form) return;

        let profileData = '';
        if (profile) profile.addEventListener('change', () => {
            const file = profile.files && profile.files[0];
            if (!file) { profileData = ''; return; }
            const reader = new FileReader();
            reader.onload = () => { profileData = String(reader.result); };
            reader.readAsDataURL(file);
        });

        form.addEventListener('submit', e => {
            e.preventDefault();
            const val = id => (document.getElementById(id) || {}).value || '';
            const data = {
                nama: val('in-nama').trim(),
                umur: val('in-umur').trim(),
                status: val('in-status'),
                tiktok: val('in-tiktok').trim(),
                alasan: val('in-alasan').trim()
            };
            if (!data.nama || !data.umur || !data.alasan) {
                alert('Lengkapi nama, umur, dan alasan bergabung.');
                return;
            }
            if (!/^[A-Za-z\s]+$/.test(data.nama)) {
                alert('Nama hanya boleh huruf dan spasi.');
                return;
            }

            if (loader) loader.classList.add('show');
            form.style.display = 'none';

            const save = () => window.setTimeout(async () => {
                if (loader) loader.classList.remove('show');
                document.getElementById('form-section').style.display = 'none';
                document.getElementById('success-section').style.display = 'block';
                data.tanggal = new Date().toISOString().slice(0, 10);
                data.id = String(Math.floor(Math.random() * 900) + 100);
                await renderCard(data, profileData);
                window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
            }, 1500);

            if (DB) DB.ref('pendaftar').push(data).then(save).catch(() => save());
            else save();
        });
    }

    /* ── Kartu identitas (canvas) ────────────────────────── */
    function imageFrom(src) {
        return new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
    }

    function roundedPath(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    async function renderCard(data, profileData) {
        const canvas = document.getElementById('id-card');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const [template, emptyAvatar, profile] = await Promise.all([
            imageFrom('../../assets/card-template.png'),
            imageFrom('../../assets/avatar-empty.png'),
            profileData ? imageFrom(profileData) : Promise.resolve(null)
        ]);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (template) ctx.drawImage(template, 0, 0, canvas.width, canvas.height);

        // foto profil
        ctx.save();
        roundedPath(ctx, 70, 170, 300, 340, 18);
        ctx.clip();
        const pic = profile || emptyAvatar;
        if (pic) ctx.drawImage(pic, 70, 170, 300, 340);
        ctx.restore();

        // Barcode acak — mengikuti referensi (garis vertikal, bukan grid QR)
        const bx = 70, by = 540, bw = 300, bh = 80;
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#05070c';
        let px = bx + 8;
        while (px < bx + bw - 8) {
            const bar = 1 + Math.floor(Math.random() * 4);
            const h = bh - 10 - (Math.random() < .15 ? Math.random() * 18 : 0);
            ctx.fillRect(px, by + 5, bar, h);
            px += bar + 1 + Math.floor(Math.random() * 3);
        }

        // divisi & data (digeser sedikit ke atas)
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 24px Orbitron, Arial';
        ctx.fillText('DIVISI ' + DIVISI, 565, 269);

        const values = [data.nama, data.umur + ' Tahun', data.status, data.tiktok || '-', data.alasan];
        ctx.font = '600 24px Rajdhani, Arial';
        ctx.fillStyle = '#ffffff';
        values.forEach((v, i) => {
            let text = String(v || '');
            if (i === 4 && text.length > 34) text = text.slice(0, 33) + '…';
            ctx.fillText(text, 640, 344 + i * 52);
        });

        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.font = '500 15px Orbitron, Arial';
        ctx.fillText('#' + data.id + '  //  ' + (data.tanggal || ''), 880, 635);

        try { cardDataUrl = canvas.toDataURL('image/png'); } catch (err) { cardDataUrl = ''; }
    }

    /* ── Tombol hasil ────────────────────────────────────── */
    function wireResultButtons() {
        const preview = document.getElementById('btn-preview');
        const download = document.getElementById('btn-download');
        const join = document.getElementById('btn-join');
        const back = document.getElementById('success-back');
        const modal = document.getElementById('preview-modal');
        const modalImg = document.getElementById('preview-img');
        const close = document.getElementById('preview-close');

        if (preview) preview.addEventListener('click', () => {
            if (!cardDataUrl || !modal || !modalImg) return;
            modalImg.src = cardDataUrl;
            modal.classList.add('open');
        });
        if (close) close.addEventListener('click', () => modal.classList.remove('open'));
        if (modal) modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });
        if (download) download.addEventListener('click', () => {
            if (!cardDataUrl) return;
            const a = document.createElement('a');
            a.download = 'EAC_KARTU_DIVISI_' + DIVISI + '.png';
            a.href = cardDataUrl;
            a.click();
        });
        if (join) join.addEventListener('click', () => window.open(WA_LINK, '_blank', 'noopener'));
        if (back) back.addEventListener('click', () => window.location.reload());
    }

    function wireScrollButtons() {
        const daftar = document.getElementById('btn-daftar');
        if (daftar) daftar.addEventListener('click', () => {
            const target = document.getElementById('form-section');
            if (target) target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        });
        const back = document.getElementById('back-btn');
        if (back) back.addEventListener('click', () => { window.location.href = '../../index.html'; });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initStarfield();
        wireScrollButtons();
        wireForm();
        wireResultButtons();
        watchDatabase();
        runAssembly().then(initReveal);
    });
})();
