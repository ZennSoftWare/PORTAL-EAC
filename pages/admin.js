/* ============================================================
   PORTAL EAC — ADMIN CORE
   Auth gate, archive CRUD, registrations and Quizz monitoring.
   ============================================================ */
(function () {
    'use strict';

    const DB = {
        main: 'https://databaseeac-default-rtdb.asia-southeast1.firebasedatabase.app',
        reg1: 'https://registrasi-1-default-rtdb.asia-southeast1.firebasedatabase.app',
        reg2: 'https://registrasi-2-default-rtdb.asia-southeast1.firebasedatabase.app',
        quiz: 'https://quizzastronomi-default-rtdb.asia-southeast1.firebasedatabase.app'
    };

    const VIEW_META = {
        info: { title: 'Upload Informasi', panelTitle: 'Upload Informasi' },
        music: { title: 'Upload Musik', panelTitle: 'Upload Musik' },
        history: { title: 'Riwayat Upload', panelTitle: 'Riwayat Upload' },
        registrations: { title: 'Pemantauan Pendaftaran', panelTitle: 'Pemantauan Pendaftaran' },
        quiz: { title: 'Pemantauan Quizz', panelTitle: 'Pemantauan Quizz' }
    };

    const reducedMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false, addEventListener: null };

    const state = {
        booted: false,
        shellReady: false,
        view: 'info',
        info: { items: [], loaded: false, loading: false, loadedAt: 0 },
        music: { items: [], loaded: false, loading: false, loadedAt: 0 },
        registrations: { items: [], loaded: false, loading: false, loadedAt: 0 },
        quiz: { items: [], loaded: false, loading: false, loadedAt: 0 },
        historyFilter: 'all',
        regFilter: 'all',
        editing: null
    };

    const mediaFields = {};
    let els = {};
    let clockTimer = 0;
    let confirmResolver = null;
    let revealController = null;
    let particleField = null;

    /* ============================================================
       Helpers
       ============================================================ */

    function $(selector, root) {
        return (root || document).querySelector(selector);
    }

    function $$(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function truncate(value, length) {
        const text = String(value == null ? '' : value).trim();
        return text.length > length ? text.slice(0, Math.max(0, length - 1)).trim() + '…' : text;
    }

    function safeImageSrc(value) {
        const src = String(value == null ? '' : value).trim();
        return /^(data:image\/|https?:\/\/|\/)/i.test(src) ? src : '';
    }

    function safeMediaSrc(value) {
        const src = String(value == null ? '' : value).trim();
        return /^(data:audio\/|data:video\/|https?:\/\/|\/)/i.test(src) ? src : '';
    }

    function isDataUrl(value) {
        return /^data:/i.test(String(value || ''));
    }

    function formatBytes(bytes) {
        const value = Number(bytes) || 0;
        if (value < 1024) return value + ' B';
        if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10 * 1024 ? 1 : 0) + ' KB';
        return (value / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function formatDateID(value) {
        if (!value) return 'Tanggal tidak tercatat';
        let date;
        if (typeof value === 'number' || /^\d+$/.test(String(value))) {
            date = new Date(Number(value));
        } else {
            const text = String(value);
            date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? text + 'T00:00:00' : text);
        }
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).replace(/\./g, '');
    }

    function formatDuration(seconds) {
        const total = Math.max(0, Math.round(Number(seconds) || 0));
        const minutes = Math.floor(total / 60);
        const rest = total % 60;
        if (minutes >= 60) {
            const hours = Math.floor(minutes / 60);
            return hours + 'j ' + (minutes % 60) + 'm';
        }
        return minutes ? minutes + 'm ' + String(rest).padStart(2, '0') + 's' : rest + 's';
    }

    function pad2(value) {
        return String(value).padStart(2, '0');
    }

    function prefersReduced() {
        return Boolean(reducedMotion.matches);
    }

    function debounce(fn, wait) {
        let timer = 0;
        return function () {
            const args = arguments;
            const context = this;
            window.clearTimeout(timer);
            timer = window.setTimeout(function () { fn.apply(context, args); }, wait);
        };
    }

    function isValidHttpUrl(value) {
        try {
            const url = new URL(value);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch (error) {
            return false;
        }
    }

    function toast(message, type, title) {
        if (!els.toastStack) return;
        const item = document.createElement('div');
        item.className = 'toast' + (type ? ' is-' + type : '');
        item.innerHTML = '<span class="toast__dot" aria-hidden="true"></span><div><strong></strong><span></span></div>';
        item.querySelector('strong').textContent = title || (type === 'success' ? 'Berhasil' : type === 'error' ? 'Gagal' : 'Info');
        item.querySelector('div > span').textContent = message;
        els.toastStack.appendChild(item);
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () { item.classList.add('is-visible'); });
        });
        window.setTimeout(function () {
            item.classList.remove('is-visible');
            window.setTimeout(function () { item.remove(); }, 420);
        }, type === 'error' ? 5600 : 4200);
        while (els.toastStack.children.length > 4) {
            els.toastStack.firstElementChild.remove();
        }
    }

    function setBusy(button, busy, label) {
        if (!button) return;
        const labelEl = button.querySelector('.btn-label');
        if (busy) {
            if (labelEl) {
                button.dataset.previousLabel = labelEl.textContent;
                if (label) labelEl.textContent = label;
            }
            button.classList.add('is-busy');
            button.disabled = true;
        } else {
            button.classList.remove('is-busy');
            button.disabled = false;
            if (labelEl && button.dataset.previousLabel) {
                labelEl.textContent = button.dataset.previousLabel;
                delete button.dataset.previousLabel;
            }
        }
    }

    function setFieldError(input, message) {
        if (!input) return;
        const field = input.closest('.field');
        if (!field) return;
        let error = field.querySelector('.input-error');
        if (!error) {
            error = document.createElement('small');
            error.className = 'input-error';
            field.appendChild(error);
        }
        error.textContent = message;
        error.hidden = false;
        input.setAttribute('aria-invalid', 'true');
    }

    function clearFieldError(input) {
        if (!input) return;
        const field = input.closest('.field');
        if (field) {
            const error = field.querySelector('.input-error');
            if (error) {
                error.textContent = '';
                error.hidden = true;
            }
        }
        input.removeAttribute('aria-invalid');
    }

    function clearFormErrors(form) {
        if (!form) return;
        $$('.input-error', form).forEach(function (error) {
            error.textContent = '';
            error.hidden = true;
        });
        $$('[aria-invalid="true"]', form).forEach(function (input) {
            input.removeAttribute('aria-invalid');
        });
    }

    function focusFirstInvalid(form) {
        const invalid = form && form.querySelector('[aria-invalid="true"]');
        if (invalid) {
            try { invalid.focus({ preventScroll: true }); } catch (error) { invalid.focus(); }
            invalid.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' });
            return true;
        }
        return false;
    }

    function shakeError(element) {
        if (!element) return;
        element.hidden = false;
        element.classList.remove('is-shake');
        void element.offsetWidth;
        element.classList.add('is-shake');
    }

    /* ============================================================
       Motion
       ============================================================ */

    function setupAssembly(root, origin) {
        if (!root) return;
        const items = $$('[data-assemble]', root).filter(function (element) {
            return !element.closest('[hidden]');
        });
        if (!items.length) return;

        if (prefersReduced()) {
            items.forEach(function (element) { element.classList.add('is-assembled'); });
            return;
        }

        const point = origin || { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
        items.forEach(function (element, index) {
            const rect = element.getBoundingClientRect();
            if (!rect.width && !rect.height) return;
            const x = point.x - (rect.left + rect.width / 2);
            const y = point.y - (rect.top + rect.height / 2);
            element.style.setProperty('--assemble-x', x.toFixed(1) + 'px');
            element.style.setProperty('--assemble-y', y.toFixed(1) + 'px');
            element.style.setProperty('--assemble-order', element.getAttribute('data-order') || index);
            element.classList.remove('is-assembled');
        });

        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                items.forEach(function (element) { element.classList.add('is-assembled'); });
            });
        });

        window.setTimeout(function () {
            if (!root || root.hidden || prefersReduced()) return;
            const stalled = items.some(function (element) {
                return parseFloat(window.getComputedStyle(element).opacity) < 0.08;
            });
            if (stalled) document.documentElement.classList.add('motion-stalled');
        }, 2600);
    }

    function createRevealController() {
        let observer = null;
        let direction = 'down';
        let lastY = window.scrollY || 0;
        let ticking = false;

        function orderItems(scope) {
            $$('[data-reveal]', scope).forEach(function (group) {
                const items = $$('[data-reveal-item]', group);
                items.forEach(function (item, index) {
                    item.style.setProperty('--item-order', index);
                });
            });
        }

        function onScroll() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(function () {
                const y = window.scrollY || 0;
                if (Math.abs(y - lastY) > 2) direction = y > lastY ? 'down' : 'up';
                lastY = y;
                ticking = false;
            });
        }

        function handleEntries(entries) {
            entries.forEach(function (entry) {
                const group = entry.target;
                if (entry.isIntersecting) {
                    group.dataset.exit = direction;
                    group.classList.add('is-revealed');
                } else {
                    group.classList.remove('is-revealed');
                }
            });
        }

        function revealVisible(scope) {
            const groups = $$('[data-reveal]', scope);
            groups.forEach(function (group) {
                const rect = group.getBoundingClientRect();
                const visible = rect.width > 0 && rect.height > 0
                    && rect.top < window.innerHeight * 0.94
                    && rect.bottom > window.innerHeight * 0.05;
                if (visible) {
                    group.dataset.exit = direction;
                    group.classList.add('is-revealed');
                }
                if (observer) observer.observe(group);
            });
        }

        function init() {
            orderItems(document);
            if (prefersReduced()) {
                $$('[data-reveal]').forEach(function (group) { group.classList.add('is-revealed'); });
                return;
            }
            observer = new IntersectionObserver(handleEntries, {
                threshold: 0.06,
                rootMargin: '-7% 0px -7% 0px'
            });
            window.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', debounce(function () {
                revealVisible(document);
            }, 150), { passive: true });
            revealVisible(document);
        }

        function refresh(scope, reset) {
            const groups = $$('[data-reveal]', scope || document);
            orderItems(scope || document);
            if (prefersReduced()) {
                groups.forEach(function (group) { group.classList.add('is-revealed'); });
                return;
            }
            if (reset) {
                groups.forEach(function (group) {
                    group.classList.remove('is-revealed');
                    group.dataset.exit = direction;
                });
            }
            window.requestAnimationFrame(function () {
                groups.forEach(function (group) {
                    const rect = group.getBoundingClientRect();
                    const visible = rect.width > 0 && rect.height > 0
                        && rect.top < window.innerHeight * 0.94
                        && rect.bottom > window.innerHeight * 0.05;
                    if (visible) {
                        group.dataset.exit = direction;
                        group.classList.add('is-revealed');
                    } else {
                        group.classList.remove('is-revealed');
                    }
                    if (observer) observer.observe(group);
                });
            });
        }

        return {
            init: init,
            refresh: refresh,
            revealAll: function (scope) {
                $$('[data-reveal]', scope || document).forEach(function (group) {
                    group.classList.add('is-revealed');
                });
            }
        };
    }

    /* ============================================================
       Confirmation / modal
       ============================================================ */

    function askConfirm(options) {
        const config = options || {};
        if (!els.confirmDialog) return Promise.resolve(window.confirm(config.copy || 'Lanjutkan?'));

        if (confirmResolver) {
            confirmResolver(false);
            confirmResolver = null;
        }
        els.confirmTitle.textContent = config.title || 'Hapus data?';
        els.confirmCopy.textContent = config.copy || 'Tindakan ini tidak bisa dibatalkan.';
        els.confirmAccept.textContent = config.confirmLabel || 'Hapus';
        els.confirmCancel.textContent = config.cancelLabel || 'Batal';
        els.confirmDialog.hidden = false;
        els.confirmDialog.setAttribute('aria-hidden', 'false');
        document.body.classList.add('is-modal-open');
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                els.confirmDialog.classList.add('is-open');
                els.confirmAccept.focus();
            });
        });

        return new Promise(function (resolve) {
            confirmResolver = resolve;
        });
    }

    function settleConfirm(value) {
        if (!els.confirmDialog) return;
        els.confirmDialog.classList.remove('is-open');
        els.confirmDialog.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('is-modal-open');
        const resolver = confirmResolver;
        confirmResolver = null;
        window.setTimeout(function () {
            els.confirmDialog.hidden = true;
        }, 330);
        if (resolver) resolver(Boolean(value));
    }

    function openEditDialog(type, item) {
        if (!item || !els.editDialog) return;
        state.editing = { type: type, item: item };
        const isInfo = type === 'info';
        els.editInfoForm.hidden = !isInfo;
        els.editMusicForm.hidden = isInfo;
        els.editDialogTitle.textContent = isInfo ? 'Edit informasi' : 'Edit musik';
        clearFormErrors(els.editInfoForm);
        clearFormErrors(els.editMusicForm);

        if (isInfo) {
            els.editInfoTitle.value = item.title || '';
            els.editInfoCategory.value = item.category || '';
            els.editInfoAuthor.value = item.author || '';
            els.editInfoLink.value = item.link || '';
            els.editInfoDesc.value = item.desc || '';
            if (mediaFields.editInfoImage) mediaFields.editInfoImage.setValue(item.img || '');
        } else {
            els.editMusicTitle.value = item.title || '';
            els.editMusicArtist.value = item.author || 'Unknown';
            els.editMusicAlbum.value = item.album || 'Tidak ditemukan';
            if (mediaFields.editMusicCover) mediaFields.editMusicCover.setValue(item.img || '');
            if (mediaFields.editMusicAudio) mediaFields.editMusicAudio.setValue(item.link || '');
        }

        els.editDialog.hidden = false;
        els.editDialog.setAttribute('aria-hidden', 'false');
        document.body.classList.add('is-modal-open');
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                els.editDialog.classList.add('is-open');
                const first = isInfo ? els.editInfoTitle : els.editMusicTitle;
                if (first) first.focus();
            });
        });
    }

    function closeEditDialog() {
        if (!els.editDialog || els.editDialog.hidden) return;
        els.editDialog.classList.remove('is-open');
        els.editDialog.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('is-modal-open');
        state.editing = null;
        window.setTimeout(function () {
            els.editDialog.hidden = true;
            if (els.editInfoForm) els.editInfoForm.hidden = true;
            if (els.editMusicForm) els.editMusicForm.hidden = true;
        }, 300);
    }

    /* ============================================================
       Media field
       ============================================================ */

    function fileToDataUrl(file) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.onload = function () { resolve(String(reader.result || '')); };
            reader.onerror = function () { reject(new Error('File tidak bisa dibaca.')); };
            reader.readAsDataURL(file);
        });
    }

    function loadImageElement(src) {
        return new Promise(function (resolve) {
            const image = new Image();
            image.onload = function () { resolve(image); };
            image.onerror = function () { resolve(null); };
            image.src = src;
        });
    }

    async function compressImage(file) {
        if (file.size > 12 * 1024 * 1024) {
            throw new Error('Ukuran gambar maksimal 12 MB.');
        }
        if (file.type === 'image/gif' && file.size <= 2.4 * 1024 * 1024) {
            return fileToDataUrl(file);
        }
        const raw = await fileToDataUrl(file);
        const image = await loadImageElement(raw);
        if (!image) throw new Error('Gambar tidak bisa dibuka.');
        let max = 1400;
        let quality = 0.86;
        let result = '';
        for (let attempt = 0; attempt < 3; attempt += 1) {
            const ratio = Math.min(1, max / image.width, max / image.height);
            const width = Math.max(1, Math.round(image.width * ratio));
            const height = Math.max(1, Math.round(image.height * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Gambar tidak bisa diproses.');
            ctx.fillStyle = '#0a0c10';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(image, 0, 0, width, height);
            result = canvas.toDataURL('image/jpeg', quality);
            if (result.length <= 2.6 * 1024 * 1024) break;
            max = Math.max(900, Math.round(max * 0.78));
            quality = Math.max(0.68, quality - 0.07);
        }
        return result;
    }

    function createMediaField(mount) {
        const kind = mount.getAttribute('data-kind') === 'audio' ? 'audio' : 'image';
        const name = mount.getAttribute('data-name') || ('media-' + Math.random().toString(36).slice(2));
        const label = mount.getAttribute('data-label') || (kind === 'audio' ? 'Upload audio' : 'Upload gambar');
        const hint = mount.getAttribute('data-hint') || '';
        const required = mount.getAttribute('data-required') === 'true';
        const accept = kind === 'audio' ? 'audio/*' : 'image/*';
        let value = '';
        let mode = 'url';

        mount.classList.add('media-field');
        mount.innerHTML =
            '<div class="media-head">' +
                '<span class="media-label"></span>' +
                '<div class="media-switch" role="tablist" aria-label="Sumber media">' +
                    '<button class="media-tab is-active" type="button" data-media-mode="url" role="tab" aria-selected="true">URL</button>' +
                    '<button class="media-tab" type="button" data-media-mode="file" role="tab" aria-selected="false">File</button>' +
                '</div>' +
            '</div>' +
            '<div class="media-pane" data-media-pane="url">' +
                '<input class="media-url" type="url" inputmode="url" spellcheck="false">' +
            '</div>' +
            '<div class="media-pane" data-media-pane="file" hidden>' +
                '<input type="file" accept="' + accept + '" hidden>' +
                '<div class="file-drop" role="button" tabindex="0">' +
                    '<span class="file-icon" aria-hidden="true">' + (kind === 'audio'
                        ? '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="17" cy="16" r="3"></circle></svg>'
                        : '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v13H4zM4 15l4.5-4 4 3.2 3.2-2.8L20 15"></path><circle cx="9" cy="9" r="1.2"></circle></svg>') + '</span>' +
                    '<span class="file-copy"><strong>Pilih file ' + (kind === 'audio' ? 'audio' : 'gambar') + '</strong><small>' + (kind === 'audio' ? 'MP3, WAV, OGG, M4A' : 'JPG, PNG, WEBP, GIF') + '</small></span>' +
                    '<span class="file-action">Telusuri</span>' +
                '</div>' +
            '</div>' +
            '<div class="media-preview" hidden>' +
                '<div class="media-preview-media"></div>' +
                '<div class="media-preview-copy"><strong></strong><small></small></div>' +
                '<button class="media-clear" type="button">Hapus</button>' +
            '</div>' +
            (hint ? '<p class="field-hint"></p>' : '') +
            '<p class="input-error" role="alert" hidden></p>';

        const labelEl = $('.media-label', mount);
        labelEl.innerHTML = '<span>' + escapeHtml(label) + '</span><em>' + (required ? 'Wajib' : 'Opsional') + '</em>';
        if (hint) $('.field-hint', mount).textContent = hint;

        const urlInput = $('.media-url', mount);
        const fileInput = $('input[type="file"]', mount);
        const drop = $('.file-drop', mount);
        const dropTitle = $('.file-copy strong', mount);
        const dropMeta = $('.file-copy small', mount);
        const preview = $('.media-preview', mount);
        const previewMedia = $('.media-preview-media', mount);
        const previewTitle = $('.media-preview-copy strong', mount);
        const previewMeta = $('.media-preview-copy small', mount);
        const errorEl = $('.input-error', mount);
        const clearBtn = $('.media-clear', mount);
        const tabs = $$('.media-tab', mount);
        const panes = $$('.media-pane', mount);
        const defaultDropTitle = dropTitle.textContent;
        const defaultDropMeta = dropMeta.textContent;

        function callChange() {
            if (typeof api.onChange === 'function') api.onChange(value, kind);
        }

        function showError(message) {
            errorEl.textContent = message;
            errorEl.hidden = !message;
            mount.classList.toggle('is-invalid', Boolean(message));
        }

        function clearError() {
            errorEl.textContent = '';
            errorEl.hidden = true;
            mount.classList.remove('is-invalid');
        }

        function switchMode(next) {
            mode = next === 'file' ? 'file' : 'url';
            tabs.forEach(function (tab) {
                const active = tab.getAttribute('data-media-mode') === mode;
                tab.classList.toggle('is-active', active);
                tab.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            panes.forEach(function (pane) {
                pane.hidden = pane.getAttribute('data-media-pane') !== mode;
            });
            if (mode === 'url') {
                try { urlInput.focus({ preventScroll: true }); } catch (error) {}
            }
        }

        function renderPreview() {
            preview.hidden = !value;
            previewMedia.innerHTML = '';
            if (!value) {
                callChange();
                return;
            }
            previewMedia.classList.toggle('is-audio', kind === 'audio');
            if (kind === 'audio') {
                const audio = document.createElement('audio');
                audio.controls = true;
                audio.preload = 'none';
                audio.src = value;
                previewMedia.appendChild(audio);
                previewTitle.textContent = isDataUrl(value) ? 'Audio tersimpan (base64)' : (() => {
                    try { return new URL(value).hostname; } catch (error) { return 'Audio eksternal'; }
                })();
                previewMeta.textContent = isDataUrl(value)
                    ? formatBytes(Math.round((value.length - value.indexOf(',') - 1) * 0.75))
                    : 'URL audio';
            } else {
                const image = document.createElement('img');
                image.alt = '';
                image.loading = 'lazy';
                image.src = value;
                previewMedia.appendChild(image);
                previewTitle.textContent = isDataUrl(value) ? 'Gambar tersimpan (base64)' : (() => {
                    try { return new URL(value).hostname; } catch (error) { return 'Gambar eksternal'; }
                })();
                previewMeta.textContent = isDataUrl(value)
                    ? formatBytes(Math.round((value.length - value.indexOf(',') - 1) * 0.75))
                    : 'URL gambar';
            }
            callChange();
        }

        function setValue(next, silent) {
            value = String(next == null ? '' : next).trim();
            if (!silent) clearError();
            if (!value) {
                urlInput.value = '';
                preview.hidden = true;
                previewMedia.innerHTML = '';
                callChange();
                return;
            }
            if (isDataUrl(value)) {
                switchMode('file');
                urlInput.value = '';
                dropTitle.textContent = 'File tersimpan';
                dropMeta.textContent = kind === 'audio' ? 'Audio base64 siap dipakai' : 'Gambar base64 siap dipakai';
            } else {
                switchMode('url');
                urlInput.value = value;
                dropTitle.textContent = defaultDropTitle;
                dropMeta.textContent = defaultDropMeta;
            }
            if (!silent) renderPreview();
            else {
                preview.hidden = false;
                renderPreview();
            }
        }

        function clear() {
            value = '';
            urlInput.value = '';
            fileInput.value = '';
            dropTitle.textContent = defaultDropTitle;
            dropMeta.textContent = defaultDropMeta;
            preview.hidden = true;
            previewMedia.innerHTML = '';
            clearError();
            callChange();
        }

        async function handleFile(file) {
            if (!file) return;
            clearError();
            const isImage = /^image\//.test(file.type);
            const isAudio = /^audio\//.test(file.type);
            if (kind === 'image' && !isImage) {
                showError('File harus berupa gambar (JPG, PNG, WEBP).');
                return;
            }
            if (kind === 'audio' && !isAudio) {
                showError('File harus berupa audio (MP3, WAV, OGG, M4A).');
                return;
            }
            if (kind === 'audio' && file.size > 6.2 * 1024 * 1024) {
                showError('Ukuran audio maksimal 6 MB agar aman disimpan di database.');
                return;
            }
            dropTitle.textContent = 'Memproses file…';
            dropMeta.textContent = file.name;
            mount.classList.add('media-loading');
            try {
                const dataUrl = kind === 'audio' ? await fileToDataUrl(file) : await compressImage(file);
                value = dataUrl;
                switchMode('file');
                urlInput.value = '';
                dropTitle.textContent = file.name;
                dropMeta.textContent = formatBytes(file.size) + ' · siap disimpan';
                renderPreview();
            } catch (error) {
                showError(error.message || 'File tidak bisa diproses.');
                dropTitle.textContent = defaultDropTitle;
                dropMeta.textContent = defaultDropMeta;
            } finally {
                mount.classList.remove('media-loading');
            }
        }

        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                switchMode(tab.getAttribute('data-media-mode'));
            });
        });

        urlInput.addEventListener('input', function () {
            value = urlInput.value.trim();
            clearError();
            renderPreview();
        });

        urlInput.addEventListener('blur', function () {
            if (value && !isValidHttpUrl(value) && !isDataUrl(value)) {
                showError('Gunakan URL lengkap yang diawali https://');
            }
        });

        drop.addEventListener('click', function () { fileInput.click(); });
        drop.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                fileInput.click();
            }
        });
        fileInput.addEventListener('change', function () {
            handleFile(fileInput.files && fileInput.files[0]);
        });
        ['dragenter', 'dragover'].forEach(function (type) {
            drop.addEventListener(type, function (event) {
                event.preventDefault();
                drop.classList.add('is-dragging');
            });
        });
        ['dragleave', 'drop'].forEach(function (type) {
            drop.addEventListener(type, function (event) {
                event.preventDefault();
                drop.classList.remove('is-dragging');
            });
        });
        drop.addEventListener('drop', function (event) {
            const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
            handleFile(file);
        });

        clearBtn.addEventListener('click', clear);
        previewMedia.addEventListener('click', function (event) {
            if (event.target.closest('audio')) return;
        });

        const api = {
            name: name,
            kind: kind,
            required: required,
            getValue: function () { return value.trim(); },
            setValue: setValue,
            clear: clear,
            onChange: null,
            validate: function () {
                clearError();
                if (required && !value) {
                    showError((kind === 'audio' ? 'File audio' : 'Gambar') + ' wajib diisi.');
                    return false;
                }
                if (value && !isDataUrl(value) && !isValidHttpUrl(value)) {
                    showError('Gunakan URL lengkap yang diawali https:// atau unggah file.');
                    return false;
                }
                return true;
            }
        };

        return api;
    }

    /* ============================================================
       Firebase REST
       ============================================================ */

    function firebaseUrl(base, path) {
        const clean = String(path || '').split('/').filter(Boolean)
            .map(function (part) { return encodeURIComponent(part); })
            .join('/');
        return base.replace(/\/$/, '') + '/' + (clean ? clean + '/' : '') + '.json';
    }

    async function firebaseRequest(url, options) {
        let response;
        try {
            response = await fetch(url, Object.assign({
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' }
            }, options || {}));
        } catch (error) {
            throw new Error('Tidak bisa terhubung ke Firebase. Periksa koneksi internet.');
        }
        if (!response.ok) {
            let detail = '';
            try { detail = await response.text(); } catch (error) {}
            throw new Error('Firebase menolak permintaan (' + response.status + ').' + (detail ? ' ' + truncate(detail, 90) : ''));
        }
        if (response.status === 204) return null;
        try { return await response.json(); } catch (error) { return null; }
    }

    function fbGet(base, path) {
        return firebaseRequest(firebaseUrl(base, path), { method: 'GET', headers: {} });
    }

    function fbPost(base, path, payload) {
        return firebaseRequest(firebaseUrl(base, path), {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    }

    function fbPut(base, path, payload) {
        return firebaseRequest(firebaseUrl(base, path), {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
    }

    function fbDelete(base, path) {
        return firebaseRequest(firebaseUrl(base, path), { method: 'DELETE' });
    }

    /* ============================================================
       Normalizers
       ============================================================ */

    function normalizeInfo(id, source) {
        const value = source && typeof source === 'object' ? source : {};
        return {
            id: id,
            raw: value,
            title: String(value.title || 'Tanpa judul').trim(),
            category: String(value.category || 'Umum').trim(),
            desc: String(value.desc || '').trim(),
            author: String(value.author || 'Tim Edukasi EAC').trim(),
            img: safeImageSrc(value.img),
            link: String(value.link || '').trim(),
            timestamp: Number(value.timestamp || value.time || 0) || 0
        };
    }

    function normalizeMusic(id, source) {
        const value = source && typeof source === 'object' ? source : {};
        const artist = String(value.author || value.artist || '').trim();
        const album = String(value.album || '').trim();
        return {
            id: id,
            raw: value,
            title: String(value.title || 'Tanpa judul').trim(),
            author: artist || 'Unknown',
            album: album || 'Tidak ditemukan',
            img: safeImageSrc(value.img),
            link: String(value.link || value.audio || '').trim(),
            timestamp: Number(value.timestamp || value.time || 0) || 0
        };
    }

    function normalizeRegistration(id, source, division) {
        const value = source && typeof source === 'object' ? source : {};
        const photo = safeImageSrc(value.foto || value.photo || value.profile || value.avatar || '');
        return {
            key: id,
            raw: value,
            division: division,
            divisionLabel: division === '2' ? 'Divisi 02' : 'Divisi 01',
            nama: String(value.nama || 'Tanpa nama').trim(),
            umur: String(value.umur || '').trim(),
            status: String(value.status || 'Tidak dicantumkan').trim(),
            alasan: String(value.alasan || '').trim(),
            tiktok: String(value.tiktok || '').trim(),
            tanggal: String(value.tanggal || '').trim(),
            foto: photo,
            createdAt: Number(value.timestamp || value.createdAt || 0) || 0
        };
    }

    function normalizeQuiz(id, source) {
        const value = source && typeof source === 'object' ? source : {};
        const correct = Number(value.correct) || 0;
        const total = Number(value.total) || 0;
        const score = Number(value.score);
        return {
            id: id,
            name: String(value.name || 'Anonim').trim(),
            score: Number.isFinite(score) ? score : (total ? Math.round((correct / total) * 100) : 0),
            correct: correct,
            total: total,
            duration: Number(value.duration) || 0,
            createdAt: Number(value.createdAt) || 0,
            category: String(value.category || 'umum').trim(),
            difficulty: String(value.difficulty || '').trim()
        };
    }

    function compareQuiz(a, b) {
        if (b.score !== a.score) return b.score - a.score;
        if (b.correct !== a.correct) return b.correct - a.correct;
        if (a.duration !== b.duration) return a.duration - b.duration;
        if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
        return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
    }

    /* ============================================================
       Loaders
       ============================================================ */

    async function loadInfo(force) {
        if (state.info.loading) return;
        if (!force && state.info.loaded && Date.now() - state.info.loadedAt < 15000) return;
        state.info.loading = true;
        updateStat('infoStatCount', '…');
        try {
            const data = await fbGet(DB.main, 'cosmic_data');
            const items = Object.keys(data || {}).map(function (id) {
                return normalizeInfo(id, data[id]);
            }).sort(function (a, b) {
                if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;
                return a.title.localeCompare(b.title, 'id', { sensitivity: 'base' });
            });
            state.info.items = items;
            state.info.loaded = true;
            state.info.loadedAt = Date.now();
            updateStat('infoStatCount', items.length);
            renderCategoryOptions();
            renderHistory();
        } catch (error) {
            updateStat('infoStatCount', '—');
            toast(error.message || 'Arsip informasi gagal dimuat.', 'error');
            throw error;
        } finally {
            state.info.loading = false;
        }
    }

    async function loadMusic(force) {
        if (state.music.loading) return;
        if (!force && state.music.loaded && Date.now() - state.music.loadedAt < 15000) return;
        state.music.loading = true;
        updateStat('musicStatCount', '…');
        try {
            const data = await fbGet(DB.main, 'music_data');
            const items = Object.keys(data || {}).map(function (id) {
                return normalizeMusic(id, data[id]);
            }).sort(function (a, b) {
                if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;
                return a.title.localeCompare(b.title, 'id', { sensitivity: 'base' });
            });
            state.music.items = items;
            state.music.loaded = true;
            state.music.loadedAt = Date.now();
            updateStat('musicStatCount', items.length);
            renderHistory();
        } catch (error) {
            updateStat('musicStatCount', '—');
            toast(error.message || 'Arsip musik gagal dimuat.', 'error');
            throw error;
        } finally {
            state.music.loading = false;
        }
    }

    async function loadRegistrations(force) {
        if (state.registrations.loading) return;
        if (!force && state.registrations.loaded && Date.now() - state.registrations.loadedAt < 12000) return;
        state.registrations.loading = true;
        updateStat('regStatCount', '…');
        const results = await Promise.allSettled([
            fbGet(DB.reg1, 'pendaftar').then(function (data) { return { division: '1', data: data }; }),
            fbGet(DB.reg2, 'pendaftar').then(function (data) { return { division: '2', data: data }; })
        ]);
        const items = [];
        let failed = 0;
        results.forEach(function (result) {
            if (result.status !== 'fulfilled') {
                failed += 1;
                return;
            }
            const payload = result.value;
            Object.keys(payload.data || {}).forEach(function (id) {
                items.push(normalizeRegistration(id, payload.data[id], payload.division));
            });
        });
        items.sort(function (a, b) {
            if (a.tanggal !== b.tanggal) return String(b.tanggal).localeCompare(String(a.tanggal));
            if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
            return String(b.key).localeCompare(String(a.key));
        });
        state.registrations.items = items;
        state.registrations.loaded = true;
        state.registrations.loadedAt = Date.now();
        state.registrations.loading = false;
        updateStat('regStatCount', items.length);
        renderRegistrations();
        if (failed) {
            toast(failed + ' database pendaftaran tidak bisa dibaca. Data yang tampil mungkin belum lengkap.', 'error');
        }
    }

    async function loadQuiz(force) {
        if (state.quiz.loading) return;
        if (!force && state.quiz.loaded && Date.now() - state.quiz.loadedAt < 12000) return;
        state.quiz.loading = true;
        updateStat('quizzStatCount', '…');
        try {
            const data = await fbGet(DB.quiz, 'leaderboard');
            const items = Object.keys(data || {}).map(function (id) {
                return normalizeQuiz(id, data[id]);
            }).sort(compareQuiz);
            items.forEach(function (item, index) { item.rank = index + 1; });
            state.quiz.items = items;
            state.quiz.loaded = true;
            state.quiz.loadedAt = Date.now();
            updateStat('quizzStatCount', Math.min(100, items.length));
            renderQuiz();
        } catch (error) {
            updateStat('quizzStatCount', '—');
            toast(error.message || 'Leaderboard Quizz gagal dimuat.', 'error');
        } finally {
            state.quiz.loading = false;
        }
    }

    function updateStat(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    /* ============================================================
       Rendering
       ============================================================ */

    function renderCategoryOptions() {
        const list = document.getElementById('infoCategoryList');
        if (!list) return;
        const seen = {};
        const categories = [];
        state.info.items.forEach(function (item) {
            const category = item.category || '';
            if (!category || seen[category]) return;
            seen[category] = true;
            categories.push(category);
        });
        list.innerHTML = categories.slice(0, 40).map(function (category) {
            return '<option value="' + escapeHtml(category) + '"></option>';
        }).join('');
    }

    const infoIcon = '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v13H4zM4 15l4.5-4 4 3.2 3.2-2.8L20 15"></path><circle cx="9" cy="9" r="1.2"></circle></svg>';
    const musicIcon = '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="17" cy="16" r="3"></circle></svg>';
    const editIcon = '<svg viewBox="0 0 24 24"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"></path><path d="m13.5 6.5 4 4"></path></svg>';
    const trashIcon = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M7 7l.8 13h8.4L17 7M10 11v5M14 11v5"></path></svg>';

    function renderHistory() {
        const filter = state.historyFilter;
        const query = (document.getElementById('historySearch')?.value || '').trim().toLowerCase();
        const infoItems = state.info.items.filter(function (item) {
            if (filter === 'music') return false;
            if (!query) return true;
            return (item.title + ' ' + item.category + ' ' + item.desc + ' ' + item.author).toLowerCase().indexOf(query) >= 0;
        });
        const musicItems = state.music.items.filter(function (item) {
            if (filter === 'info') return false;
            if (!query) return true;
            return (item.title + ' ' + item.author + ' ' + item.album).toLowerCase().indexOf(query) >= 0;
        });

        const infoList = document.getElementById('historyInfoList');
        const musicList = document.getElementById('historyMusicList');
        const infoEmpty = document.getElementById('historyInfoEmpty');
        const musicEmpty = document.getElementById('historyMusicEmpty');
        if (infoList) {
            infoList.innerHTML = infoItems.map(function (item) {
                return '<article class="history-item" data-info-id="' + escapeHtml(item.id) + '">' +
                    '<div class="history-thumb">' + (item.img ? '<img src="' + escapeHtml(item.img) + '" alt="" loading="lazy">' : '<span>' + infoIcon + '</span>') + '</div>' +
                    '<div class="history-copy">' +
                        '<div class="history-title"><strong>' + escapeHtml(item.title) + '</strong><span class="history-tag">' + escapeHtml(item.category) + '</span></div>' +
                        '<p>' + escapeHtml(item.desc || 'Tanpa deskripsi.') + '</p>' +
                        '<div class="history-meta"><span>' + escapeHtml(item.author) + '</span><span>' + escapeHtml(formatDateID(item.timestamp)) + '</span></div>' +
                    '</div>' +
                    '<div class="history-actions">' +
                        '<button class="icon-btn" type="button" data-action="edit-info" data-id="' + escapeHtml(item.id) + '" aria-label="Edit ' + escapeHtml(item.title) + '">' + editIcon + '</button>' +
                        '<button class="icon-btn is-danger" type="button" data-action="delete-info" data-id="' + escapeHtml(item.id) + '" aria-label="Hapus ' + escapeHtml(item.title) + '">' + trashIcon + '</button>' +
                    '</div>' +
                '</article>';
            }).join('');
        }
        if (musicList) {
            musicList.innerHTML = musicItems.map(function (item) {
                return '<article class="history-item" data-music-id="' + escapeHtml(item.id) + '">' +
                    '<div class="history-thumb">' + (item.img ? '<img src="' + escapeHtml(item.img) + '" alt="" loading="lazy">' : '<span>' + musicIcon + '</span>') + '</div>' +
                    '<div class="history-copy">' +
                        '<div class="history-title"><strong>' + escapeHtml(item.title) + '</strong><span class="history-tag">' + escapeHtml(item.album) + '</span></div>' +
                        '<p>' + escapeHtml(item.author) + '</p>' +
                        '<div class="history-meta"><span>Audio ' + (safeMediaSrc(item.link) ? 'siap' : 'tidak tersedia') + '</span><span>' + escapeHtml(formatDateID(item.timestamp)) + '</span></div>' +
                    '</div>' +
                    '<div class="history-actions">' +
                        '<button class="icon-btn" type="button" data-action="edit-music" data-id="' + escapeHtml(item.id) + '" aria-label="Edit ' + escapeHtml(item.title) + '">' + editIcon + '</button>' +
                        '<button class="icon-btn is-danger" type="button" data-action="delete-music" data-id="' + escapeHtml(item.id) + '" aria-label="Hapus ' + escapeHtml(item.title) + '">' + trashIcon + '</button>' +
                    '</div>' +
                '</article>';
            }).join('');
        }
        if (infoEmpty) infoEmpty.hidden = infoItems.length > 0;
        if (musicEmpty) musicEmpty.hidden = musicItems.length > 0;
        if (infoList) infoList.hidden = infoItems.length === 0;
        if (musicList) musicList.hidden = musicItems.length === 0;
        updateStat('historyInfoCount', state.info.items.length);
        updateStat('historyMusicCount', state.music.items.length);
        updateStat('historyStatCount', state.info.items.length + state.music.items.length);
    }

    function renderRegistrations() {
        const query = (document.getElementById('regSearch')?.value || '').trim().toLowerCase();
        const filter = state.regFilter;
        const items = state.registrations.items.filter(function (item) {
            if (filter !== 'all' && item.division !== filter) return false;
            if (!query) return true;
            return (item.nama + ' ' + item.umur + ' ' + item.status + ' ' + item.alasan + ' ' + item.tiktok).toLowerCase().indexOf(query) >= 0;
        });

        const list = document.getElementById('registrationList');
        const empty = document.getElementById('registrationEmpty');
        if (list) {
            list.innerHTML = items.map(function (item) {
                const initial = escapeHtml((item.nama || '?').slice(0, 1).toUpperCase());
                return '<article class="reg-card" data-reg-id="' + escapeHtml(item.key) + '" data-reg-division="' + item.division + '">' +
                    '<div class="reg-photo">' + (item.foto
                        ? '<img src="' + escapeHtml(item.foto) + '" alt="Foto ' + escapeHtml(item.nama) + '" loading="lazy">'
                        : '<span class="reg-photo__fallback">' + initial + '</span>') + '</div>' +
                    '<div class="reg-body">' +
                        '<div class="reg-head"><h4>' + escapeHtml(item.nama) + '</h4><span class="reg-badge">' + escapeHtml(item.divisionLabel) + '</span></div>' +
                        '<p class="reg-date">' + escapeHtml(formatDateID(item.tanggal || item.createdAt)) + '</p>' +
                        '<div class="reg-facts">' +
                            '<span><b>Umur</b>' + escapeHtml(item.umur || '—') + '</span>' +
                            '<span><b>Tingkatan</b>' + escapeHtml(item.status) + '</span>' +
                        '</div>' +
                        '<p class="reg-reason" title="' + escapeHtml(item.alasan) + '">' + escapeHtml(item.alasan || 'Alasan tidak dicantumkan.') + '</p>' +
                        '<div class="reg-foot"><span class="reg-tiktok">' + escapeHtml(item.tiktok || 'Tanpa akun TikTok') + '</span>' +
                        '<button class="reg-delete" type="button" data-reg-delete="' + escapeHtml(item.key) + '" data-reg-division="' + item.division + '">Hapus</button></div>' +
                    '</div>' +
                '</article>';
            }).join('');
        }
        if (empty) empty.hidden = items.length > 0;
        if (list) list.hidden = items.length === 0;

        const all = state.registrations.items;
        updateStat('regTotal', all.length);
        updateStat('regDiv1', all.filter(function (item) { return item.division === '1'; }).length);
        updateStat('regDiv2', all.filter(function (item) { return item.division === '2'; }).length);
        updateStat('regPhotoCount', all.filter(function (item) { return item.foto; }).length);
        updateStat('regStatCount', all.length);
    }

    function renderQuiz() {
        const query = (document.getElementById('quizSearch')?.value || '').trim().toLowerCase();
        const top = state.quiz.items.slice(0, 100);
        const items = top.filter(function (item) {
            return !query || item.name.toLowerCase().indexOf(query) >= 0;
        });
        const list = document.getElementById('quizList');
        const empty = document.getElementById('quizEmpty');
        if (list) {
            list.innerHTML = items.map(function (item) {
                const accuracy = Math.max(0, Math.min(100, Math.round(item.score)));
                const tags = [];
                if (item.category) tags.push('<span class="quiz-tag">' + escapeHtml(item.category) + '</span>');
                if (item.difficulty) tags.push('<span class="quiz-tag">' + escapeHtml(item.difficulty) + '</span>');
                return '<div class="quiz-row" data-rank="' + item.rank + '">' +
                    '<span class="quiz-rank"><b>' + item.rank + '</b></span>' +
                    '<div class="quiz-user"><span class="quiz-avatar">' + escapeHtml((item.name || '?').slice(0, 1).toUpperCase()) + '</span>' +
                        '<span class="quiz-user-copy"><strong>' + escapeHtml(item.name) + '</strong><small>' + escapeHtml(formatDateID(item.createdAt)) + '</small></span></div>' +
                    '<div class="quiz-score"><b>' + accuracy + '%</b><span class="quiz-meter"><i style="width:' + accuracy + '%"></i></span></div>' +
                    '<span class="quiz-correct">' + item.correct + '/' + (item.total || '—') + '</span>' +
                    '<span class="quiz-tags">' + (tags.join('') || '<span class="quiz-tag">—</span>') + '</span>' +
                    '<span class="quiz-time">' + escapeHtml(formatDuration(item.duration)) + '</span>' +
                '</div>';
            }).join('');
        }
        if (empty) empty.hidden = items.length > 0;
        if (list) list.hidden = items.length === 0;

        const leader = top[0];
        const average = top.length
            ? Math.round(top.reduce(function (sum, item) { return sum + item.score; }, 0) / top.length)
            : 0;
        updateStat('quizTotal', state.quiz.items.length);
        updateStat('quizTopScore', leader ? Math.round(leader.score) + '%' : '—');
        updateStat('quizAverage', top.length ? average + '%' : '—');
        const leaderEl = document.getElementById('quizLeader');
        if (leaderEl) {
            leaderEl.textContent = leader ? truncate(leader.name, 16) : '—';
            leaderEl.title = leader ? leader.name : '';
        }
        updateStat('quizzStatCount', top.length);
    }

    /* ============================================================
       Auth + boot
       ============================================================ */

    async function api(path, options) {
        const config = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
        if (config.body && !config.headers) {
            config.headers = { 'Content-Type': 'application/json' };
        }
        let response;
        try {
            response = await fetch(path, config);
        } catch (error) {
            return { ok: false, status: 0, data: null, networkError: true };
        }
        let data = null;
        try { data = await response.json(); } catch (error) { data = null; }
        return { ok: response.ok, status: response.status, data: data };
    }

    async function checkSession() {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = window.setTimeout(function () {
            if (controller) controller.abort();
        }, 7000);
        try {
            const result = await api('/api/admin/session', controller ? { signal: controller.signal } : {});
            return {
                authenticated: Boolean(result.ok && result.data && result.data.authenticated),
                configError: result.status === 503,
                status: result.status
            };
        } finally {
            window.clearTimeout(timer);
        }
    }

    function showGate() {
        if (els.gateLayer) els.gateLayer.hidden = false;
        if (els.adminShell) els.adminShell.hidden = true;
        if (!state.booted) {
            state.booted = true;
            setupAssembly(els.gateLayer, { x: window.innerWidth / 2, y: window.innerHeight * 0.44 });
        }
    }

    function enterShell(withWelcome) {
        if (state.shellReady) return;
        state.shellReady = true;
        if (els.gateLayer) {
            els.gateLayer.classList.add('is-leaving');
            els.gateLayer.setAttribute('aria-hidden', 'true');
            window.setTimeout(function () {
                if (els.gateLayer) els.gateLayer.hidden = true;
            }, 650);
        }
        if (els.adminShell) {
            els.adminShell.hidden = false;
            els.adminShell.classList.add('is-entering');
            window.setTimeout(function () {
                els.adminShell.classList.remove('is-entering');
            }, 1400);
        }

        switchView('info', true);
        window.requestAnimationFrame(function () {
            setupAssembly(els.adminShell, { x: window.innerWidth * 0.42, y: window.innerHeight * 0.3 });
            if (revealController) revealController.refresh(els.adminMain, true);
            else {
                revealController = createRevealController();
                revealController.init();
            }
        });

        loadInfo().catch(function () {});
        loadMusic().catch(function () {});
        startClock();

        if (withWelcome) playWelcome();
    }

    function playWelcome() {
        if (!els.welcomeLayer) return;
        els.welcomeLayer.hidden = false;
        els.welcomeLayer.setAttribute('aria-hidden', 'false');
        // Force a style flush so the opacity transition always starts even on
        // devices where the first animation frame arrives late.
        void els.welcomeLayer.offsetWidth;
        els.welcomeLayer.classList.add('is-active');
        window.setTimeout(function () {
            els.welcomeLayer.classList.add('is-leaving');
        }, 2450);
        window.setTimeout(function () {
            els.welcomeLayer.classList.remove('is-active', 'is-leaving');
            els.welcomeLayer.hidden = true;
            els.welcomeLayer.setAttribute('aria-hidden', 'true');
        }, 3250);
    }

    function switchView(name, instant) {
        if (!VIEW_META[name]) return;
        if (state.view === name && !instant) return;
        state.view = name;
        $$('.view').forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-view-panel') !== name;
        });
        $$('.nav-item').forEach(function (button) {
            const active = button.getAttribute('data-view') === name;
            button.classList.toggle('is-active', active);
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
        if (els.viewTitle) els.viewTitle.textContent = VIEW_META[name].title;
        document.title = VIEW_META[name].title + ' — EAC Admin';

        if (!instant) {
            try {
                window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
            } catch (error) {
                window.scrollTo(0, 0);
            }
        }

        const panel = $('[data-view-panel="' + name + '"]');
        if (panel && revealController) revealController.refresh(panel, true);

        if (name === 'info') loadInfo().catch(function () {});
        else if (name === 'music') loadMusic().catch(function () {});
        else if (name === 'history') {
            loadInfo().catch(function () {});
            loadMusic().catch(function () {});
            renderHistory();
        } else if (name === 'registrations') {
            loadRegistrations().catch(function () {});
        } else if (name === 'quiz') {
            loadQuiz().catch(function () {});
        }
    }

    /* ============================================================
       Form handlers
       ============================================================ */

    function validateLink(input) {
        if (!input) return true;
        const value = input.value.trim();
        if (!value) {
            clearFieldError(input);
            return true;
        }
        if (!isValidHttpUrl(value)) {
            setFieldError(input, 'Gunakan URL lengkap yang diawali https://');
            return false;
        }
        clearFieldError(input);
        return true;
    }

    async function handleInfoSubmit(event) {
        event.preventDefault();
        const form = els.infoForm;
        clearFormErrors(form);
        let valid = true;
        const title = els.infoTitle.value.trim();
        const desc = els.infoDesc.value.trim();
        const category = els.infoCategory.value.trim();
        const author = els.infoAuthor.value.trim();
        const link = els.infoLink.value.trim();

        if (!title) {
            setFieldError(els.infoTitle, 'Judul wajib diisi.');
            valid = false;
        }
        if (!desc) {
            setFieldError(els.infoDesc, 'Deskripsi wajib diisi.');
            valid = false;
        } else if (desc.length < 10) {
            setFieldError(els.infoDesc, 'Deskripsi minimal 10 karakter.');
            valid = false;
        }
        if (!validateLink(els.infoLink)) valid = false;
        if (mediaFields.infoImage && !mediaFields.infoImage.validate()) valid = false;

        if (!valid) {
            focusFirstInvalid(form);
            toast('Lengkapi judul, gambar, dan deskripsi terlebih dahulu.', 'error');
            return;
        }

        setBusy(els.infoSubmit, true, 'Menyimpan…');
        try {
            await fbPost(DB.main, 'cosmic_data', {
                title: title,
                category: category || 'Umum',
                img: mediaFields.infoImage.getValue(),
                desc: desc,
                author: author || 'Tim Edukasi EAC',
                link: link,
                timestamp: Date.now()
            });
            toast('Informasi masuk ke cosmic_data dan siap tampil di portal.', 'success');
            form.reset();
            mediaFields.infoImage.clear();
            updateInfoPreview();
            await loadInfo(true);
        } catch (error) {
            toast(error.message || 'Informasi gagal disimpan.', 'error');
        } finally {
            setBusy(els.infoSubmit, false);
        }
    }

    async function handleMusicSubmit(event) {
        event.preventDefault();
        const form = els.musicForm;
        clearFormErrors(form);
        let valid = true;
        const title = els.musicTitle.value.trim();
        const author = els.musicArtist.value.trim();
        const album = els.musicAlbum.value.trim();

        if (!title) {
            setFieldError(els.musicTitle, 'Nama lagu wajib diisi.');
            valid = false;
        }
        if (!mediaFields.musicAudio || !mediaFields.musicAudio.validate()) valid = false;
        if (mediaFields.musicCover && mediaFields.musicCover.getValue() && !mediaFields.musicCover.validate()) valid = false;

        if (!valid) {
            focusFirstInvalid(form);
            toast('Nama dan file musik wajib diisi.', 'error');
            return;
        }

        setBusy(els.musicSubmit, true, 'Mengunggah…');
        try {
            await fbPost(DB.main, 'music_data', {
                title: title,
                author: author || 'Unknown',
                album: album || 'Tidak ditemukan',
                img: mediaFields.musicCover.getValue(),
                link: mediaFields.musicAudio.getValue(),
                timestamp: Date.now()
            });
            toast('Musik tersimpan ke music_data dan masuk ke arsip suara.', 'success');
            form.reset();
            mediaFields.musicAudio.clear();
            mediaFields.musicCover.clear();
            updateMusicPreview();
            await loadMusic(true);
        } catch (error) {
            toast(error.message || 'Musik gagal disimpan.', 'error');
        } finally {
            setBusy(els.musicSubmit, false);
        }
    }

    async function handleEditInfoSubmit(event) {
        event.preventDefault();
        if (!state.editing || state.editing.type !== 'info') return;
        const form = els.editInfoForm;
        clearFormErrors(form);
        let valid = true;
        const title = els.editInfoTitle.value.trim();
        const desc = els.editInfoDesc.value.trim();
        if (!title) {
            setFieldError(els.editInfoTitle, 'Judul wajib diisi.');
            valid = false;
        }
        if (!desc) {
            setFieldError(els.editInfoDesc, 'Deskripsi wajib diisi.');
            valid = false;
        }
        if (!validateLink(els.editInfoLink)) valid = false;
        if (mediaFields.editInfoImage && !mediaFields.editInfoImage.validate()) valid = false;
        if (!valid) {
            focusFirstInvalid(form);
            toast('Lengkapi data informasi sebelum menyimpan.', 'error');
            return;
        }

        setBusy(els.editInfoSubmit, true, 'Menyimpan…');
        try {
            const item = state.editing.item;
            const payload = Object.assign({}, item.raw, {
                title: title,
                category: els.editInfoCategory.value.trim() || 'Umum',
                author: els.editInfoAuthor.value.trim() || 'Tim Edukasi EAC',
                link: els.editInfoLink.value.trim(),
                img: mediaFields.editInfoImage.getValue(),
                desc: desc,
                timestamp: item.timestamp || Date.now(),
                updatedAt: Date.now()
            });
            await fbPut(DB.main, 'cosmic_data/' + item.id, payload);
            toast('Perubahan informasi tersimpan.', 'success');
            closeEditDialog();
            await loadInfo(true);
        } catch (error) {
            toast(error.message || 'Perubahan gagal disimpan.', 'error');
        } finally {
            setBusy(els.editInfoSubmit, false);
        }
    }

    async function handleEditMusicSubmit(event) {
        event.preventDefault();
        if (!state.editing || state.editing.type !== 'music') return;
        const form = els.editMusicForm;
        clearFormErrors(form);
        let valid = true;
        const title = els.editMusicTitle.value.trim();
        if (!title) {
            setFieldError(els.editMusicTitle, 'Nama lagu wajib diisi.');
            valid = false;
        }
        if (mediaFields.editMusicAudio && !mediaFields.editMusicAudio.validate()) valid = false;
        if (mediaFields.editMusicCover && mediaFields.editMusicCover.getValue() && !mediaFields.editMusicCover.validate()) valid = false;
        if (!valid) {
            focusFirstInvalid(form);
            toast('Lengkapi data musik sebelum menyimpan.', 'error');
            return;
        }

        setBusy(els.editMusicSubmit, true, 'Menyimpan…');
        try {
            const item = state.editing.item;
            const payload = Object.assign({}, item.raw, {
                title: title,
                author: els.editMusicArtist.value.trim() || 'Unknown',
                album: els.editMusicAlbum.value.trim() || 'Tidak ditemukan',
                img: mediaFields.editMusicCover.getValue(),
                link: mediaFields.editMusicAudio.getValue(),
                timestamp: item.timestamp || Date.now(),
                updatedAt: Date.now()
            });
            await fbPut(DB.main, 'music_data/' + item.id, payload);
            toast('Perubahan musik tersimpan.', 'success');
            closeEditDialog();
            await loadMusic(true);
        } catch (error) {
            toast(error.message || 'Perubahan gagal disimpan.', 'error');
        } finally {
            setBusy(els.editMusicSubmit, false);
        }
    }

    /* ============================================================
       Delete flows
       ============================================================ */

    async function deleteInfoItem(id) {
        const item = state.info.items.find(function (entry) { return entry.id === id; });
        if (!item) return;
        const yes = await askConfirm({
            title: 'Hapus informasi?',
            copy: '“' + truncate(item.title, 80) + '” akan dihapus permanen dari cosmic_data.',
            confirmLabel: 'Hapus informasi'
        });
        if (!yes) return;
        try {
            await fbDelete(DB.main, 'cosmic_data/' + id);
            state.info.items = state.info.items.filter(function (entry) { return entry.id !== id; });
            toast('Informasi dihapus dari arsip.', 'success');
            updateStat('infoStatCount', state.info.items.length);
            renderHistory();
        } catch (error) {
            toast(error.message || 'Gagal menghapus informasi.', 'error');
        }
    }

    async function deleteMusicItem(id) {
        const item = state.music.items.find(function (entry) { return entry.id === id; });
        if (!item) return;
        const yes = await askConfirm({
            title: 'Hapus musik?',
            copy: '“' + truncate(item.title, 80) + '” akan dihapus permanen dari music_data.',
            confirmLabel: 'Hapus musik'
        });
        if (!yes) return;
        try {
            await fbDelete(DB.main, 'music_data/' + id);
            state.music.items = state.music.items.filter(function (entry) { return entry.id !== id; });
            toast('Musik dihapus dari arsip.', 'success');
            updateStat('musicStatCount', state.music.items.length);
            renderHistory();
        } catch (error) {
            toast(error.message || 'Gagal menghapus musik.', 'error');
        }
    }

    async function clearCollection(type) {
        const isInfo = type === 'info';
        const items = isInfo ? state.info.items : state.music.items;
        if (!items.length) {
            toast('Tidak ada media untuk dihapus.', '', 'Arsip kosong');
            return;
        }
        const yes = await askConfirm({
            title: isInfo ? 'Hapus semua informasi?' : 'Hapus semua musik?',
            copy: items.length + ' entri ' + (isInfo ? 'informasi' : 'musik') + ' akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
            confirmLabel: 'Hapus semua'
        });
        if (!yes) return;
        try {
            await fbDelete(DB.main, isInfo ? 'cosmic_data' : 'music_data');
            if (isInfo) {
                state.info.items = [];
                updateStat('infoStatCount', 0);
            } else {
                state.music.items = [];
                updateStat('musicStatCount', 0);
            }
            toast((isInfo ? 'Semua informasi' : 'Semua musik') + ' berhasil dihapus.', 'success');
            renderHistory();
        } catch (error) {
            toast(error.message || 'Gagal menghapus media.', 'error');
        }
    }

    async function clearAllMedia() {
        if (!state.info.items.length && !state.music.items.length) {
            toast('Tidak ada media untuk dihapus.', '', 'Arsip kosong');
            return;
        }
        const yes = await askConfirm({
            title: 'Hapus semua media?',
            copy: 'Seluruh ' + state.info.items.length + ' informasi dan ' + state.music.items.length + ' musik akan dihapus permanen dari database.',
            confirmLabel: 'Hapus semuanya'
        });
        if (!yes) return;
        try {
            await Promise.all([
                fbDelete(DB.main, 'cosmic_data'),
                fbDelete(DB.main, 'music_data')
            ]);
            state.info.items = [];
            state.music.items = [];
            updateStat('infoStatCount', 0);
            updateStat('musicStatCount', 0);
            toast('Seluruh media informasi dan musik berhasil dihapus.', 'success');
            renderHistory();
        } catch (error) {
            toast(error.message || 'Sebagian media gagal dihapus.', 'error');
        }
    }

    async function deleteRegistration(key, division) {
        const item = state.registrations.items.find(function (entry) {
            return entry.key === key && entry.division === division;
        });
        if (!item) return;
        const yes = await askConfirm({
            title: 'Hapus pendaftaran?',
            copy: 'Data pendaftaran “' + truncate(item.nama, 60) + '” dari ' + item.divisionLabel + ' akan dihapus permanen.',
            confirmLabel: 'Hapus pendaftaran'
        });
        if (!yes) return;
        try {
            await fbDelete(division === '2' ? DB.reg2 : DB.reg1, 'pendaftar/' + key);
            state.registrations.items = state.registrations.items.filter(function (entry) {
                return !(entry.key === key && entry.division === division);
            });
            toast('Pendaftaran dihapus.', 'success');
            renderRegistrations();
        } catch (error) {
            toast(error.message || 'Gagal menghapus pendaftaran.', 'error');
        }
    }

    async function clearRegistrations() {
        if (!state.registrations.items.length) {
            toast('Tidak ada pendaftaran untuk dihapus.', '', 'Database kosong');
            return;
        }
        const yes = await askConfirm({
            title: 'Hapus semua pendaftaran?',
            copy: state.registrations.items.length + ' data dari Divisi 01 dan Divisi 02 akan dihapus permanen.',
            confirmLabel: 'Hapus semua'
        });
        if (!yes) return;
        try {
            await Promise.all([
                fbDelete(DB.reg1, 'pendaftar'),
                fbDelete(DB.reg2, 'pendaftar')
            ]);
            state.registrations.items = [];
            toast('Semua pendaftaran berhasil dihapus.', 'success');
            renderRegistrations();
        } catch (error) {
            toast(error.message || 'Gagal menghapus semua pendaftaran.', 'error');
        }
    }

    /* ============================================================
       Live previews
       ============================================================ */

    function updateInfoPreview() {
        if (!els.infoTitle) return;
        const title = els.infoTitle.value.trim() || 'Judul informasi baru';
        const category = els.infoCategory.value.trim() || 'Kategori';
        const desc = els.infoDesc.value.trim() || 'Deskripsi akan tampil di sini saat kamu mulai menulis.';
        const author = els.infoAuthor.value.trim() || 'Tim Edukasi EAC';
        const link = els.infoLink.value.trim();
        els.infoPreviewTitle.textContent = title;
        els.infoPreviewCategory.textContent = category;
        els.infoPreviewDesc.textContent = truncate(desc, 180);
        els.infoPreviewAuthor.textContent = author;
        els.infoPreviewLink.textContent = link ? 'Riset tersedia' : 'Riset opsional';
        const image = mediaFields.infoImage ? mediaFields.infoImage.getValue() : '';
        els.infoPreviewImage.hidden = !image;
        els.infoPreviewFallback.hidden = Boolean(image);
        if (image) els.infoPreviewImage.src = image;
    }

    function updateMusicPreview() {
        if (!els.musicTitle) return;
        els.musicPreviewTitle.textContent = els.musicTitle.value.trim() || 'Judul lagu baru';
        els.musicPreviewArtist.textContent = els.musicArtist.value.trim() || 'Unknown';
        els.musicPreviewAlbum.textContent = els.musicAlbum.value.trim() || 'Tidak ditemukan';
        const image = mediaFields.musicCover ? mediaFields.musicCover.getValue() : '';
        els.musicPreviewImage.hidden = !image;
        els.musicPreviewFallback.hidden = Boolean(image);
        if (image) els.musicPreviewImage.src = image;
    }

    /* ============================================================
       Bindings
       ============================================================ */

    function collectElements() {
        const ids = [
            'gateLayer', 'adminShell', 'adminMain', 'loginForm', 'adminPassword', 'togglePassword',
            'loginBtn', 'loginError', 'logoutBtn', 'viewTitle', 'adminClock', 'adminFooterClock',
            'infoForm', 'infoTitle', 'infoCategory', 'infoAuthor', 'infoDesc', 'infoLink',
            'infoSubmit', 'infoReset', 'infoPreviewImage', 'infoPreviewFallback', 'infoPreviewCategory',
            'infoPreviewTitle', 'infoPreviewDesc', 'infoPreviewAuthor', 'infoPreviewLink',
            'musicForm', 'musicTitle', 'musicArtist', 'musicAlbum', 'musicSubmit', 'musicReset',
            'musicPreviewImage', 'musicPreviewFallback', 'musicPreviewTitle', 'musicPreviewArtist',
            'musicPreviewAlbum', 'historySearch', 'clearAllMedia', 'clearInfo', 'clearMusic',
            'historyInfoList', 'historyMusicList', 'historyInfoEmpty', 'historyMusicEmpty',
            'regSearch', 'clearRegistrations', 'registrationList', 'registrationEmpty',
            'quizSearch', 'quizList', 'quizEmpty', 'editDialog', 'editClose', 'editDialogTitle',
            'editInfoForm', 'editMusicForm', 'editInfoTitle', 'editInfoCategory', 'editInfoAuthor',
            'editInfoLink', 'editInfoDesc', 'editInfoSubmit', 'editMusicTitle', 'editMusicArtist',
            'editMusicAlbum', 'editMusicSubmit', 'confirmDialog', 'confirmTitle', 'confirmCopy',
            'confirmCancel', 'confirmAccept', 'welcomeLayer', 'toastStack', 'infoStatCount'
        ];
        ids.forEach(function (id) { els[id] = document.getElementById(id); });
    }

    function initMedia() {
        $$('[data-media-mount]').forEach(function (mount) {
            const field = createMediaField(mount);
            mediaFields[field.name] = field;
        });
        if (mediaFields.infoImage) {
            mediaFields.infoImage.onChange = updateInfoPreview;
        }
        if (mediaFields.musicCover) {
            mediaFields.musicCover.onChange = updateMusicPreview;
        }
    }

    function bindGate() {
        if (els.loginForm) {
            els.loginForm.addEventListener('submit', async function (event) {
                event.preventDefault();
                const password = els.adminPassword.value;
                if (!password) {
                    showGateError('Password admin wajib diisi.');
                    els.adminPassword.focus();
                    return;
                }
                els.loginError.hidden = true;
                setBusy(els.loginBtn, true, 'Memverifikasi…');
                try {
                    const result = await api('/api/admin/login', {
                        method: 'POST',
                        body: JSON.stringify({ password: password })
                    });
                    if (result.ok && result.data && result.data.authenticated) {
                        els.loginForm.reset();
                        els.loginError.hidden = true;
                        enterShell(true);
                        return;
                    }
                    if (result.networkError) {
                        showGateError('Tidak bisa menghubungi server admin. Periksa koneksi internet.');
                    } else if (result.status === 401) {
                        showGateError('Password tidak sesuai. Coba lagi dengan hati-hati.');
                    } else if (result.status === 429) {
                        showGateError((result.data && result.data.message) || 'Terlalu banyak percobaan. Tunggu beberapa menit.');
                    } else if (result.status === 503) {
                        showGateError('ADMIN_PASSWORD belum diatur di environment Vercel.');
                    } else {
                        showGateError((result.data && result.data.message) || 'Login gagal. Coba lagi.');
                    }
                } catch (error) {
                    showGateError('Login gagal karena kesalahan jaringan.');
                } finally {
                    setBusy(els.loginBtn, false);
                }
            });
        }

        if (els.adminPassword) {
            els.adminPassword.addEventListener('input', function () {
                els.loginError.hidden = true;
                els.adminPassword.removeAttribute('aria-invalid');
            });
        }

        if (els.togglePassword) {
            els.togglePassword.addEventListener('click', function () {
                const visible = els.adminPassword.type === 'text';
                els.adminPassword.type = visible ? 'password' : 'text';
                els.togglePassword.setAttribute('aria-pressed', visible ? 'false' : 'true');
                els.togglePassword.setAttribute('aria-label', visible ? 'Tampilkan password' : 'Sembunyikan password');
                const open = $('.eye-open', els.togglePassword);
                const closed = $('.eye-closed', els.togglePassword);
                if (open) open.hidden = !visible;
                if (closed) closed.hidden = visible;
                els.adminPassword.focus();
            });
        }

        if (els.logoutBtn) {
            els.logoutBtn.addEventListener('click', async function () {
                setBusy(els.logoutBtn, true, 'Keluar…');
                try { await api('/api/admin/logout', { method: 'POST' }); } catch (error) {}
                window.location.reload();
            });
        }
    }

    function showGateError(message) {
        if (!els.loginError) return;
        els.loginError.textContent = message;
        els.adminPassword.setAttribute('aria-invalid', 'true');
        shakeError(els.loginError);
    }

    function bindNavigation() {
        $$('.nav-item').forEach(function (button) {
            button.addEventListener('click', function () {
                switchView(button.getAttribute('data-view'));
            });
        });
    }

    function bindForms() {
        if (els.infoForm) els.infoForm.addEventListener('submit', handleInfoSubmit);
        if (els.musicForm) els.musicForm.addEventListener('submit', handleMusicSubmit);
        if (els.editInfoForm) els.editInfoForm.addEventListener('submit', handleEditInfoSubmit);
        if (els.editMusicForm) els.editMusicForm.addEventListener('submit', handleEditMusicSubmit);
        if (els.infoReset) {
            els.infoReset.addEventListener('click', function () {
                els.infoForm.reset();
                clearFormErrors(els.infoForm);
                mediaFields.infoImage.clear();
                updateInfoPreview();
            });
        }
        if (els.musicReset) {
            els.musicReset.addEventListener('click', function () {
                els.musicForm.reset();
                clearFormErrors(els.musicForm);
                mediaFields.musicAudio.clear();
                mediaFields.musicCover.clear();
                updateMusicPreview();
            });
        }
        [els.infoTitle, els.infoCategory, els.infoAuthor, els.infoDesc, els.infoLink].forEach(function (input) {
            if (input) input.addEventListener('input', updateInfoPreview);
        });
        [els.musicTitle, els.musicArtist, els.musicAlbum].forEach(function (input) {
            if (input) input.addEventListener('input', updateMusicPreview);
        });
        [els.infoTitle, els.infoDesc, els.musicTitle, els.musicArtist, els.musicAlbum,
            els.editInfoTitle, els.editInfoDesc, els.editMusicTitle, els.editMusicArtist,
            els.editMusicAlbum, els.editInfoLink].forEach(function (input) {
            if (!input) return;
            input.addEventListener('input', function () { clearFieldError(input); });
        });
        [els.editInfoLink].forEach(function (input) {
            if (input) input.addEventListener('blur', function () { validateLink(input); });
        });
    }

    function bindHistory() {
        $$('[data-history-filter]').forEach(function (button) {
            button.addEventListener('click', function () {
                state.historyFilter = button.getAttribute('data-history-filter');
                $$('[data-history-filter]').forEach(function (other) {
                    other.classList.toggle('is-active', other === button);
                });
                renderHistory();
            });
        });
        if (els.historySearch) {
            els.historySearch.addEventListener('input', debounce(renderHistory, 80));
        }
        if (els.clearAllMedia) els.clearAllMedia.addEventListener('click', clearAllMedia);
        if (els.clearInfo) els.clearInfo.addEventListener('click', function () { clearCollection('info'); });
        if (els.clearMusic) els.clearMusic.addEventListener('click', function () { clearCollection('music'); });

        if (els.historyInfoList) {
            els.historyInfoList.addEventListener('click', function (event) {
                const button = event.target.closest('button[data-action]');
                if (!button) return;
                const id = button.getAttribute('data-id');
                if (button.getAttribute('data-action') === 'edit-info') {
                    const item = state.info.items.find(function (entry) { return entry.id === id; });
                    if (item) openEditDialog('info', item);
                } else {
                    deleteInfoItem(id);
                }
            });
        }
        if (els.historyMusicList) {
            els.historyMusicList.addEventListener('click', function (event) {
                const button = event.target.closest('button[data-action]');
                if (!button) return;
                const id = button.getAttribute('data-id');
                if (button.getAttribute('data-action') === 'edit-music') {
                    const item = state.music.items.find(function (entry) { return entry.id === id; });
                    if (item) openEditDialog('music', item);
                } else {
                    deleteMusicItem(id);
                }
            });
        }
    }

    function bindRegistrations() {
        $$('[data-reg-filter]').forEach(function (button) {
            button.addEventListener('click', function () {
                state.regFilter = button.getAttribute('data-reg-filter');
                $$('[data-reg-filter]').forEach(function (other) {
                    other.classList.toggle('is-active', other === button);
                });
                renderRegistrations();
            });
        });
        if (els.regSearch) els.regSearch.addEventListener('input', debounce(renderRegistrations, 80));
        if (els.clearRegistrations) els.clearRegistrations.addEventListener('click', clearRegistrations);
        if (els.registrationList) {
            els.registrationList.addEventListener('click', function (event) {
                const button = event.target.closest('[data-reg-delete]');
                if (!button) return;
                deleteRegistration(button.getAttribute('data-reg-delete'), button.getAttribute('data-reg-division'));
            });
        }
    }

    function bindQuiz() {
        if (els.quizSearch) els.quizSearch.addEventListener('input', debounce(renderQuiz, 80));
    }

    function bindModals() {
        if (els.editClose) els.editClose.addEventListener('click', closeEditDialog);
        $$('[data-close-edit]').forEach(function (element) {
            element.addEventListener('click', closeEditDialog);
        });
        if (els.confirmCancel) els.confirmCancel.addEventListener('click', function () { settleConfirm(false); });
        if (els.confirmAccept) els.confirmAccept.addEventListener('click', function () { settleConfirm(true); });
        const scrim = document.querySelector('#confirmDialog [data-confirm-cancel]');
        if (scrim) scrim.addEventListener('click', function () { settleConfirm(false); });
        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') return;
            if (els.confirmDialog && !els.confirmDialog.hidden) {
                settleConfirm(false);
                return;
            }
            if (els.editDialog && !els.editDialog.hidden) closeEditDialog();
        });
    }

    function startClock() {
        if (clockTimer) return;
        const fmtTime = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false
        });
        const fmtSeconds = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        });
        function tick() {
            const now = new Date();
            if (els.adminClock) els.adminClock.textContent = fmtTime.format(now).replace('.', ':') + ' WIB';
            if (els.adminFooterClock) els.adminFooterClock.textContent = fmtSeconds.format(now).replace(/\./g, ':') + ' WIB';
        }
        tick();
        clockTimer = window.setInterval(tick, 1000);
    }

    function initParticles() {
        if (!window.EACSpaceParticles) return;
        particleField = window.EACSpaceParticles.init(document.getElementById('particleCanvas'), {
            palette: [[214, 185, 138], [158, 199, 221], [226, 232, 240]],
            density: 21000,
            maxCount: 78,
            minCount: 30,
            drift: 4.2
        });
    }

    async function bootstrap() {
        collectElements();
        initMedia();
        bindGate();
        bindNavigation();
        bindForms();
        bindHistory();
        bindRegistrations();
        bindQuiz();
        bindModals();
        initParticles();
        updateInfoPreview();
        updateMusicPreview();

        const session = await checkSession();
        if (session.authenticated) {
            enterShell(false);
            return;
        }
        showGate();
        if (session.configError) {
            showGateError('ADMIN_PASSWORD belum diatur di environment Vercel.');
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }
})();
