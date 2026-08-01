import { PrismaClient } from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL!
  const parsed = new URL(url)

  const adapter = new PrismaMariaDb({
    host: parsed.hostname,
    port: parseInt(parsed.port || '3306'),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.slice(1),
    connectionLimit: 10,
    connectTimeout: 10000,
    allowPublicKeyRetrieval: true,
  })
  return new PrismaClient({ adapter } as never) as PrismaClient
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

// Cached unconditionally (not just in dev): the custom socket server in
// server.ts shares this process with the Next.js runtime, so caching on
// globalThis keeps both on one connection pool instead of two.
globalForPrisma.prisma = db
