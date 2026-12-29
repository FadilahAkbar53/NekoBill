import { AuditAction } from '@isp/shared';
import { prisma } from '../../lib/prisma.js';

export const AUDIT_RETENTION_DAYS = 60;

export type AuditCategoryKey =
  | 'ALL'
  | 'AUTH'
  | 'CUSTOMER'
  | 'BILLING'
  | 'PAYMENT'
  | 'NETWORK'
  | 'PACKAGE'
  | 'TICKET'
  | 'STAFF'
  | 'BROADCAST'
  | 'TENANT'
  | 'OTHER';

export const AUDIT_CATEGORY_LABELS: Record<Exclude<AuditCategoryKey, 'ALL'>, string> = {
  AUTH: 'Login & Keamanan',
  CUSTOMER: 'Pelanggan',
  BILLING: 'Tagihan & Siklus',
  PAYMENT: 'Kasir & Pembayaran',
  NETWORK: 'Jaringan ODC/ODP',
  PACKAGE: 'Paket Layanan',
  TICKET: 'Tiket Bantuan',
  STAFF: 'Manajemen Staf',
  BROADCAST: 'Broadcast',
  TENANT: 'Profil & SaaS',
  OTHER: 'Lainnya'
};

export const CATEGORY_ENTITIES_MAP: Record<Exclude<AuditCategoryKey, 'ALL' | 'OTHER'>, string[]> = {
  AUTH: ['AUTH', 'USER_SESSION', 'CUSTOMER_SESSION', 'SUPER_ADMIN_SESSION', 'PASSWORD', 'SUPER_ADMIN_PROFILE'],
  CUSTOMER: ['CUSTOMER', 'CUSTOMER_SERVICE'],
  BILLING: ['INVOICE', 'BILLING_CYCLE', 'BILLING_AUTO_RUN', 'BILLING_CONFIG'],
  PAYMENT: ['PAYMENT', 'PAYMENT_METHOD'],
  NETWORK: ['REGION', 'ODC', 'ODP', 'ODP_PORT', 'NETWORK'],
  PACKAGE: ['PACKAGE', 'SERVICE_PACKAGE'],
  TICKET: ['TICKET', 'PLATFORM_TICKET'],
  STAFF: ['STAFF', 'USER'],
  BROADCAST: ['BROADCAST', 'ANNOUNCEMENT', 'CUSTOMER_BROADCAST', 'PLATFORM_BROADCAST'],
  TENANT: ['TENANT', 'SAAS_INVOICE', 'SAAS_PLAN', 'PARTNERSHIP_BILLING']
};

export function resolveAuditCategory(entity: string | null | undefined): Exclude<AuditCategoryKey, 'ALL'> {
  const upper = String(entity || '').toUpperCase();
  for (const [cat, entities] of Object.entries(CATEGORY_ENTITIES_MAP) as Array<
    [Exclude<AuditCategoryKey, 'ALL' | 'OTHER'>, string[]]
  >) {
    if (entities.includes(upper)) return cat;
  }
  if (upper.includes('SESSION') || upper.includes('LOGIN') || upper.includes('PASSWORD') || upper.includes('AUTH')) return 'AUTH';
  if (upper.includes('TICKET')) return 'TICKET';
  if (upper.includes('PAYMENT') || upper.includes('RECEIPT')) return 'PAYMENT';
  if (upper.includes('INVOICE') || upper.includes('BILLING')) return 'BILLING';
  if (upper.includes('ODC') || upper.includes('ODP') || upper.includes('REGION')) return 'NETWORK';
  if (upper.includes('PACKAGE')) return 'PACKAGE';
  if (upper.includes('BROADCAST') || upper.includes('ANNOUNCEMENT')) return 'BROADCAST';
  if (upper.includes('CUSTOMER')) return 'CUSTOMER';
  if (upper.includes('STAFF') || upper.includes('USER')) return 'STAFF';
  if (upper.includes('TENANT') || upper.includes('SAAS')) return 'TENANT';
  return 'OTHER';
}

const SENSITIVE_KEY_PATTERN =
  /^(password|passwordHash|newPassword|oldPassword|currentPassword|confirmPassword|pppoePassword|pppoePasswordEnc|token|accessToken|refreshToken|jwt|secret|apiKey|nik|encryptedNik|nikEncrypted)$/i;

function sanitizeDetails(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 30).map((item) => sanitizeDetails(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeDetails(v, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 500) {
    return `${value.slice(0, 500)}...`;
  }
  return value;
}

export interface RecordAuditLogInput {
  tenantId?: string | null;
  userId?: string | null;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Safely records an audit log entry with sensitive fields redacted.
 * Non-throwing by design so audit logging never breaks primary business actions.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  try {
    let detailsStr: string | null = null;
    if (typeof input.details === 'string') {
      detailsStr = input.details.slice(0, 4000);
    } else if (input.details && typeof input.details === 'object') {
      detailsStr = JSON.stringify(sanitizeDetails(input.details)).slice(0, 4000);
    }

    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId ?? null,
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        details: detailsStr,
        ipAddress: input.ipAddress ? String(input.ipAddress).slice(0, 100) : null,
        userAgent: input.userAgent ? String(input.userAgent).slice(0, 300) : null
      }
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record entry:', (err as any)?.message || err);
  }
}

export interface AuditLogQueryFilters {
  tenantId?: string;
  excludeSuperAdmin?: boolean;
  category?: string;
  action?: string;
  role?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
  retentionDays?: number;
}

export function extractActorInfo(log: any) {
  let parsed: any = null;
  try {
    parsed = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
  } catch {
    parsed = null;
  }

  let actorType: 'SUPER_ADMIN' | 'OWNER' | 'BILLING_ADMIN' | 'TECHNICIAN' | 'CUSTOMER' | 'SYSTEM' = 'SYSTEM';
  let actorRoleLabel = 'Sistem Otomatis';
  let actorName = 'Sistem NekoBill';
  let actorEmail: string | null = null;

  if (log.user) {
    actorName = log.user.fullName || log.user.email || 'Pengguna';
    actorEmail = log.user.email || null;
    if (log.user.role === 'SUPER_ADMIN') {
      actorType = 'SUPER_ADMIN';
      actorRoleLabel = 'Super Admin';
    } else if (log.user.role === 'OWNER') {
      actorType = 'OWNER';
      actorRoleLabel = 'Owner';
    } else if (log.user.subRole === 'BILLING_ADMIN') {
      actorType = 'BILLING_ADMIN';
      actorRoleLabel = 'Kasir';
    } else if (log.user.subRole === 'TECHNICIAN') {
      actorType = 'TECHNICIAN';
      actorRoleLabel = 'Teknisi';
    } else {
      actorType = 'OWNER';
      actorRoleLabel = 'Staf';
    }
  } else if (
    log.entity === 'CUSTOMER_SESSION' ||
    parsed?.role === 'CUSTOMER' ||
    parsed?.actorType === 'CUSTOMER'
  ) {
    actorType = 'CUSTOMER';
    actorRoleLabel = 'Pelanggan';
    actorName = parsed?.customerName || parsed?.fullName || parsed?.customerNumber || 'Pelanggan Portal';
    actorEmail = parsed?.customerNumber || parsed?.phone || parsed?.email || null;
  } else if (parsed?.createdByName) {
    actorName = parsed.createdByName;
    if (parsed.createdBySubRole === 'TECHNICIAN') {
      actorType = 'TECHNICIAN';
      actorRoleLabel = 'Teknisi';
    } else if (parsed.createdBySubRole === 'BILLING_ADMIN') {
      actorType = 'BILLING_ADMIN';
      actorRoleLabel = 'Kasir';
    } else if (parsed.createdByRole === 'OWNER') {
      actorType = 'OWNER';
      actorRoleLabel = 'Owner';
    }
  }

  return { parsed, actorType, actorRoleLabel, actorName, actorEmail };
}

export class AuditService {
  /**
   * Unified audit log query used by both Owner panel (strictly tenant-scoped)
   * and Super Admin panel (global or filtered by tenant).
   * Enforces the default 60-day retention window on queries and supports sorting by category/action/role/time.
   */
  async queryAuditLogs(filters: AuditLogQueryFilters = {}) {
    const retentionDays = filters.retentionDays ?? AUDIT_RETENTION_DAYS;
    const limit = Math.min(Math.max(Number(filters.limit || 50), 10), 300);
    const page = Math.max(Number(filters.page || 1), 1);
    const sortOrder: 'asc' | 'desc' = filters.sortOrder === 'asc' ? 'asc' : 'desc';
    const sortBy = ['createdAt', 'category', 'action', 'role'].includes(String(filters.sortBy || ''))
      ? String(filters.sortBy)
      : 'createdAt';

    const retentionCutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const andConditions: any[] = [{ createdAt: { gte: retentionCutoff } }];

    // Tenant scoping
    if (filters.tenantId && filters.tenantId !== 'ALL') {
      if (filters.tenantId === 'GLOBAL') {
        andConditions.push({ tenantId: null });
      } else {
        andConditions.push({ tenantId: filters.tenantId });
      }
    }

    // Hide platform Super Admin actions from tenant Owner view
    if (filters.excludeSuperAdmin) {
      andConditions.push({
        OR: [{ userId: null }, { user: { role: { not: 'SUPER_ADMIN' } } }]
      });
      andConditions.push({ action: { not: AuditAction.IMPERSONATE } });
    }

    // Category filter (maps cleanly to entity list)
    const cat = String(filters.category || 'ALL').toUpperCase();
    if (cat !== 'ALL') {
      if (cat === 'OTHER') {
        const knownEntities = Object.values(CATEGORY_ENTITIES_MAP).flat();
        andConditions.push({ entity: { notIn: knownEntities } });
      } else if (cat in CATEGORY_ENTITIES_MAP) {
        const entities = CATEGORY_ENTITIES_MAP[cat as keyof typeof CATEGORY_ENTITIES_MAP];
        andConditions.push({ entity: { in: entities } });
      }
    }

    // Action filter
    if (filters.action && filters.action !== 'ALL') {
      andConditions.push({ action: filters.action });
    }

    // Role filter
    if (filters.role && filters.role !== 'ALL') {
      if (filters.role === 'CUSTOMER') {
        andConditions.push({
          OR: [
            { entity: 'CUSTOMER_SESSION' },
            { details: { contains: '"role":"CUSTOMER"' } },
            { details: { contains: '"actorType":"CUSTOMER"' } }
          ]
        });
      } else if (filters.role === 'SYSTEM') {
        andConditions.push({
          userId: null,
          NOT: {
            OR: [
              { entity: 'CUSTOMER_SESSION' },
              { details: { contains: '"role":"CUSTOMER"' } },
              { details: { contains: '"actorType":"CUSTOMER"' } }
            ]
          }
        });
      } else if (filters.role === 'BILLING_ADMIN' || filters.role === 'TECHNICIAN') {
        andConditions.push({ user: { subRole: filters.role } });
      } else if (filters.role === 'OWNER' || filters.role === 'SUPER_ADMIN') {
        andConditions.push({ user: { role: filters.role } });
      }
    }

    // Date filters (WIB Asia/Jakarta UTC+7)
    if (filters.startDate) {
      const start = new Date(`${filters.startDate}T00:00:00.000Z`);
      if (!isNaN(start.getTime())) {
        const wibStart = new Date(start.getTime() - 7 * 60 * 60 * 1000);
        andConditions.push({ createdAt: { gte: wibStart } });
      }
    }
    if (filters.endDate) {
      const end = new Date(`${filters.endDate}T23:59:59.999Z`);
      if (!isNaN(end.getTime())) {
        const wibEnd = new Date(end.getTime() - 7 * 60 * 60 * 1000);
        andConditions.push({ createdAt: { lte: wibEnd } });
      }
    }

    // Search filter
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim();
      andConditions.push({
        OR: [
          { details: { contains: q, mode: 'insensitive' } },
          { entity: { contains: q, mode: 'insensitive' } },
          { ipAddress: { contains: q, mode: 'insensitive' } },
          { user: { fullName: { contains: q, mode: 'insensitive' } } },
          { user: { email: { contains: q, mode: 'insensitive' } } },
          { tenant: { name: { contains: q, mode: 'insensitive' } } },
          { tenant: { code: { contains: q, mode: 'insensitive' } } }
        ]
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    let orderBy: any = [{ createdAt: sortOrder }];
    if (sortBy === 'action') {
      orderBy = [{ action: sortOrder }, { createdAt: 'desc' }];
    } else if (sortBy === 'category') {
      orderBy = [{ entity: sortOrder }, { createdAt: 'desc' }];
    }

    const skip = (page - 1) * limit;

    // For computed fields (category label / actor role), sort cleanly in-memory on bounded slice when needed
    const needsComputedSort = sortBy === 'role' || sortBy === 'category';

    const [total, rawRows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: needsComputedSort ? [{ createdAt: 'desc' }] : orderBy,
        skip: needsComputedSort ? undefined : skip,
        take: needsComputedSort ? 500 : limit,
        include: {
          tenant: {
            select: { id: true, name: true, code: true }
          },
          user: {
            select: { id: true, fullName: true, email: true, role: true, subRole: true }
          }
        }
      })
    ]);

    let enriched = rawRows.map((log) => {
      const category = resolveAuditCategory(log.entity);
      const { parsed, actorType, actorRoleLabel, actorName, actorEmail } = extractActorInfo(log);
      return {
        ...log,
        category,
        categoryLabel: AUDIT_CATEGORY_LABELS[category],
        actorType,
        actorRoleLabel,
        actorName,
        actorEmail,
        parsedDetails: parsed
      };
    });

    if (needsComputedSort) {
      enriched.sort((a, b) => {
        const av = sortBy === 'category' ? a.categoryLabel : a.actorRoleLabel;
        const bv = sortBy === 'category' ? b.categoryLabel : b.actorRoleLabel;
        const cmp = av.localeCompare(bv, 'id');
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      enriched = enriched.slice(skip, skip + limit);
    }

    return {
      rows: enriched,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      retentionDays
    };
  }

  /**
   * Purges audit logs older than retentionDays (default 60 days / ~2 months).
   * Called once daily from the lease-locked background scheduler.
   */
  async purgeExpiredAuditLogs(retentionDays = AUDIT_RETENTION_DAYS): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const result = await prisma.auditLog.deleteMany({
      where: {
        createdAt: { lt: cutoff }
      }
    });
    if (result.count > 0) {
      console.log(`[AuditRetention] Purged ${result.count} audit logs older than ${retentionDays} days.`);
    }
    return result.count;
  }
}
