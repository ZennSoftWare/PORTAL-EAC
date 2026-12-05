/* ============================================================
   PORTAL EAC — Service Worker (caching ringan & stabil)
   Version di-bump setiap kali aset statis berubah.
   ============================================================ */

const CACHE_VERSION = 'portal-eac-v15';
const SHELL_CACHE = CACHE_VERSION + '-shell';
const MEDIA_CACHE = CACHE_VERSION + '-media';

const SHELL_ASSETS = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './sw.js',
    './assets/favicon-eac.jpg'
    // Audio & video tidak di-precache saat install agar intro tidak berat.
    // Keduanya di-cache otomatis pada fetch pertama (lihat handler fetch).
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then(cache => cache.addAll(SHELL_ASSETS))
            .then(() => self.skipWaiting())
            .catch(() => self.skipWaiting())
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

    // Navigasi: network-first, fallback ke shell yang tersimpan
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then(res => {
                    if (res && res.status === 200) {
                        const copy = res.clone();
                        caches.open(SHELL_CACHE).then(c => c.put('./index.html', copy));
                    }
                    return res;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Aset: cache-first. Video/audio di-cache hanya saat respons penuh (200).
    event.respondWith(
        caches.match(req).then(cached => {
            if (cached) return cached;
            return fetch(req).then(res => {
                if (res && res.status === 200 && url.pathname.match(/\.(mp4|mp3|css|js|jpg|jpeg|png|webp|svg|woff2?)$/)) {
                    const copy = res.clone();
                    const store = /\.(mp4|mp3)$/.test(url.pathname) ? MEDIA_CACHE : SHELL_CACHE;
                    caches.open(store).then(c => c.put(req, copy));
                }
                return res;
            });
        })
    );
});
