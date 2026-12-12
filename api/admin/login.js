"use strict";

const auth = require("../../lib/admin-auth");

module.exports = async function handler(request, response) {
    response.setHeader("Cache-Control", "no-store, max-age=0");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "same-origin");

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

    if (!auth.configuredPassword()) {
        auth.sendJson(response, 503, {
            error: "admin_not_configured",
            message: "ADMIN_PASSWORD belum diatur di environment Vercel."
        });
        return;
    }

    const address = auth.clientAddress(request);
    const limit = auth.consumeAttempt(address);
    if (!limit.allowed) {
        response.setHeader("Retry-After", String(limit.retryAfter));
        auth.sendJson(response, 429, {
            error: "too_many_attempts",
            message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi."
        });
        return;
    }

    const body = await auth.readJsonBody(request);
    if (!body || typeof body.password !== "string") {
        auth.sendJson(response, 400, {
            error: "invalid_request",
            message: "Password wajib dikirim."
        });
        return;
    }

    if (!auth.safeEqual(body.password, auth.configuredPassword())) {
        await new Promise(function (resolve) { setTimeout(resolve, 320); });
        auth.sendJson(response, 401, {
            error: "invalid_password",
            message: "Password tidak sesuai."
        });
        return;
    }

    auth.resetAttempts(address);
    const token = auth.createSessionToken();
    auth.setSessionCookie(request, response, token);
    auth.sendJson(response, 200, {
        ok: true,
        authenticated: true,
        expiresIn: Math.floor(auth.SESSION_TTL_MS / 1000)
    });
};
