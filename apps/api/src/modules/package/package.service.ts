import { prisma } from '../../lib/prisma.js';
import { servicePackageSchema } from '@isp/shared';
import { z } from 'zod';

export class PackageService {
  async getPackages(tenantId: string, onlyActive = false) {
    return prisma.servicePackage.findMany({
      where: {
        tenantId,
        ...(onlyActive ? { isActive: true } : {})
      },
      include: {
        _count: {
          select: { customerServices: true }
        }
      },
      orderBy: { monthlyFee: 'asc' }
    });
  }

  async createPackage(tenantId: string, input: z.infer<typeof servicePackageSchema>) {
    return prisma.servicePackage.create({
      data: {
        tenantId,
        name: input.name.trim(),
        speedMbps: input.speedMbps,
        monthlyFee: input.monthlyFee,
        installationFeeDefault: input.installationFeeDefault,
        serviceType: input.serviceType,
        isActive: input.isActive,
        description: input.description
      }
    });
  }

  async updatePackage(tenantId: string, id: string, input: Partial<z.infer<typeof servicePackageSchema>>) {
    return prisma.servicePackage.update({
      where: { id, tenantId },
      data: input
    });
  }

  async toggleActive(tenantId: string, id: string, isActive: boolean) {
    return prisma.servicePackage.update({
      where: { id, tenantId },
      data: { isActive }
    });
  }
}

