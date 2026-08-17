"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
const client_1 = require("@prisma/client");
const adapter_mariadb_1 = require("@prisma/adapter-mariadb");
const globalForPrisma = globalThis;
function createPrismaClient() {
    const url = process.env.DATABASE_URL;
    const parsed = new URL(url);
    const adapter = new adapter_mariadb_1.PrismaMariaDb({
        host: parsed.hostname,
        port: parseInt(parsed.port || '3306'),
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
        database: parsed.pathname.slice(1),
        connectionLimit: 10,
        connectTimeout: 10000,
        allowPublicKeyRetrieval: true,
    });
    return new client_1.PrismaClient({ adapter });
}
exports.db = globalForPrisma.prisma ?? createPrismaClient();
// Cached unconditionally (not just in dev): the custom socket server in
// server.ts shares this process with the Next.js runtime, so caching on
// globalThis keeps both on one connection pool instead of two.
globalForPrisma.prisma = exports.db;
