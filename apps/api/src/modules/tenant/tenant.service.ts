import { prisma } from '../../lib/prisma.js';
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
            odps: true
          }
        }
      }
    });

    if (!tenant) throw new Error('Data profil ISP tidak ditemukan');

    // Query Owner User of this tenant
    const ownerUser = await prisma.user.findFirst({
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
    });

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

