"use strict";

const auth = require("../../lib/admin-auth");

module.exports = async function handler(request, response) {
    response.setHeader("Cache-Control", "no-store, max-age=0");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Vary", "Cookie");

    if (request.method === "OPTIONS") {
        response.setHeader("Allow", "GET, OPTIONS");
        response.statusCode = 204;
        response.end();
        return;
    }

    if (request.method !== "GET") {
        response.setHeader("Allow", "GET, OPTIONS");
        auth.sendJson(response, 405, {
            error: "method_not_allowed",
            message: "Gunakan metode GET."
        });
        return;
    }

    if (!auth.configuredPassword()) {
        auth.sendJson(response, 503, {
            error: "admin_not_configured",
            message: "ADMIN_PASSWORD belum diatur di environment Vercel."
        });
        return;
    }

    const session = auth.sessionFromRequest(request);
    if (!session) {
        auth.sendJson(response, 401, {
            authenticated: false,
            message: "Sesi admin tidak ditemukan atau sudah berakhir."
        });
        return;
    }

    auth.sendJson(response, 200, {
        authenticated: true,
        expiresAt: session.exp
    });
};
