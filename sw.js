/* ============================================================
   PORTAL EAC — Service Worker
   Strategi:
   - Navigasi + HTML/CSS/JS + gambar → network-first tanpa HTTP cache.
     Ini memastikan deploy baru langsung terlihat setelah reload.
   - Video/audio/font → cache-first + revalidasi latar belakang.
   - Semua cache lama dihapus saat versi baru aktif.
   ============================================================ */

const CACHE_VERSION = 'portal-eac-v28';
const SHELL_CACHE = CACHE_VERSION + '-shell';
const MEDIA_CACHE = CACHE_VERSION + '-media';

const PRECACHE = [
    './',
    './index.html',
    './style.css?v=22',
    './loading-ui.css?v=22',
    './script.js?v=23',
    './src/components/registration.html',
    './src/components/registration2.html',
    './src/components/registration-ui.css?v=22',
    './src/components/registration-engine.js?v=23',
    './assets/favicon-eac.jpg',
    './assets/card-blackhole.jpg',
    './404.html',
    './assets/404-space.css?v=3',
    './assets/space-particles.js?v=3',
    './assets/404-space.svg',
    './assets/admin-astronaut.png?v=3',
    './pages/admin.html',
    './pages/admin.css?v=4',
    './pages/admin.js?v=4'
];

function cachePut(cacheName, request, response) {
    if (!response || !response.ok || response.type === 'opaque') return Promise.resolve();
    const copy = response.clone();
    return caches.open(cacheName)
        .then(cache => cache.put(request, copy))
        .catch(() => {});
}

async function precache() {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.allSettled(PRECACHE.map(async url => {
        try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response.ok) await cache.put(url, response);
        } catch (error) {
            // Satu aset gagal tidak boleh membatalkan instalasi.
        }
    }));
}

self.addEventListener('install', event => {
    event.waitUntil(
        precache()
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key.indexOf('portal-eac-') === 0)
                    .filter(key => key !== SHELL_CACHE && key !== MEDIA_CACHE)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', event => {
    if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(event, request, options) {
    const config = options || {};
    try {
        const response = await fetch(new Request(request, {
            cache: 'no-store',
            credentials: 'same-origin'
        }));

        if (response && response.ok) {
            event.waitUntil(cachePut(config.cacheName || SHELL_CACHE, request, response));
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;

        if (config.navigation) {
            const fallback = await caches.match('./index.html', { ignoreSearch: true })
                || await caches.match('./', { ignoreSearch: true });
            if (fallback) return fallback;
        }

        return new Response('Offline', {
            status: 503,
            statusText: 'Offline',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
    }
}

async function cacheFirst(event, request, cacheName) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;

    const response = await fetch(new Request(request, { cache: 'no-store' }));
    if (response && response.ok) event.waitUntil(cachePut(cacheName, request, response));
    return response;
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // API dinamis: selalu langsung ke jaringan, jangan disentuh cache.
    if (url.pathname.startsWith('/api/')) return;

    // Biarkan browser menangani range request untuk video/audio.
    if (request.headers.has('range')) return;

    const path = url.pathname + url.search;
    const isNavigation = request.mode === 'navigate';
    const isCode = /\.(html|css|js|mjs|json|xml|txt|webmanifest)(\?|$)/i.test(path);
    const isImage = /\.(jpg|jpeg|png|webp|gif|svg|ico|avif|bmp)(\?|$)/i.test(path);
    const isMedia = /\.(mp4|webm|mov|mp3|wav|ogg|m4a|woff2?|ttf|otf)(\?|$)/i.test(path);

    if (isNavigation || isCode || isImage) {
        event.respondWith(networkFirst(event, request, {
            cacheName: SHELL_CACHE,
            navigation: isNavigation
        }));
        return;
    }

    if (isMedia) {
        event.respondWith(cacheFirst(event, request, MEDIA_CACHE));
        return;
    }

    event.respondWith(networkFirst(event, request, {
        cacheName: SHELL_CACHE
    }));
});
