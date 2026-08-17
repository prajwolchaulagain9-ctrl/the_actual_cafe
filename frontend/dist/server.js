"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = require("http");
const url_1 = require("url");
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = require("fs");
const path_1 = require("path");
const next_1 = __importDefault(require("next"));
const socket_io_1 = require("socket.io");
// Load .env.local BEFORE anything imports the Prisma client. Next.js loads it
// itself, but that happens inside app.prepare() — too late for a top-level
// import here, which would read an undefined DATABASE_URL and throw at boot.
const envPath = (0, path_1.resolve)(process.cwd(), '.env.local');
if ((0, fs_1.existsSync)(envPath)) {
    for (const line of (0, fs_1.readFileSync)(envPath, 'utf-8').split(/\r?\n/)) {
        const eq = line.indexOf('=');
        if (eq < 1 || line.trimStart().startsWith('#'))
            continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if (val.length >= 2 && ((val[0] === '"' && val.endsWith('"')) || (val[0] === "'" && val.endsWith("'")))) {
            val = val.slice(1, -1);
        }
        if (!(key in process.env))
            process.env[key] = val;
    }
}
// Required, not imported: ES imports are hoisted above the env loading above,
// and lib/db reads DATABASE_URL at module-load time.
/* eslint-disable @typescript-eslint/no-var-requires */
const { db } = require('./lib/db');
const dev = process.env.NODE_ENV !== 'production';
const app = (0, next_1.default)({ dev });
const handle = app.getRequestHandler();
const JWT_SECRET = process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production';
const STAFF_ROLES = new Set([
    'platform_admin', 'cafe_owner', 'branch_admin', 'admin', 'staff', 'waiter', 'kitchen_staff', 'cashier',
]);
/**
 * Verifies an HS256 JWT using node:crypto.
 *
 * We deliberately avoid `jose` here: jose v6 is ESM-only, but this server is
 * compiled to CommonJS (tsconfig.server.json), so `require('jose')` throws
 * ERR_REQUIRE_ESM at boot. The signing side (lib/auth.ts) runs inside Next's
 * ESM-capable bundle and keeps using jose — both sides agree on HS256 over the
 * same secret, so the tokens are interchangeable.
 */
function verifyHs256(token) {
    try {
        const parts = token.split('.');
        if (parts.length !== 3)
            return null;
        const [headerPart, payloadPart, signaturePart] = parts;
        // Pin the algorithm before doing anything else — never trust `alg` from the
        // token itself (guards against "none" and RS/HS confusion attacks).
        const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
        if (header?.alg !== 'HS256')
            return null;
        const expected = crypto_1.default
            .createHmac('sha256', JWT_SECRET)
            .update(`${headerPart}.${payloadPart}`)
            .digest('base64url');
        const actualBuf = Buffer.from(signaturePart);
        const expectedBuf = Buffer.from(expected);
        if (actualBuf.length !== expectedBuf.length)
            return null;
        if (!crypto_1.default.timingSafeEqual(actualBuf, expectedBuf))
            return null;
        const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
        if (payload.exp && payload.exp * 1000 <= Date.now())
            return null;
        // Refresh tokens are long-lived and must never be usable as a live
        // subscription credential.
        if (payload.typ !== 'access')
            return null;
        return payload;
    }
    catch {
        return null;
    }
}
function readCookie(cookieHeader, name) {
    if (!cookieHeader)
        return null;
    for (const part of cookieHeader.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1)
            continue;
        if (part.slice(0, idx).trim() === name) {
            return decodeURIComponent(part.slice(idx + 1).trim());
        }
    }
    return null;
}
/**
 * Resolves who a socket belongs to. Every identity field is derived from a
 * server-verified credential — never from a client-supplied id — so a client
 * cannot subscribe to another cafe's stream by guessing its uuid.
 */
async function resolveIdentity(socket) {
    const empty = { userId: null, role: null, cafeId: null, guestSessionId: null, tableId: null };
    // 1. Explicit handshake token. Used by the staff web portal and by the
    //    Flutter desktop/mobile apps, which have no cookie jar.
    const authToken = socket.handshake.auth?.token;
    // 2. Cookie fallback. The customer order-tracking page connects with
    //    `withCredentials: true` and no explicit token, so the access_token
    //    cookie rides along on the upgrade request.
    const cookieToken = readCookie(socket.handshake.headers.cookie, 'access_token');
    const payload = (authToken && verifyHs256(authToken)) || (cookieToken && verifyHs256(cookieToken)) || null;
    if (payload?.sub && payload.role) {
        return {
            userId: payload.sub,
            role: payload.role,
            cafeId: payload.cafe_id ?? null,
            guestSessionId: null,
            tableId: null,
        };
    }
    // 3. Guest who scanned a table QR. The qr_token is a physical-possession
    //    proof, so we resolve it against the table it belongs to rather than
    //    trusting any cafe/table id the client sends.
    const qrToken = socket.handshake.auth?.qr_token;
    const guestSessionId = socket.handshake.auth?.guest_session_id;
    if (qrToken) {
        try {
            const table = await db.table.findUnique({
                where: { qr_token: qrToken },
                select: { id: true, cafe_id: true },
            });
            if (table) {
                return {
                    userId: null,
                    role: 'guest',
                    cafeId: table.cafe_id,
                    guestSessionId: guestSessionId ?? null,
                    tableId: table.id,
                };
            }
        }
        catch {
            return empty;
        }
    }
    return empty;
}
app.prepare().then(() => {
    const httpServer = (0, http_1.createServer)((req, res) => {
        const parsedUrl = (0, url_1.parse)(req.url, true);
        handle(req, res, parsedUrl);
    });
    const io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: process.env.NEXT_PUBLIC_APP_URL ?? '*',
            methods: ['GET', 'POST'],
            credentials: true,
        },
    });
    io.use(async (socket, nextFn) => {
        try {
            socket.data.identity = await resolveIdentity(socket);
        }
        catch {
            socket.data.identity = { userId: null, role: null, cafeId: null, guestSessionId: null, tableId: null };
        }
        // An unidentified socket is allowed to connect but is granted no rooms, so
        // it receives nothing. Rejecting outright would put public pages into a
        // reconnect loop for no security gain.
        nextFn();
    });
    io.on('connection', (socket) => {
        const identity = socket.data.identity;
        // Join server-side from the verified identity. Previously the client had to
        // call `join_cafe` itself — but no client ever did, so every emitToStaff()
        // fired into an empty room and all realtime silently fell back to polling.
        if (identity.role && STAFF_ROLES.has(identity.role) && identity.cafeId) {
            socket.join(`cafe:${identity.cafeId}`);
        }
        if (identity.userId) {
            // Personal room: powers emitToCustomer() and per-user staff events.
            socket.join(`user:${identity.userId}`);
            if (identity.role === 'customer') {
                socket.join(`customer:${identity.userId}`);
            }
        }
        if (identity.guestSessionId) {
            socket.join(`guest:${identity.guestSessionId}`);
        }
        if (identity.tableId) {
            socket.join(`table:${identity.tableId}`);
        }
        // Explicit joins are retained for clients that manage rooms themselves
        // (e.g. a waiter tablet watching one table), but each is authorization
        // checked against the verified identity.
        socket.on('join_cafe', (cafeId) => {
            if (!identity.role || !STAFF_ROLES.has(identity.role))
                return;
            if (identity.role === 'platform_admin' || identity.cafeId === cafeId) {
                socket.join(`cafe:${cafeId}`);
            }
        });
        socket.on('leave_cafe', (cafeId) => {
            socket.leave(`cafe:${cafeId}`);
        });
        socket.on('join_table', async (tableId) => {
            if (identity.tableId === tableId) {
                socket.join(`table:${tableId}`);
                return;
            }
            if (!identity.role || !STAFF_ROLES.has(identity.role))
                return;
            if (identity.role === 'platform_admin') {
                socket.join(`table:${tableId}`);
                return;
            }
            try {
                const table = await db.table.findUnique({ where: { id: tableId }, select: { cafe_id: true } });
                if (table && table.cafe_id === identity.cafeId)
                    socket.join(`table:${tableId}`);
            }
            catch {
                /* ignore — a failed lookup simply grants no room */
            }
        });
        socket.on('leave_table', (tableId) => {
            socket.leave(`table:${tableId}`);
        });
        // Development-only introspection used by scripts/verify-socket-auth.ts to
        // assert room membership. Never exposed in production: it would tell an
        // attacker exactly which rooms their credential bought them.
        if (dev) {
            socket.on('whoami', () => {
                socket.emit('whoami', {
                    rooms: Array.from(socket.rooms).filter((r) => r !== socket.id),
                    role: identity.role,
                    cafeId: identity.cafeId,
                });
            });
        }
        socket.on('disconnect', () => { });
    });
    global.io = io;
    const port = parseInt(process.env.PORT ?? '3000', 10);
    httpServer.listen(port, () => {
        console.log(`> Ready on http://localhost:${port}`);
    });
});
