import { PrismaClient } from '@prisma/client';
import { config } from '../config/index.js';

function buildPooledDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL || config.databaseUrl;
  try {
    const u = new URL(raw);
    const defaultLimit = process.env.NODE_ENV === 'production' ? '10' : '3';
    const configuredLimit = process.env.DATABASE_CONNECTION_LIMIT || defaultLimit;
    const configuredPoolTimeout = process.env.DATABASE_POOL_TIMEOUT || '20';
    const configuredConnectTimeout = process.env.DATABASE_CONNECT_TIMEOUT || '10';

    if (!u.searchParams.has('connection_limit')) {
      u.searchParams.set('connection_limit', configuredLimit);
    }
    if (!u.searchParams.has('pool_timeout')) {
      u.searchParams.set('pool_timeout', configuredPoolTimeout);
    }
    if (!u.searchParams.has('connect_timeout')) {
      u.searchParams.set('connect_timeout', configuredConnectTimeout);
    }
    return u.toString();
  } catch {
    return raw;
  }
}

const globalForPrisma = globalThis as unknown as {
  __prisma?: PrismaClient;
};

const pooledUrl = buildPooledDatabaseUrl();

export const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    datasources: { db: { url: pooledUrl } },
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma = prisma;
}

/**
 * Tenant-aware Prisma query helper
 * Ensures all queries are properly isolated by tenantId
 */
export function withTenant<T extends { tenantId: string }>(data: T, tenantId: string): T {
  return {
    ...data,
    tenantId
  };
}

