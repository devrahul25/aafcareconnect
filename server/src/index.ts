import { app } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/database';

// Start server after ensuring schema columns exist for live deployments without manual migrate
async function startServer() {
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "resources" JSONB NOT NULL DEFAULT '[]'::jsonb;`
    );
  } catch (err) {
    logger.warn('Failed to run startup schema check for courses.resources:', err);
  }

  // Every user query selects this column, so logins would fail without it
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tour_completed_at" TIMESTAMP(3);`
    );
  } catch (err) {
    logger.warn('Failed to run startup schema check for users.tour_completed_at:', err);
  }

  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down gracefully...');
    await prisma.$disconnect();
    server.close(() => {
      logger.info('Closed out remaining connections.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
