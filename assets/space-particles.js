/* ============================================================
   EAC — Shared drifting particle field
   Lightweight canvas used by the 404 scene and the admin gate.
   ============================================================ */
(function () {
    'use strict';

    function prefersReduced() {
        return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function init(canvas, options) {
        if (!canvas) return null;
        var ctx = canvas.getContext('2d');
        if (!ctx) return null;

        var config = options || {};
        var palette = Array.isArray(config.palette) && config.palette.length
            ? config.palette
            : [[226, 232, 240], [188, 203, 225], [217, 190, 153]];
        var density = Number(config.density) || 19000;
        var maxCount = Number(config.maxCount) || 92;
        var minCount = Number(config.minCount) || 34;
        var drift = Number(config.drift) || 5.2;

        var dpr = 1;
        var width = 0;
        var height = 0;
        var particles = [];
        var raf = 0;
        var running = false;
        var last = 0;
        var reduced = prefersReduced();
        var media = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

        function random(min, max) {
            return min + Math.random() * (max - min);
        }

        function makeParticle(anywhere) {
            var color = palette[Math.floor(Math.random() * palette.length)];
            return {
                x: Math.random() * width,
                y: anywhere ? Math.random() * height : height + 12,
                r: random(0.45, 1.65),
                vx: random(-drift, drift) * 0.22,
                vy: random(-drift, drift) * 0.22,
                alpha: random(0.12, 0.68),
                twinkle: random(0.25, 1.2),
                phase: random(0, Math.PI * 2),
                color: color
            };
        }

        function resize() {
            var rect = canvas.getBoundingClientRect();
            width = Math.max(1, rect.width || window.innerWidth);
            height = Math.max(1, rect.height || window.innerHeight);
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            var desired = Math.round((width * height) / density);
            var count = Math.max(minCount, Math.min(maxCount, desired));
            if (particles.length > count) particles.length = count;
            while (particles.length < count) particles.push(makeParticle(true));
        }

        function paint(now) {
            ctx.clearRect(0, 0, width, height);

            for (var i = 0; i < particles.length; i += 1) {
                var p = particles[i];
                var flicker = 0.78 + Math.sin(now * 0.00055 * p.twinkle + p.phase) * 0.22;
                var alpha = Math.max(0, Math.min(0.82, p.alpha * flicker));
                ctx.beginPath();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = 'rgb(' + p.color[0] + ',' + p.color[1] + ',' + p.color[2] + ')';
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        function step(now) {
            if (!running) return;
            var delta = last ? Math.min(42, now - last) : 16;
            last = now;
            var seconds = delta / 1000;

            for (var i = 0; i < particles.length; i += 1) {
                var p = particles[i];
                p.x += p.vx * seconds * 9;
                p.y += p.vy * seconds * 9;
                if (p.x < -18) p.x = width + 18;
                if (p.x > width + 18) p.x = -18;
                if (p.y < -18) p.y = height + 18;
                if (p.y > height + 18) p.y = -18;
            }

            paint(now);
            raf = window.requestAnimationFrame(step);
        }

        function start() {
            if (running) return;
            running = true;
            last = 0;
            raf = window.requestAnimationFrame(step);
        }

        function stop() {
            running = false;
            if (raf) window.cancelAnimationFrame(raf);
            raf = 0;
        }

        function applyReduced(next) {
            reduced = next;
            if (reduced) {
                stop();
                paint(0);
            } else {
                start();
            }
        }

        resize();
        paint(0);

        if (reduced) {
            paint(0);
        } else {
            start();
        }

        var resizeTimer = 0;
        window.addEventListener('resize', function () {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(function () {
                resize();
                paint(performance.now());
            }, 120);
        }, { passive: true });

        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                stop();
            } else if (!reduced) {
                start();
            }
        });

        if (media) {
            var onChange = function (event) { applyReduced(event.matches); };
            if (typeof media.addEventListener === 'function') media.addEventListener('change', onChange);
            else if (typeof media.addListener === 'function') media.addListener(onChange);
        }

        return {
            destroy: function () {
                stop();
                particles.length = 0;
            },
            refresh: function () { resize(); paint(performance.now()); }
        };
    }

    window.EACSpaceParticles = { init: init };
})();
