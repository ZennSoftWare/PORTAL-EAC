/* ============================================================
   EAC — Music source adapters
   Spotify search/download: spotmp3.net (XZEERH KumpulanScraper)
   Lyrics: LRCLIB (public API)
   ============================================================ */

"use strict";

const SPOT_BASE = "https://spotmp3.net";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const LRC_USER_AGENT = "EAC-Portal/1.0 (https://github.com/XZEERH/KumpulanScraper)";

const FEATURED_QUERIES = [
    { query: "interstellar soundtrack", category: "Soundtrack" },
    { query: "space ambient", category: "Ambient" },
    { query: "hans zimmer", category: "Soundtrack" },
    { query: "lofi space", category: "Lo-Fi" },
    { query: "cosmic electronic", category: "Elektronik" }
];

const featuredCache = { timestamp: 0, tracks: [] };
const lyricsCache = new Map();

function timeoutSignal(ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return {
        signal: controller.signal,
        clear: () => clearTimeout(timer)
    };
}

async function request(url, options = {}) {
    const { signal, clear } = timeoutSignal(options.timeout || 15000);
    try {
        const response = await fetch(url, {
            method: options.method || "GET",
            headers: {
                "user-agent": USER_AGENT,
                "accept": "application/json, text/plain, */*",
                "accept-language": "en-US,en;q=0.9",
                ...(options.headers || {})
            },
            body: options.body,
            redirect: options.redirect || "follow",
            signal
        });
        return response;
    } finally {
        clear();
    }
}

async function spotJson(path, options = {}) {
    const response = await request(`${SPOT_BASE}${path}`, options);
    if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`spotmp3 HTTP ${response.status}: ${detail.slice(0, 160)}`);
    }
    const type = response.headers.get("content-type") || "";
    if (!type.includes("json")) throw new Error("spotmp3 returned non-JSON response");
    return response.json();
}

function normalizeSpotifyItem(item, category) {
    if (!item || !item.id || !item.title) return null;
    return {
        key: `spotify:${item.id}`,
        id: item.id,
        source: "Spotify",
        title: String(item.title).trim(),
        artist: String(item.subtitle || "Spotify").trim(),
        album: String(item.album || "").trim(),
        genre: "",
        category: category || "Spotify",
        cover: String(item.cover || item.thumbnail || "").trim(),
        audio: "",
        duration: Math.max(0, Math.round(Number(item.duration_ms || 0) / 1000)),
        url: String(item.url || `https://open.spotify.com/track/${item.id}`).trim(),
        preview: false
    };
}

function extractSpotifyTrackId(value) {
    const raw = String(value || "").trim();
    if (/^[A-Za-z0-9]{22}$/.test(raw)) return raw;
    const match = raw.match(/spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})/i);
    return match ? match[1] : "";
}

async function searchSpotify(query, options = {}) {
    const limit = Math.max(1, Math.min(40, Number(options.limit) || 24));
    const offset = Math.max(0, Number(options.offset) || 0);
    const params = new URLSearchParams({
        q: String(query || "").trim(),
        limit: String(limit),
        offset: String(offset)
    });

    const data = await spotJson(`/api/v1/search?${params.toString()}`);
    const sections = Array.isArray(data.sections) ? data.sections : [];
    const trackSection = sections.find((section) => section && section.type === "track")
        || sections.find((section) => section && Array.isArray(section.items));
    const items = Array.isArray(trackSection?.items) ? trackSection.items : (Array.isArray(data.items) ? data.items : []);

    return items
        .filter((item) => item && item.type !== "artist" && item.type !== "album")
        .map((item) => normalizeSpotifyItem(item, options.category))
        .filter(Boolean)
        .slice(0, limit);
}

async function getFeaturedSpotify(limit = 40) {
    const now = Date.now();
    if (featuredCache.tracks.length && now - featuredCache.timestamp < 5 * 60 * 1000) {
        return featuredCache.tracks.slice(0, limit);
    }

    const settled = await Promise.allSettled(
        FEATURED_QUERIES.map((seed) => searchSpotify(seed.query, { limit: 10, category: seed.category }))
    );

    const map = new Map();
    settled.forEach((result) => {
        if (result.status !== "fulfilled") return;
        result.value.forEach((track) => {
            if (track && !map.has(track.key)) map.set(track.key, track);
        });
    });

    const tracks = Array.from(map.values()).slice(0, Math.max(1, Math.min(48, limit)));
    if (tracks.length) {
        featuredCache.tracks = tracks;
        featuredCache.timestamp = now;
    }
    return tracks;
}

async function createJob(trackUrl, title) {
    const response = await request(`${SPOT_BASE}/api/v1/jobs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            track_urls: [trackUrl],
            title: String(title || "EAC Sound System").slice(0, 120),
            lyrics: false
        }),
        timeout: 20000
    });
    if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`spotmp3 job HTTP ${response.status}: ${detail.slice(0, 160)}`);
    }
    const job = await response.json();
    if (!job || !job.job_id) throw new Error("spotmp3 job id missing");
    return job;
}

async function getJob(jobId) {
    return spotJson(`/api/v1/jobs/${encodeURIComponent(jobId)}`, { timeout: 15000 });
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeMatchText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

async function enrichSpotifyMetadata(track) {
    if (!track || (!track.album && !track.artist)) return track;
    const term = `${track.title || ""} ${track.artist || ""}`.trim();
    if (!term) return track;

    try {
        const params = new URLSearchParams({
            term,
            media: "music",
            entity: "song",
            limit: "6"
        });
        const { signal, clear } = timeoutSignal(6000);
        const response = await fetch(`https://itunes.apple.com/search?${params.toString()}`, {
            headers: { "user-agent": LRC_USER_AGENT, accept: "application/json" },
            signal
        });
        clear();
        if (!response.ok) return track;
        const data = await response.json();
        const rows = Array.isArray(data.results) ? data.results.filter((row) => row && row.trackName) : [];
        if (!rows.length) return track;

        const baseTitle = normalizeMatchText(track.title);
        const baseArtist = normalizeMatchText(track.artist);
        const scored = rows.map((row) => {
            const rowTitle = normalizeMatchText(row.trackName);
            const rowArtist = normalizeMatchText(row.artistName);
            let score = 0;
            if (baseTitle && rowTitle === baseTitle) score += 10;
            else if (baseTitle && rowTitle && (rowTitle.includes(baseTitle) || baseTitle.includes(rowTitle))) score += 5;
            if (baseArtist && rowArtist && (rowArtist.includes(baseArtist) || baseArtist.includes(rowArtist))) score += 5;
            return { row, score };
        }).sort((a, b) => b.score - a.score);

        const best = scored[0];
        if (!best || best.score < 5) return track;
        if (!track.album && best.row.collectionName) track.album = best.row.collectionName;
        if (!track.cover && best.row.artworkUrl100) {
            track.cover = best.row.artworkUrl100.replace("100x100bb", "600x600bb");
        }
        return track;
    } catch {
        return track;
    }
}

async function resolveSpotmp3Track(input, title) {
    const trackId = extractSpotifyTrackId(input);
    if (!trackId) throw new Error("Tautan Spotify tidak valid.");

    const trackUrl = `https://open.spotify.com/track/${trackId}`;
    const job = await createJob(trackUrl, title);
    const deadline = Date.now() + 24000;
    let data = job;

    while (Date.now() < deadline) {
        if (data && data.status === "failed") {
            throw new Error(data.error || "spotmp3 gagal memproses lagu.");
        }
        const tracks = Array.isArray(data?.tracks) ? data.tracks : [];
        const completed = tracks.find((item) => item && item.status === "completed" && item.download_url);
        if (completed) {
            const resolved = {
                stream: `/api/music/stream?job=${encodeURIComponent(job.job_id)}&track=${encodeURIComponent(completed.id || trackId)}`,
                title: completed.title || title || "",
                artist: Array.isArray(completed.artists) ? completed.artists.join(", ") : "",
                album: completed.album || "",
                cover: completed.cover || data.cover || "",
                duration: Math.max(0, Math.round(Number(completed.duration_ms || 0) / 1000)),
                job: job.job_id,
                track: completed.id || trackId,
                source: "Spotify"
            };
            await enrichSpotifyMetadata(resolved);
            return resolved;
        }
        if (data && (data.status === "completed" || data.status === "partial")) {
            break;
        }
        await sleep(800);
        data = await getJob(job.job_id);
    }

    const failed = Array.isArray(data?.tracks) ? data.tracks.find((item) => item.status === "failed") : null;
    if (failed) throw new Error(failed.error || "spotmp3 gagal mengunduh lagu.");
    throw new Error("spotmp3 masih memproses lagu. Coba lagi.");
}

/* ── SpotiDown (scraper kedua dari repo XZEERH) ───────────── */

const SPOTIDOWN_SITE = "https://spotidown.app";

function createCookieJar() {
    const jar = new Map();
    return {
        store(headers) {
            let lines = [];
            try {
                if (typeof headers.getSetCookie === "function") {
                    lines = headers.getSetCookie();
                } else {
                    const raw = headers.get("set-cookie");
                    if (raw) lines = [raw];
                }
            } catch {
                lines = [];
            }
            lines.forEach((line) => {
                const pair = String(line).split(";")[0].trim();
                const index = pair.indexOf("=");
                if (index <= 0) return;
                const name = pair.slice(0, index).trim();
                const value = pair.slice(index + 1).trim();
                if (!name || /^expires$/i.test(name)) return;
                if (!value) jar.delete(name);
                else jar.set(name, value);
            });
        },
        header() {
            return Array.from(jar.entries()).map(([name, value]) => `${name}=${value}`).join("; ");
        }
    };
}

function decodeHtmlEntities(value) {
    return String(value || "")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
}

function readAttribute(tag, name) {
    const match = String(tag).match(new RegExp(`\\b${name}\\s*=\\s*(['"])([\\s\\S]*?)\\1`, "i"));
    return match ? decodeHtmlEntities(match[2]) : "";
}

function parseSpotidownFields(html) {
    const fields = {};
    const tags = String(html || "").match(/<input\b[^>]*>/gi) || [];
    tags.forEach((tag) => {
        const name = readAttribute(tag, "name");
        if (name) fields[name] = readAttribute(tag, "value");
    });
    return fields;
}

function parseDurationText(value) {
    const text = String(value || "").trim();
    if (/^\d+$/.test(text)) return Number(text);
    const parts = text.split(":").map((part) => Number(part));
    if (parts.some((part) => !Number.isFinite(part))) return 0;
    if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
    if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    return 0;
}

function parseSpotidownMetadata(fields) {
    try {
        const raw = Buffer.from(String(fields.data || ""), "base64").toString("utf8");
        return JSON.parse(raw) || {};
    } catch {
        return {};
    }
}

function extractSpotidownLink(html) {
    const anchors = String(html || "").match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
    let fallback = "";
    for (const anchor of anchors) {
        const href = readAttribute(anchor, "href");
        const text = anchor.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (!href) continue;
        if (/download\s*mp3/i.test(text) && /token=/.test(href)) return href;
        if (!fallback && /^https:\/\/rapid\.spotidown\.app\//i.test(href)) fallback = href;
    }
    return fallback;
}

async function spotidownRequest(path, options = {}) {
    const { signal, clear } = timeoutSignal(options.timeout || 15000);
    const cookie = options.jar?.header();
    try {
        const response = await fetch(`${SPOTIDOWN_SITE}${path}`, {
            method: options.method || "GET",
            headers: {
                "user-agent": USER_AGENT,
                accept: options.accept || "application/json, text/javascript, */*; q=0.01",
                "accept-language": "en-US,en;q=0.9",
                "x-requested-with": "XMLHttpRequest",
                origin: SPOTIDOWN_SITE,
                referer: `${SPOTIDOWN_SITE}/en7`,
                ...(cookie ? { cookie } : {}),
                ...(options.headers || {})
            },
            body: options.body,
            signal
        });
        options.jar?.store(response.headers);
        if (!response.ok) throw new Error(`spotidown HTTP ${response.status}`);
        return response;
    } finally {
        clear();
    }
}

async function resolveSpotidownTrack(input, title) {
    const trackId = extractSpotifyTrackId(input);
    if (!trackId) throw new Error("Tautan Spotify tidak valid.");

    const jar = createCookieJar();

    // Panaskan sesi seperti scraper aslinya (cookie diperlukan untuk token).
    try {
        const warm = await fetch(`${SPOTIDOWN_SITE}/en7`, {
            headers: {
                "user-agent": USER_AGENT,
                accept: "text/html,application/xhtml+xml",
                "accept-language": "en-US,en;q=0.9"
            }
        });
        jar.store(warm.headers);
    } catch {
        /* lanjut tanpa cookie */
    }

    const trackUrl = `https://open.spotify.com/track/${trackId}`;
    const lookupResponse = await spotidownRequest("/action", {
        method: "POST",
        jar,
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            url: trackUrl,
            "g-recaptcha-response": ""
        }).toString()
    });
    const lookup = await lookupResponse.json();
    if (!lookup || lookup.error !== false || !lookup.data) {
        throw new Error(lookup?.message || "spotidown tidak menemukan lagu.");
    }

    const fields = parseSpotidownFields(lookup.data);
    if (!fields.data || !fields.token) throw new Error("spotidown tidak mengembalikan token lagu.");
    const metadata = parseSpotidownMetadata(fields);

    const form = new FormData();
    form.append("data", fields.data);
    form.append("base", fields.base || trackUrl);
    form.append("token", fields.token);

    const downloadResponse = await spotidownRequest("/action/track", {
        method: "POST",
        jar,
        body: form
    });
    const payload = await downloadResponse.json();
    if (!payload || payload.error || !payload.data) {
        throw new Error(payload?.message || "spotidown gagal menyiapkan audio.");
    }

    const mp3 = extractSpotidownLink(payload.data);
    if (!mp3) throw new Error("spotidown tidak mengembalikan tautan MP3.");

    return {
        stream: `/api/music/stream?url=${encodeURIComponent(mp3)}`,
        title: metadata.name || title || "",
        artist: metadata.artist || "",
        album: metadata.album || "",
        cover: metadata.cover || "",
        duration: parseDurationText(metadata.duration),
        track: metadata.tid || trackId,
        source: "Spotify"
    };
}

let spotmp3CooldownUntil = 0;

async function resolveSpotifyTrack(input, title) {
    let spotidownError = null;

    try {
        return await resolveSpotidownTrack(input, title);
    } catch (error) {
        spotidownError = error;
    }

    if (Date.now() >= spotmp3CooldownUntil) {
        try {
            return await resolveSpotmp3Track(input, title);
        } catch (error) {
            const message = String(error?.message || "");
            if (/HTTP 429|use_desktop_app|quota/i.test(message)) {
                spotmp3CooldownUntil = Date.now() + 10 * 60 * 1000;
            }
            throw new Error(`${message}${spotidownError ? ` · spotidown: ${spotidownError.message}` : ""}`);
        }
    }

    throw new Error(`spotidown: ${spotidownError?.message || "tidak tersedia"} · spotmp3 sedang dibatasi`);
}

async function getDownloadRedirect(jobId, trackId) {
    if (!jobId || !trackId) throw new Error("Job audio tidak lengkap.");
    const url = `${SPOT_BASE}/api/v1/jobs/${encodeURIComponent(jobId)}/tracks/${encodeURIComponent(trackId)}/download`;
    const response = await request(url, {
        redirect: "manual",
        timeout: 20000,
        headers: { accept: "audio/mpeg,application/octet-stream,*/*" }
    });

    if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (location) return location;
    }
    if (response.ok) {
        throw new Error("spotmp3 mengembalikan audio langsung; proxy stream tidak dibutuhkan.");
    }
    throw new Error(`spotmp3 download HTTP ${response.status}`);
}

function normalizeLyrics(payload, fallback) {
    const item = payload || {};
    const plain = String(item.plainLyrics || "").trim();
    const synced = String(item.syncedLyrics || "").trim();
    const instrumental = Boolean(item.instrumental);
    return {
        found: Boolean(plain || synced || instrumental),
        plainLyrics: plain,
        syncedLyrics: synced,
        instrumental,
        trackName: item.trackName || fallback.track || "",
        artistName: item.artistName || fallback.artist || "",
        albumName: item.albumName || fallback.album || "",
        source: "LRCLIB"
    };
}

async function lrcFetch(path, timeout = 12000) {
    const response = await fetch(`https://lrclib.net${path}`, {
        headers: {
            "user-agent": LRC_USER_AGENT,
            "accept": "application/json"
        },
        signal: timeoutSignal(timeout).signal
    });
    return response;
}

async function getLyrics(input = {}) {
    const track = String(input.track || "").trim().slice(0, 180);
    const artist = String(input.artist || "").trim().slice(0, 120);
    const album = String(input.album || "").trim().slice(0, 160);
    const duration = Math.max(0, Math.round(Number(input.duration) || 0));
    if (!track) return { found: false };

    const cacheKey = `${track}|${artist}|${album}|${duration}`.toLowerCase();
    const cached = lyricsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) return cached.data;

    if (artist) {
        const params = new URLSearchParams({
            track_name: track,
            artist_name: artist
        });
        if (album) params.set("album_name", album);
        if (duration) params.set("duration", String(duration));

        try {
            const exact = await lrcFetch(`/api/get?${params.toString()}`);
            if (exact.ok) {
                const data = normalizeLyrics(await exact.json(), { track, artist, album });
                if (data.found) {
                    lyricsCache.set(cacheKey, { timestamp: Date.now(), data });
                    return data;
                }
            }
        } catch {
            /* fall through to search */
        }
    }

    const searchParams = new URLSearchParams();
    if (track) searchParams.set("track_name", track);
    if (artist) searchParams.set("artist_name", artist);
    if (!artist) searchParams.set("q", track);

    try {
        const searched = await lrcFetch(`/api/search?${searchParams.toString()}`, 15000);
        if (searched.ok) {
            const rows = await searched.json();
            if (Array.isArray(rows) && rows.length) {
                const best = rows.find((row) => row.plainLyrics && row.plainLyrics.trim())
                    || rows.find((row) => row.syncedLyrics && row.syncedLyrics.trim())
                    || rows.find((row) => row.instrumental)
                    || rows[0];
                const data = normalizeLyrics(best, { track, artist, album });
                lyricsCache.set(cacheKey, { timestamp: Date.now(), data });
                return data;
            }
        }
    } catch {
        /* no lyrics */
    }

    const empty = { found: false, source: "LRCLIB" };
    lyricsCache.set(cacheKey, { timestamp: Date.now(), data: empty });
    return empty;
}

module.exports = {
    searchSpotify,
    getFeaturedSpotify,
    resolveSpotifyTrack,
    getDownloadRedirect,
    getLyrics,
    extractSpotifyTrackId
};
