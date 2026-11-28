import { app } from './app.js';
import { env } from './config/env.js';
import { ensureSchemaColumns } from './config/database.js';
import { CommunityService } from './modules/community/community.service.js';

const PORT = env.PORT;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

async function startServer() {
  try {
    await ensureSchemaColumns();
    console.log('✅ Database schema columns verified');
  } catch (err) {
    console.warn('⚠️ Schema column check skipped:', err instanceof Error ? err.message : err);
  }

  const server = app.listen(PORT, () => {
    console.log(`🌸 MindBloom Sanctuary API is blossoming on port ${PORT} [${env.NODE_ENV}]`);
    console.log(`📡 Health Check: http://localhost:${PORT}/api/v1/health`);

    // Run 24-hour Baraza ephemeral message cleanup on boot & every 15 minutes
    CommunityService.purgeExpiredCircleMessages(24).catch(() => {});
  });

  const cleanupTimer = setInterval(() => {
    CommunityService.purgeExpiredCircleMessages(24).catch(() => {});
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();

  // Graceful shutdown
  process.on('SIGTERM', () => {
    clearInterval(cleanupTimer);
    console.log('SIGTERM signal received: closing HTTP server safely');
    server.close(() => {
      console.log('HTTP server closed');
    });
  });
}

startServer().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
