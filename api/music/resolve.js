"use strict";

const { resolveSpotifyTrack } = require("../../lib/music-source");

module.exports = async function handler(request, response) {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    response.setHeader("Cache-Control", "no-store");

    if (request.method === "OPTIONS") {
        response.status(204).end();
        return;
    }

    if (request.method !== "GET") {
        response.status(405).json({ error: "method_not_allowed" });
        return;
    }

    const target = request.query.url || request.query.id || "";
    const title = typeof request.query.title === "string" ? request.query.title : "";

    if (!target) {
        response.status(400).json({ error: "missing_track", message: "Parameter url atau id wajib diisi." });
        return;
    }

    try {
        const track = await resolveSpotifyTrack(target, title);
        response.status(200).json(track);
    } catch (error) {
        response.status(502).json({
            error: "resolve_failed",
            message: error?.message || "Audio Spotify tidak dapat disiapkan."
        });
    }
};
