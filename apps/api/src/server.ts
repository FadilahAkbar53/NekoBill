import { app } from './app.js';
import { config, assertProductionSecurityConfig } from './config/index.js';
import { prisma } from './lib/prisma.js';
import { startBillingScheduler } from './modules/billing/billing-scheduler.service.js';

// Reject boot immediately if NODE_ENV=production uses default secrets
assertProductionSecurityConfig();

const server = app.listen(config.port, () => {
  console.log(`====================================================`);
  console.log(`🚀 Sistem Billing ISP FTTH API Server Running!`);
  console.log(`📡 URL: http://localhost:${config.port}`);
  console.log(`🌍 Environment: ${config.env}`);
  console.log(`====================================================`);
  startBillingScheduler();
});

let shuttingDown = false;
async function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} signal received: closing HTTP server and database connections`);
  server.close(async () => {
    try {
      await prisma.$disconnect();
      console.log('HTTP server and Prisma disconnected cleanly');
    } catch (err) {
      console.error('Error disconnecting Prisma:', err);
    }
    process.exit(0);
  });
  // Force exit if close hangs
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});

