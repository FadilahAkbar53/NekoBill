import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import { CustomerStatus, UserRoleType } from '@isp/shared';

export class TenantService {
  async getProfile(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: {
            customers: { where: { status: CustomerStatus.ACTIVE } },
            users: { where: { isActive: true } },
            regions: true,
            odcs: true,
            odps: true
          }
        }
      }
    });

    if (!tenant) throw httpError('Data profil ISP tidak ditemukan', 404);

    // Query Owner User of this tenant & billing metadata
    const [ownerUser, isolatedCount, tenantMetaRows] = await Promise.all([
      prisma.user.findFirst({
        where: {
          tenantId,
          role: UserRoleType.OWNER
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true
        }
      }),
      prisma.customer.count({
        where: { tenantId, status: CustomerStatus.ISOLATED }
      }),
      prisma.$queryRawUnsafe<any[]>(
        `SELECT t.billing_model, t.price_per_subscriber, t.partnership_billing_day,
                p.billing_model as plan_billing_model, p.price_per_subscriber as plan_price_per_subscriber, p.is_unlimited_customers
         FROM tenants t
         LEFT JOIN saas_plans p ON UPPER(p.code) = UPPER(t."planTier"::text)
         WHERE t.id = $1 LIMIT 1;`,
        tenantId
      ).catch(() => [])
    ]);

    const meta = tenantMetaRows?.[0] || {};
    const billingModel = String(
      meta.billing_model ||
        meta.plan_billing_model ||
        (String(tenant.planTier) === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
    ).toUpperCase();
    const isUnlimitedCustomers =
      billingModel === 'PER_SUBSCRIBER' || Boolean(meta.is_unlimited_customers) || tenant.maxCustomers <= 0;
    const pricePerSubscriber =
      meta.price_per_subscriber !== null && meta.price_per_subscriber !== undefined
        ? Number(meta.price_per_subscriber)
        : Number(meta.plan_price_per_subscriber || 0);
    const partnershipBillingDay = Number(meta.partnership_billing_day || 1);
    const activeCustomerCount = tenant._count.customers;
    const billableCustomerCount = activeCustomerCount + isolatedCount;

    return {
      id: tenant.id,
      name: tenant.name,
      code: tenant.code,
      subdomain: tenant.subdomain,
      status: tenant.status,
      planTier: tenant.planTier,
      billingModel,
      isUnlimitedCustomers,
      pricePerSubscriber,
      partnershipBillingDay,
      phone: tenant.phone,
      email: tenant.email,
      address: tenant.address,
      logoUrl: tenant.logoUrl,
      invoiceHeader: tenant.invoiceHeader,
      invoiceFooter: tenant.invoiceFooter,
      maxCustomers: tenant.maxCustomers,
      maxStaff: tenant.maxStaff,
      activeCustomerCount,
      isolatedCustomerCount: isolatedCount,
      billableCustomerCount,
      estimatedMonthlyBill: billingModel === 'PER_SUBSCRIBER' ? billableCustomerCount * pricePerSubscriber : null,
      activeStaffCount: tenant._count.users,
      totalRegionCount: tenant._count.regions,
      totalOdcCount: tenant._count.odcs,
      totalOdpCount: tenant._count.odps,
      ownerName: ownerUser?.fullName || '',
      ownerEmail: ownerUser?.email || '',
      ownerPhone: ownerUser?.phone || '',
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt
    };
  }

  async updateProfile(
    tenantId: string,
    data: {
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      logoUrl?: string;
      invoiceHeader?: string;
      invoiceFooter?: string;
      ownerName?: string;
      ownerPhone?: string;
    }
  ) {
    // If ownerName or ownerPhone is provided, update the OWNER user of this tenant
    if (data.ownerName !== undefined || data.ownerPhone !== undefined) {
      const ownerUser = await prisma.user.findFirst({
        where: { tenantId, role: UserRoleType.OWNER }
      });

      if (ownerUser) {
        await prisma.user.update({
          where: { id: ownerUser.id },
          data: {
            ...(data.ownerName ? { fullName: data.ownerName.trim() } : {}),
            ...(data.ownerPhone !== undefined ? { phone: data.ownerPhone ? data.ownerPhone.trim() : null } : {})
          }
        });
      }
    }

    return prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(data.name ? { name: data.name.trim() } : {}),
        ...(data.phone ? { phone: data.phone.trim() } : {}),
        ...(data.email ? { email: data.email.trim().toLowerCase() } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
        ...(data.invoiceHeader !== undefined ? { invoiceHeader: data.invoiceHeader } : {}),
        ...(data.invoiceFooter !== undefined ? { invoiceFooter: data.invoiceFooter } : {})
      }
    });
  }
}

