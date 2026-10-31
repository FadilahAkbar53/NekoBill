import { prisma } from '../../lib/prisma.js';
import { CustomerStatus } from '@isp/shared';

export class TenantService {
  async getProfile(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: {
            customers: { where: { status: CustomerStatus.ACTIVE } },
            users: { where: { isActive: true } },
            odps: true
          }
        }
      }
    });

    if (!tenant) throw new Error('Data profil ISP tidak ditemukan');

    return {
      id: tenant.id,
      name: tenant.name,
      code: tenant.code,
      subdomain: tenant.subdomain,
      status: tenant.status,
      planTier: tenant.planTier,
      phone: tenant.phone,
      email: tenant.email,
      address: tenant.address,
      logoUrl: tenant.logoUrl,
      invoiceHeader: tenant.invoiceHeader,
      invoiceFooter: tenant.invoiceFooter,
      maxCustomers: tenant.maxCustomers,
      maxStaff: tenant.maxStaff,
      activeCustomerCount: tenant._count.customers,
      activeStaffCount: tenant._count.users,
      totalOdpCount: tenant._count.odps,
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
    }
  ) {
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

