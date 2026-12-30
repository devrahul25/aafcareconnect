import { PrismaClient } from '@prisma/client';
import { env } from './env';

const createClient = () =>
  new PrismaClient({
    // Password hashes are never needed by a page, so no query returns them unless it asks
    omit: { user: { password_hash: true } },
    log: env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? createClient();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
