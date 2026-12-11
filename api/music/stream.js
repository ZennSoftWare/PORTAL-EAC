"use strict";

const { getDownloadRedirect } = require("../../lib/music-source");

module.exports = async function handler(request, response) {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    response.setHeader("Cache-Control", "no-store");

    if (request.method === "OPTIONS") {
        response.status(204).end();
        return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
        response.status(405).json({ error: "method_not_allowed" });
        return;
    }

    const job = typeof request.query.job === "string" ? request.query.job : "";
    const track = typeof request.query.track === "string" ? request.query.track : "";
    const direct = typeof request.query.url === "string" ? request.query.url : "";

    if (direct) {
        try {
            const target = new URL(direct);
            const host = target.hostname.toLowerCase();
            const allowed = target.protocol === "https:"
                && (host === "spotidown.app" || host.endsWith(".spotidown.app"));
            if (!allowed) throw new Error("host");
            response.writeHead(302, { Location: target.href, "Cache-Control": "no-store" });
            response.end();
        } catch {
            response.status(400).json({ error: "invalid_stream", message: "Tautan audio tidak valid." });
        }
        return;
    }

    if (!job || !track) {
        response.status(400).json({ error: "missing_job", message: "Parameter job dan track wajib diisi." });
        return;
    }

    try {
        const location = await getDownloadRedirect(job, track);
        response.writeHead(302, { Location: location, "Cache-Control": "no-store" });
        response.end();
    } catch (error) {
        response.status(502).json({
            error: "stream_failed",
            message: error?.message || "Stream audio tidak tersedia."
        });
    }
};
