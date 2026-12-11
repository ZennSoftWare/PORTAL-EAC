"use strict";

const { getLyrics } = require("../lib/music-source");

module.exports = async function handler(request, response) {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    response.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");

    if (request.method === "OPTIONS") {
        response.status(204).end();
        return;
    }

    if (request.method !== "GET") {
        response.status(405).json({ error: "method_not_allowed" });
        return;
    }

    const payload = {
        track: typeof request.query.track === "string" ? request.query.track : "",
        artist: typeof request.query.artist === "string" ? request.query.artist : "",
        album: typeof request.query.album === "string" ? request.query.album : "",
        duration: Number(request.query.duration) || 0
    };

    if (!payload.track) {
        response.status(400).json({ error: "missing_track", message: "Parameter track wajib diisi.", found: false });
        return;
    }

    try {
        const lyrics = await getLyrics(payload);
        response.status(200).json(lyrics);
    } catch (error) {
        response.status(502).json({
            error: "lyrics_unavailable",
            message: error?.message || "Lirik tidak dapat dimuat.",
            found: false
        });
    }
};
