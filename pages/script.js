import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, onValue, runTransaction } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

/* ============================================================
   EAC — PUSAT INFORMASI
   Firebase library + music engine + astral motion system
   ============================================================ */

const firebaseConfig = {
    apiKey: "AIzaSyB3XFfAwJbh0WHd7U_2tEazVgEg2bzbKTQ",
    authDomain: "databaseeac.firebaseapp.com",
    databaseURL: "https://databaseeac-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "databaseeac",
    storageBucket: "databaseeac.firebasestorage.app",
    messagingSenderId: "275001784016",
    appId: "1:275001784016:web:5d193acbb56c1ac280d0d5",
    measurementId: "G-QQBN4VFDY2"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pad = (value) => String(value).padStart(2, "0");
const numberFormat = new Intl.NumberFormat("id-ID");

const BASE_CATEGORIES = ["Planet", "Galaksi", "Bintang", "Objek", "Misteri", "Teori"];
const MOTION_REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");
const viewsStorageKey = "eac-local-views-v1";
const viewedStorageKey = "eac-viewed-records-v1";

const state = {
    view: "info",
    entries: [],
    categories: [...BASE_CATEGORIES],
    activeCategory: "Semua",
    query: "",
    loading: true,
    loadError: false,
    lastSignature: "",
    music: [],
    musicLoading: true,
    currentTrack: -1,
    isPlaying: false,
    scrollDirection: "down",
    localViews: readJSON(viewsStorageKey, {}),
    optimisticViews: {},
    counted: new Set(readJSON(viewedStorageKey, [])),
    deepLinkHandled: false,
    activeEntry: null
};

let els = {};
let revealObserver = null;
let exitObserver = null;
let revealAuditFrame = 0;
let revealAuditTimer = 0;
let toastTimer = 0;
let clockTimer = 0;
let particleFrame = 0;
let audioErrorShown = false;

/* ── Boot ─────────────────────────────────────────────────── */

boot();

function boot() {
    cacheElements();
    initClock();
    initParticles();
    initAssembly();
    initScrollDirection();
    initRevealObserver();
    initSearch();
    initModal();
    initDock();
    initMusic();
    initKeyboard();
    initInitialView();
    loadCosmic();
    loadMusic();
}

function cacheElements() {
    els = {
        infoView: $("#infoView"),
        musicView: $("#musicView"),
        headerClock: $("#headerClock"),
        heroCount: $("#heroCount"),
        searchInput: $("#searchInput"),
        searchClear: $("#searchClear"),
        categoryTrack: $("#categoryTrack"),
        cardContainer: $("#cardContainer"),
        emptyState: $("#emptyState"),
        emptyMessage: $("#emptyMessage"),
        emptyAction: $("#emptyAction"),
        resultCount: $("#resultCount"),
        bottomDock: $("#bottomDock"),
        dockItems: $$(".dock-item"),
        detailModal: $("#detailModal"),
        detailMedia: $("#detailMedia"),
        detailImage: $("#detailImage"),
        detailInitial: $("#detailInitial"),
        detailCategory: $("#detailCategory"),
        detailTitle: $("#detailTitle"),
        detailDesc: $("#detailDesc"),
        detailAuthor: $("#detailAuthor"),
        detailViews: $("#detailViews"),
        detailClose: $("#detailClose"),
        shareBtn: $("#shareBtn"),
        shareMenu: $("#shareMenu"),
        copyBtn: $("#copyBtn"),
        researchBtn: $("#researchBtn"),
        researchMissing: $("#researchMissing"),
        integrityLine: $("#integrityLine"),
        toast: $("#toast"),
        toastMessage: $("#toastMessage"),
        queueList: $("#queueList"),
        queueCount: $("#queueCount"),
        tabletStatus: $("#tabletStatus"),
        playerCover: $("#playerCover"),
        playerArt: $("#playerArt"),
        coverInitial: $("#coverInitial"),
        coverBadge: $("#coverBadge"),
        playerTitle: $("#playerTitle"),
        playerSub: $("#playerSub"),
        playerKicker: $("#playerKicker"),
        visualizer: $("#visualizer"),
        prevBtn: $("#prevBtn"),
        playBtn: $("#playBtn"),
        playIcon: $("#playIcon"),
        nextBtn: $("#nextBtn"),
        rewindBtn: $("#rewindBtn"),
        forwardBtn: $("#forwardBtn"),
        seekRange: $("#seekRange"),
        currentTime: $("#currentTime"),
        durationTime: $("#durationTime"),
        volumeRange: $("#volumeRange"),
        volumeValue: $("#volumeValue"),
        audio: $("#audioPlayer")
    };
}

function readJSON(key, fallback) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed === null ? fallback : parsed;
    } catch {
        return fallback;
    }
}

function writeJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* storage unavailable */
    }
}

/* ── Clock ────────────────────────────────────────────────── */

function initClock() {
    if (!els.headerClock) return;
    const render = () => {
        try {
            const time = new Intl.DateTimeFormat("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
                timeZone: "Asia/Jakarta"
            }).format(new Date());
            els.headerClock.textContent = `${time} WIB`;
        } catch {
            els.headerClock.textContent = "WIB";
        }
    };
    render();
    clockTimer = window.setInterval(render, 30000);
}

/* ── Particles ────────────────────────────────────────────── */

function initParticles() {
    const canvas = $("#particleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let dots = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let running = false;
    let uiPaused = false;
    let lastPaint = 0;

    function build() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const count = clamp(Math.round((width * height) / 30000), 28, 72);
        dots = Array.from({ length: count }, (_, index) => {
            const gold = index % 7 === 0;
            return {
                x: Math.random() * width,
                y: Math.random() * height,
                radius: gold ? 0.9 + Math.random() * 1.1 : 0.35 + Math.random() * 0.95,
                vx: (Math.random() - 0.5) * 0.13,
                vy: -0.025 - Math.random() * 0.08,
                alpha: gold ? 0.32 + Math.random() * 0.36 : 0.15 + Math.random() * 0.42,
                gold,
                phase: Math.random() * Math.PI * 2,
                speed: 0.25 + Math.random() * 0.5
            };
        });
    }

    function draw(time = 0) {
        ctx.clearRect(0, 0, width, height);
        const t = time / 1000;
        pointer.x += (pointer.tx - pointer.x) * 0.025;
        pointer.y += (pointer.ty - pointer.y) * 0.025;

        dots.forEach((dot) => {
            const twinkle = 0.7 + Math.sin(t * dot.speed + dot.phase) * 0.3;
            const x = dot.x + pointer.x * (dot.gold ? 12 : 7);
            const y = dot.y + pointer.y * (dot.gold ? 8 : 5);
            ctx.beginPath();
            ctx.arc(x, y, dot.radius, 0, Math.PI * 2);
            ctx.fillStyle = dot.gold
                ? `rgba(201, 173, 128, ${dot.alpha * twinkle})`
                : `rgba(226, 220, 208, ${dot.alpha * twinkle})`;
            ctx.fill();

            if (dot.gold) {
                ctx.beginPath();
                ctx.arc(x, y, dot.radius * 3.2, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(201, 173, 128, ${0.05 * twinkle})`;
                ctx.fill();
            }
        });
    }

    function step(time) {
        if (!running) return;

        dots.forEach((dot) => {
            dot.x += dot.vx;
            dot.y += dot.vy;
            if (dot.x < -10) dot.x = width + 10;
            if (dot.x > width + 10) dot.x = -10;
            if (dot.y < -10) dot.y = height + 10;
            if (dot.y > height + 10) dot.y = -10;
        });

        if (time - lastPaint > 33) {
            draw(time);
            lastPaint = time;
        }
        particleFrame = window.requestAnimationFrame(step);
    }

    function start() {
        if (running || uiPaused || document.hidden) return;
        if (MOTION_REDUCED.matches) {
            draw(0);
            return;
        }
        running = true;
        lastPaint = 0;
        particleFrame = window.requestAnimationFrame(step);
    }

    function stop() {
        running = false;
        window.cancelAnimationFrame(particleFrame);
    }

    function restart() {
        stop();
        build();
        draw(performance.now());
        start();
    }

    build();
    draw(performance.now());
    start();

    window.__eacParticles = {
        pause() {
            uiPaused = true;
            stop();
        },
        resume() {
            uiPaused = false;
            start();
        }
    };

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(restart, 180);
    });

    window.addEventListener("pointermove", (event) => {
        pointer.tx = (event.clientX / Math.max(width, 1) - 0.5) * 2;
        pointer.ty = (event.clientY / Math.max(height, 1) - 0.5) * 2;
    }, { passive: true });

    MOTION_REDUCED.addEventListener?.("change", restart);

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            stop();
        } else {
            start();
        }
    });
}

/* ── Initial assembly ─────────────────────────────────────── */

function initAssembly() {
    window.clearTimeout(window.__eacAssemblyFallback);
    window.requestAnimationFrame(() => {
        assembleElements(document);
        window.setTimeout(() => assembleElements(document.querySelector(".site-header")), 40);
    });
}

function assembleElements(root) {
    if (!root) return;
    const items = $$("[data-assemble]", root).filter((element) => {
        if (element.dataset.assembled === "true") return false;
        return element.getClientRects().length > 0;
    });

    if (!items.length) return;

    if (MOTION_REDUCED.matches) {
        items.forEach((element) => {
            element.dataset.assembled = "true";
            element.classList.add("is-assembled");
        });
        return;
    }

    items.sort((a, b) => (Number(a.dataset.order) || 0) - (Number(b.dataset.order) || 0));
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    items.forEach((element, index) => {
        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = clamp((viewportW / 2 - centerX) * 0.34, -150, 150);
        const dy = clamp((viewportH * 0.42 - centerY) * 0.34, -130, 130);
        const delay = 120 + index * 85;

        element.dataset.assembled = "true";
        element.classList.add("is-assembled");

        if (window.__eacAssemblyFallbackFired) return;

        element.animate(
            [
                { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0) scale(.92)` },
                { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" }
            ],
            {
                duration: 1050,
                delay,
                easing: "cubic-bezier(.16, 1, .3, 1)",
                fill: "both"
            }
        );
    });
}

/* ── Scroll direction + reveal ────────────────────────────── */

function initScrollDirection() {
    let lastY = window.scrollY;
    let ticking = false;

    window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
            const y = window.scrollY;
            if (Math.abs(y - lastY) > 5) {
                state.scrollDirection = y > lastY ? "down" : "up";
                lastY = y;
            }
            ticking = false;
        });
    }, { passive: true });
}

function initRevealObserver() {
    if (!els.infoView && !els.musicView) return;

    if (!("IntersectionObserver" in window) || MOTION_REDUCED.matches) {
        $$(".reveal").forEach((element) => element.classList.add("is-visible"));
        revealObserver = null;
        exitObserver = null;
        return;
    }

    revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const element = entry.target;
            if (!(element instanceof HTMLElement) || !entry.isIntersecting) return;

            element.style.setProperty("--reveal-y", state.scrollDirection === "up" ? "-30px" : "38px");
            void element.offsetHeight;
            element.classList.add("is-visible");
        });
    }, {
        root: null,
        rootMargin: "0px 0px -7% 0px",
        threshold: 0.12
    });

    // Separate exit boundary, just outside the viewport, so a card resets
    // once it is fully gone without flickering at the entry edge.
    exitObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) return;
            entry.target.classList.remove("is-visible");
        });
    }, {
        root: null,
        rootMargin: "24px 0px 24px 0px",
        threshold: 0
    });

    window.addEventListener("scroll", scheduleRevealAudit, { passive: true });
    window.addEventListener("resize", scheduleRevealAudit, { passive: true });

    observeReveals(document);
}

function observeReveals(root) {
    if (!revealObserver) {
        $$(".reveal", root).forEach((element) => element.classList.add("is-visible"));
        return;
    }

    $$(".reveal", root).forEach((element) => {
        if (element.dataset.revealBound === "true") return;
        element.dataset.revealBound = "true";
        revealObserver.observe(element);
        exitObserver?.observe(element);
    });

    scheduleRevealAudit();
}

// IntersectionObserver can defer its exit notification until a later scroll
// (notably on low-frame devices). This scroll audit keeps the reveal state in
// sync with the real viewport while staying off the scroll critical path.
function scheduleRevealAudit() {
    if (!revealObserver) return;
    if (revealAuditFrame || revealAuditTimer) return;

    const run = () => {
        window.cancelAnimationFrame(revealAuditFrame);
        window.clearTimeout(revealAuditTimer);
        revealAuditFrame = 0;
        revealAuditTimer = 0;
        auditReveals();
    };

    revealAuditFrame = window.requestAnimationFrame(run);
    revealAuditTimer = window.setTimeout(run, 90);
}

function auditReveals() {
    if (!revealObserver) return;

    const viewport = window.innerHeight || 0;

    $$(".reveal").forEach((element) => {
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;

        const entered = rect.top < viewport * 0.93 && rect.bottom > 0;

        if (entered) {
            if (element.classList.contains("is-visible")) return;
            element.style.setProperty("--reveal-y", state.scrollDirection === "up" ? "-30px" : "38px");
            element.classList.add("is-visible");
            return;
        }

        if (rect.bottom < -24 || rect.top > viewport + 24) {
            element.classList.remove("is-visible");
        }
    });
}

/* ── Search + categories ──────────────────────────────────── */

function initSearch() {
    if (!els.searchInput) return;

    els.searchInput.addEventListener("input", () => {
        state.query = els.searchInput.value;
        els.searchClear.hidden = state.query.length === 0;
        applyFilter();
    });

    els.searchClear?.addEventListener("click", () => {
        els.searchInput.value = "";
        state.query = "";
        els.searchClear.hidden = true;
        els.searchInput.focus({ preventScroll: true });
        applyFilter();
    });

    els.emptyAction?.addEventListener("click", () => {
        state.query = "";
        state.activeCategory = "Semua";
        if (els.searchInput) els.searchInput.value = "";
        if (els.searchClear) els.searchClear.hidden = true;
        renderCategories();
        applyFilter();
    });
}

function renderCategories() {
    if (!els.categoryTrack) return;
    const categories = ["Semua", ...state.categories];
    els.categoryTrack.innerHTML = "";

    categories.forEach((category) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cat-chip";
        button.setAttribute("role", "tab");
        button.setAttribute("aria-selected", category === state.activeCategory ? "true" : "false");
        button.textContent = category;
        if (category === state.activeCategory) button.classList.add("is-active");

        button.addEventListener("click", () => {
            state.activeCategory = category;
            renderCategories();
            applyFilter();
            button.scrollIntoView({ behavior: MOTION_REDUCED.matches ? "auto" : "smooth", block: "nearest", inline: "center" });
        });

        els.categoryTrack.appendChild(button);
    });
}

function extractCategories(entries) {
    const found = new Set();
    entries.forEach((entry) => {
        const category = typeof entry.category === "string" ? entry.category.trim() : "";
        if (category) found.add(category);
    });

    const ordered = BASE_CATEGORIES.filter((category) => found.has(category));
    const extras = Array.from(found).filter((category) => !BASE_CATEGORIES.includes(category)).sort((a, b) => a.localeCompare(b, "id"));
    return [...ordered, ...extras];
}

function applyFilter() {
    if (!els.cardContainer) return;

    const query = state.query.trim().toLowerCase();
    const category = state.activeCategory;
    let visible = 0;

    $$(".card-cell", els.cardContainer).forEach((cell) => {
        const entry = cell._entry;
        if (!entry) {
            cell.hidden = false;
            return;
        }

        const categoryMatch = category === "Semua" || entry.category === category;
        const haystack = `${entry.title || ""} ${entry.desc || ""} ${entry.category || ""} ${entry.author || ""}`.toLowerCase();
        const queryMatch = !query || haystack.includes(query);
        const show = categoryMatch && queryMatch;

        cell.hidden = !show;
        if (show) visible += 1;
    });

    if (els.emptyState) els.emptyState.hidden = !(visible === 0 && !state.loading);
    if (els.emptyMessage) {
        if (query) {
            els.emptyMessage.textContent = `Tidak ada arsip yang cocok dengan “${state.query.trim()}”. Coba kata kunci lain atau pilih kategori berbeda.`;
        } else if (category !== "Semua") {
            els.emptyMessage.textContent = `Belum ada arsip pada kategori ${category}. Pilih kategori lain untuk melanjutkan.`;
        } else {
            els.emptyMessage.textContent = "Coba kata kunci lain atau pilih kategori yang berbeda.";
        }
    }

    if (els.resultCount) {
        if (state.loading) {
            els.resultCount.textContent = "Memuat entri";
        } else if (state.loadError) {
            els.resultCount.textContent = "Arsip tidak tersedia";
        } else {
            els.resultCount.textContent = `${visible} dari ${state.entries.length} entri`;
        }
    }

    if (els.cardContainer) els.cardContainer.setAttribute("aria-busy", state.loading ? "true" : "false");
    scheduleRevealAudit();
}

/* ── Cosmic library ───────────────────────────────────────── */

function loadCosmic() {
    state.loading = true;
    renderLibrary();
    renderCategories();
    applyFilter();

    onValue(ref(db, "cosmic_data"), (snapshot) => {
        const raw = snapshot.val();
        const entries = Object.entries(raw || {}).map(([id, value]) => normaliseEntry(id, value));
        entries.sort((a, b) => {
            const timeA = Number(a.timestamp) || 0;
            const timeB = Number(b.timestamp) || 0;
            if (timeA !== timeB) return timeB - timeA;
            return a.id < b.id ? 1 : -1;
        });

        state.loading = false;
        state.loadError = false;
        state.entries = entries;
        state.categories = extractCategories(entries);

        if (state.activeCategory !== "Semua" && !state.categories.includes(state.activeCategory)) {
            state.activeCategory = "Semua";
        }

        updateHeroCount();

        const signature = entries.map((entry) => `${entry.id}:${entry.title}:${entry.category}:${entry.img}:${entry.link}:${entry.desc}:${entry.author}`).join("|");
        if (signature === state.lastSignature) {
            syncViews();
            return;
        }

        state.lastSignature = signature;
        renderCategories();
        renderLibrary();
        handleDeepLink();
    }, (error) => {
        console.warn("[EAC] cosmic_data:", error?.code || error);
        state.loading = false;
        state.loadError = true;
        if (els.cardContainer) els.cardContainer.innerHTML = "";
        if (els.resultCount) els.resultCount.textContent = "Arsip tidak tersedia";
        if (els.heroCount) els.heroCount.textContent = "Arsip offline";
        if (els.emptyState) {
            els.emptyState.hidden = false;
            if (els.emptyMessage) els.emptyMessage.textContent = "Gagal memuat arsip. Periksa koneksi internet lalu muat ulang halaman.";
        }
        showToast("Arsip tidak dapat dimuat. Periksa koneksi.", "error");
    });
}

function normaliseEntry(id, value) {
    const source = value && typeof value === "object" ? value : {};
    return {
        id,
        title: typeof source.title === "string" ? source.title.trim() : "Tanpa judul",
        img: typeof source.img === "string" ? source.img.trim() : "",
        link: typeof source.link === "string" ? source.link.trim() : "",
        desc: typeof source.desc === "string" ? source.desc.trim() : "",
        category: typeof source.category === "string" && source.category.trim() ? source.category.trim() : "Arsip",
        author: typeof source.author === "string" && source.author.trim() ? source.author.trim() : "Tim Edukasi EAC",
        timestamp: Number(source.timestamp) || 0,
        views: Math.max(0, Number(source.views) || 0)
    };
}

function updateHeroCount() {
    if (!els.heroCount) return;
    const count = state.entries.length;
    els.heroCount.textContent = count ? `${numberFormat.format(count)} entri terkurasi` : "Arsip segera hadir";
}

function renderLibrary() {
    if (!els.cardContainer) return;
    els.cardContainer.innerHTML = "";

    if (state.loading) {
        for (let index = 0; index < 6; index += 1) {
            els.cardContainer.appendChild(buildSkeleton());
        }
        observeReveals(els.cardContainer);
        return;
    }

    if (state.loadError) return;

    state.entries.forEach((entry, index) => {
        els.cardContainer.appendChild(buildCard(entry, index));
    });

    observeReveals(els.cardContainer);
    applyFilter();
}

function buildSkeleton() {
    const cell = document.createElement("div");
    cell.className = "card-cell";
    const card = document.createElement("div");
    card.className = "info-card is-skeleton";
    card.setAttribute("aria-hidden", "true");

    const media = document.createElement("div");
    media.className = "skeleton-media";

    const body = document.createElement("div");
    body.className = "info-card__body";
    const shortLine = document.createElement("div");
    shortLine.className = "skeleton-line is-short";
    const titleLine = document.createElement("div");
    titleLine.className = "skeleton-line is-title";
    const line = document.createElement("div");
    line.className = "skeleton-line";
    const line2 = document.createElement("div");
    line2.className = "skeleton-line";
    line2.style.width = "76%";

    body.append(shortLine, titleLine, line, line2);
    card.append(media, body);
    cell.appendChild(card);
    return cell;
}

function buildCard(entry, index) {
    const cell = document.createElement("div");
    cell.className = "card-cell reveal";
    cell.style.setProperty("--stagger", String(index % 6));
    cell._entry = entry;
    cell.dataset.entryId = entry.id;

    const card = document.createElement("article");
    card.className = "info-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Buka informasi ${entry.title}`);

    const media = document.createElement("div");
    media.className = "info-card__media";

    const fallback = document.createElement("div");
    fallback.className = "info-card__fallback";
    fallback.setAttribute("aria-hidden", "true");
    const initial = document.createElement("span");
    initial.textContent = (entry.title || "E").charAt(0).toUpperCase();
    const fallbackLabel = document.createElement("small");
    fallbackLabel.textContent = "EAC ARCHIVE";
    fallback.append(initial, fallbackLabel);

    if (entry.img) {
        const image = document.createElement("img");
        image.src = entry.img;
        image.alt = entry.title;
        image.loading = "lazy";
        image.decoding = "async";
        image.addEventListener("error", () => card.classList.add("is-missing"), { once: true });
        media.appendChild(image);
    } else {
        card.classList.add("is-missing");
    }
    media.appendChild(fallback);

    const body = document.createElement("div");
    body.className = "info-card__body";

    const category = document.createElement("p");
    category.className = "info-card__cat";
    category.textContent = entry.category;

    const title = document.createElement("h3");
    title.textContent = entry.title;

    const desc = document.createElement("p");
    desc.className = "info-card__desc";
    desc.textContent = entry.desc || "Deskripsi arsip belum tersedia. Buka entri untuk melihat data selengkapnya.";

    const foot = document.createElement("div");
    foot.className = "info-card__foot";

    const views = document.createElement("span");
    views.className = "views";
    views.dataset.viewId = entry.id;
    views.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg>`;
    const count = document.createElement("strong");
    count.textContent = numberFormat.format(displayViews(entry));
    const viewsLabel = document.createElement("span");
    viewsLabel.textContent = "dibaca";
    views.append(count, viewsLabel);

    const arrow = document.createElement("span");
    arrow.className = "info-card__arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"></path></svg>`;

    foot.append(views, arrow);
    body.append(category, title, desc, foot);
    card.append(media, body);
    cell.appendChild(card);

    const open = () => openDetail(entry);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            open();
        }
    });

    return cell;
}

function syncViews() {
    state.entries.forEach((entry) => {
        if (state.optimisticViews[entry.id] && entry.views >= state.optimisticViews[entry.id].baseline) {
            delete state.optimisticViews[entry.id];
        }
        updateViewsDom(entry.id);
    });
}

function displayViews(entry) {
    const local = Number(state.localViews[entry.id]) || 0;
    const optimistic = state.optimisticViews[entry.id] ? 1 : 0;
    return Math.max(0, Number(entry.views) || 0) + local + optimistic;
}

function updateViewsDom(id) {
    const entry = state.entries.find((item) => item.id === id);
    if (!entry) return;
    const value = numberFormat.format(displayViews(entry));

    $$(`[data-view-id="${cssEscape(id)}"] strong`).forEach((element) => {
        element.textContent = value;
    });

    if (state.activeEntry?.id === id) {
        state.activeEntry = entry;
        if (els.detailViews) els.detailViews.textContent = value;
    }
}

function cssEscape(value) {
    if (window.CSS?.escape) return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, "\\$&");
}

function registerView(entry) {
    if (!entry || state.counted.has(entry.id)) return;
    state.counted.add(entry.id);
    writeJSON(viewedStorageKey, Array.from(state.counted));

    state.optimisticViews[entry.id] = { baseline: Number(entry.views) || 0 };
    updateViewsDom(entry.id);
    if (state.activeEntry?.id === entry.id && els.detailViews) {
        els.detailViews.textContent = numberFormat.format(displayViews(entry));
    }

    runTransaction(ref(db, `cosmic_data/${entry.id}/views`), (current) => {
        const value = Number(current);
        return Number.isFinite(value) && value >= 0 ? Math.floor(value) + 1 : 1;
    }).then(() => {
        window.setTimeout(() => {
            const remote = state.entries.find((item) => item.id === entry.id);
            if (remote && remote.views >= (state.optimisticViews[entry.id]?.baseline ?? 0)) {
                delete state.optimisticViews[entry.id];
            }
            updateViewsDom(entry.id);
        }, 1500);
    }).catch((error) => {
        console.warn("[EAC] view counter:", error?.code || error);
        delete state.optimisticViews[entry.id];
        state.localViews[entry.id] = (Number(state.localViews[entry.id]) || 0) + 1;
        writeJSON(viewsStorageKey, state.localViews);
        updateViewsDom(entry.id);
    });
}

/* ── Detail modal ─────────────────────────────────────────── */

function initModal() {
    if (!els.detailModal) return;

    els.detailClose?.addEventListener("click", closeDetail);
    els.copyBtn?.addEventListener("click", copyCurrentLink);
    els.shareBtn?.addEventListener("click", toggleShareMenu);

    els.shareMenu?.addEventListener("click", (event) => {
        const link = event.target.closest("a");
        if (link) hideShareMenu();
    });

    els.detailModal.addEventListener("click", (event) => {
        if (event.target === els.detailModal) closeDetail();
    });

    els.detailModal.addEventListener("cancel", (event) => {
        event.preventDefault();
        if (els.shareMenu && !els.shareMenu.hidden) {
            hideShareMenu();
            els.shareBtn?.focus({ preventScroll: true });
            return;
        }
        closeDetail();
    });

    els.detailModal.addEventListener("close", () => {
        document.body.classList.remove("modal-open");
        els.detailModal.classList.remove("is-open");
        hideShareMenu();
        state.activeEntry = null;
        if (els.toast && els.toast.parentElement === els.detailModal) {
            document.body.appendChild(els.toast);
        }
        window.__eacParticles?.resume();
    });

    document.addEventListener("click", (event) => {
        if (els.shareMenu?.hidden) return;
        if (els.shareMenu?.contains(event.target) || els.shareBtn?.contains(event.target)) return;
        hideShareMenu();
    });

}

function openDetail(entry) {
    if (!entry || !els.detailModal) return;

    state.activeEntry = entry;

    if (els.detailCategory) els.detailCategory.textContent = entry.category;
    if (els.detailTitle) els.detailTitle.textContent = entry.title;
    if (els.detailDesc) {
        els.detailDesc.textContent = entry.desc || "Deskripsi lengkap untuk arsip ini belum tersedia. Silakan buka data riset untuk informasi lebih lanjut.";
    }
    if (els.detailAuthor) els.detailAuthor.textContent = entry.author;
    if (els.detailViews) els.detailViews.textContent = numberFormat.format(displayViews(entry));
    if (els.detailInitial) els.detailInitial.textContent = (entry.title || "E").charAt(0).toUpperCase();

    if (els.detailMedia) {
        els.detailMedia.classList.remove("is-missing");
        if (entry.img) {
            els.detailImage.classList.remove("is-hidden");
            els.detailImage.alt = entry.title;
            els.detailImage.onerror = () => els.detailMedia.classList.add("is-missing");
            els.detailImage.src = entry.img;
        } else {
            els.detailImage.removeAttribute("src");
            els.detailImage.alt = "";
            els.detailMedia.classList.add("is-missing");
        }
    }

    const researchUrl = safeExternalUrl(entry.link);
    if (researchUrl) {
        els.researchBtn.hidden = false;
        els.researchBtn.href = researchUrl;
        els.researchBtn.removeAttribute("aria-disabled");
        els.researchBtn.classList.remove("is-disabled");
        if (els.researchMissing) els.researchMissing.hidden = true;
    } else {
        els.researchBtn.hidden = true;
        els.researchBtn.removeAttribute("href");
        if (els.researchMissing) els.researchMissing.hidden = false;
    }

    updateShareLinks(entry);
    hideShareMenu();

    if (!els.detailModal.open) {
        els.detailModal.showModal();
    }
    if (els.toast && els.toast.parentElement !== els.detailModal) {
        els.detailModal.appendChild(els.toast);
    }
    document.body.classList.add("modal-open");
    window.__eacParticles?.pause();
    window.requestAnimationFrame(() => els.detailModal.classList.add("is-open"));

    window.setTimeout(() => els.detailClose?.focus({ preventScroll: true }), 60);
    registerView(entry);
}

function closeDetail() {
    if (!els.detailModal?.open) return;
    els.detailModal.classList.remove("is-open");
    document.body.classList.remove("modal-open");
    hideShareMenu();

    if (location.hash.startsWith("#info-")) {
        const url = new URL(location.href);
        url.hash = "";
        history.replaceState(null, "", url);
    }

    const finish = () => {
        if (els.detailModal?.open) els.detailModal.close();
    };

    if (MOTION_REDUCED.matches) {
        finish();
    } else {
        window.setTimeout(finish, 340);
    }
}

function safeExternalUrl(value) {
    if (!value) return "";
    try {
        const url = new URL(value, location.href);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function currentRecordUrl() {
    if (!state.activeEntry) return location.href;
    const url = new URL(location.href);
    url.search = "";
    url.hash = `info-${encodeURIComponent(state.activeEntry.id)}`;
    return url.href;
}

function toggleShareMenu() {
    if (!els.shareMenu) return;
    const willOpen = els.shareMenu.hidden;
    els.shareMenu.hidden = !willOpen;
    els.shareBtn?.setAttribute("aria-expanded", willOpen ? "true" : "false");

    if (willOpen) {
        const first = els.shareMenu.querySelector("a");
        window.requestAnimationFrame(() => {
            els.shareMenu.scrollIntoView({
                behavior: MOTION_REDUCED.matches ? "auto" : "smooth",
                block: "nearest"
            });
        });
        first?.focus({ preventScroll: true });
    }
}

function hideShareMenu() {
    if (!els.shareMenu) return;
    els.shareMenu.hidden = true;
    els.shareBtn?.setAttribute("aria-expanded", "false");
}

function updateShareLinks(entry) {
    if (!els.shareMenu) return;
    const url = currentRecordUrl();
    const text = `${entry.title} — Pusat Informasi EAC`;
    const links = {
        whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,
        telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
        x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
    };

    $$("a[data-share]", els.shareMenu).forEach((anchor) => {
        const target = links[anchor.dataset.share];
        if (target) anchor.href = target;
    });
}

async function copyCurrentLink() {
    const url = currentRecordUrl();
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(url);
        } else {
            legacyCopy(url);
        }
        showToast("Tautan arsip disalin ke papan klip.");
    } catch {
        try {
            legacyCopy(url);
            showToast("Tautan arsip disalin ke papan klip.");
        } catch {
            showToast("Tautan tidak dapat disalin di perangkat ini.", "error");
        }
    }
}

function legacyCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    if (!ok) throw new Error("copy failed");
}

function handleDeepLink() {
    if (state.deepLinkHandled) return;
    if (!location.hash.startsWith("#info-")) return;
    state.deepLinkHandled = true;
    const id = decodeURIComponent(location.hash.slice(6));
    const entry = state.entries.find((item) => item.id === id);
    if (entry) {
        window.setTimeout(() => openDetail(entry), 240);
    }
}

/* ── View switching ───────────────────────────────────────── */

function initInitialView() {
    const wantsMusic = location.hash === "#musik";
    state.view = wantsMusic ? "music" : "info";
    if (els.infoView) els.infoView.hidden = wantsMusic;
    if (els.musicView) els.musicView.hidden = !wantsMusic;
    updateDock();
    if (wantsMusic) {
        window.requestAnimationFrame(() => assembleElements(els.musicView));
    }
}

function initDock() {
    if (!els.bottomDock) return;
    els.dockItems.forEach((item) => {
        item.addEventListener("click", () => switchView(item.dataset.view));
    });
    updateDock();
}

function updateDock() {
    if (!els.bottomDock) return;
    const music = state.view === "music";
    els.bottomDock.style.setProperty("--dock-page", music ? 1 : 0);

    els.dockItems.forEach((item) => {
        const active = item.dataset.view === state.view;
        item.classList.toggle("is-active", active);
        if (active) {
            item.setAttribute("aria-current", "page");
        } else {
            item.removeAttribute("aria-current");
        }
    });
}

function switchView(view, options = {}) {
    if (!["info", "music"].includes(view)) return;
    if (view === state.view && !options.force) return;

    const previousView = state.view;
    const previousElement = previousView === "info" ? els.infoView : els.musicView;
    const nextElement = view === "info" ? els.infoView : els.musicView;
    if (!previousElement || !nextElement) return;

    previousElement.getAnimations().forEach((animation) => animation.cancel());
    nextElement.getAnimations().forEach((animation) => animation.cancel());
    previousElement.hidden = true;
    nextElement.hidden = false;
    window.scrollTo(0, 0);

    state.view = view;
    updateDock();

    if (view === "music") {
        ensureMusicReady();
        history.replaceState(null, "", "#musik");
    } else {
        const url = new URL(location.href);
        url.hash = "";
        history.replaceState(null, "", url);
    }

    if (els.detailModal?.open) closeDetail();
    hideShareMenu();

    if (!MOTION_REDUCED.matches) {
        nextElement.animate(
            [
                { opacity: 0, transform: "translate3d(0,18px,0) scale(.997)" },
                { opacity: 1, transform: "translate3d(0,0,0) scale(1)" }
            ],
            { duration: 540, easing: "cubic-bezier(.16, 1, .3, 1)" }
        );
    }

    assembleElements(nextElement);
    scheduleRevealAudit();
}

/* ── Music ────────────────────────────────────────────────── */

function initMusic() {
    if (!els.audio) return;

    buildVisualizer();

    els.playBtn?.addEventListener("click", () => {
        if (state.currentTrack < 0) {
            selectTrack(0, true);
            return;
        }
        if (els.audio.paused) {
            playAudio();
        } else {
            els.audio.pause();
        }
    });

    els.prevBtn?.addEventListener("click", () => {
        if (state.music.length < 1) return;
        if (els.audio.currentTime > 4 && state.currentTrack >= 0) {
            els.audio.currentTime = 0;
            return;
        }
        stepTrack(-1, !els.audio.paused);
    });

    els.nextBtn?.addEventListener("click", () => {
        if (state.music.length < 1) return;
        stepTrack(1, !els.audio.paused);
    });

    els.rewindBtn?.addEventListener("click", () => seekBy(-10));
    els.forwardBtn?.addEventListener("click", () => seekBy(10));

    els.seekRange?.addEventListener("input", () => {
        if (Number.isFinite(els.audio.duration) && els.audio.duration > 0) {
            els.audio.currentTime = (Number(els.seekRange.value) / 100) * els.audio.duration;
            updateTimeUI();
        }
    });

    els.volumeRange?.addEventListener("input", () => {
        const volume = clamp(Number(els.volumeRange.value), 0, 100);
        els.audio.volume = volume / 100;
        if (els.volumeValue) els.volumeValue.textContent = String(Math.round(volume));
        setRangeFill(els.volumeRange, volume);
    });

    els.audio.addEventListener("loadedmetadata", () => {
        updateTimeUI();
        if (els.durationTime) {
            els.durationTime.textContent = Number.isFinite(els.audio.duration) ? formatTime(els.audio.duration) : "--:--";
        }
    });

    els.audio.addEventListener("timeupdate", updateTimeUI);
    els.audio.addEventListener("play", () => setPlaying(true));
    els.audio.addEventListener("playing", () => setPlaying(true));
    els.audio.addEventListener("pause", () => setPlaying(false));
    els.audio.addEventListener("ended", () => stepTrack(1, true));
    els.audio.addEventListener("waiting", syncPlaybackBadge);
    els.audio.addEventListener("canplay", syncPlaybackBadge);

    els.audio.addEventListener("error", () => {
        setPlaying(false);
        if (!audioErrorShown) {
            audioErrorShown = true;
            showToast("Audio tidak dapat dimuat. Periksa tautan arsip musik.", "error");
            window.setTimeout(() => { audioErrorShown = false; }, 8000);
        }
    });

    const initialVolume = clamp(Number(els.volumeRange?.value ?? 76), 0, 100);
    els.audio.volume = initialVolume / 100;
    if (els.volumeRange) {
        els.volumeRange.value = String(initialVolume);
        setRangeFill(els.volumeRange, initialVolume);
    }
    if (els.volumeValue) els.volumeValue.textContent = String(Math.round(initialVolume));
    setPlaying(false);
}

function seekBy(offset) {
    if (!els.audio || state.currentTrack < 0) return;
    const duration = els.audio.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    els.audio.currentTime = clamp(els.audio.currentTime + offset, 0, duration);
    updateTimeUI();
}

function loadMusic() {
    onValue(ref(db, "music_data"), (snapshot) => {
        const raw = snapshot.val();
        const tracks = Object.entries(raw || {}).map(([id, value]) => {
            const source = value && typeof value === "object" ? value : {};
            return {
                id,
                title: typeof source.title === "string" && source.title.trim() ? source.title.trim() : "Tanpa judul",
                img: typeof source.img === "string" ? source.img.trim() : "",
                link: typeof source.link === "string" ? source.link.trim() : "",
                desc: typeof source.desc === "string" ? source.desc.trim() : "",
                timestamp: Number(source.timestamp) || 0
            };
        });

        state.music = tracks.sort((a, b) => {
            const timeA = a.timestamp;
            const timeB = b.timestamp;
            if (timeA !== timeB) return timeB - timeA;
            return a.id < b.id ? 1 : -1;
        });
        state.musicLoading = false;
        renderQueue();

        if (els.queueCount) {
            els.queueCount.textContent = state.music.length ? `${pad(state.music.length)} FREKUENSI` : "ARSIP KOSONG";
        }

        if (state.music.length) {
            const activeId = state.currentTrack >= 0 ? state.music[state.currentTrack]?.id : null;
            const nextIndex = activeId ? state.music.findIndex((track) => track.id === activeId) : -1;
            if (nextIndex >= 0 && nextIndex !== state.currentTrack) {
                selectTrack(nextIndex, state.isPlaying);
            } else if (state.currentTrack < 0) {
                selectTrack(0, false);
            }
        } else {
            state.currentTrack = -1;
            if (els.queueList) {
                els.queueList.innerHTML = '<p class="queue-empty">Belum ada arsip frekuensi.</p>';
            }
        }
    }, (error) => {
        console.warn("[EAC] music_data:", error?.code || error);
        state.musicLoading = false;
        state.music = [];
        if (els.queueList) els.queueList.innerHTML = '<p class="queue-empty">Arsip frekuensi tidak tersedia. Periksa koneksi.</p>';
        if (els.queueCount) els.queueCount.textContent = "OFFLINE";
        showToast("Arsip musik tidak dapat dimuat.", "error");
    });
}

function renderQueue() {
    if (!els.queueList) return;
    els.queueList.innerHTML = "";

    if (!state.music.length) {
        els.queueList.innerHTML = '<p class="queue-empty">Memuat arsip frekuensi...</p>';
        return;
    }

    state.music.forEach((track, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "track";
        button.dataset.index = String(index);
        button.setAttribute("aria-label", `Putar ${track.title}`);

        const number = document.createElement("span");
        number.className = "track-index";
        number.textContent = pad(index + 1);

        const thumb = document.createElement("span");
        thumb.className = "track-thumb";
        if (track.img) {
            const image = document.createElement("img");
            image.src = track.img;
            image.alt = "";
            image.loading = "lazy";
            image.decoding = "async";
            image.addEventListener("error", () => thumb.classList.add("is-missing"), { once: true });
            thumb.appendChild(image);
        } else {
            thumb.classList.add("is-missing");
        }
        const thumbFallback = document.createElement("span");
        thumbFallback.className = "track-thumb__fallback";
        thumbFallback.textContent = (track.title || "E").charAt(0).toUpperCase();
        thumb.appendChild(thumbFallback);

        const meta = document.createElement("span");
        meta.className = "track-meta";
        const strong = document.createElement("strong");
        strong.textContent = track.title;
        const sub = document.createElement("span");
        sub.textContent = track.desc || "EAC Archive";
        meta.append(strong, sub);

        const eq = document.createElement("span");
        eq.className = "track-eq";
        eq.setAttribute("aria-hidden", "true");
        eq.innerHTML = "<i></i><i></i><i></i>";

        button.append(number, thumb, meta, eq);
        button.addEventListener("click", () => selectTrack(index, true));
        els.queueList.appendChild(button);
    });
}

function ensureMusicReady() {
    if (!state.music.length) return;
    if (state.currentTrack < 0) selectTrack(0, false);
    renderQueueState();
}

function selectTrack(index, autoplay) {
    const track = state.music[index];
    if (!track) return;

    state.currentTrack = index;
    audioErrorShown = false;
    if (els.audio) {
        els.audio.pause();
        els.audio.src = track.link || "";
        els.audio.load();
    }

    if (els.playerKicker) {
        els.playerKicker.textContent = `Frekuensi ${pad(index + 1)} / ${pad(state.music.length)}`;
    }
    if (els.playerTitle) els.playerTitle.textContent = track.title;
    if (els.playerSub) els.playerSub.textContent = track.desc || "EAC ambient archive";
    if (els.coverInitial) els.coverInitial.textContent = (track.title || "E").charAt(0).toUpperCase();

    if (els.playerCover) {
        els.playerCover.classList.remove("is-fallback");
        if (track.img && els.playerArt) {
            els.playerArt.onerror = () => els.playerCover.classList.add("is-fallback");
            els.playerArt.src = track.img;
            els.playerArt.alt = `Sampul ${track.title}`;
        } else {
            els.playerCover.classList.add("is-fallback");
            els.playerArt?.removeAttribute("src");
        }
    }

    if (els.seekRange) {
        els.seekRange.value = "0";
        setRangeFill(els.seekRange, 0);
    }
    if (els.currentTime) els.currentTime.textContent = "00:00";
    if (els.durationTime) els.durationTime.textContent = "--:--";

    renderQueueState();
    updateMediaSession(track);

    if (autoplay) {
        playAudio();
    } else {
        setPlaying(false);
    }
}

function renderQueueState() {
    if (!els.queueList) return;
    $$(".track", els.queueList).forEach((trackElement) => {
        const active = Number(trackElement.dataset.index) === state.currentTrack;
        trackElement.classList.toggle("is-active", active);
        trackElement.classList.toggle("is-playing", active && state.isPlaying);
        trackElement.setAttribute("aria-current", active ? "true" : "false");
    });

    if (els.tabletStatus) {
        els.tabletStatus.textContent = state.isPlaying ? "NOW PLAYING" : "AMBIENT ARCHIVE";
    }
}

function stepTrack(direction, autoplay) {
    if (!state.music.length) return;
    const current = state.currentTrack < 0 ? 0 : state.currentTrack;
    const next = (current + direction + state.music.length) % state.music.length;
    selectTrack(next, autoplay);
}

function playAudio() {
    if (!els.audio) return;
    if (state.currentTrack < 0) {
        if (!state.music.length) {
            showToast("Arsip musik masih dimuat.", "error");
            return;
        }
        selectTrack(0, false);
    }

    const promise = els.audio.play();
    if (promise?.catch) {
        promise.catch((error) => {
            if (error?.name === "NotAllowedError") return;
            setPlaying(false);
            showToast("Audio tidak dapat diputar. Coba lagi.", "error");
        });
    }
}

function setPlaying(playing) {
    state.isPlaying = Boolean(playing);
    if (els.playIcon) {
        els.playIcon.innerHTML = playing
            ? '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>'
            : '<path d="M8 5.5v13l10-6.5-10-6.5Z"></path>';
    }
    els.playBtn?.setAttribute("aria-label", playing ? "Jeda musik" : "Putar musik");
    syncPlaybackBadge();
    $("#visualizer")?.classList.toggle("is-playing", playing);
    const musicDock = els.dockItems.find((item) => item.dataset.view === "music");
    musicDock?.classList.toggle("is-playing", playing);
    renderQueueState();
}

function syncPlaybackBadge() {
    if (!els.coverBadge) return;
    if (!state.isPlaying) {
        els.coverBadge.textContent = "Siap diputar";
        return;
    }
    els.coverBadge.textContent = els.audio && els.audio.readyState >= 3 ? "Now playing" : "Memuat audio…";
}

function updateTimeUI() {
    if (!els.audio) return;
    const current = Number.isFinite(els.audio.currentTime) ? els.audio.currentTime : 0;
    const duration = Number.isFinite(els.audio.duration) ? els.audio.duration : 0;

    if (els.currentTime) els.currentTime.textContent = formatTime(current);
    if (els.durationTime) els.durationTime.textContent = duration ? formatTime(duration) : "--:--";
    if (els.seekRange) {
        const percent = duration ? clamp((current / duration) * 100, 0, 100) : 0;
        els.seekRange.value = String(percent);
        setRangeFill(els.seekRange, percent);
    }
}

function setRangeFill(input, percent) {
    if (!input) return;
    input.style.setProperty("--value", `${clamp(percent, 0, 100)}%`);
}

function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${pad(minutes)}:${pad(rest)}`;
}

function buildVisualizer() {
    if (!els.visualizer) return;
    els.visualizer.innerHTML = "";
    for (let index = 0; index < 32; index += 1) {
        const bar = document.createElement("span");
        bar.style.setProperty("--h", `${5 + Math.round(Math.random() * 19)}px`);
        bar.style.setProperty("--delay", `${Math.round(Math.random() * 700)}ms`);
        els.visualizer.appendChild(bar);
    }
}

function updateMediaSession(track) {
    if (!("mediaSession" in navigator) || !track) return;
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: "EAC — Education Astronomy Creator",
            album: "Ambient Archive",
            artwork: track.img ? [{ src: track.img, sizes: "512x512" }] : []
        });
    } catch {
        /* media session unsupported */
    }
}

/* ── Toast + keyboard ─────────────────────────────────────── */

function showToast(message, tone = "info") {
    if (!els.toast || !els.toastMessage) return;
    window.clearTimeout(toastTimer);
    els.toastMessage.textContent = message;
    els.toast.classList.toggle("is-error", tone === "error");
    els.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
        els.toast.classList.remove("is-visible");
    }, 3800);
}

function initKeyboard() {
    document.addEventListener("keydown", (event) => {
        const tag = document.activeElement?.tagName;
        const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag) || document.activeElement?.isContentEditable;

        if (event.key === "/" && !typing && state.view === "info") {
            event.preventDefault();
            els.searchInput?.focus({ preventScroll: false });
            return;
        }

        if (event.key === "Escape" && document.activeElement === els.searchInput) {
            if (els.searchInput.value) {
                els.searchInput.value = "";
                state.query = "";
                if (els.searchClear) els.searchClear.hidden = true;
                applyFilter();
            } else {
                els.searchInput.blur();
            }
        }
    });
}
