/* ============================================================
   PORTAL EAC — Service Worker
   Cache strategy:
   - HTML/CSS/JS  → network-first (commit baru langsung tampil)
   - media/gambar → stale-while-revalidate (tetap cepat & segar)
   Versi cache di-bump setiap deploy agar cache lama dibersihkan.
   ============================================================ */

const CACHE_VERSION = 'portal-eac-v18';
const SHELL_CACHE = CACHE_VERSION + '-shell';
const MEDIA_CACHE = CACHE_VERSION + '-media';

const SHELL_ASSETS = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './loading-ui.css',
    './sw.js',
    './assets/favicon-eac.jpg'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then(cache => cache.addAll(SHELL_ASSETS))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(k => k.indexOf(CACHE_VERSION) === -1)
                    .map(k => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    const isCode = /\.(html|css|js|json)(\?|$)/.test(url.pathname + url.search) || req.mode === 'navigate';
    const isMedia = /\.(mp4|mp3|jpg|jpeg|png|webp|svg|woff2?)(\?|$)/i.test(url.pathname + url.search);

    if (isCode) {
        // Network-first: selalu ambil versi terbaru, fallback ke cache saat offline.
        event.respondWith(
            fetch(req).then(res => {
                if (res && res.status === 200) {
                    const copy = res.clone();
                    caches.open(SHELL_CACHE).then(c => c.put(req, copy));
                }
                return res;
            }).catch(() => caches.match(req).then(cached =>
                cached || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())
            ))
        );
        return;
    }

    if (isMedia) {
        // Stale-while-revalidate: langsung pakai cache, lalu perbarui di background.
        event.respondWith(
            caches.match(req).then(cached => {
                const network = fetch(req).then(res => {
                    if (res && res.status === 200) {
                        const copy = res.clone();
                        caches.open(MEDIA_CACHE).then(c => c.put(req, copy));
                    }
                    return res;
                }).catch(() => cached || Response.error());
                return cached || network;
            })
        );
        return;
    }

    event.respondWith(
        caches.match(req).then(cached => cached || fetch(req))
    );
});
