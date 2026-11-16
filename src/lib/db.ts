import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const isProd = process.env.NODE_ENV === 'production'

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Never log SQL statements in production — queries can carry sensitive
    // user data (complaint identities, members) into server logs. Dev keeps
    // query tracing for debugging; warn/error stay on everywhere.
    log: isProd ? ['error', 'warn'] : ['query', 'error', 'warn'],
  })

if (!isProd) globalForPrisma.prisma = db
