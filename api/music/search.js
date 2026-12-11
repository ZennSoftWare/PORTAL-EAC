"use strict";

const { searchSpotify, getFeaturedSpotify } = require("../../lib/music-source");

module.exports = async function handler(request, response) {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    response.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=900");

    if (request.method === "OPTIONS") {
        response.status(204).end();
        return;
    }

    if (request.method !== "GET") {
        response.status(405).json({ error: "method_not_allowed", tracks: [] });
        return;
    }

    try {
        const query = typeof request.query.q === "string" ? request.query.q.trim() : "";
        const featured = request.query.featured === "1" || request.query.featured === "true";
        const limit = Math.max(1, Math.min(40, Number(request.query.limit) || (featured ? 40 : 24)));

        const tracks = featured || !query
            ? await getFeaturedSpotify(limit)
            : await searchSpotify(query, { limit });

        response.status(200).json({
            query: query || null,
            featured: featured || !query,
            count: tracks.length,
            tracks
        });
    } catch (error) {
        response.status(502).json({
            error: "catalog_unavailable",
            message: error?.message || "Katalog Spotify tidak tersedia.",
            tracks: []
        });
    }
};
