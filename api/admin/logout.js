"use strict";

const auth = require("../../lib/admin-auth");

module.exports = async function handler(request, response) {
    response.setHeader("Cache-Control", "no-store, max-age=0");
    response.setHeader("X-Content-Type-Options", "nosniff");

    if (request.method === "OPTIONS") {
        response.setHeader("Allow", "POST, OPTIONS");
        response.statusCode = 204;
        response.end();
        return;
    }

    if (request.method !== "POST") {
        response.setHeader("Allow", "POST, OPTIONS");
        auth.sendJson(response, 405, {
            error: "method_not_allowed",
            message: "Gunakan metode POST."
        });
        return;
    }

    auth.clearSessionCookie(request, response);
    auth.sendJson(response, 200, { ok: true, authenticated: false });
};
