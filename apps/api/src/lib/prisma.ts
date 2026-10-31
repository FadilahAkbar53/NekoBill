import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
});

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

