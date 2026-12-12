"use strict";

const crypto = require("crypto");

const COOKIE_NAME = "eac_admin_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const SESSION_MAX_AGE = Math.floor(SESSION_TTL_MS / 1000);
const ATTEMPT_LIMIT = 6;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map();

function configuredPassword() {
    return String(process.env.ADMIN_PASSWORD || "");
}

function sessionSecret() {
    return String(process.env.ADMIN_SESSION_SECRET || configuredPassword());
}

function toBase64Url(value) {
    return Buffer.from(value).toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
}

function fromBase64Url(value) {
    const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").toString("utf8");
}

function signPayload(payload) {
    return crypto.createHmac("sha256", sessionSecret()).update(payload).digest("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
}

function safeEqual(left, right) {
    const a = crypto.createHash("sha256").update(String(left)).digest();
    const b = crypto.createHash("sha256").update(String(right)).digest();
    return crypto.timingSafeEqual(a, b);
}

function createSessionToken(now) {
    const issued = Number(now) || Date.now();
    const payload = JSON.stringify({
        sub: "eac-admin",
        iat: issued,
        exp: issued + SESSION_TTL_MS,
        v: 1
    });
    const encoded = toBase64Url(payload);
    return encoded + "." + signPayload(encoded);
}

function verifySessionToken(token, now) {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const expected = signPayload(parts[0]);
    if (!safeEqual(parts[1], expected)) return null;
    let payload;
    try {
        payload = JSON.parse(fromBase64Url(parts[0]));
    } catch (error) {
        return null;
    }
    if (!payload || payload.sub !== "eac-admin" || payload.v !== 1) return null;
    if (!Number.isFinite(payload.exp) || payload.exp <= (Number(now) || Date.now())) return null;
    return payload;
}

function parseCookies(header) {
    const output = {};
    if (!header || typeof header !== "string") return output;
    header.split(";").forEach(function (part) {
        const index = part.indexOf("=");
        if (index < 1) return;
        const key = part.slice(0, index).trim();
        const raw = part.slice(index + 1).trim();
        if (!key) return;
        try {
            output[key] = decodeURIComponent(raw);
        } catch (error) {
            output[key] = raw;
        }
    });
    return output;
}

function sessionFromRequest(request) {
    const cookies = parseCookies(request && request.headers ? request.headers.cookie : "");
    return verifySessionToken(cookies[COOKIE_NAME]);
}

function isSecureRequest(request) {
    if (process.env.VERCEL_ENV === "production") return true;
    if (process.env.NODE_ENV === "production") return true;
    const proto = request && request.headers ? request.headers["x-forwarded-proto"] : "";
    return String(proto || "").split(",")[0].trim() === "https";
}

function setSessionCookie(request, response, token) {
    const flags = [
        COOKIE_NAME + "=" + encodeURIComponent(token),
        "Path=/",
        "HttpOnly",
        "SameSite=Strict",
        "Max-Age=" + SESSION_MAX_AGE
    ];
    if (isSecureRequest(request)) flags.push("Secure");
    response.setHeader("Set-Cookie", flags.join("; "));
}

function clearSessionCookie(request, response) {
    const flags = [
        COOKIE_NAME + "=",
        "Path=/",
        "HttpOnly",
        "SameSite=Strict",
        "Max-Age=0"
    ];
    if (isSecureRequest(request)) flags.push("Secure");
    response.setHeader("Set-Cookie", flags.join("; "));
}

function sendJson(response, status, payload) {
    response.statusCode = status;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store, max-age=0");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
    if (!request) return {};
    if (request.body && typeof request.body === "object") return request.body;
    if (typeof request.body === "string" && request.body.length) {
        try {
            return JSON.parse(request.body);
        } catch (error) {
            return null;
        }
    }

    return new Promise(function (resolve) {
        let raw = "";
        let settled = false;
        function finish(value) {
            if (settled) return;
            settled = true;
            resolve(value);
        }
        request.on("data", function (chunk) {
            raw += chunk;
            if (raw.length > 32 * 1024) {
                finish(null);
                try { request.destroy(); } catch (error) {}
            }
        });
        request.on("end", function () {
            if (!raw) return finish({});
            try {
                finish(JSON.parse(raw));
            } catch (error) {
                finish(null);
            }
        });
        request.on("error", function () { finish(null); });
    });
}

function clientAddress(request) {
    const headers = request && request.headers ? request.headers : {};
    const forwarded = headers["x-forwarded-for"];
    if (forwarded) return String(forwarded).split(",")[0].trim();
    const realIp = headers["x-real-ip"];
    if (realIp) return String(realIp);
    return (request && request.socket && request.socket.remoteAddress) || "unknown";
}

function consumeAttempt(key) {
    const now = Date.now();
    const bucket = attempts.get(key);
    if (!bucket || bucket.resetAt <= now) {
        attempts.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
        return { allowed: true, retryAfter: 0 };
    }
    bucket.count += 1;
    if (bucket.count > ATTEMPT_LIMIT) {
        return {
            allowed: false,
            retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
        };
    }
    return { allowed: true, retryAfter: 0 };
}

function resetAttempts(key) {
    attempts.delete(key);
}

module.exports = {
    COOKIE_NAME: COOKIE_NAME,
    SESSION_TTL_MS: SESSION_TTL_MS,
    configuredPassword: configuredPassword,
    createSessionToken: createSessionToken,
    verifySessionToken: verifySessionToken,
    sessionFromRequest: sessionFromRequest,
    parseCookies: parseCookies,
    safeEqual: safeEqual,
    setSessionCookie: setSessionCookie,
    clearSessionCookie: clearSessionCookie,
    sendJson: sendJson,
    readJsonBody: readJsonBody,
    clientAddress: clientAddress,
    consumeAttempt: consumeAttempt,
    resetAttempts: resetAttempts
};
