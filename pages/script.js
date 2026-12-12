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
const volumeStorageKey = "eac-player-volume-v1";
const musicCacheKey = "eac-music-catalog-v1";
const musicCacheTtl = 6 * 60 * 60 * 1000;
const audiusApi = "https://api.audius.co";

const state = {
    view: "info",
    entries: [],
    categories: [...BASE_CATEGORIES],
    activeCategory: "Semua",
    query: "",
    loading: true,
    loadError: false,
    lastSignature: "",
    localMusic: [],
    featuredMusic: [],
    searchMusic: [],
    music: [],
    musicLoading: true,
    remoteLoading: false,
    remoteStarted: false,
    musicQuery: "",
    musicCategory: "Semua",
    sheetQuery: "",
    sheetCategory: "Semua",
    musicSearchRequest: 0,
    musicSearchTimer: 0,
    queue: [],
    currentTrack: -1,
    currentTrackKey: "",
    playerOpen: false,
    pendingPlayerKey: "",
    isPlaying: false,
    audioToken: 0,
    audioResolving: false,
    audioUnavailable: false,
    lyricsRequest: 0,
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
    loadRemoteMusic();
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
        pageBack: $("#pageBack"),
        pageBackLabel: $("#pageBackLabel"),
        musicHome: $("#musicHome"),
        playerPage: $("#playerPage"),
        playerBack: $("#playerBack"),
        playerTopCatalog: $("#playerTopCatalog"),
        playerBarStatus: $("#playerBarStatus"),
        musicCatalogCount: $("#musicCatalogCount"),
        musicSourceCount: $("#musicSourceCount"),
        musicSearchInput: $("#musicSearchInput"),
        musicSearchClear: $("#musicSearchClear"),
        musicCategoryTrack: $("#musicCategoryTrack"),
        musicResultCount: $("#musicResultCount"),
        musicStatus: $("#musicStatus"),
        musicList: $("#musicList"),
        musicEmpty: $("#musicEmpty"),
        musicEmptyMessage: $("#musicEmptyMessage"),
        musicEmptyReset: $("#musicEmptyReset"),
        playerCover: $("#playerCover"),
        playerArt: $("#playerArt"),
        coverInitial: $("#coverInitial"),
        coverBadge: $("#coverBadge"),
        playerKicker: $("#playerKicker"),
        playerTitle: $("#playerTitle"),
        playerSub: $("#playerSub"),
        playerAlbum: $("#playerAlbum"),
        playerTags: $("#playerTags"),
        playerSourceNote: $("#playerSourceNote"),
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
        lyricsBtn: $("#lyricsBtn"),
        catalogBtn: $("#catalogBtn"),
        catalogSheet: $("#catalogSheet"),
        catalogClose: $("#catalogClose"),
        catalogSearch: $("#catalogSearch"),
        catalogSearchClear: $("#catalogSearchClear"),
        catalogCategoryTrack: $("#catalogCategoryTrack"),
        catalogList: $("#catalogList"),
        catalogCount: $("#catalogCount"),
        lyricsSheet: $("#lyricsSheet"),
        lyricsClose: $("#lyricsClose"),
        lyricsTitle: $("#lyricsTitle"),
        lyricsMeta: $("#lyricsMeta"),
        lyricsBody: $("#lyricsBody"),
        lyricsFoot: $("#lyricsFoot"),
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
    const rawHash = decodeURIComponent(location.hash || "");
    const wantsMusic = rawHash === "#musik" || rawHash.startsWith("#musik/");
    state.view = wantsMusic ? "music" : "info";
    state.pendingPlayerKey = rawHash.startsWith("#musik/") ? rawHash.slice(7) : "";
    if (els.infoView) els.infoView.hidden = wantsMusic;
    if (els.musicView) els.musicView.hidden = !wantsMusic;
    if (els.musicHome) els.musicHome.hidden = false;
    if (els.playerPage) els.playerPage.hidden = true;
    updateDock();
    updatePageBack();
    if (wantsMusic) {
        window.requestAnimationFrame(() => assembleElements(els.musicView));
    }
}

function initDock() {
    if (!els.bottomDock) return;
    els.dockItems.forEach((item) => {
        item.addEventListener("click", () => {
            if (state.view === item.dataset.view) {
                if (item.dataset.view === "music" && state.playerOpen) {
                    closePlayer();
                }
                return;
            }
            switchView(item.dataset.view);
        });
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
    updatePageBack();

    if (view === "music") {
        ensureMusicReady();
        history.replaceState(null, "", "#musik");
    } else {
        if (state.playerOpen) closePlayer({ fromPop: true, replace: true });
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

    if (els.playerArt) els.playerArt.referrerPolicy = "no-referrer";
    buildVisualizer();

    els.pageBack?.addEventListener("click", (event) => {
        if (state.playerOpen) {
            event.preventDefault();
            closePlayer();
        }
    });

    els.playerBack?.addEventListener("click", () => closePlayer());
    els.playerTopCatalog?.addEventListener("click", openCatalogSheet);
    els.catalogBtn?.addEventListener("click", openCatalogSheet);
    els.lyricsBtn?.addEventListener("click", openLyricsSheet);

    els.musicSearchInput?.addEventListener("input", () => {
        const value = els.musicSearchInput.value;
        state.musicQuery = value.trim();
        if (els.musicSearchClear) els.musicSearchClear.hidden = !value.trim();
        state.searchMusic = [];
        rebuildMusicCatalog();
        scheduleMusicSearch();
    });

    els.musicSearchClear?.addEventListener("click", () => {
        if (els.musicSearchInput) els.musicSearchInput.value = "";
        state.musicQuery = "";
        state.searchMusic = [];
        if (els.musicSearchClear) els.musicSearchClear.hidden = true;
        window.clearTimeout(state.musicSearchTimer);
        state.musicSearchRequest += 1;
        rebuildMusicCatalog();
        setMusicStatus("Katalog lengkap siap dijelajahi.");
        els.musicSearchInput?.focus({ preventScroll: true });
    });

    els.musicEmptyReset?.addEventListener("click", () => {
        if (!state.music.length) {
            state.remoteStarted = false;
            loadRemoteMusic();
            return;
        }
        if (els.musicSearchInput) els.musicSearchInput.value = "";
        state.musicQuery = "";
        state.musicCategory = "Semua";
        if (els.musicSearchClear) els.musicSearchClear.hidden = true;
        rebuildMusicCatalog();
    });

    els.catalogSearch?.addEventListener("input", () => {
        state.sheetQuery = els.catalogSearch.value.trim();
        if (els.catalogSearchClear) els.catalogSearchClear.hidden = !state.sheetQuery;
        renderCatalogSheet();
    });

    els.catalogSearchClear?.addEventListener("click", () => {
        state.sheetQuery = "";
        if (els.catalogSearch) els.catalogSearch.value = "";
        if (els.catalogSearchClear) els.catalogSearchClear.hidden = true;
        renderCatalogSheet();
        els.catalogSearch?.focus({ preventScroll: true });
    });

    initMusicSheet(els.catalogSheet, els.catalogClose);
    initMusicSheet(els.lyricsSheet, els.lyricsClose);

    els.playBtn?.addEventListener("click", () => {
        if (!state.currentTrackKey) {
            if (state.music.length) {
                openPlayer(state.music[0], state.music, { autoplay: true });
            }
            return;
        }
        if (els.audio.paused) {
            playAudio();
        } else {
            els.audio.pause();
        }
    });

    els.prevBtn?.addEventListener("click", () => {
        if (!state.queue.length) return;
        if (els.audio.currentTime > 4) {
            els.audio.currentTime = 0;
            return;
        }
        stepTrack(-1, !els.audio.paused);
    });

    els.nextBtn?.addEventListener("click", () => {
        if (!state.queue.length) return;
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
        writeJSON(volumeStorageKey, Math.round(volume));
    });

    els.audio.addEventListener("loadedmetadata", () => {
        updateTimeUI();
        if (els.durationTime) {
            els.durationTime.textContent = Number.isFinite(els.audio.duration) ? formatTime(els.audio.duration) : "--:--";
        }
        const track = currentTrack();
        if (track && Number.isFinite(els.audio.duration) && els.audio.duration > 0) {
            track.duration = els.audio.duration;
            updateDurationLabels(track);
        }
    });

    els.audio.addEventListener("timeupdate", updateTimeUI);
    els.audio.addEventListener("play", () => setPlaying(true));
    els.audio.addEventListener("playing", () => {
        state.audioUnavailable = false;
        setPlaying(true);
    });
    els.audio.addEventListener("pause", () => setPlaying(false));
    els.audio.addEventListener("ended", () => stepTrack(1, true));
    els.audio.addEventListener("waiting", syncPlaybackBadge);
    els.audio.addEventListener("canplay", () => {
        state.audioUnavailable = false;
        syncPlaybackBadge();
    });
    els.audio.addEventListener("error", () => {
        if (!state.currentTrackKey || !els.audio.getAttribute("src")) return;
        state.audioUnavailable = true;
        state.audioResolving = false;
        setPlaying(false);
        syncPlaybackBadge();
        if (!audioErrorShown) {
            audioErrorShown = true;
            showToast("Audio tidak dapat dimuat. Coba lagu lain dari katalog.", "error");
            window.setTimeout(() => { audioErrorShown = false; }, 8000);
        }
    });

    const storedVolume = Number(readJSON(volumeStorageKey, 76));
    const initialVolume = clamp(Number.isFinite(storedVolume) ? storedVolume : 76, 0, 100);
    els.audio.volume = initialVolume / 100;
    if (els.volumeRange) {
        els.volumeRange.value = String(initialVolume);
        setRangeFill(els.volumeRange, initialVolume);
    }
    if (els.volumeValue) els.volumeValue.textContent = String(Math.round(initialVolume));

    initMediaSessionActions();
    window.addEventListener("popstate", () => {
        if (state.playerOpen) closePlayer({ fromPop: true });
    });

    setPlaying(false);
    updatePlayerMetadata(null, -1);
    updatePageBack();
}

function initMusicSheet(dialog, closeButton) {
    if (!dialog) return;

    closeButton?.addEventListener("click", () => closeMusicSheet(dialog));

    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeMusicSheet(dialog);
    });

    dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeMusicSheet(dialog);
    });

    dialog.addEventListener("close", () => {
        dialog.classList.remove("is-open");
        syncBodyLock();
    });
}

function showMusicSheet(dialog) {
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    syncBodyLock();
    window.requestAnimationFrame(() => dialog.classList.add("is-open"));
}

function closeMusicSheet(dialog) {
    if (!dialog) return;
    dialog.classList.remove("is-open");
    const finish = () => {
        if (dialog.open) dialog.close();
    };
    if (MOTION_REDUCED.matches) {
        finish();
    } else {
        window.setTimeout(finish, 280);
    }
    syncBodyLock();
}

function openCatalogSheet() {
    state.sheetQuery = "";
    state.sheetCategory = "Semua";
    if (els.catalogSearch) els.catalogSearch.value = "";
    if (els.catalogSearchClear) els.catalogSearchClear.hidden = true;
    renderCatalogSheet();
    showMusicSheet(els.catalogSheet);
    window.setTimeout(() => els.catalogClose?.focus({ preventScroll: true }), 80);
}

function syncBodyLock() {
    const anyOpen = Boolean(els.detailModal?.open || els.catalogSheet?.open || els.lyricsSheet?.open);
    document.body.classList.toggle("modal-open", anyOpen);
}

function scheduleMusicSearch() {
    window.clearTimeout(state.musicSearchTimer);
    if (!state.musicQuery) {
        state.musicSearchRequest += 1;
        state.remoteLoading = false;
        rebuildMusicCatalog();
        setMusicStatus(state.featuredMusic.length ? "Katalog lengkap siap dijelajahi." : "Katalog lokal siap dijelajahi.");
        return;
    }

    setMusicStatus(`Mencari “${state.musicQuery}” di Spotify & Audius...`, "loading");
    state.musicSearchTimer = window.setTimeout(() => {
        performMusicSearch(state.musicQuery);
    }, 360);
}

async function performMusicSearch(query) {
    const request = state.musicSearchRequest + 1;
    state.musicSearchRequest = request;
    state.remoteLoading = true;

    const settled = await Promise.allSettled([
        fetchSpotifyCatalog(query),
        searchAudius(query, { limit: 24, category: "Audius" })
    ]);

    if (request !== state.musicSearchRequest) return;

    const tracks = mergeTracks(
        settled[0].status === "fulfilled" ? settled[0].value : [],
        settled[1].status === "fulfilled" ? settled[1].value : []
    );

    state.searchMusic = tracks;
    state.remoteLoading = false;
    rebuildMusicCatalog();

    if (tracks.length) {
        setMusicStatus(`${tracks.length} hasil untuk “${query}”.`);
    } else {
        setMusicStatus(`Tidak ada hasil online untuk “${query}”. Menampilkan arsip lokal.`, "error");
    }
}

async function loadRemoteMusic() {
    if (state.remoteStarted) return;
    state.remoteStarted = true;

    const cached = readJSON(musicCacheKey, null);
    const cacheValid = cached && Array.isArray(cached.tracks) && cached.tracks.length
        && Number(cached.timestamp) > Date.now() - musicCacheTtl;
    if (cacheValid) {
        state.featuredMusic = cached.tracks.map(normalizeRemoteTrack).filter(Boolean);
        rebuildMusicCatalog();
        setMusicStatus(`Katalog tersimpan dimuat — menyegarkan katalog online...`, "loading");
    }

    state.remoteLoading = true;

    const settled = await Promise.allSettled([
        fetchSpotifyCatalog(""),
        searchAudius("space ambient", { limit: 16, category: "Ambient" }),
        searchAudius("cinematic space", { limit: 14, category: "Sinematik" }),
        searchAudius("lofi space", { limit: 14, category: "Lo-Fi" }),
        searchAudius("electronic cosmos", { limit: 14, category: "Elektronik" })
    ]);

    const tracks = mergeTracks(
        ...settled.map((result) => (result.status === "fulfilled" ? result.value : []))
    );

    if (tracks.length) {
        state.featuredMusic = tracks;
        writeJSON(musicCacheKey, { timestamp: Date.now(), tracks: tracks.map(stripTransientTrack) });
        setMusicStatus(`${tracks.length} lagu online siap diputar — cari judul apa pun.`);
    } else if (state.featuredMusic.length) {
        setMusicStatus("Katalog online belum merespons. Menampilkan katalog tersimpan.", "error");
    } else {
        setMusicStatus("Katalog online tidak tersedia. Arsip EAC tetap dapat diputar.", "error");
    }

    state.remoteLoading = false;
    rebuildMusicCatalog();
    maybeOpenPendingPlayer();
}

async function fetchSpotifyCatalog(query) {
    const params = new URLSearchParams();
    if (query) {
        params.set("q", query);
        params.set("limit", "24");
    } else {
        params.set("featured", "1");
        params.set("limit", "36");
    }

    const response = await fetchWithTimeout(`/api/music/search?${params.toString()}`, 22000, {
        headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error(`Spotify catalog HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("json")) throw new Error("Spotify catalog unavailable");
    const data = await response.json();
    if (!Array.isArray(data.tracks)) throw new Error("Spotify catalog empty");
    return data.tracks.map(normalizeRemoteTrack).filter(Boolean);
}

async function searchAudius(query, options = {}) {
    if (!query) return [];
    const limit = clamp(Number(options.limit) || 18, 1, 30);
    const params = new URLSearchParams({
        query,
        app_name: "EAC",
        limit: String(limit)
    });
    const response = await fetchWithTimeout(`${audiusApi}/v1/tracks/search?${params.toString()}`, 16000);
    if (!response.ok) throw new Error(`Audius HTTP ${response.status}`);
    const data = await response.json();
    return (data.data || [])
        .filter((item) => item && item.id && item.title && !item.is_delete && item.is_available !== false)
        .map((item) => normalizeAudiusTrack(item, options.category));
}

function normalizeAudiusTrack(item, category) {
    const artwork = item.artwork || {};
    const user = item.user || {};
    const cover = artwork["480x480"] || artwork["150x150"] || artwork["1000x1000"] || "";
    const genre = typeof item.genre === "string" ? item.genre.trim() : "";
    return {
        key: `audius:${item.id}`,
        id: item.id,
        source: "Audius",
        title: String(item.title || "Tanpa judul").trim(),
        artist: String(user.name || "Audius Artist").trim(),
        album: "",
        genre,
        category: category || genre || "Audius",
        cover,
        audio: `${audiusApi}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=EAC`,
        duration: Number(item.duration) || 0,
        url: user.handle && item.slug ? `https://audius.co/${user.handle}/${item.slug}` : "https://audius.co",
        preview: false
    };
}

function normalizeRemoteTrack(track) {
    if (!track || !track.title) return null;
    const source = track.source || "Spotify";
    const id = String(track.id || "").trim();
    const key = track.key || `${source.toLowerCase()}:${id || track.title}`;
    return {
        key,
        id,
        source,
        title: String(track.title).trim(),
        artist: String(track.artist || "Various Artists").trim(),
        album: String(track.album || "").trim(),
        genre: String(track.genre || "").trim(),
        category: String(track.category || source).trim(),
        cover: String(track.cover || "").trim(),
        audio: String(track.audio || "").trim(),
        duration: Number(track.duration) || 0,
        url: String(track.url || (id ? `https://open.spotify.com/track/${id}` : "")).trim(),
        preview: Boolean(track.preview)
    };
}

function normalizeLocalTrack(id, value, index) {
    const source = value && typeof value === "object" ? value : {};
    return {
        key: `eac:${id}`,
        id,
        source: "EAC",
        title: typeof source.title === "string" && source.title.trim() ? source.title.trim() : "Tanpa judul",
        artist: typeof source.artist === "string" && source.artist.trim()
            ? source.artist.trim()
            : (typeof source.author === "string" && source.author.trim() ? source.author.trim() : "Unknown"),
        album: typeof source.album === "string" && source.album.trim() ? source.album.trim() : "Tidak ditemukan",
        genre: "Arsip EAC",
        category: "EAC Archive",
        cover: typeof source.img === "string" ? source.img.trim() : "",
        audio: typeof source.link === "string" ? source.link.trim() : "",
        duration: Number(source.duration) || 0,
        url: "",
        preview: false,
        timestamp: Number(source.timestamp) || 0,
        order: index
    };
}

function stripTransientTrack(track) {
    return {
        key: track.key,
        id: track.id,
        source: track.source,
        title: track.title,
        artist: track.artist,
        album: track.album,
        genre: track.genre,
        category: track.category,
        cover: track.cover,
        audio: track.source === "Audius" ? track.audio : "",
        duration: track.duration,
        url: track.url,
        preview: Boolean(track.preview)
    };
}

function mergeTracks(...lists) {
    const map = new Map();
    lists.flat().forEach((track) => {
        if (!track || !track.key || !track.title) return;
        if (!map.has(track.key)) map.set(track.key, track);
    });
    return Array.from(map.values());
}

function loadMusic() {
    onValue(ref(db, "music_data"), (snapshot) => {
        const raw = snapshot.val();
        const tracks = Object.entries(raw || {}).map(([id, value], index) => normalizeLocalTrack(id, value, index));
        state.localMusic = tracks.sort((a, b) => {
            if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;
            return a.id < b.id ? 1 : -1;
        });
        state.musicLoading = false;
        rebuildMusicCatalog();
        maybeOpenPendingPlayer();
    }, (error) => {
        console.warn("[EAC] music_data:", error?.code || error);
        state.musicLoading = false;
        state.localMusic = [];
        rebuildMusicCatalog();
        showToast("Arsip musik EAC tidak dapat dimuat. Katalog online tetap tersedia.", "error");
        maybeOpenPendingPlayer();
    });
}

function rebuildMusicCatalog() {
    state.music = mergeTracks(state.localMusic, state.featuredMusic, state.searchMusic);
    renderMusicHome();
    renderCatalogSheet();
    updateMusicOverview();
    renderActiveMusicRows();
}

function updateMusicOverview() {
    if (els.musicCatalogCount) {
        els.musicCatalogCount.textContent = numberFormat.format(state.music.length);
    }
    if (els.musicSourceCount) {
        const sources = new Set(state.music.map((track) => track.source));
        els.musicSourceCount.textContent = String(sources.size);
    }
}

function setMusicStatus(message, tone = "ready") {
    if (!els.musicStatus) return;
    const label = els.musicStatus.querySelector("span");
    if (label) label.textContent = message;
    els.musicStatus.classList.toggle("is-loading", tone === "loading");
    els.musicStatus.classList.toggle("is-error", tone === "error");
}

function musicCategoriesFor(tracks, active) {
    const counts = new Map();
    tracks.forEach((track) => {
        const name = track.category || track.source || "Lainnya";
        counts.set(name, (counts.get(name) || 0) + 1);
    });
    const ordered = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name]) => name);
    const names = ["Semua", ...ordered.slice(0, 18)];
    if (active && active !== "Semua" && !names.includes(active)) names.push(active);
    return names;
}

function renderMusicCategories() {
    if (!els.musicCategoryTrack) return;
    const categories = musicCategoriesFor(state.music, state.musicCategory);
    if (!categories.includes(state.musicCategory)) state.musicCategory = "Semua";
    els.musicCategoryTrack.innerHTML = "";
    categories.forEach((name) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cat-chip";
        chip.textContent = name;
        chip.setAttribute("role", "tab");
        chip.setAttribute("aria-selected", name === state.musicCategory ? "true" : "false");
        chip.classList.toggle("is-active", name === state.musicCategory);
        chip.addEventListener("click", () => {
            state.musicCategory = name;
            renderMusicHome();
            renderMusicCategories();
        });
        els.musicCategoryTrack.appendChild(chip);
    });
}

function filterMusic(tracks, query, category) {
    const needle = String(query || "").toLowerCase().trim();
    return tracks.filter((track) => {
        const categoryOk = category === "Semua" || track.category === category || track.source === category;
        if (!categoryOk) return false;
        if (!needle) return true;
        const haystack = `${track.title} ${track.artist} ${track.album} ${track.genre} ${track.category} ${track.source}`.toLowerCase();
        return haystack.includes(needle);
    });
}

function renderMusicHome() {
    if (!els.musicList) return;
    els.musicList.innerHTML = "";
    const filtered = filterMusic(state.music, state.musicQuery, state.musicCategory);

    if (!state.music.length && (state.musicLoading || state.remoteLoading)) {
        for (let index = 0; index < 5; index += 1) {
            els.musicList.appendChild(buildMusicSkeleton(index));
        }
        if (els.musicEmpty) els.musicEmpty.hidden = true;
        if (els.musicResultCount) els.musicResultCount.textContent = "Memuat katalog";
        els.musicList.setAttribute("aria-busy", "true");
        renderMusicCategories();
        return;
    }

    els.musicList.setAttribute("aria-busy", "false");

    if (!filtered.length) {
        if (els.musicEmpty) els.musicEmpty.hidden = false;
        if (els.musicEmptyMessage) {
            els.musicEmptyMessage.textContent = state.musicQuery
                ? `Tidak ada musik yang cocok dengan “${state.musicQuery}”. Coba kata kunci lain atau pilih kategori berbeda.`
                : "Kategori ini belum memiliki lagu. Pilih kategori lain atau tampilkan semua musik.";
        }
        if (els.musicResultCount) {
            els.musicResultCount.textContent = `0 dari ${numberFormat.format(state.music.length)} lagu`;
        }
        renderMusicCategories();
        return;
    }

    if (els.musicEmpty) els.musicEmpty.hidden = true;
    filtered.forEach((track, index) => {
        els.musicList.appendChild(buildMusicRow(track, index, "home"));
    });
    if (els.musicResultCount) {
        els.musicResultCount.textContent = `${numberFormat.format(filtered.length)} dari ${numberFormat.format(state.music.length)} lagu`;
    }
    renderMusicCategories();
}

function buildMusicSkeleton(index) {
    const row = document.createElement("div");
    row.className = "music-row is-skeleton";
    row.style.setProperty("--i", index);
    row.innerHTML = `
        <span class="music-row__index">${pad(index + 1)}</span>
        <span class="music-row__cover skeleton-block"></span>
        <span class="music-row__meta">
            <span class="skeleton-line skeleton-line--title"></span>
            <span class="skeleton-line skeleton-line--sub"></span>
        </span>
        <span class="music-row__tag skeleton-pill"></span>
        <span class="music-row__duration skeleton-line skeleton-line--time"></span>
        <span class="music-row__action skeleton-dot"></span>
    `;
    return row;
}

function buildMusicRow(track, index, variant) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `music-row${variant === "sheet" ? " music-row--sheet" : ""}`;
    button.dataset.trackKey = track.key;
    button.setAttribute("aria-label", `Putar ${track.title} oleh ${track.artist}`);

    const number = document.createElement("span");
    number.className = "music-row__index";
    number.textContent = pad(index + 1);

    const cover = document.createElement("span");
    cover.className = "music-row__cover";
    if (track.cover) {
        const image = document.createElement("img");
        image.src = track.cover;
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.referrerPolicy = "no-referrer";
        image.addEventListener("error", () => cover.classList.add("is-missing"), { once: true });
        cover.appendChild(image);
    } else {
        cover.classList.add("is-missing");
    }
    const fallback = document.createElement("span");
    fallback.className = "music-row__fallback";
    fallback.textContent = (track.title || "E").charAt(0).toUpperCase();
    cover.appendChild(fallback);

    const meta = document.createElement("span");
    meta.className = "music-row__meta";
    const title = document.createElement("strong");
    title.textContent = track.title;
    const sub = document.createElement("span");
    sub.textContent = [track.artist, track.album || track.genre].filter(Boolean).join(" · ") || track.source;
    meta.append(title, sub);

    const tag = document.createElement("span");
    tag.className = "music-row__tag";
    tag.textContent = track.category || track.source;

    const duration = document.createElement("span");
    duration.className = "music-row__duration";
    duration.dataset.duration = track.key;
    duration.textContent = track.duration ? formatTime(track.duration) : "--:--";

    const action = document.createElement("span");
    action.className = "music-row__action";
    action.setAttribute("aria-hidden", "true");
    action.innerHTML = `
        <svg class="music-row__play" viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5-10-6.5Z"></path></svg>
        <span class="music-row__eq"><i></i><i></i><i></i></span>
    `;

    button.append(number, cover, meta, tag, duration, action);
    button.addEventListener("click", () => activateTrackFromList(track, variant));
    return button;
}

function activateTrackFromList(track, variant) {
    if (!track) return;
    const queue = variant === "sheet"
        ? filterMusic(state.music, state.sheetQuery, state.sheetCategory)
        : filterMusic(state.music, state.musicQuery, state.musicCategory);
    const playQueue = queue.some((item) => item.key === track.key) ? queue.slice() : [track, ...queue];

    if (state.playerOpen) {
        const index = Math.max(0, playQueue.findIndex((item) => item.key === track.key));
        state.queue = playQueue;
        selectTrack(track, index, true);
        if (variant === "sheet") closeMusicSheet(els.catalogSheet);
    } else {
        openPlayer(track, playQueue, { autoplay: true });
    }
}

function renderCatalogSheet() {
    if (!els.catalogList) return;
    const filtered = filterMusic(state.music, state.sheetQuery, state.sheetCategory);

    renderCatalogCategories();

    els.catalogList.innerHTML = "";
    if (!filtered.length) {
        const empty = document.createElement("p");
        empty.className = "queue-empty";
        empty.textContent = state.music.length
            ? "Tidak ada lagu yang cocok dengan pencarian ini."
            : "Katalog musik belum tersedia.";
        els.catalogList.appendChild(empty);
    } else {
        filtered.forEach((track, index) => {
            els.catalogList.appendChild(buildMusicRow(track, index, "sheet"));
        });
    }

    if (els.catalogCount) {
        els.catalogCount.textContent = `${numberFormat.format(filtered.length)} dari ${numberFormat.format(state.music.length)} lagu`;
    }
    renderActiveMusicRows();
}

function renderCatalogCategories() {
    if (!els.catalogCategoryTrack) return;
    const categories = musicCategoriesFor(state.music, state.sheetCategory);
    if (!categories.includes(state.sheetCategory)) state.sheetCategory = "Semua";
    els.catalogCategoryTrack.innerHTML = "";
    categories.forEach((name) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cat-chip";
        chip.textContent = name;
        chip.setAttribute("role", "tab");
        chip.setAttribute("aria-selected", name === state.sheetCategory ? "true" : "false");
        chip.classList.toggle("is-active", name === state.sheetCategory);
        chip.addEventListener("click", () => {
            state.sheetCategory = name;
            renderCatalogSheet();
        });
        els.catalogCategoryTrack.appendChild(chip);
    });
}

function renderActiveMusicRows() {
    $$("[data-track-key]").forEach((element) => {
        const active = element.dataset.trackKey === state.currentTrackKey;
        element.classList.toggle("is-active", active);
        element.classList.toggle("is-playing", active && state.isPlaying);
        if (active) {
            element.setAttribute("aria-current", "true");
        } else {
            element.removeAttribute("aria-current");
        }
    });
}

function ensureMusicReady() {
    if (!state.remoteStarted) loadRemoteMusic();
    if (!state.music.length) return;
    renderMusicHome();
    updateMusicOverview();
}

function openPlayer(track, queue, options = {}) {
    if (!track) return;
    const nextQueue = (Array.isArray(queue) && queue.length ? queue : [track]).slice();
    const index = Math.max(0, nextQueue.findIndex((item) => item.key === track.key));
    state.queue = nextQueue;
    state.playerOpen = true;
    state.currentTrack = index;
    state.currentTrackKey = track.key;

    if (els.musicHome) els.musicHome.hidden = true;
    if (els.playerPage) {
        els.playerPage.hidden = false;
        els.playerPage.classList.remove("is-entering");
        void els.playerPage.offsetWidth;
        els.playerPage.classList.add("is-entering");
    }
    document.body.classList.add("player-open");
    updatePageBack();

    if (!options.deepLink) window.scrollTo(0, 0);
    selectTrack(track, index, options.autoplay !== false);

    if (!options.fromHistory) {
        const hash = `#musik/${encodeURIComponent(track.key)}`;
        if (location.hash === hash) {
            history.replaceState({ eacPlayer: true }, "", hash);
        } else {
            history.pushState({ eacPlayer: true }, "", hash);
        }
    }

    if (!MOTION_REDUCED.matches) {
        els.playerPage?.animate(
            [
                { opacity: 0, transform: "translate3d(0, 26px, 0) scale(.988)" },
                { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" }
            ],
            { duration: 720, easing: "cubic-bezier(.16, 1, .3, 1)" }
        );
    }
}

function closePlayer(options = {}) {
    if (!state.playerOpen) {
        if (options.replace) history.replaceState(null, "", "#musik");
        return;
    }

    state.playerOpen = false;
    if (els.playerPage) els.playerPage.hidden = true;
    if (els.musicHome) els.musicHome.hidden = false;
    document.body.classList.remove("player-open");
    updatePageBack();
    renderActiveMusicRows();

    if (!options.fromPop) {
        if (!options.replace && history.state?.eacPlayer) {
            history.back();
            return;
        }
        history.replaceState(null, "", "#musik");
    }
}

function updatePageBack() {
    if (!els.pageBack) return;
    const inPlayer = state.view === "music" && state.playerOpen;
    if (inPlayer) {
        els.pageBack.href = "#musik";
        els.pageBack.setAttribute("aria-label", "Kembali ke daftar musik");
        if (els.pageBackLabel) els.pageBackLabel.textContent = "musik";
    } else {
        els.pageBack.href = "../index.html";
        els.pageBack.setAttribute("aria-label", "Kembali ke beranda EAC");
        if (els.pageBackLabel) els.pageBackLabel.textContent = "back";
    }
}

function currentTrack() {
    return state.queue[state.currentTrack] || null;
}

function selectTrack(track, index, autoplay) {
    if (!track || !els.audio) return;

    state.currentTrack = index;
    state.currentTrackKey = track.key;
    state.audioToken += 1;
    state.audioUnavailable = false;
    state.audioResolving = false;
    const token = state.audioToken;

    els.audio.pause();
    els.audio.removeAttribute("src");
    els.audio.load();
    resetProgress();

    updatePlayerMetadata(track, index);
    renderActiveMusicRows();
    updateMediaSession(track);
    setPlaying(false);
    document.title = `${track.title} — EAC Musik`;

    if (!track.audio) {
        els.coverBadge && (els.coverBadge.textContent = "Menyiapkan audio…");
        prepareTrackAudio(track, autoplay, token);
        return;
    }

    els.audio.src = track.audio;
    els.audio.load();
    els.coverBadge && (els.coverBadge.textContent = "Siap diputar");
    syncPlaybackBadge();
    if (autoplay) playAudio();
}

async function prepareTrackAudio(track, autoplay, token) {
    state.audioResolving = true;
    state.audioUnavailable = false;
    syncPlaybackBadge();

    let resolved = null;
    let fallbackLabel = "";

    try {
        if (track.source === "Spotify") {
            resolved = await resolveSpotifyAudio(track);
        }
        if (!resolved?.stream) throw new Error("resolve failed");
    } catch (error) {
        if (token !== state.audioToken) return;
        try {
            const fallback = await findAudiusFallback(track);
            resolved = {
                stream: fallback.audio,
                artist: fallback.artist,
                album: fallback.album,
                cover: fallback.cover,
                duration: fallback.duration,
                source: "Audius",
                preview: false
            };
            fallbackLabel = "Audius";
        } catch (audiusError) {
            if (token !== state.audioToken) return;
            try {
                const preview = await findItunesPreview(track);
                resolved = {
                    stream: preview.stream,
                    artist: preview.artist,
                    album: preview.album,
                    cover: preview.cover,
                    duration: preview.duration,
                    source: "iTunes",
                    preview: true
                };
                fallbackLabel = "iTunes Preview";
            } catch (itunesError) {
                if (token !== state.audioToken) return;
                state.audioResolving = false;
                state.audioUnavailable = true;
                syncPlaybackBadge();
                showToast("Audio lagu ini belum tersedia. Coba lagu lain dari katalog.", "error");
                return;
            }
        }
    }

    state.audioResolving = false;
    if (token !== state.audioToken || state.currentTrackKey !== track.key) return;

    track.audio = resolved.stream;
    // Metadata asli tetap dipakai untuk lirik; hasil resolve hanya melengkapi.
    if (!track.artist && resolved.artist) track.artist = resolved.artist;
    if (!track.album && resolved.album) track.album = resolved.album;
    if (!track.cover && resolved.cover) track.cover = resolved.cover;
    if (!track.duration && resolved.duration) track.duration = resolved.duration;
    track.preview = Boolean(resolved.preview);
    track.streamSource = resolved.source || track.source;

    updatePlayerMetadata(track, state.currentTrack);
    updateDurationLabels(track);

    els.audio.src = track.audio;
    els.audio.load();
    syncPlaybackBadge();

    if (autoplay) {
        playAudio();
    } else {
        els.coverBadge && (els.coverBadge.textContent = "Siap diputar");
    }

    if (fallbackLabel) {
        showToast(
            fallbackLabel === "iTunes Preview"
                ? "Cuplikan 30 detik diputar dari iTunes Preview."
                : "Lagu diputar dari katalog streaming Audius."
        );
    }
}

async function resolveSpotifyAudio(track) {
    const params = new URLSearchParams({
        url: track.url || `https://open.spotify.com/track/${track.id}`,
        title: track.title
    });
    const response = await fetchWithTimeout(`/api/music/resolve?${params.toString()}`, 30000, {
        headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error(`Resolve HTTP ${response.status}`);
    const data = await response.json();
    if (!data.stream) throw new Error("Resolve stream missing");
    return {
        stream: data.stream,
        artist: data.artist || "",
        album: data.album || "",
        cover: data.cover || "",
        duration: Number(data.duration) || 0,
        source: "Spotify",
        preview: false
    };
}

async function findAudiusFallback(track) {
    const queries = [
        `${track.title} ${track.artist}`,
        track.title
    ].filter(Boolean);
    let best = null;
    let bestScore = -Infinity;

    for (const query of queries) {
        let results = [];
        try {
            results = await searchAudius(query, { limit: 10, category: "Audius" });
        } catch {
            continue;
        }
        results.forEach((candidate) => {
            const score = scoreTrackMatch(track, candidate);
            if (score > bestScore) {
                best = candidate;
                bestScore = score;
            }
        });
        if (bestScore >= 12) break;
    }

    if (!best || bestScore < 2) throw new Error("Audius fallback missing");
    return best;
}

async function findItunesPreview(track) {
    const params = new URLSearchParams({
        term: `${track.title} ${track.artist}`,
        media: "music",
        entity: "song",
        limit: "8"
    });
    const response = await fetchWithTimeout(`https://itunes.apple.com/search?${params.toString()}`, 14000);
    if (!response.ok) throw new Error(`iTunes HTTP ${response.status}`);
    const data = await response.json();
    const results = (data.results || []).filter((item) => item.previewUrl);
    if (!results.length) throw new Error("iTunes preview missing");
    const best = results
        .slice()
        .sort((a, b) => scoreTrackMatch(track, { title: b.trackName, artist: b.artistName, duration: 30 }) - scoreTrackMatch(track, { title: a.trackName, artist: a.artistName, duration: 30 }))[0];
    return {
        stream: best.previewUrl,
        artist: best.artistName || track.artist,
        album: best.collectionName || track.album,
        cover: (best.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
        duration: 30,
        preview: true
    };
}

function scoreTrackMatch(base, candidate) {
    const normalize = (value) => String(value || "")
        .toLowerCase()
        .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const baseTitle = normalize(base.title);
    const candidateTitle = normalize(candidate.title);
    let score = 0;

    if (baseTitle && baseTitle === candidateTitle) score += 12;
    else if (baseTitle && candidateTitle && (candidateTitle.includes(baseTitle) || baseTitle.includes(candidateTitle))) score += 7;

    const tokens = baseTitle.split(" ").filter((token) => token.length > 2);
    score += tokens.filter((token) => candidateTitle.includes(token)).length * 2;

    const baseArtist = normalize(base.artist);
    const candidateArtist = normalize(candidate.artist);
    if (baseArtist && candidateArtist && (candidateArtist.includes(baseArtist) || baseArtist.includes(candidateArtist))) score += 5;
    else {
        const artistTokens = baseArtist.split(" ").filter((token) => token.length > 2);
        score += artistTokens.filter((token) => candidateArtist.includes(token)).length;
    }

    if (base.duration && candidate.duration) {
        const diff = Math.abs(base.duration - candidate.duration);
        if (diff < 4) score += 3;
        else if (diff > 30) score -= 2;
    }
    return score;
}

function updatePlayerMetadata(track, index) {
    if (!els.playerTitle) return;

    if (!track) {
        els.playerKicker && (els.playerKicker.textContent = "Frekuensi 01 / 01");
        els.playerTitle.textContent = "Pilih frekuensi";
        els.playerSub && (els.playerSub.textContent = "EAC Sound System");
        els.playerAlbum && (els.playerAlbum.textContent = "Album belum dipilih");
        if (els.playerTags) els.playerTags.innerHTML = "";
        if (els.playerSourceNote) els.playerSourceNote.textContent = "Pilih lagu dari katalog untuk mulai memutar.";
        els.coverBadge && (els.coverBadge.textContent = "Siap diputar");
        setPlayerCover(null);
        return;
    }

    const total = state.queue.length || 1;
    els.playerKicker && (els.playerKicker.textContent = `Frekuensi ${pad(index + 1)} / ${pad(total)}`);
    els.playerTitle.textContent = track.title;
    els.playerSub && (els.playerSub.textContent = track.artist || "EAC Sound System");
    els.playerAlbum && (els.playerAlbum.textContent = track.album
        ? `Album · ${track.album}`
        : `${track.source}${track.genre ? ` · ${track.genre}` : ""}`);

    if (els.playerTags) {
        els.playerTags.innerHTML = "";
        const tags = [
            track.source,
            track.category && track.category !== track.source ? track.category : "",
            track.duration ? formatTime(track.duration) : "",
            track.preview ? "Preview 30 detik" : ""
        ].filter(Boolean);
        tags.forEach((value) => {
            const chip = document.createElement("span");
            chip.className = "player-tag";
            chip.textContent = value;
            if (value.startsWith("Preview")) chip.classList.add("player-tag--warn");
            els.playerTags.appendChild(chip);
        });
    }

    if (els.playerSourceNote) {
        const sourceNames = {
            Spotify: "Spotify scraper EAC",
            Audius: "streaming penuh Audius",
            EAC: "arsip internal EAC",
            iTunes: "iTunes Preview"
        };
        const source = sourceNames[track.streamSource || track.source] || track.source;
        els.playerSourceNote.textContent = track.preview
            ? `Cuplikan 30 detik · ${source}. Lirik tetap tersedia lewat LRCLIB.`
            : `Audio streaming · ${source}. Lirik disediakan oleh LRCLIB.`;
    }

    setPlayerCover(track);
    syncPlaybackBadge();
}

function setPlayerCover(track) {
    if (!els.playerCover || !els.playerArt) return;
    const cover = track?.cover || "";

    els.playerCover.classList.remove("is-loading");
    if (!cover) {
        els.playerCover.classList.add("is-fallback");
        els.playerArt.onerror = null;
        els.playerArt.removeAttribute("src");
        els.playerArt.alt = "";
        if (els.coverInitial) els.coverInitial.textContent = (track?.title || "E").charAt(0).toUpperCase();
        return;
    }

    els.playerCover.classList.remove("is-fallback");
    els.playerCover.classList.add("is-loading");
    els.playerArt.onerror = () => {
        els.playerCover.classList.add("is-fallback");
        els.playerCover.classList.remove("is-loading");
    };
    els.playerArt.onload = () => els.playerCover.classList.remove("is-loading");
    els.playerArt.alt = `Sampul ${track.title}`;
    els.playerArt.src = cover;
    if (els.coverInitial) els.coverInitial.textContent = (track.title || "E").charAt(0).toUpperCase();
}

function resetProgress() {
    if (els.seekRange) {
        els.seekRange.value = "0";
        setRangeFill(els.seekRange, 0);
    }
    if (els.currentTime) els.currentTime.textContent = "00:00";
    if (els.durationTime) els.durationTime.textContent = "--:--";
}

function updateDurationLabels(track) {
    if (!track) return;
    $$("[data-track-key]").forEach((element) => {
        if (element.dataset.trackKey !== track.key) return;
        const duration = element.querySelector("[data-duration]");
        if (duration) duration.textContent = track.duration ? formatTime(track.duration) : "--:--";
    });
    if (els.durationTime) els.durationTime.textContent = track.duration ? formatTime(track.duration) : "--:--";
}

function stepTrack(direction, autoplay) {
    if (!state.queue.length) {
        state.queue = state.music.slice();
    }
    if (!state.queue.length) return;
    const current = state.currentTrack < 0 ? 0 : state.currentTrack;
    const next = (current + direction + state.queue.length) % state.queue.length;
    selectTrack(state.queue[next], next, autoplay);
}

function playAudio() {
    if (!els.audio) return;
    const track = currentTrack();
    if (!track) {
        if (state.music.length) openPlayer(state.music[0], state.music, { autoplay: true });
        return;
    }

    if (!track.audio) {
        if (!state.audioResolving) {
            state.audioToken += 1;
            prepareTrackAudio(track, true, state.audioToken);
        }
        return;
    }

    if (!els.audio.getAttribute("src")) {
        els.audio.src = track.audio;
        els.audio.load();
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
    els.visualizer?.classList.toggle("is-playing", playing);
    const musicDock = els.dockItems.find((item) => item.dataset.view === "music");
    musicDock?.classList.toggle("is-playing", playing);
    renderActiveMusicRows();
}

function syncPlaybackBadge() {
    let text = "Siap diputar";
    if (state.audioUnavailable) {
        text = "Audio tidak tersedia";
    } else if (state.audioResolving) {
        text = "Menyiapkan audio…";
    } else if (state.isPlaying) {
        text = els.audio && els.audio.readyState >= 3 ? "Now playing" : "Memuat audio…";
    }
    if (els.coverBadge) els.coverBadge.textContent = text;
    if (els.playerBarStatus) els.playerBarStatus.textContent = text;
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

function seekBy(offset) {
    if (!els.audio || !state.currentTrackKey) return;
    const duration = els.audio.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    els.audio.currentTime = clamp(els.audio.currentTime + offset, 0, duration);
    updateTimeUI();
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

async function openLyricsSheet() {
    const track = currentTrack();
    if (!track) {
        showToast("Pilih lagu terlebih dahulu untuk melihat lirik.", "error");
        return;
    }

    const request = state.lyricsRequest + 1;
    state.lyricsRequest = request;
    if (els.lyricsTitle) els.lyricsTitle.textContent = track.title;
    if (els.lyricsMeta) {
        els.lyricsMeta.textContent = [track.artist, track.album || track.genre].filter(Boolean).join(" · ");
    }
    if (els.lyricsBody) {
        els.lyricsBody.classList.remove("has-lyrics", "is-instrumental");
        els.lyricsBody.innerHTML = '<p class="lyrics-loading">Menyiapkan lirik dari LRCLIB...</p>';
    }
    if (els.lyricsFoot) els.lyricsFoot.textContent = "Mencari lirik publik";
    showMusicSheet(els.lyricsSheet);

    try {
        const data = await fetchLyrics(track);
        if (request !== state.lyricsRequest) return;
        renderLyrics(data, track);
    } catch (error) {
        if (request !== state.lyricsRequest) return;
        if (els.lyricsBody) {
            els.lyricsBody.classList.remove("has-lyrics", "is-instrumental");
            els.lyricsBody.textContent = "Lirik untuk lagu ini belum tersedia. Coba lagu lain atau periksa kembali koneksi.";
        }
        if (els.lyricsFoot) els.lyricsFoot.textContent = "Lirik tidak ditemukan";
    }
}

async function fetchLyrics(track) {
    const params = new URLSearchParams({
        track: track.title,
        artist: track.artist || "",
        album: track.album || "",
        duration: String(Math.round(track.duration || 0))
    });

    try {
        const response = await fetchWithTimeout(`/api/lyrics?${params.toString()}`, 15000, {
            headers: { Accept: "application/json" }
        });
        if (response.ok) {
            const contentType = response.headers.get("content-type") || "";
            if (contentType.includes("json")) {
                const data = await response.json();
                if (data && (data.found || data.plainLyrics || data.instrumental)) return data;
            }
        }
    } catch {
        /* fall through to direct LRCLIB */
    }

    return fetchLyricsDirect(track);
}

async function fetchLyricsDirect(track) {
    const params = new URLSearchParams({ q: `${track.title} ${track.artist}`.trim() });
    const response = await fetchWithTimeout(`https://lrclib.net/api/search?${params.toString()}`, 15000, {
        headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error(`LRCLIB HTTP ${response.status}`);
    const results = await response.json();
    if (!Array.isArray(results) || !results.length) return { found: false };

    const best = results.find((item) => item.plainLyrics && item.plainLyrics.trim())
        || results.find((item) => item.syncedLyrics && item.syncedLyrics.trim())
        || results[0];

    return {
        found: Boolean(best?.plainLyrics || best?.syncedLyrics || best?.instrumental),
        plainLyrics: best?.plainLyrics || "",
        syncedLyrics: best?.syncedLyrics || "",
        instrumental: Boolean(best?.instrumental),
        trackName: best?.trackName || track.title,
        artistName: best?.artistName || track.artist,
        albumName: best?.albumName || track.album,
        source: "LRCLIB"
    };
}

function renderLyrics(data, track) {
    if (!els.lyricsBody) return;
    els.lyricsBody.classList.remove("has-lyrics", "is-instrumental");

    if (data?.instrumental) {
        els.lyricsBody.classList.add("is-instrumental");
        els.lyricsBody.innerHTML = "";
        const icon = document.createElement("span");
        icon.className = "lyrics-icon";
        icon.textContent = "♪";
        const copy = document.createElement("p");
        copy.textContent = "Lagu instrumental — tidak ada lirik untuk ditampilkan.";
        els.lyricsBody.append(icon, copy);
        if (els.lyricsFoot) els.lyricsFoot.textContent = "Instrumental";
        return;
    }

    const plain = String(data?.plainLyrics || "").trim();
    const synced = stripSyncedLyrics(data?.syncedLyrics || "");
    const lyrics = plain || synced;

    if (!lyrics) {
        els.lyricsBody.textContent = "Lirik untuk lagu ini belum tersedia di LRCLIB.";
        if (els.lyricsFoot) els.lyricsFoot.textContent = "Lirik tidak ditemukan";
        return;
    }

    els.lyricsBody.classList.add("has-lyrics");
    els.lyricsBody.textContent = lyrics;
    if (els.lyricsFoot) {
        els.lyricsFoot.textContent = data?.source === "LRCLIB" || !data?.source
            ? `LRCLIB · ${data?.artistName || track.artist}`
            : data.source;
    }
}

function stripSyncedLyrics(value) {
    return String(value || "")
        .split("\n")
        .map((line) => line.replace(/^\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/, ""))
        .filter((line) => line.trim())
        .join("\n")
        .trim();
}

function initMediaSessionActions() {
    if (!("mediaSession" in navigator)) return;
    const set = (action, handler) => {
        try {
            navigator.mediaSession.setActionHandler(action, handler);
        } catch {
            /* unsupported action */
        }
    };
    set("play", () => playAudio());
    set("pause", () => els.audio?.pause());
    set("previoustrack", () => stepTrack(-1, true));
    set("nexttrack", () => stepTrack(1, true));
    set("seekbackward", () => seekBy(-10));
    set("seekforward", () => seekBy(10));
    set("seekto", (details) => {
        if (details?.seekTime != null && els.audio) els.audio.currentTime = details.seekTime;
    });
}

function updateMediaSession(track) {
    if (!("mediaSession" in navigator) || !track) return;
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: track.artist || "EAC — Education Astronomy Creator",
            album: track.album || track.category || "EAC Sound System",
            artwork: track.cover ? [{ src: track.cover, sizes: "512x512" }] : []
        });
    } catch {
        /* media session unsupported */
    }
}

function maybeOpenPendingPlayer() {
    if (!state.pendingPlayerKey) return;
    const track = state.music.find((item) => item.key === state.pendingPlayerKey);
    if (track) {
        state.pendingPlayerKey = "";
        openPlayer(track, state.music, { fromHistory: true, autoplay: false, deepLink: true });
        return;
    }
    if (!state.remoteLoading && !state.musicLoading) {
        state.pendingPlayerKey = "";
        showToast("Lagu dari tautan itu tidak ditemukan di katalog. Silakan pilih dari daftar.", "error");
    }
}

async function fetchWithTimeout(url, timeout, options = {}) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        window.clearTimeout(timer);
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
