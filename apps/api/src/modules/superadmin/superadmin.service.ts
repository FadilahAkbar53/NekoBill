import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config/index.js';
import {
  UserRoleType,
  TenantStatus,
  SaasPlanTier,
  CustomerStatus,
  AuditAction,
  BillingCycleMode,
  TicketStatus,
  TicketPriority,
  PlatformTicketCategory
} from '@isp/shared';

export class SuperAdminService {
  private hasEnsuredPartnershipSchema = false;
  private hasEnsuredPlansTable = false;

  /**
   * Ensure DDL columns and enum values exist for Per-Subscriber / Kerja Sama model & churn tracking.
   */
  private async ensurePartnershipColumns() {
    if (this.hasEnsuredPartnershipSchema) return;
    try {
      await prisma.$executeRawUnsafe(`ALTER TYPE "SaasPlanTier" ADD VALUE IF NOT EXISTS 'PER_SUBSCRIBER';`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS billing_model VARCHAR(30) DEFAULT 'FLAT';`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS price_per_subscriber DOUBLE PRECISION DEFAULT 0;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS is_unlimited_customers BOOLEAN DEFAULT false;`).catch(() => {});

      await prisma.$executeRawUnsafe(`ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_code VARCHAR(50);`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_model VARCHAR(30) DEFAULT 'FLAT';`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE tenants ADD COLUMN IF NOT EXISTS price_per_subscriber DOUBLE PRECISION;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE tenants ADD COLUMN IF NOT EXISTS partnership_billing_day INTEGER DEFAULT 1;`).catch(() => {});

      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS billing_model VARCHAR(30) DEFAULT 'FLAT';`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS billable_customer_count INTEGER;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS active_customer_count INTEGER;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS isolated_customer_count INTEGER;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS price_per_subscriber DOUBLE PRECISION;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS billing_breakdown TEXT;`).catch(() => {});

      await prisma.$executeRawUnsafe(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS terminated_at TIMESTAMP;`).catch(() => {});
      this.hasEnsuredPartnershipSchema = true;
    } catch (err) {
      console.error('[SuperAdminService] ensurePartnershipColumns error:', err);
    }
  }

  /**
   * Resolves Postgres-safe SaasPlanTier enum value while preserving custom plan codes in tenants.plan_code.
   */
  private resolvePrismaPlanTier(planCode: string, billingModel: string): SaasPlanTier {
    const upper = String(planCode || 'STARTER').toUpperCase();
    if (upper === 'STARTER' || upper === 'BUSINESS' || upper === 'PRO' || upper === 'PER_SUBSCRIBER') {
      return upper as SaasPlanTier;
    }
    return billingModel === 'PER_SUBSCRIBER' ? SaasPlanTier.PER_SUBSCRIBER : SaasPlanTier.BUSINESS;
  }

  /**
   * Computes live ACTIVE + ISOLATED customer counts and billing breakdown for a tenant.
   */
  async computePerSubscriberBill(
    tenantId: string,
    tariffOverride?: number | null,
    planCodeHint?: string
  ) {
    await this.ensurePlansTable();
    const [activeCount, isolatedCount, tenantMetaRows] = await Promise.all([
      prisma.customer.count({ where: { tenantId, status: CustomerStatus.ACTIVE } }),
      prisma.customer.count({ where: { tenantId, status: CustomerStatus.ISOLATED } }),
      prisma.$queryRawUnsafe<any[]>(
        `SELECT t.price_per_subscriber, t.billing_model, COALESCE(t.plan_code, t."planTier"::text) as effective_plan_code,
                p.price_per_subscriber as plan_price_per_subscriber, p.price as plan_price, p.billing_model as plan_billing_model
         FROM tenants t
         LEFT JOIN saas_plans p ON UPPER(p.code) = UPPER(COALESCE($2, t.plan_code, t."planTier"::text))
         WHERE t.id = $1 LIMIT 1;`,
        tenantId,
        planCodeHint || null
      ).catch(() => [])
    ]);

    const meta = tenantMetaRows?.[0] || {};
    const unitPrice =
      tariffOverride !== undefined && tariffOverride !== null
        ? Number(tariffOverride)
        : meta.price_per_subscriber !== null && meta.price_per_subscriber !== undefined
        ? Number(meta.price_per_subscriber)
        : Number(meta.plan_price_per_subscriber || meta.plan_price || 2000);

    const billableCount = activeCount + isolatedCount;
    const amount = Math.max(0, billableCount * unitPrice);
    const fmt = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
    const breakdown = `${activeCount} Aktif + ${isolatedCount} Isolir = ${billableCount} Pelanggan × ${fmt(unitPrice)} = ${fmt(amount)}`;

    return {
      activeCount,
      isolatedCount,
      billableCount,
      unitPrice,
      amount,
      breakdown
    };
  }

  /**
   * Get Platform Global Dashboard Metrics
   */
  async getDashboard() {
    await this.ensurePlansTable();
    // Execute sequentially & aggregate counts in one query to avoid opening too many simultaneous DB connections
    const countRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT
         (SELECT COUNT(*)::int FROM tenants) as total_tenants,
         (SELECT COUNT(*)::int FROM tenants WHERE status = 'ACTIVE') as active_tenants,
         (SELECT COUNT(*)::int FROM tenants WHERE status = 'TRIAL') as trial_tenants,
         (SELECT COUNT(*)::int FROM tenants WHERE status = 'SUSPENDED') as suspended_tenants,
         (SELECT COUNT(*)::int FROM customers) as total_customers,
         (SELECT COUNT(*)::int FROM customers WHERE status = 'ACTIVE') as active_customers,
         (SELECT COUNT(*)::int FROM users WHERE role = 'STAFF') as total_staff,
         (SELECT COUNT(*)::int FROM odps) as total_odps;`
    );
    const counts = countRows?.[0] || {};
    const totalTenants = Number(counts.total_tenants || 0);
    const activeTenants = Number(counts.active_tenants || 0);
    const trialTenants = Number(counts.trial_tenants || 0);
    const suspendedTenants = Number(counts.suspended_tenants || 0);
    const totalCustomers = Number(counts.total_customers || 0);
    const activeCustomers = Number(counts.active_customers || 0);
    const totalStaff = Number(counts.total_staff || 0);
    const totalOdps = Number(counts.total_odps || 0);

    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            customers: { where: { status: CustomerStatus.ACTIVE } },
            users: { where: { isActive: true } },
            odps: true
          }
        },
        users: {
          where: { role: UserRoleType.OWNER },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true
          },
          take: 1
        }
      }
    });

    const livePlans = await this.getPlans();

    const tenantExtraRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT id, plan_code, billing_model, price_per_subscriber, partnership_billing_day FROM tenants;`
    ).catch(() => [] as any[]);

    const isolatedByTenantRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT "tenantId" as tenant_id, COUNT(*)::int as cnt FROM customers WHERE status = 'ISOLATED' GROUP BY "tenantId";`
    ).catch(() => [] as any[]);

    const tenantExtraMap: Record<string, any> = {};
    for (const r of tenantExtraRows) tenantExtraMap[String(r.id)] = r;
    const isolatedMap: Record<string, number> = {};
    for (const r of isolatedByTenantRows) isolatedMap[String(r.tenant_id)] = Number(r.cnt) || 0;

    // Sync MRR & Plan Distribution dynamically from saas_plans table
    const fallbackPrices: Record<string, number> = {
      STARTER: 150000,
      BUSINESS: 450000,
      PRO: 1200000
    };
    const planMap: Record<string, any> = {};
    for (const p of livePlans) {
      planMap[String(p.code).toUpperCase()] = p;
    }

    let estimatedMrr = 0;
    const planBreakdown = {
      STARTER: 0,
      BUSINESS: 0,
      PRO: 0,
      PER_SUBSCRIBER: 0
    };
    const tenantCountByPlan: Record<string, number> = {};
    const activeCountByPlan: Record<string, number> = {};

    const formattedTenants = tenants.map((t) => {
      const activeCount = t._count.customers;
      const isolatedCount = isolatedMap[t.id] || 0;
      const billableCount = activeCount + isolatedCount;
      const staffCount = t._count.users;
      const odpCount = t._count.odps;
      const owner = t.users[0] || null;

      const extra = tenantExtraMap[t.id] || {};
      const effectivePlanCode = String(extra.plan_code || t.planTier || 'STARTER').toUpperCase();
      const matchedPlan = planMap[effectivePlanCode];
      const billingModel = String(
        extra.billing_model ||
          matchedPlan?.billingModel ||
          (effectivePlanCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();
      const isUnlimitedCustomers =
        billingModel === 'PER_SUBSCRIBER' || Boolean(matchedPlan?.isUnlimitedCustomers) || t.maxCustomers <= 0;
      const pricePerSubscriber =
        extra.price_per_subscriber !== null && extra.price_per_subscriber !== undefined
          ? Number(extra.price_per_subscriber)
          : Number(matchedPlan?.pricePerSubscriber || matchedPlan?.price || 0);
      const partnershipBillingDay = Number(extra.partnership_billing_day || 1);

      const estimatedMonthlyBill =
        billingModel === 'PER_SUBSCRIBER'
          ? billableCount * pricePerSubscriber
          : Number(matchedPlan?.price ?? fallbackPrices[effectivePlanCode] ?? 0);

      tenantCountByPlan[effectivePlanCode] = (tenantCountByPlan[effectivePlanCode] || 0) + 1;

      if (t.status === TenantStatus.ACTIVE) {
        activeCountByPlan[effectivePlanCode] = (activeCountByPlan[effectivePlanCode] || 0) + 1;
        estimatedMrr += estimatedMonthlyBill;

        if (effectivePlanCode === 'STARTER') planBreakdown.STARTER += 1;
        else if (effectivePlanCode === 'BUSINESS') planBreakdown.BUSINESS += 1;
        else if (effectivePlanCode === 'PRO') planBreakdown.PRO += 1;
        else if (billingModel === 'PER_SUBSCRIBER' || effectivePlanCode === 'PER_SUBSCRIBER') {
          planBreakdown.PER_SUBSCRIBER += 1;
        }
      }

      return {
        id: t.id,
        name: t.name,
        code: t.code,
        status: t.status,
        planTier: effectivePlanCode as SaasPlanTier,
        billingModel,
        isUnlimitedCustomers,
        pricePerSubscriber,
        partnershipBillingDay,
        estimatedMonthlyBill,
        phone: t.phone,
        email: t.email,
        address: t.address,
        logoUrl: t.logoUrl,
        maxCustomers: t.maxCustomers,
        maxStaff: t.maxStaff,
        activeCustomers: activeCount,
        isolatedCustomers: isolatedCount,
        billableCustomers: billableCount,
        customerUsagePercent:
          isUnlimitedCustomers || t.maxCustomers <= 0 ? 0 : Math.round((activeCount / t.maxCustomers) * 100),
        staffCount,
        odpCount,
        owner: owner
          ? {
              id: owner.id,
              name: owner.fullName,
              email: owner.email,
              phone: owner.phone
            }
          : null,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt
      };
    });

    // Recent Audit Logs
    const recentLogs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        tenant: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, fullName: true, role: true } }
      }
    });

    const planDistribution = livePlans.map((p) => {
      const codeUpper = String(p.code).toUpperCase();
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        price: p.price,
        billingCycle: p.billingCycle,
        billingModel: p.billingModel,
        pricePerSubscriber: p.pricePerSubscriber,
        isUnlimitedCustomers: p.isUnlimitedCustomers,
        maxCustomers: p.maxCustomers,
        maxStaff: p.maxStaff,
        tenantCount: tenantCountByPlan[codeUpper] ?? p.tenantCount ?? 0,
        activeTenantCount: activeCountByPlan[codeUpper] || 0
      };
    });

    return {
      summary: {
        totalTenants,
        activeTenants,
        trialTenants,
        suspendedTenants,
        totalCustomers,
        activeCustomers,
        totalStaff,
        totalOdps,
        estimatedMrr,
        planBreakdown,
        planDistribution
      },
      tenants: formattedTenants,
      recentLogs
    };
  }

  /**
   * Get Tenants with Optional Filters
   */
  async getTenants(filters?: { status?: string; planTier?: string; search?: string }) {
    await this.ensurePlansTable();
    const where: any = {};

    if (filters?.status && filters.status !== 'ALL') {
      where.status = filters.status as TenantStatus;
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } }
      ];
    }

    const tenants = await prisma.tenant.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            customers: { where: { status: CustomerStatus.ACTIVE } },
            users: { where: { isActive: true } },
            odps: true
          }
        },
        users: {
          where: { role: UserRoleType.OWNER },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true
          },
          take: 1
        }
      }
    });

    const livePlans = await this.getPlans();

    const tenantExtraRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT id, plan_code, billing_model, price_per_subscriber, partnership_billing_day FROM tenants;`
    ).catch(() => [] as any[]);

    const isolatedByTenantRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT "tenantId" as tenant_id, COUNT(*)::int as cnt FROM customers WHERE status = 'ISOLATED' GROUP BY "tenantId";`
    ).catch(() => [] as any[]);

    const planMap: Record<string, any> = {};
    for (const p of livePlans) planMap[String(p.code).toUpperCase()] = p;
    const tenantExtraMap: Record<string, any> = {};
    for (const r of tenantExtraRows) tenantExtraMap[String(r.id)] = r;
    const isolatedMap: Record<string, number> = {};
    for (const r of isolatedByTenantRows) isolatedMap[String(r.tenant_id)] = Number(r.cnt) || 0;

    const mapped = tenants.map((t) => {
      const activeCount = t._count.customers;
      const isolatedCount = isolatedMap[t.id] || 0;
      const billableCount = activeCount + isolatedCount;
      const owner = t.users[0] || null;
      const extra = tenantExtraMap[t.id] || {};
      const effectivePlanCode = String(extra.plan_code || t.planTier || 'STARTER').toUpperCase();
      const matchedPlan = planMap[effectivePlanCode];
      const billingModel = String(
        extra.billing_model ||
          matchedPlan?.billingModel ||
          (effectivePlanCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();
      const isUnlimitedCustomers =
        billingModel === 'PER_SUBSCRIBER' || Boolean(matchedPlan?.isUnlimitedCustomers) || t.maxCustomers <= 0;
      const pricePerSubscriber =
        extra.price_per_subscriber !== null && extra.price_per_subscriber !== undefined
          ? Number(extra.price_per_subscriber)
          : Number(matchedPlan?.pricePerSubscriber || matchedPlan?.price || 0);
      const partnershipBillingDay = Number(extra.partnership_billing_day || 1);

      return {
        id: t.id,
        name: t.name,
        code: t.code,
        status: t.status,
        planTier: effectivePlanCode as SaasPlanTier,
        billingModel,
        isUnlimitedCustomers,
        pricePerSubscriber,
        partnershipBillingDay,
        estimatedMonthlyBill:
          billingModel === 'PER_SUBSCRIBER' ? billableCount * pricePerSubscriber : Number(matchedPlan?.price || 0),
        phone: t.phone,
        email: t.email,
        address: t.address,
        logoUrl: t.logoUrl,
        maxCustomers: t.maxCustomers,
        maxStaff: t.maxStaff,
        activeCustomers: activeCount,
        isolatedCustomers: isolatedCount,
        billableCustomers: billableCount,
        customerUsagePercent:
          isUnlimitedCustomers || t.maxCustomers <= 0 ? 0 : Math.round((activeCount / t.maxCustomers) * 100),
        staffCount: t._count.users,
        odpCount: t._count.odps,
        owner: owner
          ? {
              id: owner.id,
              name: owner.fullName,
              email: owner.email,
              phone: owner.phone
            }
          : null,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt
      };
    });

    if (filters?.planTier && filters.planTier !== 'ALL') {
      const targetTier = filters.planTier.toUpperCase();
      return mapped.filter((m) => String(m.planTier).toUpperCase() === targetTier);
    }

    return mapped;
  }

  /**
   * Deep Tenant Detail & Analytics for Super Admin inspection modal
   */
  async getTenantDetail(tenantId: string) {
    await this.ensurePlansTable();

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        users: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            subRole: true,
            isActive: true,
            createdAt: true
          }
        },
        _count: {
          select: {
            regions: true,
            odcs: true,
            odps: true,
            servicePackages: true,
            paymentMethods: true
          }
        }
      }
    });
    if (!tenant) throw httpError('Data tenant ISP tidak ditemukan.', 404);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const currentBillingPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Sequential execution reuses a single pooled connection cleanly without exhausting remote DB connection limits
    const tenantMetaRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT plan_code, billing_model, price_per_subscriber, partnership_billing_day FROM tenants WHERE id = $1 LIMIT 1;`,
      tenantId
    ).catch(() => [] as any[]);

    const customerStatusRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT status::text as status, COUNT(*)::int as cnt FROM customers WHERE "tenantId" = $1 GROUP BY status;`,
      tenantId
    ).catch(() => [] as any[]);

    const customerMutationThisMonthRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT
         COUNT(CASE WHEN "createdAt" >= $2 AND "createdAt" < $3 THEN 1 END)::int as new_cnt,
         COUNT(CASE WHEN status = 'TERMINATED' AND COALESCE(terminated_at, "updatedAt") >= $2 AND COALESCE(terminated_at, "updatedAt") < $3 THEN 1 END)::int as term_cnt
       FROM customers
       WHERE "tenantId" = $1;`,
      tenantId,
      monthStart,
      nextMonthStart
    ).catch(() => [] as any[]);

    const monthlyGrowthRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT
         TO_CHAR(m.month_dt, 'YYYY-MM') as ym,
         COALESCE(n.cnt, 0)::int as new_count,
         COALESCE(t.cnt, 0)::int as terminated_count
       FROM generate_series(
         DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
         DATE_TRUNC('month', CURRENT_DATE),
         INTERVAL '1 month'
       ) AS m(month_dt)
       LEFT JOIN (
         SELECT DATE_TRUNC('month', "createdAt") as m, COUNT(*)::int as cnt
         FROM customers
         WHERE "tenantId" = $1
         GROUP BY 1
       ) n ON n.m = m.month_dt
       LEFT JOIN (
         SELECT DATE_TRUNC('month', COALESCE(terminated_at, "updatedAt")) as m, COUNT(*)::int as cnt
         FROM customers
         WHERE "tenantId" = $1 AND status = 'TERMINATED'
         GROUP BY 1
       ) t ON t.m = m.month_dt
       ORDER BY m.month_dt ASC;`,
      tenantId
    ).catch(() => [] as any[]);

    const portStatsRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(p.id)::int as total_ports,
              COUNT(CASE WHEN p."isUsed" = true THEN 1 END)::int as used_ports
       FROM odp_ports p
       JOIN odps o ON o.id = p."odpId"
       WHERE o."tenantId" = $1;`,
      tenantId
    ).catch(() => [] as any[]);

    const packageStatsRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT sp.id, sp.name, sp."speedMbps" as speed_mbps, sp."monthlyFee" as monthly_fee, sp."isActive" as is_active,
              COUNT(cs.id)::int as subscriber_count
       FROM service_packages sp
       LEFT JOIN customer_services cs ON cs."packageId" = sp.id AND cs.status IN ('ACTIVE', 'ISOLATED')
       WHERE sp."tenantId" = $1
       GROUP BY sp.id, sp.name, sp."speedMbps", sp."monthlyFee", sp."isActive"
       ORDER BY subscriber_count DESC, sp."monthlyFee" ASC;`,
      tenantId
    ).catch(() => [] as any[]);

    const invoiceSummaryRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT
         COALESCE(SUM("totalAmount"), 0)::double precision as billed_total,
         COALESCE(SUM("paidAmount"), 0)::double precision as collected_total,
         COALESCE(SUM(CASE WHEN status IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE') THEN "remainingAmount" ELSE 0 END), 0)::double precision as outstanding_total,
         COUNT(*)::int as invoice_count,
         COUNT(CASE WHEN status = 'PAID' THEN 1 END)::int as paid_count,
         COUNT(CASE WHEN status IN ('ISSUED', 'OVERDUE') THEN 1 END)::int as unpaid_count
       FROM invoices
       WHERE "tenantId" = $1 AND "billingPeriod" = $2;`,
      tenantId,
      currentBillingPeriod
    ).catch(() => [] as any[]);

    const tenantRevenueMrrRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COALESCE(SUM(sp."monthlyFee"), 0)::double precision as subscriber_mrr
       FROM customer_services cs
       JOIN service_packages sp ON sp.id = cs."packageId"
       WHERE cs."tenantId" = $1 AND cs.status IN ('ACTIVE', 'ISOLATED');`,
      tenantId
    ).catch(() => [] as any[]);

    const saasInvoiceRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT id, invoice_number, plan_code, plan_name, amount, period, issue_date, due_date, status, billing_breakdown, paid_at
       FROM saas_invoices
       WHERE tenant_id = $1
       ORDER BY created_at DESC
       LIMIT 6;`,
      tenantId
    ).catch(() => [] as any[]);

    const openTicketsRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*)::int as cnt FROM support_tickets WHERE tenant_id = $1 AND status IN ('OPEN', 'IN_PROGRESS');`,
      tenantId
    ).catch(() => [] as any[]);

    const recentAuditRows = await prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        user: { select: { id: true, fullName: true, role: true } }
      }
    });

    const livePlans = await this.getPlans();

    const newCustomersThisMonth = Number(customerMutationThisMonthRows?.[0]?.new_cnt || 0);
    const terminatedThisMonth = Number(customerMutationThisMonthRows?.[0]?.term_cnt || 0);

    const extra = tenantMetaRows?.[0] || {};
    const effectivePlanCode = String(extra.plan_code || tenant.planTier || 'STARTER').toUpperCase();
    const matchedPlan = livePlans.find((p) => String(p.code).toUpperCase() === effectivePlanCode);
    const billingModel = String(
      extra.billing_model ||
        matchedPlan?.billingModel ||
        (effectivePlanCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
    ).toUpperCase();
    const isUnlimitedCustomers =
      billingModel === 'PER_SUBSCRIBER' || Boolean(matchedPlan?.isUnlimitedCustomers) || tenant.maxCustomers <= 0;
    const pricePerSubscriber =
      extra.price_per_subscriber !== null && extra.price_per_subscriber !== undefined
        ? Number(extra.price_per_subscriber)
        : Number(matchedPlan?.pricePerSubscriber || matchedPlan?.price || 0);
    const partnershipBillingDay = Number(extra.partnership_billing_day || 1);

    const statusCounts: Record<string, number> = {};
    let totalCustomers = 0;
    for (const r of customerStatusRows) {
      const cnt = Number(r.cnt) || 0;
      statusCounts[String(r.status)] = cnt;
      totalCustomers += cnt;
    }

    const activeCustomers = statusCounts.ACTIVE || 0;
    const isolatedCustomers = statusCounts.ISOLATED || 0;
    const terminatedCustomers = statusCounts.TERMINATED || 0;
    const pipelineCustomers =
      (statusCounts.PROSPECT || 0) +
      (statusCounts.SURVEY_PENDING || 0) +
      (statusCounts.SCHEDULED || 0) +
      (statusCounts.WAITING_CONFIRMATION || 0);
    const billableCustomers = activeCustomers + isolatedCustomers;
    const isolatedRatePercent = billableCustomers > 0 ? Math.round((isolatedCustomers / billableCustomers) * 100) : 0;

    const totalPorts = Number(portStatsRows?.[0]?.total_ports || 0);
    const usedPorts = Number(portStatsRows?.[0]?.used_ports || 0);
    const portUtilizationPercent = totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 100) : 0;

    const inv = invoiceSummaryRows?.[0] || {};
    const billedThisMonth = Number(inv.billed_total || 0);
    const collectedThisMonth = Number(inv.collected_total || 0);
    const outstandingThisMonth = Number(inv.outstanding_total || 0);
    const collectionRatePercent =
      billedThisMonth > 0 ? Math.round((collectedThisMonth / billedThisMonth) * 100) : 0;

    const estimatedIspMrr = Number(tenantRevenueMrrRows?.[0]?.subscriber_mrr || 0);
    const arpu = billableCustomers > 0 ? Math.round(estimatedIspMrr / billableCustomers) : 0;
    const estimatedSaasBill =
      billingModel === 'PER_SUBSCRIBER'
        ? billableCustomers * pricePerSubscriber
        : Number(matchedPlan?.price || 0);

    const ownerUser = tenant.users.find((u) => u.role === UserRoleType.OWNER) || null;
    const staffMembers = tenant.users.filter((u) => u.role !== UserRoleType.OWNER);
    const lastLoginAudit =
      recentAuditRows.find(
        (l) =>
          l.action === AuditAction.LOGIN &&
          !(l.details && l.details.includes('"status":"FAILED"'))
      ) || null;

    return {
      profile: {
        id: tenant.id,
        name: tenant.name,
        code: tenant.code,
        status: tenant.status,
        planTier: effectivePlanCode,
        planName: matchedPlan?.name || effectivePlanCode,
        billingModel,
        isUnlimitedCustomers,
        pricePerSubscriber,
        partnershipBillingDay,
        estimatedSaasBill,
        phone: tenant.phone,
        email: tenant.email,
        address: tenant.address,
        maxCustomers: tenant.maxCustomers,
        maxStaff: tenant.maxStaff,
        createdAt: tenant.createdAt,
        updatedAt: tenant.updatedAt,
        lastLoginAt: lastLoginAudit?.createdAt || null,
        owner: ownerUser
          ? {
              id: ownerUser.id,
              name: ownerUser.fullName,
              email: ownerUser.email,
              phone: ownerUser.phone
            }
          : null
      },
      customerAnalytics: {
        totalCustomers,
        activeCustomers,
        isolatedCustomers,
        terminatedCustomers,
        pipelineCustomers,
        billableCustomers,
        newThisMonth: newCustomersThisMonth,
        terminatedThisMonth,
        netGrowthThisMonth: newCustomersThisMonth - terminatedThisMonth,
        isolatedRatePercent,
        monthlyTrend: monthlyGrowthRows.map((m) => ({
          period: m.ym,
          newCount: Number(m.new_count) || 0,
          terminatedCount: Number(m.terminated_count) || 0
        }))
      },
      financialAnalytics: {
        currentBillingPeriod,
        estimatedIspMrr,
        arpu,
        billedThisMonth,
        collectedThisMonth,
        outstandingThisMonth,
        collectionRatePercent,
        invoiceCount: Number(inv.invoice_count || 0),
        paidInvoiceCount: Number(inv.paid_count || 0),
        unpaidInvoiceCount: Number(inv.unpaid_count || 0)
      },
      infrastructure: {
        regionsCount: tenant._count.regions,
        odcsCount: tenant._count.odcs,
        odpsCount: tenant._count.odps,
        totalPorts,
        usedPorts,
        portUtilizationPercent,
        packagesCount: tenant._count.servicePackages,
        paymentMethodsCount: tenant._count.paymentMethods,
        openSupportTickets: Number(openTicketsRows?.[0]?.cnt || 0)
      },
      packages: packageStatsRows.map((p) => ({
        id: p.id,
        name: p.name,
        speedMbps: Number(p.speed_mbps) || 0,
        monthlyFee: Number(p.monthly_fee) || 0,
        isActive: Boolean(p.is_active),
        subscriberCount: Number(p.subscriber_count) || 0
      })),
      staff: {
        activeCount: tenant.users.filter((u) => u.isActive).length,
        maxStaff: tenant.maxStaff,
        members: staffMembers.map((s) => ({
          id: s.id,
          fullName: s.fullName,
          email: s.email,
          phone: s.phone,
          role: s.role,
          subRole: s.subRole,
          isActive: s.isActive
        }))
      },
      saasInvoices: saasInvoiceRows.map((s) => ({
        id: s.id,
        invoiceNumber: s.invoice_number,
        planCode: s.plan_code,
        planName: s.plan_name,
        amount: Number(s.amount) || 0,
        period: s.period,
        dueDate: s.due_date,
        status: s.status,
        billingBreakdown: s.billing_breakdown || null,
        paidAt: s.paid_at
      })),
      recentActivities: recentAuditRows.map((l) => ({
        id: l.id,
        action: l.action,
        entity: l.entity,
        details: l.details,
        actorName: l.user?.fullName || 'Sistem',
        actorRole: l.user?.role || '-',
        createdAt: l.createdAt
      }))
    };
  }

  /**
   * Provision New Tenant by Super Admin
   */
  async createTenant(input: {
    name: string;
    code: string;
    planTier: string;
    status?: TenantStatus;
    maxCustomers?: number;
    maxStaff?: number;
    billingModel?: string;
    pricePerSubscriber?: number;
    partnershipBillingDay?: number;
    ownerName: string;
    email: string;
    phone: string;
    password?: string;
    address?: string;
    superAdminUserId?: string;
  }) {
    await this.ensurePlansTable();
    const cleanCode = input.code.toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
    const cleanEmail = input.email.toLowerCase().trim();

    const existingTenant = await prisma.tenant.findUnique({
      where: { code: cleanCode }
    });
    if (existingTenant) {
      throw httpError(`Kode ISP '${cleanCode}' sudah digunakan.`, 409);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail }
    });
    if (existingUser) {
      throw httpError(`Email '${cleanEmail}' sudah terdaftar dalam sistem.`, 409);
    }

    const requestedCode = String(input.planTier || 'STARTER').toUpperCase();
    let defaultMaxCustomers = 100;
    let defaultMaxStaff = 2;
    let planBillingModel = String(input.billingModel || (requestedCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase();
    let planRate = 0;

    if (requestedCode === 'BUSINESS') {
      defaultMaxCustomers = 500;
      defaultMaxStaff = 10;
    } else if (requestedCode === 'PRO') {
      defaultMaxCustomers = 2000;
      defaultMaxStaff = 30;
    } else if (requestedCode === 'PER_SUBSCRIBER') {
      defaultMaxCustomers = 0;
      defaultMaxStaff = 3;
      planRate = 2000;
    }

    try {
      const matchedPlanRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT max_customers, max_staff, billing_model, price_per_subscriber, price, is_unlimited_customers
         FROM saas_plans WHERE UPPER(code) = UPPER($1) LIMIT 1;`,
        requestedCode
      );
      if (matchedPlanRows && matchedPlanRows[0]) {
        const mp = matchedPlanRows[0];
        planBillingModel = String(input.billingModel || mp.billing_model || planBillingModel).toUpperCase();
        defaultMaxCustomers =
          planBillingModel === 'PER_SUBSCRIBER' || mp.is_unlimited_customers
            ? 0
            : Number(mp.max_customers) || defaultMaxCustomers;
        defaultMaxStaff = Number(mp.max_staff) || (planBillingModel === 'PER_SUBSCRIBER' ? 3 : defaultMaxStaff);
        planRate = Number(mp.price_per_subscriber || mp.price || planRate);
      }
    } catch {
      // Fallback to tier defaults if query fails
    }

    const finalMaxCustomers =
      planBillingModel === 'PER_SUBSCRIBER'
        ? 0
        : input.maxCustomers !== undefined
        ? Number(input.maxCustomers)
        : defaultMaxCustomers;
    const finalMaxStaff = input.maxStaff ? Number(input.maxStaff) : defaultMaxStaff;
    const finalPricePerSub =
      planBillingModel === 'PER_SUBSCRIBER'
        ? input.pricePerSubscriber !== undefined && input.pricePerSubscriber !== null
          ? Number(input.pricePerSubscriber)
          : planRate || 2000
        : null;
    if (planBillingModel === 'PER_SUBSCRIBER' && (finalPricePerSub === null || finalPricePerSub < 1500)) {
      throw httpError('Biaya per pelanggan minimal Rp 1.500', 400);
    }
    const finalBillingDay = Math.min(28, Math.max(1, Number(input.partnershipBillingDay) || 1));
    const prismaPlanTier = this.resolvePrismaPlanTier(requestedCode, planBillingModel);
    const initialPassword = input.password || 'password123';
    const passwordHash = await bcrypt.hash(initialPassword, 10);

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: input.name.trim(),
          code: cleanCode,
          status: input.status || TenantStatus.ACTIVE,
          planTier: prismaPlanTier as any,
          email: cleanEmail,
          phone: input.phone.trim(),
          address: input.address?.trim() || null,
          maxCustomers: finalMaxCustomers,
          maxStaff: finalMaxStaff
        }
      });

      await tx.$executeRawUnsafe(
        `UPDATE tenants SET
           plan_code = $1,
           billing_model = $2,
           price_per_subscriber = $3,
           partnership_billing_day = $4
         WHERE id = $5;`,
        requestedCode,
        planBillingModel,
        finalPricePerSub,
        finalBillingDay,
        tenant.id
      );

      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: cleanEmail,
          passwordHash,
          fullName: input.ownerName.trim(),
          phone: input.phone.trim(),
          role: UserRoleType.OWNER
        }
      });

      // Default Billing Cycle Config
      await tx.billingCycleConfig.create({
        data: {
          tenantId: tenant.id,
          regionId: null,
          mode: BillingCycleMode.FIXED_DATE,
          issueDay: 1,
          dueDaysOffset: 10,
          gracePeriodDays: 3,
          enableProrate: false,
          penaltyAmount: 10000
        }
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          userId: input.superAdminUserId || null,
          action: AuditAction.CREATE,
          entity: 'TENANT',
          entityId: tenant.id,
          details: JSON.stringify({
            tenantName: tenant.name,
            code: tenant.code,
            planTier: tenant.planTier,
            owner: owner.fullName,
            createdBy: 'SUPER_ADMIN'
          })
        }
      });

      return { tenant, owner };
    });

    return result;
  }

  /**
   * Update Tenant Details & Quotas
   */
  async updateTenant(
    tenantId: string,
    input: {
      name?: string;
      planTier?: string;
      status?: TenantStatus;
      maxCustomers?: number;
      maxStaff?: number;
      billingModel?: string;
      pricePerSubscriber?: number | null;
      partnershipBillingDay?: number;
      phone?: string;
      email?: string;
      address?: string;
      ownerName?: string;
      ownerPhone?: string;
      resetPassword?: string;
      superAdminUserId?: string;
    }
  ) {
    await this.ensurePlansTable();
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });
    if (!tenant) {
      const err: any = new Error('Data tenant ISP tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    // Validate all inputs BEFORE making any DB mutations
    if (input.resetPassword !== undefined && input.resetPassword.trim().length > 0 && input.resetPassword.trim().length < 6) {
      const err: any = new Error('Password reset minimal 6 karakter');
      err.statusCode = 400;
      throw err;
    }

    let resolvedBillingModel = input.billingModel;
    let resolvedPrismaTier: SaasPlanTier | undefined;
    let resolvedMaxCustomers = input.maxCustomers !== undefined ? Number(input.maxCustomers) : undefined;
    let resolvedMaxStaff = input.maxStaff !== undefined ? Number(input.maxStaff) : undefined;

    if (input.planTier) {
      const reqCode = String(input.planTier).toUpperCase();
      const matchedPlanRows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT billing_model, max_staff, max_customers, is_unlimited_customers FROM saas_plans WHERE UPPER(code) = UPPER($1) LIMIT 1;`,
        reqCode
      ).catch(() => [] as any[]);
      const mp = matchedPlanRows?.[0];
      resolvedBillingModel = String(
        input.billingModel || mp?.billing_model || (reqCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();
      resolvedPrismaTier = this.resolvePrismaPlanTier(reqCode, resolvedBillingModel);
      if (resolvedBillingModel === 'PER_SUBSCRIBER' || mp?.is_unlimited_customers) {
        resolvedMaxCustomers = 0;
        if (resolvedMaxStaff === undefined) {
          resolvedMaxStaff = Number(mp?.max_staff || 3);
        }
      } else if (
        resolvedMaxCustomers === undefined &&
        (tenant.maxCustomers ?? 0) <= 0
      ) {
        // Switching away from PER_SUBSCRIBER / unlimited without specifying maxCustomers: restore plan limit
        resolvedMaxCustomers = Number(mp?.max_customers || 100);
      }
    }

    if (
      resolvedBillingModel === 'PER_SUBSCRIBER' &&
      input.pricePerSubscriber !== undefined &&
      input.pricePerSubscriber !== null &&
      Number(input.pricePerSubscriber) < 1500
    ) {
      const err: any = new Error('Biaya per pelanggan minimal Rp 1.500');
      err.statusCode = 400;
      throw err;
    }

    const resetPasswordHash =
      input.resetPassword && input.resetPassword.trim().length >= 6
        ? await bcrypt.hash(input.resetPassword.trim(), 10)
        : undefined;

    return prisma.$transaction(async (tx) => {
      const ownerUser = await tx.user.findFirst({
        where: { tenantId, role: UserRoleType.OWNER }
      });

      if (ownerUser) {
        const ownerUpdate: any = {};
        if (input.ownerName) ownerUpdate.fullName = input.ownerName.trim();
        if (input.ownerPhone !== undefined) ownerUpdate.phone = input.ownerPhone ? input.ownerPhone.trim() : null;
        if (resetPasswordHash) {
          ownerUpdate.passwordHash = resetPasswordHash;
        }

        if (Object.keys(ownerUpdate).length > 0) {
          await tx.user.update({
            where: { id: ownerUser.id },
            data: ownerUpdate
          });
        }
      }

      const updatedTenant = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(resolvedPrismaTier ? { planTier: resolvedPrismaTier as any } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(resolvedMaxCustomers !== undefined ? { maxCustomers: resolvedMaxCustomers } : {}),
          ...(resolvedMaxStaff !== undefined ? { maxStaff: resolvedMaxStaff } : {}),
          ...(input.phone ? { phone: input.phone.trim() } : {}),
          ...(input.email ? { email: input.email.trim().toLowerCase() } : {}),
          ...(input.address !== undefined ? { address: input.address } : {})
        }
      });

      if (
        input.planTier !== undefined ||
        resolvedBillingModel !== undefined ||
        input.pricePerSubscriber !== undefined ||
        input.partnershipBillingDay !== undefined
      ) {
        const billingDayVal =
          input.partnershipBillingDay !== undefined
            ? Math.min(28, Math.max(1, Number(input.partnershipBillingDay) || 1))
            : null;
        await tx.$executeRawUnsafe(
          `UPDATE tenants SET
             plan_code = COALESCE($1, plan_code),
             billing_model = COALESCE($2, billing_model),
             price_per_subscriber = CASE WHEN $3::boolean THEN $4::double precision ELSE price_per_subscriber END,
             partnership_billing_day = COALESCE($5, partnership_billing_day)
           WHERE id = $6;`,
          input.planTier ? String(input.planTier).toUpperCase() : null,
          resolvedBillingModel ? String(resolvedBillingModel).toUpperCase() : null,
          input.pricePerSubscriber !== undefined,
          input.pricePerSubscriber !== null && input.pricePerSubscriber !== undefined ? Number(input.pricePerSubscriber) : null,
          billingDayVal,
          tenantId
        );
      }

      // Audit Log
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: input.superAdminUserId || null,
          action: AuditAction.UPDATE,
          entity: 'TENANT',
          entityId: tenantId,
          details: JSON.stringify({
            updatedFields: Object.keys(input).filter((k) => k !== 'resetPassword'),
            passwordReset: Boolean(resetPasswordHash),
            status: updatedTenant.status,
            planTier: updatedTenant.planTier,
            maxCustomers: updatedTenant.maxCustomers,
            maxStaff: updatedTenant.maxStaff
          })
        }
      });

      return updatedTenant;
    });
  }

  /**
   * Update Tenant Status (Activate, Trial, Suspend)
   */
  async updateTenantStatus(
    tenantId: string,
    status: TenantStatus,
    reason?: string,
    superAdminUserId?: string
  ) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });
    if (!tenant) throw httpError('Data tenant ISP tidak ditemukan.', 404);

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: { status }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: superAdminUserId || null,
        action: AuditAction.STATUS_CHANGE,
        entity: 'TENANT',
        entityId: tenantId,
        details: JSON.stringify({
          previousStatus: tenant.status,
          newStatus: status,
          reason: reason || 'Diubah oleh Super Admin'
        })
      }
    });

    return updated;
  }

  /**
   * Impersonate Tenant (Generate Token for Technical Support)
   */
  async impersonateTenant(tenantId: string, superAdminUserId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });
    if (!tenant) throw httpError('Tenant ISP tidak ditemukan.', 404);

    const owner = await prisma.user.findFirst({
      where: { tenantId, role: UserRoleType.OWNER }
    });
    if (!owner) throw httpError('Akun pemilik (owner) untuk tenant ini tidak ditemukan.', 404);

    // Create 3-hour Impersonation Token
    const token = jwt.sign(
      {
        userId: owner.id,
        tenantId: tenant.id,
        role: UserRoleType.OWNER,
        subRole: null,
        email: owner.email,
        isImpersonated: true,
        impersonatedBy: superAdminUserId,
        tokenType: 'staff'
      },
      config.jwt.accessSecret,
      { expiresIn: '3h' }
    );

    // Record Audit Log
    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        userId: superAdminUserId,
        action: AuditAction.IMPERSONATE,
        entity: 'TENANT',
        entityId: tenant.id,
        details: JSON.stringify({
          superAdminId: superAdminUserId,
          targetTenant: tenant.name,
          targetCode: tenant.code,
          timestamp: new Date().toISOString()
        })
      }
    });

    return {
      token,
      user: {
        id: owner.id,
        email: owner.email,
        fullName: owner.fullName,
        role: UserRoleType.OWNER,
        subRole: null,
        isImpersonated: true,
        tenant: {
          id: tenant.id,
          name: tenant.name,
          code: tenant.code,
          planTier: tenant.planTier,
          status: tenant.status,
          logoUrl: tenant.logoUrl
        }
      }
    };
  }

  /**
   * Get Platform Audit Logs with filtering (tenant, action, role, date range, search)
   */
  async getAuditLogs(filters?: {
    limit?: number;
    tenantId?: string;
    action?: string;
    role?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }) {
    const limit = Math.min(Math.max(Number(filters?.limit || 100), 10), 300);
    const andConditions: any[] = [];

    if (filters?.tenantId && filters.tenantId !== 'ALL') {
      if (filters.tenantId === 'GLOBAL') {
        andConditions.push({ tenantId: null });
      } else {
        andConditions.push({ tenantId: filters.tenantId });
      }
    }

    if (filters?.action && filters.action !== 'ALL') {
      andConditions.push({ action: filters.action });
    }

    if (filters?.role && filters.role !== 'ALL') {
      if (filters.role === 'CUSTOMER') {
        andConditions.push({
          OR: [
            { entity: 'CUSTOMER_SESSION' },
            { details: { contains: '"role":"CUSTOMER"' } }
          ]
        });
      } else if (filters.role === 'BILLING_ADMIN' || filters.role === 'TECHNICIAN') {
        andConditions.push({ user: { subRole: filters.role } });
      } else if (filters.role === 'OWNER' || filters.role === 'SUPER_ADMIN') {
        andConditions.push({ user: { role: filters.role } });
      }
    }

    if (filters?.startDate) {
      const start = new Date(`${filters.startDate}T00:00:00.000Z`);
      if (!isNaN(start.getTime())) {
        const wibStart = new Date(start.getTime() - 7 * 60 * 60 * 1000);
        andConditions.push({ createdAt: { gte: wibStart } });
      }
    }

    if (filters?.endDate) {
      const end = new Date(`${filters.endDate}T23:59:59.999Z`);
      if (!isNaN(end.getTime())) {
        const wibEnd = new Date(end.getTime() - 7 * 60 * 60 * 1000);
        andConditions.push({ createdAt: { lte: wibEnd } });
      }
    }

    if (filters?.search && filters.search.trim()) {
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

    return prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        tenant: {
          select: { id: true, name: true, code: true }
        },
        user: {
          select: { id: true, fullName: true, email: true, role: true, subRole: true }
        }
      }
    });
  }

  /**
   * Delete Tenant ISP and all its associated data (Super Admin Only)
   */
  async deleteTenant(tenantId: string, superAdminUserId?: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });
    if (!tenant) {
      const err: any = new Error('Tenant tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    const deleted = await prisma.$transaction(async (tx) => {
      // 1. Audit logs
      await tx.auditLog.deleteMany({ where: { tenantId } });
      // 2. Payments & Invoices
      await tx.payment.deleteMany({ where: { tenantId } });
      await tx.invoiceItem.deleteMany({ where: { invoice: { tenantId } } });
      await tx.invoice.deleteMany({ where: { tenantId } });
      await tx.billingCycleConfig.deleteMany({ where: { tenantId } });
      // 3. Customer services & customers
      await tx.device.deleteMany({ where: { customer: { tenantId } } });
      await tx.consentRecord.deleteMany({ where: { customer: { tenantId } } });
      await tx.customerService.deleteMany({ where: { customer: { tenantId } } });
      await tx.customer.deleteMany({ where: { tenantId } });
      // 4. Network ports, ODPs, ODCs, Regions
      await tx.odpPort.deleteMany({ where: { odp: { tenantId } } });
      await tx.odp.deleteMany({ where: { tenantId } });
      await tx.odc.deleteMany({ where: { tenantId } });
      await tx.region.deleteMany({ where: { tenantId } });
      // 5. Packages & Payment methods
      await tx.servicePackage.deleteMany({ where: { tenantId } });
      await tx.paymentMethod.deleteMany({ where: { tenantId } });
      // 6. Users & Tenant
      await tx.user.deleteMany({ where: { tenantId } });
      return tx.tenant.delete({ where: { id: tenantId } });
    });

    // Record global Super Admin audit entry after deletion so deletion trail is preserved
    await prisma.auditLog.create({
      data: {
        tenantId: null,
        userId: superAdminUserId || null,
        action: AuditAction.DELETE,
        entity: 'TENANT',
        entityId: tenantId,
        details: JSON.stringify({
          name: tenant.name,
          code: tenant.code,
          email: tenant.email
        })
      }
    });

    return deleted;
  }

  /**
   * Ensure saas_plans, saas_payment_methods, and saas_invoices tables exist and have default records
   */
  private async ensurePlansTable() {
    if (this.hasEnsuredPlansTable) return;
    try {
      // 1. saas_plans
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS saas_plans (
          id VARCHAR(36) PRIMARY KEY,
          code VARCHAR(50) UNIQUE NOT NULL,
          name VARCHAR(100) NOT NULL,
          price DOUBLE PRECISION NOT NULL,
          billing_cycle VARCHAR(50) DEFAULT 'MONTHLY',
          max_customers INTEGER NOT NULL,
          max_staff INTEGER NOT NULL,
          max_routers INTEGER DEFAULT 1,
          description TEXT,
          features JSONB DEFAULT '[]'::jsonb,
          is_popular BOOLEAN DEFAULT false,
          badge_text VARCHAR(50),
          sort_order INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. saas_payment_methods
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS saas_payment_methods (
          id VARCHAR(36) PRIMARY KEY,
          code VARCHAR(50) UNIQUE NOT NULL,
          name VARCHAR(100) NOT NULL,
          type VARCHAR(50) DEFAULT 'BANK_TRANSFER',
          account_number VARCHAR(100) NOT NULL,
          account_name VARCHAR(100) NOT NULL,
          qr_image_url TEXT,
          instructions TEXT,
          is_active BOOLEAN DEFAULT true,
          sort_order INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS qris_image_url TEXT;`).catch(() => {});
      await prisma.$executeRawUnsafe(`ALTER TABLE saas_payment_methods ALTER COLUMN qr_image_url TYPE TEXT;`).catch(() => {});

      // 3. saas_invoices
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS saas_invoices (
          id VARCHAR(36) PRIMARY KEY,
          invoice_number VARCHAR(50) UNIQUE NOT NULL,
          tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          plan_code VARCHAR(50) NOT NULL,
          plan_name VARCHAR(100) NOT NULL,
          amount DOUBLE PRECISION NOT NULL,
          period VARCHAR(50) NOT NULL,
          issue_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          due_date TIMESTAMP WITH TIME ZONE NOT NULL,
          status VARCHAR(50) DEFAULT 'UNPAID',
          payment_method_id VARCHAR(36) REFERENCES saas_payment_methods(id) ON DELETE SET NULL,
          payment_proof_url TEXT,
          payment_notes TEXT,
          paid_at TIMESTAMP WITH TIME ZONE,
          confirmed_by_user_id VARCHAR(36),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_saas_invoices_tenant_id ON saas_invoices(tenant_id);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_saas_invoices_status ON saas_invoices(status);`);
      await this.ensurePartnershipColumns();

      // 4. platform_broadcasts (Super Admin -> Tenant ISPs)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_broadcasts (
          id VARCHAR(36) PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          content TEXT NOT NULL,
          category VARCHAR(50) DEFAULT 'INFO',
          priority VARCHAR(50) DEFAULT 'NORMAL',
          target_type VARCHAR(50) DEFAULT 'ALL_ISPS',
          target_plan_tier VARCHAR(50),
          target_tenant_id VARCHAR(36) REFERENCES tenants(id) ON DELETE CASCADE,
          display_mode VARCHAR(50) DEFAULT 'NORMAL',
          status VARCHAR(50) DEFAULT 'PUBLISHED',
          expires_at TIMESTAMP WITH TIME ZONE,
          created_by VARCHAR(36),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_pb_status ON platform_broadcasts(status);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_pb_target_type ON platform_broadcasts(target_type);`);

      // 5. platform_broadcast_reads (Track which ISP/user has read)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_broadcast_reads (
          id VARCHAR(36) PRIMARY KEY,
          broadcast_id VARCHAR(36) NOT NULL REFERENCES platform_broadcasts(id) ON DELETE CASCADE,
          tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          user_id VARCHAR(36),
          read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT uq_pb_reads UNIQUE (broadcast_id, tenant_id, user_id)
        );
      `);

      // 6. tenant_broadcasts (ISP -> Customers)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS tenant_broadcasts (
          id VARCHAR(36) PRIMARY KEY,
          tenant_id VARCHAR(36) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          content TEXT NOT NULL,
          category VARCHAR(50) DEFAULT 'INFO',
          priority VARCHAR(50) DEFAULT 'NORMAL',
          target_type VARCHAR(50) DEFAULT 'ALL_CUSTOMERS',
          target_package_id VARCHAR(36) REFERENCES service_packages(id) ON DELETE SET NULL,
          target_odp_id VARCHAR(36) REFERENCES odps(id) ON DELETE SET NULL,
          status VARCHAR(50) DEFAULT 'PUBLISHED',
          expires_at TIMESTAMP WITH TIME ZONE,
          created_by VARCHAR(36),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_tb_tenant_id ON tenant_broadcasts(tenant_id);`);

      // 7. tenant_broadcast_reads (Track customer reads)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS tenant_broadcast_reads (
          id VARCHAR(36) PRIMARY KEY,
          broadcast_id VARCHAR(36) NOT NULL REFERENCES tenant_broadcasts(id) ON DELETE CASCADE,
          customer_id VARCHAR(36) NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT uq_tb_reads UNIQUE (broadcast_id, customer_id)
        );
      `);

      // Seed platform broadcasts if empty
      const broadcastCountRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM platform_broadcasts;`);
      if ((broadcastCountRes[0]?.count ?? 0) === 0) {
        await prisma.$executeRawUnsafe(`
          INSERT INTO platform_broadcasts (id, title, content, category, priority, target_type, display_mode, status, created_at)
          VALUES
          (
            'pb-welcome-001',
            'Selamat Datang di Platform SaaS NekoBill v2.4',
            'Selamat bergabung di sistem billing ISP FTTH modern. Platform ini dilengkapi manajemen MikroTik API, pemetaan ODP kabel fiber, WhatsApp Gateway, dan billing otomatis prorate.',
            'INFO',
            'NORMAL',
            'ALL_ISPS',
            'NORMAL',
            'PUBLISHED',
            CURRENT_TIMESTAMP
          ),
          (
            'pb-maint-002',
            'Pemberitahuan Pemeliharaan Server Rutin',
            'Akan dilakukan peningkatan kapasitas infrastruktur cloud database dan optimasi bandwidth server pada hari Minggu pukul 01:00 - 02:00 WIB. Layanan operasional tetap berjalan normal.',
            'MAINTENANCE',
            'HIGH',
            'ALL_ISPS',
            'BANNER',
            'PUBLISHED',
            CURRENT_TIMESTAMP
          );
        `);
      }

      // Seed saas_plans if empty
      const countRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_plans;`);
      const count = countRes[0]?.count ?? 0;
      if (count === 0) {
        await prisma.$executeRawUnsafe(`
          INSERT INTO saas_plans (id, code, name, price, billing_cycle, max_customers, max_staff, max_routers, description, features, is_popular, badge_text, sort_order)
          VALUES 
          (
            'plan-starter',
            'STARTER',
            'STARTER',
            150000,
            'MONTHLY',
            100,
            2,
            1,
            'Untuk ISP Rintisan',
            '["Maksimal 100 Pelanggan Aktif", "Maksimal 2 Akun Staf / Kasir", "1 Router MikroTik / OLT", "Portal Pelanggan Web", "Billing Otomatis & Faktur PDF"]'::jsonb,
            false,
            null,
            1
          ),
          (
            'plan-business',
            'BUSINESS',
            'BUSINESS',
            450000,
            'MONTHLY',
            500,
            10,
            5,
            'Untuk ISP Berkembang',
            '["Maksimal 500 Pelanggan Aktif", "Maksimal 10 Akun Staf / Teknisi", "Multi Router MikroTik & Pemetaan ODP", "Notifikasi Reminder WhatsApp Tagihan", "Laporan Keuangan Lengkap & Export PDF"]'::jsonb,
            true,
            'PALING POPULER',
            2
          ),
          (
            'plan-pro',
            'PRO',
            'PRO ENTERPRISE',
            1200000,
            'MONTHLY',
            2000,
            30,
            20,
            'Skala Besar',
            '["Maksimal 2.000 Pelanggan Aktif", "Maksimal 30 Akun Staf & Teknisi", "Unlimited ODP Mapping & Fiber Core Trace", "Payment Gateway Terintegrasi Otomatis", "Prioritas Bantuan Support Teknis 24/7"]'::jsonb,
            false,
            '★ PRO ENTERPRISE',
            3
          )
          ON CONFLICT (code) DO NOTHING;
        `);
      }

      // Seed saas_payment_methods if empty
      const payMethodCountRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_payment_methods;`);
      const payMethodCount = payMethodCountRes[0]?.count ?? 0;
      if (payMethodCount === 0) {
        await prisma.$executeRawUnsafe(`
          INSERT INTO saas_payment_methods (id, code, name, type, account_number, account_name, instructions, is_active, sort_order)
          VALUES
          (
            'spm-bca-official',
            'BCA_PLATFORM',
            'Bank Central Asia (BCA)',
            'BANK_TRANSFER',
            '8830192811',
            'PT NEKO FIBER SOLUSINDO (SAAS)',
            'Transfer ke rekening BCA di atas sesuai nominal tagihan. Cantumkan kode tenant pada berita transfer.',
            true,
            1
          ),
          (
            'spm-mandiri-official',
            'MANDIRI_PLATFORM',
            'Bank Mandiri',
            'BANK_TRANSFER',
            '1370019283741',
            'PT NEKO FIBER SOLUSINDO (SAAS)',
            'Transfer antar-bank atau via Livin by Mandiri sesuai nominal persis faktur lisensi SaaS.',
            true,
            2
          ),
          (
            'spm-qris-official',
            'QRIS_PLATFORM',
            'QRIS Platform NekoBill',
            'QRIS',
            'NekoBill-QRIS-001',
            'NekoBill Official Platform',
            'Scan QRIS menggunakan mobile banking (BCA, Mandiri, BRI, BNI) atau e-wallet (GoPay, OVO, Dana, ShopeePay).',
            true,
            3
          )
          ON CONFLICT (code) DO NOTHING;
        `);
      }

      // Seed initial invoices for active tenants if saas_invoices is empty
      const invCountRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_invoices;`);
      const invCount = invCountRes[0]?.count ?? 0;
      if (invCount === 0) {
        const tenants: any[] = await prisma.$queryRawUnsafe(`SELECT id, name, code, "planTier" FROM tenants WHERE status = 'ACTIVE';`);
        for (let i = 0; i < tenants.length; i++) {
          const t = tenants[i];
          const planCode = String(t.planTier || 'BUSINESS').toUpperCase();
          const amount = planCode === 'PRO' ? 1200000 : planCode === 'STARTER' ? 150000 : 450000;
          const invNum = `INV-SAAS-202611-${String(i + 1).padStart(4, '0')}`;
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 7);

          await prisma.$executeRawUnsafe(
            `INSERT INTO saas_invoices (id, invoice_number, tenant_id, plan_code, plan_name, amount, period, issue_date, due_date, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, 'UNPAID')
             ON CONFLICT (invoice_number) DO NOTHING;`,
            `inv-saas-init-${t.id}`,
            invNum,
            t.id,
            planCode,
            `Paket SaaS ${planCode}`,
            amount,
            'November 2026',
            dueDate
          );
        }
      }
      this.hasEnsuredPlansTable = true;
    } catch (err) {
      console.error('Failed to ensure saas tables:', err);
    }
  }

  /**
   * Get all SaaS Plans with tenant usage count
   */
  async getPlans() {
    await this.ensurePlansTable();
    const plans: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM saas_plans ORDER BY sort_order ASC, created_at ASC;
    `);

    // Tenant count per plan (using COALESCE(plan_code, "planTier"::text) for custom codes too)
    const tenantCountRows: any[] = await prisma.$queryRawUnsafe(`
      SELECT UPPER(COALESCE(plan_code, "planTier"::text)) as code, COUNT(*)::int as cnt
      FROM tenants
      GROUP BY UPPER(COALESCE(plan_code, "planTier"::text));
    `);

    const countMap: Record<string, number> = {};
    for (const tc of tenantCountRows) {
      countMap[String(tc.code).toUpperCase()] = Number(tc.cnt) || 0;
    }

    return plans.map((p) => {
      let features: string[] = [];
      try {
        features = typeof p.features === 'string' ? JSON.parse(p.features) : (p.features || []);
      } catch {
        features = [];
      }

      const codeUpper = String(p.code).toUpperCase();
      const billingModel = String(
        p.billing_model || (codeUpper === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();
      const isUnlimitedCustomers =
        billingModel === 'PER_SUBSCRIBER' || Boolean(p.is_unlimited_customers) || Number(p.max_customers) <= 0;
      const pricePerSubscriber =
        p.price_per_subscriber !== null && p.price_per_subscriber !== undefined && Number(p.price_per_subscriber) > 0
          ? Number(p.price_per_subscriber)
          : billingModel === 'PER_SUBSCRIBER'
          ? Number(p.price) || 2000
          : 0;

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        price: Number(p.price) || 0,
        billingCycle: p.billing_cycle || 'MONTHLY',
        billingModel,
        pricePerSubscriber,
        isUnlimitedCustomers,
        maxCustomers: isUnlimitedCustomers ? 0 : Number(p.max_customers) || 0,
        maxStaff: Number(p.max_staff) || (billingModel === 'PER_SUBSCRIBER' ? 3 : 0),
        maxRouters: Number(p.max_routers) || 1,
        description: p.description || '',
        features: Array.isArray(features) ? features : [],
        isPopular: Boolean(p.is_popular),
        badgeText: p.badge_text || null,
        sortOrder: Number(p.sort_order) || 0,
        qrisImageUrl: p.qris_image_url || null,
        tenantCount: countMap[codeUpper] || 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at
      };
    });
  }

  /**
   * Create a new SaaS Plan
   */
  async createPlan(
    data: {
      code: string;
      name: string;
      price: number;
      billingCycle?: string;
      billingModel?: string;
      pricePerSubscriber?: number;
      isUnlimitedCustomers?: boolean;
      maxCustomers: number;
      maxStaff: number;
      maxRouters?: number;
      description?: string;
      features: string[];
      isPopular?: boolean;
      badgeText?: string;
      sortOrder?: number;
      qrisImageUrl?: string | null;
    },
    superAdminUserId?: string
  ) {
    await this.ensurePlansTable();
    const cleanCode = data.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) throw httpError('Kode paket wajib diisi dan berupa huruf/angka/strip', 400);
    if (!data.name?.trim()) throw httpError('Nama paket wajib diisi', 400);

    const billingModel = String(data.billingModel || (cleanCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase();
    const isPerSub = billingModel === 'PER_SUBSCRIBER';
    const isUnlimitedCustomers = isPerSub || Boolean(data.isUnlimitedCustomers);
    const pricePerSubscriber = isPerSub ? Number(data.pricePerSubscriber ?? data.price ?? 0) : 0;
    const effectivePrice = isPerSub ? pricePerSubscriber : Number(data.price);
    const effectiveMaxCustomers = isUnlimitedCustomers ? 0 : Number(data.maxCustomers);
    const effectiveMaxStaff = Number(data.maxStaff || (isPerSub ? 3 : 0));

    if (isNaN(effectivePrice) || effectivePrice <= 0) {
      throw httpError('Harga paket / tarif per pelanggan harus lebih dari Rp 0 (tidak ada paket gratis)', 400);
    }
    if (isPerSub && pricePerSubscriber < 1500) throw httpError('Tarif biaya per pelanggan minimal Rp 1.500', 400);
    if (!isUnlimitedCustomers && (!effectiveMaxCustomers || effectiveMaxCustomers <= 0)) {
      throw httpError('Batas kuota pelanggan harus lebih dari 0', 400);
    }
    if (!effectiveMaxStaff || effectiveMaxStaff <= 0) throw httpError('Batas kuota staf harus lebih dari 0', 400);

    // Check code existence
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT id FROM saas_plans WHERE UPPER(code) = $1;`,
      cleanCode
    );
    if (existing.length > 0) {
      throw httpError(`Paket dengan kode "${cleanCode}" sudah ada!`, 409);
    }

    const id = `plan-${cleanCode.toLowerCase()}-${Date.now().toString(36)}`;
    const featuresJson = JSON.stringify(Array.isArray(data.features) ? data.features : []);
    const billingCycle = data.billingCycle || 'MONTHLY';
    const isPopular = Boolean(data.isPopular);
    const badgeText = data.badgeText?.trim() || null;
    const sortOrder = Number(data.sortOrder) || 0;
    const maxRouters = Number(data.maxRouters) || 1;
    const qrisImageUrl = data.qrisImageUrl?.trim() || null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO saas_plans (id, code, name, price, billing_cycle, billing_model, price_per_subscriber, is_unlimited_customers, max_customers, max_staff, max_routers, description, features, is_popular, badge_text, sort_order, qris_image_url, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15, $16, $17, CURRENT_TIMESTAMP);`,
      id,
      cleanCode,
      data.name.trim(),
      effectivePrice,
      billingCycle,
      billingModel,
      pricePerSubscriber,
      isUnlimitedCustomers,
      effectiveMaxCustomers,
      effectiveMaxStaff,
      maxRouters,
      data.description?.trim() || null,
      featuresJson,
      isPopular,
      badgeText,
      sortOrder,
      qrisImageUrl
    );

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.CREATE,
        entity: 'SAAS_PLAN',
        entityId: id,
        details: JSON.stringify({
          code: cleanCode,
          name: data.name,
          billingModel,
          price: effectivePrice,
          pricePerSubscriber,
          isUnlimitedCustomers,
          maxCustomers: effectiveMaxCustomers,
          maxStaff: effectiveMaxStaff
        })
      }
    });

    return {
      id,
      ...data,
      code: cleanCode,
      billingModel,
      price: effectivePrice,
      pricePerSubscriber,
      isUnlimitedCustomers,
      maxCustomers: effectiveMaxCustomers,
      maxStaff: effectiveMaxStaff
    };
  }

  /**
   * Update an existing SaaS Plan
   */
  async updatePlan(
    id: string,
    data: {
      name?: string;
      price?: number;
      billingCycle?: string;
      billingModel?: string;
      pricePerSubscriber?: number;
      isUnlimitedCustomers?: boolean;
      maxCustomers?: number;
      maxStaff?: number;
      maxRouters?: number;
      description?: string;
      features?: string[];
      isPopular?: boolean;
      badgeText?: string | null;
      sortOrder?: number;
      qrisImageUrl?: string | null;
    },
    superAdminUserId?: string
  ) {
    await this.ensurePlansTable();
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM saas_plans WHERE id = $1;`,
      id
    );
    if (!existing || existing.length === 0) {
      throw httpError('Paket SaaS tidak ditemukan', 404);
    }

    const current = existing[0];
    const name = data.name !== undefined ? data.name.trim() : current.name;
    const billingModel = String(data.billingModel || current.billing_model || 'FLAT').toUpperCase();
    const isPerSub = billingModel === 'PER_SUBSCRIBER';
    const isUnlimitedCustomers =
      isPerSub ||
      (data.isUnlimitedCustomers !== undefined ? Boolean(data.isUnlimitedCustomers) : Boolean(current.is_unlimited_customers));
    const pricePerSubscriber = isPerSub
      ? Number(data.pricePerSubscriber ?? data.price ?? current.price_per_subscriber ?? current.price ?? 0)
      : 0;
    if (isPerSub && pricePerSubscriber < 1500) {
      throw httpError('Tarif biaya per pelanggan minimal Rp 1.500', 400);
    }
    const price = isPerSub
      ? pricePerSubscriber
      : data.price !== undefined
      ? Number(data.price)
      : Number(current.price);
    if (isNaN(price) || price <= 0) {
      throw httpError('Harga paket / tarif per pelanggan harus lebih dari Rp 0 (tidak ada paket gratis)', 400);
    }
    const billingCycle = data.billingCycle !== undefined ? data.billingCycle : current.billing_cycle;
    const maxCustomers = isUnlimitedCustomers
      ? 0
      : data.maxCustomers !== undefined
      ? Number(data.maxCustomers)
      : Number(current.max_customers);
    const maxStaff = data.maxStaff !== undefined ? Number(data.maxStaff) : Number(current.max_staff);
    const maxRouters = data.maxRouters !== undefined ? Number(data.maxRouters) : Number(current.max_routers);
    const description = data.description !== undefined ? data.description?.trim() || null : current.description;
    const isPopular = data.isPopular !== undefined ? Boolean(data.isPopular) : Boolean(current.is_popular);
    const badgeText = data.badgeText !== undefined ? (data.badgeText?.trim() || null) : current.badge_text;
    const sortOrder = data.sortOrder !== undefined ? Number(data.sortOrder) : Number(current.sort_order);
    const qrisImageUrl = data.qrisImageUrl !== undefined ? (data.qrisImageUrl?.trim() || null) : (current.qris_image_url || null);

    let featuresJson = current.features;
    if (data.features !== undefined) {
      featuresJson = JSON.stringify(Array.isArray(data.features) ? data.features : []);
    } else if (typeof featuresJson !== 'string') {
      featuresJson = JSON.stringify(featuresJson || []);
    }

    await prisma.$executeRawUnsafe(
      `UPDATE saas_plans SET
         name = $1,
         price = $2,
         billing_cycle = $3,
         billing_model = $4,
         price_per_subscriber = $5,
         is_unlimited_customers = $6,
         max_customers = $7,
         max_staff = $8,
         max_routers = $9,
         description = $10,
         features = $11::jsonb,
         is_popular = $12,
         badge_text = $13,
         sort_order = $14,
         qris_image_url = $15,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $16;`,
      name,
      price,
      billingCycle,
      billingModel,
      pricePerSubscriber,
      isUnlimitedCustomers,
      maxCustomers,
      maxStaff,
      maxRouters,
      description,
      featuresJson,
      isPopular,
      badgeText,
      sortOrder,
      qrisImageUrl,
      id
    );

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.UPDATE,
        entity: 'SAAS_PLAN',
        entityId: id,
        details: JSON.stringify({ id, name, billingModel, price, pricePerSubscriber, maxCustomers, maxStaff })
      }
    });

    return { id, code: current.code, name, billingModel, price, pricePerSubscriber, isUnlimitedCustomers, maxCustomers, maxStaff };
  }

  /**
   * Delete a SaaS Plan
   */
  async deletePlan(id: string, superAdminUserId?: string) {
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM saas_plans WHERE id = $1;`,
      id
    );
    if (!existing || existing.length === 0) {
      throw httpError('Paket SaaS tidak ditemukan', 404);
    }

    const plan = existing[0];
    const codeUpper = String(plan.code).toUpperCase();

    // Check if any tenant uses this plan (check plan_code with fallback to planTier)
    const countRes: any[] = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int as count FROM tenants WHERE UPPER(COALESCE(plan_code, "planTier"::text)) = $1;`,
      codeUpper
    );
    const tenantCount = countRes[0]?.count ?? 0;

    if (tenantCount > 0) {
      throw httpError(
        `Paket "${plan.name}" (${plan.code}) tidak dapat dihapus karena masih digunakan oleh ${tenantCount} mitra ISP aktif!`,
        409
      );
    }

    await prisma.$executeRawUnsafe(`DELETE FROM saas_plans WHERE id = $1;`, id);

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.DELETE,
        entity: 'SAAS_PLAN',
        entityId: id,
        details: JSON.stringify({ id, code: plan.code, name: plan.name })
      }
    });

    return { success: true, deletedId: id };
  }

  // =========================================================================
  // SAAS PAYMENT METHODS (Super Admin Official Accounts for ISP Transfers)
  // =========================================================================

  async getSaasPaymentMethods() {
    await this.ensurePlansTable();
    const methods: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM saas_payment_methods ORDER BY sort_order ASC, created_at ASC;
    `);
    return methods.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      type: m.type,
      accountNumber: m.account_number,
      accountName: m.account_name,
      qrImageUrl: m.qr_image_url || null,
      instructions: m.instructions || '',
      isActive: Boolean(m.is_active),
      sortOrder: Number(m.sort_order) || 0,
      createdAt: m.created_at,
      updatedAt: m.updated_at
    }));
  }

  async createSaasPaymentMethod(
    data: {
      code: string;
      name: string;
      type?: string;
      accountNumber: string;
      accountName: string;
      qrImageUrl?: string;
      instructions?: string;
      isActive?: boolean;
      sortOrder?: number;
    },
    superAdminUserId?: string
  ) {
    await this.ensurePlansTable();
    const cleanCode = data.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) throw httpError('Kode rekening wajib diisi (alfanumerik)', 400);
    if (!data.name?.trim()) throw httpError('Nama bank / metode pembayaran wajib diisi', 400);
    const methodType = data.type || 'BANK_TRANSFER';
    const isQris = methodType === 'QRIS' || methodType === 'QRIS_STATIC';
    if (!isQris && !data.accountNumber?.trim()) throw httpError('Nomor rekening / VA wajib diisi', 400);
    if (!data.accountName?.trim()) throw httpError('Nama pemilik rekening (A/N) wajib diisi', 400);
    if (isQris && !data.qrImageUrl?.trim()) {
      throw httpError('Gambar QRIS Statis wajib diunggah sebagai backup metode pembayaran QRIS', 400);
    }
    const accountNum = data.accountNumber?.trim() || cleanCode;

    const id = `spm-${cleanCode.toLowerCase()}-${Date.now().toString(36)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO saas_payment_methods (id, code, name, type, account_number, account_name, qr_image_url, instructions, is_active, sort_order, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP);`,
      id,
      cleanCode,
      data.name.trim(),
      methodType,
      accountNum,
      data.accountName.trim(),
      data.qrImageUrl?.trim() || null,
      data.instructions?.trim() || null,
      data.isActive !== undefined ? Boolean(data.isActive) : true,
      Number(data.sortOrder) || 0
    );

    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.CREATE,
        entity: 'SAAS_PAYMENT_METHOD',
        entityId: id,
        details: JSON.stringify({ code: cleanCode, name: data.name, accountNumber: data.accountNumber })
      }
    });

    return { id, ...data, code: cleanCode };
  }

  async updateSaasPaymentMethod(
    id: string,
    data: {
      name?: string;
      type?: string;
      accountNumber?: string;
      accountName?: string;
      qrImageUrl?: string;
      instructions?: string;
      isActive?: boolean;
      sortOrder?: number;
    },
    superAdminUserId?: string
  ) {
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM saas_payment_methods WHERE id = $1;`,
      id
    );
    if (!existing || existing.length === 0) throw httpError('Metode pembayaran tidak ditemukan', 404);
    const curr = existing[0];
    const nextType = data.type !== undefined ? data.type : curr.type;
    const nextQr = data.qrImageUrl !== undefined ? (data.qrImageUrl?.trim() || null) : curr.qr_image_url;
    if ((nextType === 'QRIS' || nextType === 'QRIS_STATIC') && !nextQr) {
      throw httpError('Gambar QRIS Statis wajib diunggah untuk metode pembayaran QRIS', 400);
    }

    await prisma.$executeRawUnsafe(
      `UPDATE saas_payment_methods SET
         name = $1,
         type = $2,
         account_number = $3,
         account_name = $4,
         qr_image_url = $5,
         instructions = $6,
         is_active = $7,
         sort_order = $8,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $9;`,
      data.name !== undefined ? data.name.trim() : curr.name,
      nextType,
      data.accountNumber !== undefined ? (data.accountNumber.trim() || curr.code) : curr.account_number,
      data.accountName !== undefined ? data.accountName.trim() : curr.account_name,
      nextQr,
      data.instructions !== undefined ? data.instructions : curr.instructions,
      data.isActive !== undefined ? Boolean(data.isActive) : curr.is_active,
      data.sortOrder !== undefined ? Number(data.sortOrder) : curr.sort_order,
      id
    );

    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.UPDATE,
        entity: 'SAAS_PAYMENT_METHOD',
        entityId: id,
        details: JSON.stringify({ id, ...data })
      }
    });

    return { id, ...data };
  }

  async deleteSaasPaymentMethod(id: string, superAdminUserId?: string) {
    await prisma.$executeRawUnsafe(`DELETE FROM saas_payment_methods WHERE id = $1;`, id);
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.DELETE,
        entity: 'SAAS_PAYMENT_METHOD',
        entityId: id,
        details: JSON.stringify({ id })
      }
    });
    return { success: true, deletedId: id };
  }

  // =========================================================================
  // SAAS INVOICES (Platform Invoicing to Tenants & Confirmation)
  // =========================================================================

  async getSaasInvoices(filter?: { status?: string; tenantId?: string; search?: string }) {
    await this.ensurePlansTable();
    let query = `
      SELECT 
        i.*,
        t.name as tenant_name,
        t.code as tenant_code,
        t.phone as tenant_phone,
        t.email as tenant_email,
        pm.name as payment_method_name,
        pm.type as payment_method_type,
        pm.account_number as payment_method_account
      FROM saas_invoices i
      JOIN tenants t ON i.tenant_id = t.id
      LEFT JOIN saas_payment_methods pm ON i.payment_method_id = pm.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filter?.status && filter.status !== 'ALL') {
      params.push(filter.status);
      query += ` AND i.status = $${params.length}`;
    }

    if (filter?.tenantId && filter.tenantId !== 'ALL') {
      params.push(filter.tenantId);
      query += ` AND i.tenant_id = $${params.length}`;
    }

    if (filter?.search) {
      params.push(`%${filter.search.toLowerCase()}%`);
      query += ` AND (LOWER(i.invoice_number) LIKE $${params.length} OR LOWER(t.name) LIKE $${params.length} OR LOWER(t.code) LIKE $${params.length})`;
    }

    query += ` ORDER BY i.created_at DESC;`;

    const invoices: any[] = await prisma.$queryRawUnsafe(query, ...params);
    return invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      tenantId: inv.tenant_id,
      tenantName: inv.tenant_name,
      tenantCode: inv.tenant_code,
      tenantPhone: inv.tenant_phone,
      tenantEmail: inv.tenant_email,
      planCode: inv.plan_code,
      planName: inv.plan_name,
      billingModel: inv.billing_model || 'FLAT',
      billableCustomerCount:
        inv.billable_customer_count !== null && inv.billable_customer_count !== undefined
          ? Number(inv.billable_customer_count)
          : null,
      activeCustomerCount:
        inv.active_customer_count !== null && inv.active_customer_count !== undefined
          ? Number(inv.active_customer_count)
          : null,
      isolatedCustomerCount:
        inv.isolated_customer_count !== null && inv.isolated_customer_count !== undefined
          ? Number(inv.isolated_customer_count)
          : null,
      pricePerSubscriber:
        inv.price_per_subscriber !== null && inv.price_per_subscriber !== undefined
          ? Number(inv.price_per_subscriber)
          : null,
      billingBreakdown: inv.billing_breakdown || null,
      amount: Number(inv.amount) || 0,
      period: inv.period,
      issueDate: inv.issue_date,
      dueDate: inv.due_date,
      status: inv.status,
      paymentMethodId: inv.payment_method_id,
      paymentMethodName: inv.payment_method_name,
      paymentMethodType: inv.payment_method_type,
      paymentMethodAccount: inv.payment_method_account,
      paymentProofUrl: inv.payment_proof_url,
      paymentNotes: inv.payment_notes,
      paidAt: inv.paid_at,
      confirmedByUserId: inv.confirmed_by_user_id,
      createdAt: inv.created_at,
      updatedAt: inv.updated_at
    }));
  }

  async createSaasInvoice(
    data: {
      tenantId: string;
      planCode?: string;
      amount?: number;
      period?: string;
      dueDate?: string;
    },
    superAdminUserId?: string
  ) {
    await this.ensurePlansTable();
    const tenants: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM tenants WHERE id = $1;`, data.tenantId);
    if (!tenants || tenants.length === 0) throw httpError('Mitra ISP tidak ditemukan', 404);
    const tenant = tenants[0];

    const planCode = String(data.planCode || tenant.plan_code || tenant.planTier || 'BUSINESS').toUpperCase();
    const planRes: any[] = await prisma.$queryRawUnsafe(
      `SELECT name, price, billing_model, price_per_subscriber FROM saas_plans WHERE UPPER(code) = $1 LIMIT 1;`,
      planCode
    );
    const planRow = planRes[0];
    const billingModel = String(
      tenant.billing_model ||
        planRow?.billing_model ||
        (planCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
    ).toUpperCase();

    let amount = data.amount !== undefined ? Number(data.amount) : 0;
    let billableCount: number | null = null;
    let activeCount: number | null = null;
    let isolatedCount: number | null = null;
    let pricePerSubscriber: number | null = null;
    let billingBreakdown: string | null = null;

    if (billingModel === 'PER_SUBSCRIBER') {
      const snap = await this.computePerSubscriberBill(tenant.id, null, planCode);
      activeCount = snap.activeCount;
      isolatedCount = snap.isolatedCount;
      billableCount = snap.billableCount;
      pricePerSubscriber = snap.unitPrice;
      billingBreakdown = snap.breakdown;
      if (!amount || amount <= 0) {
        amount = snap.amount;
      }
    } else if (!amount || amount <= 0) {
      amount = planRow?.price
        ? Number(planRow.price)
        : planCode === 'PRO'
        ? 1200000
        : planCode === 'STARTER'
        ? 150000
        : 450000;
    }

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const countRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_invoices;`);
    const seq = (countRes[0]?.count ?? 0) + 1;
    const invoiceNumber = `INV-SAAS-${yyyy}${mm}-${String(seq).padStart(4, '0')}`;

    const id = `inv-saas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const period = data.period || `${now.toLocaleString('id-ID', { month: 'long' })} ${yyyy}`;
    const dueDate = data.dueDate ? new Date(data.dueDate) : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const planLabel = planRow?.name || `Paket Lisensi ${planCode}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO saas_invoices (
         id, invoice_number, tenant_id, plan_code, plan_name, amount, period, issue_date, due_date, status,
         billing_model, billable_customer_count, active_customer_count, isolated_customer_count, price_per_subscriber, billing_breakdown, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, 'UNPAID', $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP);`,
      id,
      invoiceNumber,
      tenant.id,
      planCode,
      planLabel,
      amount,
      period,
      dueDate,
      billingModel,
      billableCount,
      activeCount,
      isolatedCount,
      pricePerSubscriber,
      billingBreakdown
    );

    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.CREATE,
        entity: 'SAAS_INVOICE',
        entityId: id,
        details: JSON.stringify({
          invoiceNumber,
          tenantId: tenant.id,
          tenantName: tenant.name,
          billingModel,
          billableCount,
          pricePerSubscriber,
          amount,
          period
        })
      }
    });

    return {
      id,
      invoiceNumber,
      amount,
      period,
      status: 'UNPAID',
      billingModel,
      billableCustomerCount: billableCount,
      billingBreakdown
    };
  }

  async generateMonthlySaasInvoices(superAdminUserId?: string, onlyDuePartnershipDay?: number) {
    await this.ensurePlansTable();
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const currentPeriod = `${now.toLocaleString('id-ID', { month: 'long' })} ${yyyy}`;

    const tenants: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, name, code, "planTier", plan_code, billing_model, price_per_subscriber, partnership_billing_day
       FROM tenants WHERE status IN ('ACTIVE', 'TRIAL');`
    );

    let createdCount = 0;
    let skippedCount = 0;

    for (const t of tenants) {
      const planCode = String(t.plan_code || t.planTier || 'BUSINESS').toUpperCase();
      const planRes: any[] = await prisma.$queryRawUnsafe(
        `SELECT name, price, billing_model, price_per_subscriber FROM saas_plans WHERE UPPER(code) = $1 LIMIT 1;`,
        planCode
      );
      const planRow = planRes[0];
      const billingModel = String(
        t.billing_model ||
          planRow?.billing_model ||
          (planCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();

      // When triggered by daily scheduler for partnership billing day, only process matching PER_SUBSCRIBER tenants
      if (onlyDuePartnershipDay !== undefined) {
        if (billingModel !== 'PER_SUBSCRIBER') continue;
        const tenantDay = Math.min(28, Math.max(1, Number(t.partnership_billing_day || 1)));
        if (tenantDay !== onlyDuePartnershipDay) continue;
      }

      // Check if invoice for this tenant & period already exists (prevent duplicate in the same month)
      const existing: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM saas_invoices WHERE tenant_id = $1 AND period = $2;`,
        t.id,
        currentPeriod
      );

      if (existing.length > 0) {
        skippedCount++;
        continue;
      }

      let amount = 0;
      let billableCount: number | null = null;
      let activeCount: number | null = null;
      let isolatedCount: number | null = null;
      let pricePerSubscriber: number | null = null;
      let billingBreakdown: string | null = null;

      if (billingModel === 'PER_SUBSCRIBER') {
        const snap = await this.computePerSubscriberBill(
          t.id,
          t.price_per_subscriber !== null && t.price_per_subscriber !== undefined
            ? Number(t.price_per_subscriber)
            : null,
          planCode
        );
        activeCount = snap.activeCount;
        isolatedCount = snap.isolatedCount;
        billableCount = snap.billableCount;
        pricePerSubscriber = snap.unitPrice;
        billingBreakdown = snap.breakdown;
        amount = snap.amount;
      } else {
        amount = planRow?.price
          ? Number(planRow.price)
          : planCode === 'PRO'
          ? 1200000
          : planCode === 'STARTER'
          ? 150000
          : 450000;
      }

      const billingDay = Math.min(28, Math.max(1, Number(t.partnership_billing_day || 10)));
      const dueDate =
        billingModel === 'PER_SUBSCRIBER'
          ? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
          : new Date(now.getFullYear(), now.getMonth(), billingDay);
      if (dueDate < now) dueDate.setDate(now.getDate() + 7);

      const countRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_invoices;`);
      const seq = (countRes[0]?.count ?? 0) + 1;
      const invNum = `INV-SAAS-${yyyy}${mm}-${String(seq).padStart(4, '0')}`;
      const id = `inv-saas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const planLabel = planRow?.name || `Paket Lisensi ${planCode}`;

      await prisma.$executeRawUnsafe(
        `INSERT INTO saas_invoices (
           id, invoice_number, tenant_id, plan_code, plan_name, amount, period, issue_date, due_date, status,
           billing_model, billable_customer_count, active_customer_count, isolated_customer_count, price_per_subscriber, billing_breakdown, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, 'UNPAID', $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP);`,
        id,
        invNum,
        t.id,
        planCode,
        planLabel,
        amount,
        currentPeriod,
        dueDate,
        billingModel,
        billableCount,
        activeCount,
        isolatedCount,
        pricePerSubscriber,
        billingBreakdown
      );
      createdCount++;
    }

    if (createdCount > 0 || onlyDuePartnershipDay === undefined) {
      await prisma.auditLog.create({
        data: {
          userId: superAdminUserId || null,
          action: AuditAction.CREATE,
          entity: onlyDuePartnershipDay !== undefined ? 'SAAS_PARTNERSHIP_AUTO_BILL' : 'SAAS_INVOICE_BATCH',
          details: JSON.stringify({
            period: currentPeriod,
            createdCount,
            skippedCount,
            ...(onlyDuePartnershipDay !== undefined ? { billingDay: onlyDuePartnershipDay } : {})
          })
        }
      });
    }

    return { createdCount, skippedCount, period: currentPeriod };
  }

  /**
   * Automatic daily check for PER_SUBSCRIBER tenants whose partnership billing day matches today.
   */
  async runPartnershipDueBillingCheck() {
    const todayDay = Math.min(28, Math.max(1, new Date().getDate()));
    return this.generateMonthlySaasInvoices(undefined, todayDay);
  }

  /**
   * Monthly Tenant Recap: New Registrations, Terminated (Nonaktif), Active, Isolated, & Estimated Bill
   */
  async getTenantMonthlyRecap(filters?: { month?: number; year?: number; tenantId?: string }) {
    await this.ensurePlansTable();
    const now = new Date();
    const year = Number(filters?.year) || now.getFullYear();
    const month = Number(filters?.month) || now.getMonth() + 1;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 1);

    const tenants = await prisma.$queryRawUnsafe<any[]>(
      `SELECT id, name, code, status, "planTier", plan_code, billing_model, price_per_subscriber, partnership_billing_day, "maxCustomers", "maxStaff"
       FROM tenants
       ${filters?.tenantId && filters.tenantId !== 'ALL' ? 'WHERE id = $1' : ''}
       ORDER BY name ASC;`,
      ...(filters?.tenantId && filters.tenantId !== 'ALL' ? [filters.tenantId] : [])
    );

    const newRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT "tenantId" as tenant_id, COUNT(*)::int as cnt
       FROM customers
       WHERE "createdAt" >= $1 AND "createdAt" < $2
       GROUP BY "tenantId";`,
      startDate,
      endDate
    );

    const terminatedRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT "tenantId" as tenant_id, COUNT(*)::int as cnt
       FROM customers
       WHERE status = 'TERMINATED'
         AND COALESCE(terminated_at, "updatedAt") >= $1
         AND COALESCE(terminated_at, "updatedAt") < $2
       GROUP BY "tenantId";`,
      startDate,
      endDate
    );

    const statusRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT "tenantId" as tenant_id, status::text as status, COUNT(*)::int as cnt
       FROM customers
       GROUP BY "tenantId", status;`
    );

    const livePlans = await this.getPlans();

    const planMap: Record<string, any> = {};
    for (const p of livePlans) planMap[String(p.code).toUpperCase()] = p;

    const newMap: Record<string, number> = {};
    for (const r of newRows) newMap[String(r.tenant_id)] = Number(r.cnt) || 0;

    const termMap: Record<string, number> = {};
    for (const r of terminatedRows) termMap[String(r.tenant_id)] = Number(r.cnt) || 0;

    const statusMap: Record<string, Record<string, number>> = {};
    for (const r of statusRows) {
      const tid = String(r.tenant_id);
      if (!statusMap[tid]) statusMap[tid] = {};
      statusMap[tid][String(r.status)] = Number(r.cnt) || 0;
    }

    const rows = tenants.map((t) => {
      const st = statusMap[String(t.id)] || {};
      const activeCount = st.ACTIVE || 0;
      const isolatedCount = st.ISOLATED || 0;
      const terminatedTotal = st.TERMINATED || 0;
      const billableCount = activeCount + isolatedCount;
      const newRegistrations = newMap[String(t.id)] || 0;
      const terminatedInMonth = termMap[String(t.id)] || 0;

      const planCode = String(t.plan_code || t.planTier || 'STARTER').toUpperCase();
      const matchedPlan = planMap[planCode];
      const billingModel = String(
        t.billing_model || matchedPlan?.billingModel || (planCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
      ).toUpperCase();
      const pricePerSubscriber =
        t.price_per_subscriber !== null && t.price_per_subscriber !== undefined
          ? Number(t.price_per_subscriber)
          : Number(matchedPlan?.pricePerSubscriber || matchedPlan?.price || 0);
      const estimatedBill =
        billingModel === 'PER_SUBSCRIBER'
          ? billableCount * pricePerSubscriber
          : Number(matchedPlan?.price || 0);

      return {
        tenantId: t.id,
        tenantName: t.name,
        tenantCode: t.code,
        tenantStatus: t.status,
        planCode,
        billingModel,
        pricePerSubscriber,
        partnershipBillingDay: Number(t.partnership_billing_day || 1),
        activeCount,
        isolatedCount,
        terminatedTotal,
        billableCount,
        newRegistrations,
        terminatedInMonth,
        netGrowth: newRegistrations - terminatedInMonth,
        estimatedBill
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        newRegistrations: acc.newRegistrations + r.newRegistrations,
        terminatedInMonth: acc.terminatedInMonth + r.terminatedInMonth,
        activeCount: acc.activeCount + r.activeCount,
        isolatedCount: acc.isolatedCount + r.isolatedCount,
        billableCount: acc.billableCount + r.billableCount,
        estimatedTotalBill: acc.estimatedTotalBill + r.estimatedBill
      }),
      {
        newRegistrations: 0,
        terminatedInMonth: 0,
        activeCount: 0,
        isolatedCount: 0,
        billableCount: 0,
        estimatedTotalBill: 0
      }
    );

    return {
      month,
      year,
      periodLabel: new Date(year, month - 1, 1).toLocaleString('id-ID', { month: 'long', year: 'numeric' }),
      totals,
      rows
    };
  }

  async confirmSaasPayment(invoiceId: string, superAdminUserId?: string) {
    return prisma.$transaction(async (tx) => {
      const existing: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM saas_invoices WHERE id = $1 FOR UPDATE;`,
        invoiceId
      );
      if (!existing || existing.length === 0) {
        const err: any = new Error('Faktur tagihan SaaS tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }
      const inv = existing[0];
      if (inv.status === 'PAID') {
        const err: any = new Error('Faktur tagihan SaaS ini sudah berstatus LUNAS (PAID)');
        err.statusCode = 409;
        throw err;
      }
      if (inv.status === 'CANCELLED' || inv.status === 'VOID') {
        const err: any = new Error(`Faktur dengan status ${inv.status} tidak dapat dikonfirmasi`);
        err.statusCode = 400;
        throw err;
      }

      // Mark invoice PAID atomically
      await tx.$executeRawUnsafe(
        `UPDATE saas_invoices SET
           status = 'PAID',
           paid_at = CURRENT_TIMESTAMP,
           confirmed_by_user_id = $1,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND status != 'PAID';`,
        superAdminUserId || null,
        invoiceId
      );

      // Only reactivate tenant if NO other overdue SaaS invoices past grace period remain
      const remainingOverdue: any[] = await tx.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS cnt FROM saas_invoices
         WHERE tenant_id = $1
           AND id != $2
           AND status = 'OVERDUE'
           AND due_date < (CURRENT_TIMESTAMP - INTERVAL '3 days');`,
        inv.tenant_id,
        invoiceId
      );
      if ((remainingOverdue?.[0]?.cnt ?? 0) === 0) {
        await tx.$executeRawUnsafe(
          `UPDATE tenants SET status = 'ACTIVE' WHERE id = $1 AND status IN ('SUSPENDED', 'GRACE_PERIOD');`,
          inv.tenant_id
        );
      }

      await tx.auditLog.create({
        data: {
          userId: superAdminUserId,
          action: AuditAction.UPDATE,
          entity: 'SAAS_INVOICE',
          entityId: invoiceId,
          details: JSON.stringify({
            action: 'CONFIRM_PAYMENT',
            invoiceNumber: inv.invoice_number,
            tenantId: inv.tenant_id,
            amount: inv.amount
          })
        }
      });

      return { success: true, invoiceNumber: inv.invoice_number, status: 'PAID' };
    });
  }

  async updateSaasInvoiceStatus(invoiceId: string, status: string, notes?: string, superAdminUserId?: string) {
    const allowedStatuses = new Set(['UNPAID', 'OVERDUE', 'PENDING_CONFIRMATION', 'PAID', 'CANCELLED', 'VOID']);
    const normalizedStatus = String(status || '').toUpperCase().trim();
    if (!allowedStatuses.has(normalizedStatus)) {
      const err: any = new Error(`Status faktur SaaS tidak valid: ${status}`);
      err.statusCode = 400;
      throw err;
    }

    const updated = await prisma.$executeRawUnsafe(
      `UPDATE saas_invoices SET status = $1, payment_notes = COALESCE($2, payment_notes), updated_at = CURRENT_TIMESTAMP WHERE id = $3;`,
      normalizedStatus,
      notes || null,
      invoiceId
    );
    if (!updated) {
      const err: any = new Error('Faktur tagihan SaaS tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.UPDATE,
        entity: 'SAAS_INVOICE_STATUS',
        entityId: invoiceId,
        details: JSON.stringify({ invoiceId, newStatus: normalizedStatus, notes })
      }
    });
    return { success: true, invoiceId, status: normalizedStatus };
  }

  async deleteSaasInvoice(invoiceId: string, superAdminUserId?: string) {
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, status, invoice_number FROM saas_invoices WHERE id = $1;`,
      invoiceId
    );
    if (!existing || existing.length === 0) {
      const err: any = new Error('Faktur tagihan SaaS tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }
    if (existing[0].status === 'PAID') {
      const err: any = new Error('Faktur SaaS yang sudah LUNAS (PAID) tidak dapat dihapus');
      err.statusCode = 409;
      throw err;
    }
    await prisma.$executeRawUnsafe(`DELETE FROM saas_invoices WHERE id = $1 AND status != 'PAID';`, invoiceId);
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.DELETE,
        entity: 'SAAS_INVOICE',
        entityId: invoiceId,
        details: JSON.stringify({ invoiceId, invoiceNumber: existing[0].invoice_number })
      }
    });
    return { success: true, deletedId: invoiceId };
  }

  /**
   * Run Auto-Suspension & Overdue Check
   * 1. Invoices past due_date become OVERDUE
   * 2. Tenants with unpaid OVERDUE invoices past grace period (3 days) are SUSPENDED
   */
  async runAutoSuspensionCheck(superAdminUserId?: string) {
    await this.ensurePlansTable();

    // 1. Mark overdue invoices
    await prisma.$executeRawUnsafe(`
      UPDATE saas_invoices
      SET status = 'OVERDUE', updated_at = CURRENT_TIMESTAMP
      WHERE status = 'UNPAID' AND due_date < CURRENT_TIMESTAMP;
    `);

    // 2. Identify tenants past grace period (3 days after due_date)
    const overdueTenants: any[] = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT t.id, t.name, t.code, i.invoice_number
      FROM tenants t
      JOIN saas_invoices i ON t.id = i.tenant_id
      WHERE i.status = 'OVERDUE'
        AND i.due_date < (CURRENT_TIMESTAMP - INTERVAL '3 days')
        AND t.status != 'SUSPENDED';
    `);

    let suspendedCount = 0;
    for (const ot of overdueTenants) {
      await prisma.$executeRawUnsafe(`UPDATE tenants SET status = 'SUSPENDED' WHERE id = $1;`, ot.id);
      await prisma.auditLog.create({
        data: {
          userId: superAdminUserId,
          action: AuditAction.STATUS_CHANGE,
          entity: 'TENANT',
          entityId: ot.id,
          details: JSON.stringify({
            reason: `AUTO_SUSPEND_SAAS: Menunggak tagihan SaaS (${ot.invoice_number}) melebihi batas toleransi 3 hari`,
            newStatus: 'SUSPENDED'
          })
        }
      });
      suspendedCount++;
    }

    const overdueCountRes: any = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int as count FROM saas_invoices WHERE status = 'OVERDUE';`
    );
    const totalOverdueInvoices = overdueCountRes[0]?.count ?? 0;

    return {
      success: true,
      totalOverdueInvoices,
      newlySuspendedTenants: suspendedCount
    };
  }

  // =========================================================================
  // TENANT-FACING SAAS BILLING (ISP Owner Views & Pays Platform Bill)
  // =========================================================================

  async getTenantSaasBilling(tenantId: string) {
    await this.ensurePlansTable();
    const tenants: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM tenants WHERE id = $1;`, tenantId);
    if (!tenants || tenants.length === 0) throw httpError('Tenant tidak ditemukan', 404);
    const tenant = tenants[0];

    const invoices: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        i.*,
        pm.name as payment_method_name,
        pm.type as payment_method_type,
        pm.account_number as payment_method_account
      FROM saas_invoices i
      LEFT JOIN saas_payment_methods pm ON i.payment_method_id = pm.id
      WHERE i.tenant_id = $1
      ORDER BY i.created_at DESC;
    `, tenantId);

    const paymentMethods: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM saas_payment_methods WHERE is_active = true ORDER BY sort_order ASC, created_at ASC;
    `);

    const plansRows: any[] = await prisma.$queryRawUnsafe(`
      SELECT code, name, qris_image_url, billing_model, price_per_subscriber, is_unlimited_customers FROM saas_plans;
    `);
    const planQrisMap: Record<string, string | null> = {};
    const planMetaMap: Record<string, any> = {};
    for (const pl of plansRows) {
      const cu = String(pl.code || '').toUpperCase();
      planQrisMap[cu] = pl.qris_image_url || null;
      planMetaMap[cu] = pl;
    }

    const effectivePlanCode = String(tenant.plan_code || tenant.planTier || 'BUSINESS').toUpperCase();
    const matchedPlanMeta = planMetaMap[effectivePlanCode] || {};
    const tenantBillingModel = String(
      tenant.billing_model ||
        matchedPlanMeta.billing_model ||
        (effectivePlanCode === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
    ).toUpperCase();
    const isUnlimitedCustomers =
      tenantBillingModel === 'PER_SUBSCRIBER' || Boolean(matchedPlanMeta.is_unlimited_customers) || tenant.maxCustomers <= 0;
    const pricePerSubscriber =
      tenant.price_per_subscriber !== null && tenant.price_per_subscriber !== undefined
        ? Number(tenant.price_per_subscriber)
        : Number(matchedPlanMeta.price_per_subscriber || 0);

    return {
      tenant: {
        id: tenant.id,
        name: tenant.name,
        code: tenant.code,
        status: tenant.status,
        planTier: effectivePlanCode,
        billingModel: tenantBillingModel,
        isUnlimitedCustomers,
        pricePerSubscriber,
        partnershipBillingDay: Number(tenant.partnership_billing_day || 1),
        maxCustomers: tenant.maxCustomers,
        maxStaff: tenant.maxStaff,
        activePlanQrisUrl: planQrisMap[effectivePlanCode] || null
      },
      invoices: invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        planCode: inv.plan_code,
        planName: inv.plan_name,
        billingModel: inv.billing_model || 'FLAT',
        billableCustomerCount:
          inv.billable_customer_count !== null && inv.billable_customer_count !== undefined
            ? Number(inv.billable_customer_count)
            : null,
        activeCustomerCount:
          inv.active_customer_count !== null && inv.active_customer_count !== undefined
            ? Number(inv.active_customer_count)
            : null,
        isolatedCustomerCount:
          inv.isolated_customer_count !== null && inv.isolated_customer_count !== undefined
            ? Number(inv.isolated_customer_count)
            : null,
        pricePerSubscriber:
          inv.price_per_subscriber !== null && inv.price_per_subscriber !== undefined
            ? Number(inv.price_per_subscriber)
            : null,
        billingBreakdown: inv.billing_breakdown || null,
        packageQrisUrl: planQrisMap[String(inv.plan_code || '').toUpperCase()] || null,
        amount: Number(inv.amount) || 0,
        period: inv.period,
        issueDate: inv.issue_date,
        dueDate: inv.due_date,
        status: inv.status,
        paymentMethodId: inv.payment_method_id,
        paymentMethodName: inv.payment_method_name,
        paymentProofUrl: inv.payment_proof_url,
        paymentNotes: inv.payment_notes,
        paidAt: inv.paid_at,
        createdAt: inv.created_at
      })),
      paymentMethods: paymentMethods.map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        type: m.type,
        accountNumber: m.account_number,
        accountName: m.account_name,
        qrImageUrl: m.qr_image_url || null,
        instructions: m.instructions || ''
      }))
    };
  }

  async submitSaasPaymentProof(
    tenantId: string,
    invoiceId: string,
    data: {
      paymentMethodId: string;
      paymentProofUrl: string;
      paymentNotes?: string;
    },
    userId?: string
  ) {
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM saas_invoices WHERE id = $1 AND tenant_id = $2;`,
      invoiceId,
      tenantId
    );
    if (!existing || existing.length === 0) {
      const err: any = new Error('Faktur tagihan SaaS tidak ditemukan untuk tenant ini');
      err.statusCode = 404;
      throw err;
    }

    if (existing[0].status === 'PAID' || existing[0].status === 'CANCELLED' || existing[0].status === 'VOID') {
      const err: any = new Error(`Faktur dengan status ${existing[0].status} tidak dapat dikirimkan bukti transfer baru`);
      err.statusCode = 409;
      throw err;
    }

    const proofUrl = typeof data.paymentProofUrl === 'string' ? data.paymentProofUrl.trim() : '';
    if (!proofUrl || (!proofUrl.startsWith('https://') && !proofUrl.startsWith('http://') && !proofUrl.startsWith('/uploads/'))) {
      const err: any = new Error('URL bukti transfer pembayaran tidak valid');
      err.statusCode = 400;
      throw err;
    }

    if (data.paymentMethodId) {
      const pmRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, is_active FROM saas_payment_methods WHERE id = $1 LIMIT 1;`,
        data.paymentMethodId
      );
      if (!pmRows || pmRows.length === 0 || !pmRows[0].is_active) {
        const err: any = new Error('Metode pembayaran SaaS tidak valid atau sudah nonaktif');
        err.statusCode = 400;
        throw err;
      }
    }

    const updated = await prisma.$executeRawUnsafe(
      `UPDATE saas_invoices SET
         status = 'PENDING_CONFIRMATION',
         payment_method_id = $1,
         payment_proof_url = $2,
         payment_notes = $3,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND tenant_id = $5 AND status NOT IN ('PAID', 'CANCELLED', 'VOID');`,
      data.paymentMethodId || null,
      proofUrl,
      typeof data.paymentNotes === 'string' ? data.paymentNotes.trim() || null : null,
      invoiceId,
      tenantId
    );
    if (!updated) {
      const err: any = new Error('Gagal memperbarui bukti pembayaran faktur SaaS');
      err.statusCode = 409;
      throw err;
    }

    await prisma.auditLog.create({
      data: {
        userId,
        tenantId,
        action: AuditAction.UPDATE,
        entity: 'SAAS_INVOICE_PROOF',
        entityId: invoiceId,
        details: JSON.stringify({
          action: 'SUBMIT_PAYMENT_PROOF',
          invoiceNumber: existing[0].invoice_number,
          paymentMethodId: data.paymentMethodId
        })
      }
    });

    return {
      success: true,
      message: 'Bukti transfer berhasil dikirim. Menunggu verifikasi Super Admin.',
      status: 'PENDING_CONFIRMATION'
    };
  }

  // =========================================================================
  // PLATFORM BROADCASTS (Super Admin -> Tenant ISPs)
  // =========================================================================

  async getPlatformBroadcasts(filter?: { status?: string; category?: string; search?: string }) {
    await this.ensurePlansTable();
    let query = `
      SELECT 
        b.*,
        t.name as target_tenant_name,
        t.code as target_tenant_code,
        (SELECT COUNT(DISTINCT tenant_id)::int FROM platform_broadcast_reads WHERE broadcast_id = b.id) as read_count,
        (SELECT COUNT(*)::int FROM tenants WHERE status = 'ACTIVE') as total_active_isps
      FROM platform_broadcasts b
      LEFT JOIN tenants t ON b.target_tenant_id = t.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (filter?.status && filter.status !== 'ALL') {
      query += ` AND b.status = $${pIdx++}`;
      params.push(filter.status);
    }
    if (filter?.category && filter.category !== 'ALL') {
      query += ` AND b.category = $${pIdx++}`;
      params.push(filter.category);
    }
    if (filter?.search?.trim()) {
      query += ` AND (b.title ILIKE $${pIdx} OR b.content ILIKE $${pIdx})`;
      params.push(`%${filter.search.trim()}%`);
      pIdx++;
    }

    query += ` ORDER BY b.created_at DESC;`;
    const rows: any[] = await prisma.$queryRawUnsafe(query, ...params);

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      category: r.category,
      priority: r.priority,
      targetType: r.target_type,
      targetPlanTier: r.target_plan_tier,
      targetTenantId: r.target_tenant_id,
      targetTenantName: r.target_tenant_name,
      targetTenantCode: r.target_tenant_code,
      displayMode: r.display_mode,
      status: r.status,
      expiresAt: r.expires_at,
      readCount: r.read_count || 0,
      totalActiveIsps: r.total_active_isps || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }

  async createPlatformBroadcast(
    data: {
      title: string;
      content: string;
      category?: string;
      priority?: string;
      targetType?: string;
      targetPlanTier?: string;
      targetTenantId?: string;
      displayMode?: string;
      status?: string;
      expiresAt?: string;
    },
    superAdminUserId?: string
  ) {
    await this.ensurePlansTable();
    if (!data.title?.trim()) throw httpError('Judul pengumuman wajib diisi', 400);
    if (!data.content?.trim()) throw httpError('Konten pengumuman wajib diisi', 400);

    const id = `pb-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const category = data.category || 'INFO';
    const priority = data.priority || 'NORMAL';
    const targetType = data.targetType || 'ALL_ISPS';
    const displayMode = data.displayMode || 'NORMAL';
    const status = data.status || 'PUBLISHED';
    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO platform_broadcasts (
        id, title, content, category, priority, target_type, target_plan_tier, target_tenant_id, display_mode, status, expires_at, created_by, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP);`,
      id,
      data.title.trim(),
      data.content.trim(),
      category,
      priority,
      targetType,
      data.targetPlanTier || null,
      data.targetTenantId || null,
      displayMode,
      status,
      expiresAt,
      superAdminUserId || null
    );

    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.CREATE,
        entity: 'PLATFORM_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id, title: data.title, category, targetType })
      }
    });

    return { id, ...data };
  }

  async updatePlatformBroadcast(
    id: string,
    data: {
      title?: string;
      content?: string;
      category?: string;
      priority?: string;
      targetType?: string;
      targetPlanTier?: string;
      targetTenantId?: string;
      displayMode?: string;
      status?: string;
      expiresAt?: string | null;
    },
    superAdminUserId?: string
  ) {
    const existing: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM platform_broadcasts WHERE id = $1;`, id);
    if (!existing || existing.length === 0) throw httpError('Pengumuman platform tidak ditemukan', 404);

    const current = existing[0];
    const title = data.title !== undefined ? data.title.trim() : current.title;
    const content = data.content !== undefined ? data.content.trim() : current.content;
    const category = data.category !== undefined ? data.category : current.category;
    const priority = data.priority !== undefined ? data.priority : current.priority;
    const targetType = data.targetType !== undefined ? data.targetType : current.target_type;
    const targetPlanTier = data.targetPlanTier !== undefined ? data.targetPlanTier : current.target_plan_tier;
    const targetTenantId = data.targetTenantId !== undefined ? data.targetTenantId : current.target_tenant_id;
    const displayMode = data.displayMode !== undefined ? data.displayMode : current.display_mode;
    const status = data.status !== undefined ? data.status : current.status;
    const expiresAt = data.expiresAt !== undefined ? (data.expiresAt ? new Date(data.expiresAt) : null) : current.expires_at;

    await prisma.$executeRawUnsafe(
      `UPDATE platform_broadcasts SET
        title = $1,
        content = $2,
        category = $3,
        priority = $4,
        target_type = $5,
        target_plan_tier = $6,
        target_tenant_id = $7,
        display_mode = $8,
        status = $9,
        expires_at = $10,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $11;`,
      title,
      content,
      category,
      priority,
      targetType,
      targetPlanTier,
      targetTenantId,
      displayMode,
      status,
      expiresAt,
      id
    );

    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.UPDATE,
        entity: 'PLATFORM_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id, title, status })
      }
    });

    return { id, title, category, status };
  }

  async deletePlatformBroadcast(id: string, superAdminUserId?: string) {
    await prisma.$executeRawUnsafe(`DELETE FROM platform_broadcasts WHERE id = $1;`, id);
    await prisma.auditLog.create({
      data: {
        userId: superAdminUserId,
        action: AuditAction.DELETE,
        entity: 'PLATFORM_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id })
      }
    });
    return { success: true, deletedId: id };
  }

  // =========================================================================
  // TENANT RECEIVING PLATFORM BROADCASTS (ISP sees announcements from Super Admin)
  // =========================================================================

  async getTenantPlatformBroadcasts(tenantId: string, userId?: string) {
    await this.ensurePlansTable();
    const tenants: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, UPPER(COALESCE(plan_code, "planTier"::text)) as plan_key FROM tenants WHERE id = $1;`,
      tenantId
    );
    if (!tenants || tenants.length === 0) throw httpError('Tenant tidak ditemukan', 404);
    const planTier = String(tenants[0].plan_key || 'BUSINESS').toUpperCase();

    // Fetch published & non-expired announcements targeted to ALL_ISPS, or this planTier, or this tenantId
    const rows: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        b.*,
        EXISTS(
          SELECT 1 FROM platform_broadcast_reads r 
          WHERE r.broadcast_id = b.id AND r.tenant_id = $1 AND (r.user_id = $2 OR r.user_id IS NULL)
        ) as is_read
      FROM platform_broadcasts b
      WHERE b.status = 'PUBLISHED'
        AND (b.expires_at IS NULL OR b.expires_at > CURRENT_TIMESTAMP)
        AND (
          b.target_type = 'ALL_ISPS'
          OR (b.target_type = 'PLAN_TIER' AND UPPER(b.target_plan_tier) = $3)
          OR (b.target_type = 'SPECIFIC_TENANT' AND b.target_tenant_id = $1)
        )
      ORDER BY 
        CASE 
          WHEN b.priority = 'URGENT' THEN 1
          WHEN b.priority = 'HIGH' THEN 2
          ELSE 3
        END ASC,
        b.created_at DESC;
    `, tenantId, userId || null, planTier);

    const broadcasts = rows.map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      category: r.category,
      priority: r.priority,
      displayMode: r.display_mode,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at
    }));

    const unreadCount = broadcasts.filter((b) => !b.isRead).length;
    const bannerAnnouncement = broadcasts.find(
      (b) => (b.displayMode === 'BANNER' || b.priority === 'URGENT' || b.category === 'MAINTENANCE') && !b.isRead
    ) || null;

    return {
      unreadCount,
      bannerAnnouncement,
      announcements: broadcasts,
      broadcasts
    };
  }

  async markPlatformBroadcastAsRead(tenantId: string, broadcastId: string, userId?: string) {
    await this.ensurePlansTable();
    const id = `pbr-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_broadcast_reads (id, broadcast_id, tenant_id, user_id, read_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
      ON CONFLICT (broadcast_id, tenant_id, user_id) DO NOTHING;
    `, id, broadcastId, tenantId, userId || null);

    return { success: true, broadcastId };
  }

  async markAllPlatformBroadcastsAsRead(tenantId: string, userId?: string) {
    await this.ensurePlansTable();
    const tenantMeta = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COALESCE(plan_code, "planTier"::text) AS plan_code FROM tenants WHERE id = $1 LIMIT 1;`,
      tenantId
    ).catch(() => []);
    const planCode = String(tenantMeta?.[0]?.plan_code || '').toUpperCase();

    const unreadRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT b.id FROM platform_broadcasts b
      WHERE b.status = 'PUBLISHED'
        AND (b.expires_at IS NULL OR b.expires_at > CURRENT_TIMESTAMP)
        AND (
          b.target_type = 'ALL'
          OR (b.target_type = 'PLAN_TIER' AND UPPER(COALESCE(b.target_plan_tier, '')) = $3)
          OR (b.target_type = 'SPECIFIC_TENANT' AND b.target_tenant_id = $1)
        )
        AND NOT EXISTS (
          SELECT 1 FROM platform_broadcast_reads r
          WHERE r.broadcast_id = b.id AND r.tenant_id = $1 AND (r.user_id = $2 OR r.user_id IS NULL)
        );
    `, tenantId, userId || null, planCode);

    for (const b of unreadRes) {
      const id = `pbr-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      await prisma.$executeRawUnsafe(`
        INSERT INTO platform_broadcast_reads (id, broadcast_id, tenant_id, user_id, read_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        ON CONFLICT (broadcast_id, tenant_id, user_id) DO NOTHING;
      `, id, b.id, tenantId, userId || null);
    }

    return { success: true, count: unreadRes.length };
  }

  // =========================================================================
  // TENANT TO CUSTOMER BROADCASTS (ISP -> FTTH Customers)
  // =========================================================================

  async getTenantCustomerBroadcasts(tenantId: string) {
    await this.ensurePlansTable();
    const rows: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        tb.*,
        p.name as package_name,
        o.name as odp_name,
        (SELECT COUNT(DISTINCT customer_id)::int FROM tenant_broadcast_reads WHERE broadcast_id = tb.id) as read_count,
        (SELECT COUNT(*)::int FROM customers WHERE "tenantId" = $1 AND status = 'ACTIVE') as total_customers
      FROM tenant_broadcasts tb
      LEFT JOIN service_packages p ON tb.target_package_id = p.id
      LEFT JOIN odps o ON tb.target_odp_id = o.id
      WHERE tb.tenant_id = $1
      ORDER BY tb.created_at DESC;
    `, tenantId);

    return rows.map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      title: r.title,
      content: r.content,
      category: r.category,
      priority: r.priority,
      targetType: r.target_type,
      targetPackageId: r.target_package_id,
      targetPackageName: r.package_name,
      targetOdpId: r.target_odp_id,
      targetOdpName: r.odp_name,
      status: r.status,
      expiresAt: r.expires_at,
      readCount: r.read_count || 0,
      totalCustomers: r.total_customers || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }

  async createTenantCustomerBroadcast(
    tenantId: string,
    data: {
      title: string;
      content: string;
      category?: string;
      priority?: string;
      targetType?: string;
      targetPackageId?: string;
      targetOdpId?: string;
      status?: string;
      expiresAt?: string;
    },
    userId?: string
  ) {
    await this.ensurePlansTable();
    if (!data.title?.trim()) throw httpError('Judul broadcast ke pelanggan wajib diisi', 400);
    if (!data.content?.trim()) throw httpError('Isi pesan broadcast wajib diisi', 400);

    const id = `tb-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const category = data.category || 'INFO';
    const priority = data.priority || 'NORMAL';
    const targetType = data.targetType || 'ALL_CUSTOMERS';
    const status = data.status || 'PUBLISHED';
    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO tenant_broadcasts (
        id, tenant_id, title, content, category, priority, target_type, target_package_id, target_odp_id, status, expires_at, created_by, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP);`,
      id,
      tenantId,
      data.title.trim(),
      data.content.trim(),
      category,
      priority,
      targetType,
      data.targetPackageId || (data as any).packageId || null,
      data.targetOdpId || (data as any).odpId || null,
      status,
      expiresAt,
      userId || null
    );

    await prisma.auditLog.create({
      data: {
        userId,
        tenantId,
        action: AuditAction.CREATE,
        entity: 'TENANT_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id, title: data.title, category, targetType })
      }
    });

    return { id, ...data };
  }

  async updateTenantCustomerBroadcast(
    tenantId: string,
    id: string,
    data: {
      title?: string;
      content?: string;
      category?: string;
      priority?: string;
      targetType?: string;
      targetPackageId?: string;
      targetOdpId?: string;
      status?: string;
      expiresAt?: string | null;
    },
    userId?: string
  ) {
    const existing: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM tenant_broadcasts WHERE id = $1 AND tenant_id = $2;`,
      id,
      tenantId
    );
    if (!existing || existing.length === 0) throw httpError('Broadcast tidak ditemukan', 404);

    const current = existing[0];
    const title = data.title !== undefined ? data.title.trim() : current.title;
    const content = data.content !== undefined ? data.content.trim() : current.content;
    const category = data.category !== undefined ? data.category : current.category;
    const priority = data.priority !== undefined ? data.priority : current.priority;
    const targetType = data.targetType !== undefined ? data.targetType : current.target_type;
    const targetPackageId = data.targetPackageId !== undefined ? data.targetPackageId : ((data as any).packageId !== undefined ? (data as any).packageId : current.target_package_id);
    const targetOdpId = data.targetOdpId !== undefined ? data.targetOdpId : ((data as any).odpId !== undefined ? (data as any).odpId : current.target_odp_id);
    const status = data.status !== undefined ? data.status : current.status;
    const expiresAt = data.expiresAt !== undefined ? (data.expiresAt ? new Date(data.expiresAt) : null) : current.expires_at;

    await prisma.$executeRawUnsafe(
      `UPDATE tenant_broadcasts SET
        title = $1,
        content = $2,
        category = $3,
        priority = $4,
        target_type = $5,
        target_package_id = $6,
        target_odp_id = $7,
        status = $8,
        expires_at = $9,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND tenant_id = $11;`,
      title,
      content,
      category,
      priority,
      targetType,
      targetPackageId,
      targetOdpId,
      status,
      expiresAt,
      id,
      tenantId
    );

    await prisma.auditLog.create({
      data: {
        userId,
        tenantId,
        action: AuditAction.UPDATE,
        entity: 'TENANT_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id, title, status })
      }
    });

    return { id, title, category, status };
  }

  async deleteTenantCustomerBroadcast(tenantId: string, id: string, userId?: string) {
    await prisma.$executeRawUnsafe(`DELETE FROM tenant_broadcasts WHERE id = $1 AND tenant_id = $2;`, id, tenantId);
    await prisma.auditLog.create({
      data: {
        userId,
        tenantId,
        action: AuditAction.DELETE,
        entity: 'TENANT_BROADCAST',
        entityId: id,
        details: JSON.stringify({ id })
      }
    });
    return { success: true, deletedId: id };
  }

  // =========================================================================
  // CUSTOMER PORTAL BROADCASTS (Customer reads announcements from their ISP)
  // =========================================================================

  async getCustomerPortalBroadcasts(tenantId: string, customerId: string) {
    await this.ensurePlansTable();
    const serviceRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT cs."packageId", op."odpId"
      FROM customer_services cs
      LEFT JOIN odp_ports op ON cs."odpPortId" = op.id
      WHERE cs."customerId" = $1 AND cs."tenantId" = $2
      LIMIT 1;
    `, customerId, tenantId);

    const packageId = serviceRes[0]?.packageId || null;
    const odpId = serviceRes[0]?.odpId || null;

    const rows: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        tb.*,
        EXISTS(
          SELECT 1 FROM tenant_broadcast_reads r WHERE r.broadcast_id = tb.id AND r.customer_id = $1
        ) as is_read
      FROM tenant_broadcasts tb
      WHERE tb.tenant_id = $2
        AND tb.status = 'PUBLISHED'
        AND (tb.expires_at IS NULL OR tb.expires_at > CURRENT_TIMESTAMP)
        AND (
          tb.target_type = 'ALL_CUSTOMERS'
          OR (tb.target_type = 'PACKAGE' AND tb.target_package_id = $3)
          OR (tb.target_type = 'ODP' AND tb.target_odp_id = $4)
        )
      ORDER BY 
        CASE 
          WHEN tb.priority = 'URGENT' THEN 1
          WHEN tb.priority = 'HIGH' THEN 2
          ELSE 3
        END ASC,
        tb.created_at DESC;
    `, customerId, tenantId, packageId, odpId);

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      category: r.category,
      priority: r.priority,
      isRead: Boolean(r.is_read),
      expiresAt: r.expires_at,
      createdAt: r.created_at
    }));
  }

  async markCustomerPortalBroadcastRead(customerId: string, broadcastId: string, tenantId?: string) {
    await this.ensurePlansTable();
    if (tenantId) {
      const check: any[] = await prisma.$queryRawUnsafe(
        `SELECT id FROM tenant_customer_broadcasts WHERE id = $1 AND tenant_id = $2 LIMIT 1;`,
        broadcastId,
        tenantId
      );
      if (!check || check.length === 0) {
        const err: any = new Error('Pengumuman tidak ditemukan untuk ISP Anda');
        err.statusCode = 404;
        throw err;
      }
    }
    const id = `tbr-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(`
      INSERT INTO tenant_broadcast_reads (id, broadcast_id, customer_id, read_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (broadcast_id, customer_id) DO NOTHING;
    `, id, broadcastId, customerId);

    return { success: true, broadcastId };
  }

  // =========================================================================
  // PLATFORM SUPPORT TICKETS (ISP Tenancy -> Platform Super Admin)
  // Strictly separated from customer tickets! Only contains system complaints
  // =========================================================================

  private hasEnsuredPlatformTicketsTable = false;

  async ensurePlatformTicketsTable() {
    if (this.hasEnsuredPlatformTicketsTable) return;
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_tickets (
          id VARCHAR(64) PRIMARY KEY,
          ticket_number VARCHAR(32) NOT NULL,
          tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          category VARCHAR(64) NOT NULL DEFAULT 'BUG_SYSTEM',
          priority VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
          status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
          resolved_at TIMESTAMP WITH TIME ZONE,
          resolved_by_id VARCHAR(64),
          resolved_by_name VARCHAR(128),
          resolution_notes TEXT,
          created_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_ticket_status_history (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES platform_tickets(id) ON DELETE CASCADE,
          previous_status VARCHAR(32) NOT NULL,
          new_status VARCHAR(32) NOT NULL,
          changed_by_name VARCHAR(128) NOT NULL,
          changed_by_role VARCHAR(32) NOT NULL,
          changed_by_id VARCHAR(64) NOT NULL,
          notes TEXT,
          changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_ticket_messages (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES platform_tickets(id) ON DELETE CASCADE,
          sender_type VARCHAR(32) NOT NULL,
          sender_id VARCHAR(64) NOT NULL,
          sender_name VARCHAR(128) NOT NULL,
          sender_role VARCHAR(32) NOT NULL,
          message TEXT NOT NULL,
          attachment_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_tickets_tenant ON platform_tickets(tenant_id);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_tickets_status ON platform_tickets(status);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_ticket_history ON platform_ticket_status_history(ticket_id, changed_at ASC);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_ticket_messages ON platform_ticket_messages(ticket_id, created_at ASC);`);

      this.hasEnsuredPlatformTicketsTable = true;
    } catch (err) {
      console.error('Error ensuring platform tickets tables:', err);
    }
  }

  validatePlatformStatusTransition(currentStatus: TicketStatus, nextStatus: TicketStatus) {
    if (currentStatus === nextStatus) return;
    const allowed = {
      [TicketStatus.OPEN]: [TicketStatus.IN_PROGRESS],
      [TicketStatus.IN_PROGRESS]: [TicketStatus.WAITING_RESPONSE, TicketStatus.RESOLVED],
      [TicketStatus.WAITING_RESPONSE]: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
      [TicketStatus.RESOLVED]: [TicketStatus.IN_PROGRESS]
    }[currentStatus] || [];

    if (!allowed.includes(nextStatus)) {
      const allowedStr = allowed.join(' atau ') || 'TIDAK ADA TRANSISI LAGI';
      throw httpError(
        `Perubahan status tidak sah: Tidak boleh loncat status dari '${currentStatus}' ke '${nextStatus}'. ` +
        `Alur resmi yang diizinkan dari status saat ini adalah: ${allowedStr}.`,
        400
      );
    }
  }

  async getPlatformTickets(params?: {
    status?: string;
    priority?: string;
    category?: string;
    tenantId?: string;
    search?: string;
  }) {
    await this.ensurePlatformTicketsTable();

    // 1. Calculate Metrics
    const metricsRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*)::int as total,
        COUNT(*) FILTER (WHERE status = 'OPEN')::int as open,
        COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int as in_progress,
        COUNT(*) FILTER (WHERE status = 'WAITING_RESPONSE')::int as waiting_response,
        COUNT(*) FILTER (WHERE status = 'RESOLVED')::int as resolved,
        COUNT(*) FILTER (WHERE priority = 'CRITICAL' AND status != 'RESOLVED')::int as critical
      FROM platform_tickets;
    `);

    const metrics = {
      total: metricsRes[0]?.total || 0,
      open: metricsRes[0]?.open || 0,
      inProgress: metricsRes[0]?.in_progress || 0,
      waitingResponse: metricsRes[0]?.waiting_response || 0,
      resolved: metricsRes[0]?.resolved || 0,
      critical: metricsRes[0]?.critical || 0
    };

    // 2. Query tickets
    let query = `
      SELECT 
        pt.*,
        t.name as tenant_name,
        t.code as tenant_code,
        t."planTier" as tenant_plan_tier,
        u."fullName" as created_by_name,
        u.role as created_by_role,
        u.phone as created_by_phone,
        u.email as created_by_email
      FROM platform_tickets pt
      JOIN tenants t ON pt.tenant_id = t.id
      JOIN users u ON pt.created_by_user_id = u.id
      WHERE 1=1
    `;
    const queryParams: any[] = [];

    if (params?.status && params.status !== 'ALL') {
      queryParams.push(params.status);
      query += ` AND pt.status = $${queryParams.length}`;
    }
    if (params?.priority && params.priority !== 'ALL') {
      queryParams.push(params.priority);
      query += ` AND pt.priority = $${queryParams.length}`;
    }
    if (params?.category && params.category !== 'ALL') {
      queryParams.push(params.category);
      query += ` AND pt.category = $${queryParams.length}`;
    }
    if (params?.tenantId && params.tenantId !== 'ALL') {
      queryParams.push(params.tenantId);
      query += ` AND pt.tenant_id = $${queryParams.length}`;
    }
    if (params?.search && params.search.trim()) {
      queryParams.push(`%${params.search.trim().toLowerCase()}%`);
      query += ` AND (
        LOWER(pt.ticket_number) LIKE $${queryParams.length}
        OR LOWER(pt.title) LIKE $${queryParams.length}
        OR LOWER(t.name) LIKE $${queryParams.length}
        OR LOWER(t.code) LIKE $${queryParams.length}
      )`;
    }

    query += ` ORDER BY 
      CASE WHEN pt.status = 'OPEN' THEN 1 WHEN pt.status = 'IN_PROGRESS' THEN 2 WHEN pt.status = 'WAITING_RESPONSE' THEN 3 ELSE 4 END ASC,
      CASE WHEN pt.priority = 'CRITICAL' THEN 1 WHEN pt.priority = 'HIGH' THEN 2 WHEN pt.priority = 'MEDIUM' THEN 3 ELSE 4 END ASC,
      pt.created_at DESC;`;

    const rows: any[] = await prisma.$queryRawUnsafe(query, ...queryParams);

    const tickets = rows.map((r) => ({
      id: r.id,
      ticketNumber: r.ticket_number,
      tenantId: r.tenant_id,
      tenantName: r.tenant_name,
      tenantCode: r.tenant_code,
      tenantPlanTier: r.tenant_plan_tier,
      title: r.title,
      description: r.description,
      category: r.category,
      priority: r.priority,
      status: r.status,
      resolvedAt: r.resolved_at,
      resolvedById: r.resolved_by_id,
      resolvedByName: r.resolved_by_name,
      resolutionNotes: r.resolution_notes,
      createdByUserId: r.created_by_user_id,
      createdByName: r.created_by_name,
      createdByRole: r.created_by_role,
      createdByPhone: r.created_by_phone,
      createdByEmail: r.created_by_email,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));

    return { metrics, tickets };
  }

  async getPlatformTicketDetail(id: string) {
    await this.ensurePlatformTicketsTable();

    const ticketRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        pt.*,
        t.name as tenant_name,
        t.code as tenant_code,
        t."planTier" as tenant_plan_tier,
        u."fullName" as created_by_name,
        u.role as created_by_role,
        u.phone as created_by_phone,
        u.email as created_by_email
      FROM platform_tickets pt
      JOIN tenants t ON pt.tenant_id = t.id
      JOIN users u ON pt.created_by_user_id = u.id
      WHERE pt.id = $1;
    `, id);

    if (!ticketRes || ticketRes.length === 0) {
      throw httpError('Tiket bantuan platform tidak ditemukan', 404);
    }

    const t = ticketRes[0];

    // Fetch history
    const historyRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM platform_ticket_status_history
      WHERE ticket_id = $1
      ORDER BY changed_at ASC;
    `, id);

    // Fetch messages
    const messagesRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM platform_ticket_messages
      WHERE ticket_id = $1
      ORDER BY created_at ASC;
    `, id);

    return {
      id: t.id,
      ticketNumber: t.ticket_number,
      tenantId: t.tenant_id,
      tenantName: t.tenant_name,
      tenantCode: t.tenant_code,
      tenantPlanTier: t.tenant_plan_tier,
      title: t.title,
      description: t.description,
      category: t.category,
      priority: t.priority,
      status: t.status,
      resolvedAt: t.resolved_at,
      resolvedById: t.resolved_by_id,
      resolvedByName: t.resolved_by_name,
      resolutionNotes: t.resolution_notes,
      createdByUserId: t.created_by_user_id,
      createdByName: t.created_by_name,
      createdByRole: t.created_by_role,
      createdByPhone: t.created_by_phone,
      createdByEmail: t.created_by_email,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      history: historyRes.map((h) => ({
        id: h.id,
        ticketId: h.ticket_id,
        previousStatus: h.previous_status,
        newStatus: h.new_status,
        changedByName: h.changed_by_name,
        changedByRole: h.changed_by_role,
        changedById: h.changed_by_id,
        notes: h.notes,
        changedAt: h.changed_at,
        createdAt: h.created_at
      })),
      messages: messagesRes.map((m) => ({
        id: m.id,
        ticketId: m.ticket_id,
        senderType: m.sender_type,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        message: m.message,
        attachmentUrl: m.attachment_url,
        createdAt: m.created_at
      }))
    };
  }

  async updatePlatformTicketStatus(
    id: string,
    newStatus: TicketStatus,
    notes?: string,
    adminUser?: { id: string; fullName: string; role?: string }
  ) {
    await this.ensurePlatformTicketsTable();

    const existingRes: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM platform_tickets WHERE id = $1;`,
      id
    );
    if (!existingRes || existingRes.length === 0) {
      throw httpError('Tiket bantuan platform tidak ditemukan', 404);
    }

    const currentTicket = existingRes[0];
    const previousStatus = currentTicket.status as TicketStatus;

    // Validate FSM transition
    this.validatePlatformStatusTransition(previousStatus, newStatus);

    const isResolving = newStatus === TicketStatus.RESOLVED;
    const isReopening = previousStatus === TicketStatus.RESOLVED && newStatus === TicketStatus.IN_PROGRESS;

    const resolvedAt = isResolving ? new Date() : (isReopening ? null : currentTicket.resolved_at);
    const resolvedById = isResolving ? (adminUser?.id || null) : (isReopening ? null : currentTicket.resolved_by_id);
    const resolvedByName = isResolving ? (adminUser?.fullName || 'Super Admin') : (isReopening ? null : currentTicket.resolved_by_name);
    const resolutionNotes = isResolving ? (notes || 'Masalah sistem telah diselesaikan oleh Super Admin.') : currentTicket.resolution_notes;

    // Update ticket
    await prisma.$executeRawUnsafe(`
      UPDATE platform_tickets SET
        status = $1,
        resolved_at = $2,
        resolved_by_id = $3,
        resolved_by_name = $4,
        resolution_notes = $5,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $6;
    `, newStatus, resolvedAt, resolvedById, resolvedByName, resolutionNotes, id);

    // Record into status history
    const historyId = `ptsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_ticket_status_history (
        id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `,
      historyId,
      id,
      previousStatus,
      newStatus,
      adminUser?.fullName || 'Super Administrator',
      'SUPER_ADMIN',
      adminUser?.id || 'superadmin',
      notes || `Transisi status ke ${newStatus}`
    );

    return this.getPlatformTicketDetail(id);
  }

  async addPlatformTicketMessage(
    id: string,
    message: string,
    attachmentUrl?: string,
    adminUser?: { id: string; fullName: string; role?: string }
  ) {
    await this.ensurePlatformTicketsTable();
    if (!message?.trim()) throw httpError('Pesan balasan tidak boleh kosong', 400);

    const msgId = `ptm-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_ticket_messages (
        id, ticket_id, sender_type, sender_id, sender_name, sender_role, message, attachment_url, created_at
      ) VALUES ($1, $2, 'SUPER_ADMIN', $3, $4, 'SUPER_ADMIN', $5, $6, CURRENT_TIMESTAMP);
    `,
      msgId,
      id,
      adminUser?.id || 'superadmin',
      adminUser?.fullName || 'Super Administrator',
      message.trim(),
      attachmentUrl || null
    );

    await prisma.$executeRawUnsafe(`
      UPDATE platform_tickets SET updated_at = CURRENT_TIMESTAMP WHERE id = $1;
    `, id);

    return {
      id: msgId,
      ticketId: id,
      senderType: 'SUPER_ADMIN',
      senderName: adminUser?.fullName || 'Super Administrator',
      senderRole: 'SUPER_ADMIN',
      message: message.trim(),
      attachmentUrl,
      createdAt: new Date().toISOString()
    };
  }

  // --- Super Admin Profile & Credentials Management ---

  private httpError(message: string, statusCode: number): Error & { statusCode: number } {
    const err = new Error(message) as Error & { statusCode: number };
    err.statusCode = statusCode;
    return err;
  }

  async getMyProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    });

    if (!user || user.role !== UserRoleType.SUPER_ADMIN) {
      throw this.httpError('Profil Super Administrator tidak ditemukan', 404);
    }

    return user;
  }

  async updateMyProfile(
    userId: string,
    input: {
      fullName?: string;
      email?: string;
      phone?: string | null;
      currentPassword?: string;
    }
  ) {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        passwordHash: true
      }
    });

    if (!existing || existing.role !== UserRoleType.SUPER_ADMIN) {
      throw this.httpError('Profil Super Administrator tidak ditemukan', 404);
    }

    const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : existing.fullName;
    if (!fullName || fullName.length < 2) {
      throw this.httpError('Nama lengkap wajib diisi (minimal 2 karakter)', 400);
    }

    const rawPhone = input.phone === undefined ? existing.phone : input.phone;
    const phone = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null;
    if (phone && (phone.length > 30 || !/^[0-9+\-\s()]+$/.test(phone))) {
      throw this.httpError('Format nomor telepon tidak valid (maks 30 karakter, hanya angka/+/-/spasi)', 400);
    }

    if (input.email !== undefined && (typeof input.email !== 'string' || !input.email.trim())) {
      throw this.httpError('Email login wajib diisi', 400);
    }

    const cleanEmail =
      typeof input.email === 'string' && input.email.trim()
        ? input.email.toLowerCase().trim()
        : existing.email;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw this.httpError('Format email tidak valid', 400);
    }

    const emailChanged = cleanEmail !== existing.email.toLowerCase();

    if (emailChanged) {
      if (!input.currentPassword || !input.currentPassword.trim()) {
        throw this.httpError('Kata sandi saat ini wajib diisi untuk mengubah email login', 400);
      }

      const isMatch = await bcrypt.compare(input.currentPassword, existing.passwordHash);
      if (!isMatch) {
        throw this.httpError('Kata sandi saat ini tidak sesuai', 401);
      }

      const duplicate = await prisma.user.findFirst({
        where: {
          email: cleanEmail,
          NOT: { id: userId }
        },
        select: { id: true }
      });

      if (duplicate) {
        throw this.httpError('Email tersebut sudah digunakan oleh akun lain', 409);
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        fullName,
        phone,
        email: cleanEmail
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        passwordChangedAt: true,
        createdAt: true,
        updatedAt: true
      }
    });

    await prisma.auditLog
      .create({
        data: {
          tenantId: null,
          userId,
          action: AuditAction.UPDATE,
          entity: 'SUPER_ADMIN_PROFILE',
          entityId: userId,
          details: JSON.stringify({
            emailChanged,
            previousEmail: emailChanged ? existing.email : undefined,
            email: updated.email,
            fullName: updated.fullName,
            phone: updated.phone
          })
        }
      })
      .catch(() => {});

    let token: string | undefined;
    if (emailChanged) {
      token = jwt.sign(
        {
          userId: updated.id,
          tenantId: null,
          role: UserRoleType.SUPER_ADMIN,
          subRole: null,
          email: updated.email,
          fullName: updated.fullName,
          pwdAt: updated.passwordChangedAt?.getTime() ?? null,
          tokenType: 'staff'
        },
        config.jwt.accessSecret,
        { expiresIn: '5h' }
      );
    }

    return {
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        role: updated.role,
        subRole: null,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
        tenant: {
          id: 'global-platform',
          name: 'Pusat Kontrol Platform SaaS (NekoBill)',
          code: 'superadmin',
          planTier: 'SUPER_ADMIN',
          status: 'ACTIVE',
          logoUrl: null
        }
      },
      token
    };
  }

  async updateMyPassword(
    userId: string,
    input: {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    }
  ) {
    const { currentPassword, newPassword, confirmPassword } = input;

    if (!currentPassword || !currentPassword.trim()) {
      throw this.httpError('Kata sandi saat ini wajib diisi', 400);
    }

    if (!newPassword || newPassword.length < 8) {
      throw this.httpError('Kata sandi baru minimal 8 karakter', 400);
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      throw this.httpError('Konfirmasi kata sandi baru tidak cocok', 400);
    }

    if (currentPassword === newPassword) {
      throw this.httpError('Kata sandi baru harus berbeda dari kata sandi saat ini', 400);
    }

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        passwordHash: true
      }
    });

    if (!existing || existing.role !== UserRoleType.SUPER_ADMIN) {
      throw this.httpError('Profil Super Administrator tidak ditemukan', 404);
    }

    const isMatch = await bcrypt.compare(currentPassword, existing.passwordHash);
    if (!isMatch) {
      throw this.httpError('Kata sandi saat ini tidak sesuai', 401);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const passwordChangedAt = new Date();
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt },
      select: { passwordChangedAt: true }
    });

    const token = jwt.sign(
      {
        userId: existing.id,
        tenantId: null,
        role: UserRoleType.SUPER_ADMIN,
        subRole: null,
        email: existing.email,
        fullName: existing.fullName,
        pwdAt: updatedUser.passwordChangedAt?.getTime() ?? null,
        tokenType: 'staff'
      },
      config.jwt.accessSecret,
      { expiresIn: '5h' }
    );

    await prisma.auditLog
      .create({
        data: {
          tenantId: null,
          userId,
          action: AuditAction.UPDATE,
          entity: 'SUPER_ADMIN_PASSWORD',
          entityId: userId,
          details: JSON.stringify({
            email: existing.email,
            changedAt: passwordChangedAt.toISOString()
          })
        }
      })
      .catch(() => {});

    return { updated: true, token };
  }
}
