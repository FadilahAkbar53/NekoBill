import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import { servicePackageSchema } from '@isp/shared';
import { z } from 'zod';

export class PackageService {
  private hasEnsuredQrisColumn = false;

  async ensureQrisColumn() {
    if (this.hasEnsuredQrisColumn) return;
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE service_packages ADD COLUMN IF NOT EXISTS qris_image_url TEXT;`
      );
      this.hasEnsuredQrisColumn = true;
    } catch (err) {
      console.error('[PackageService] ensureQrisColumn error:', err);
    }
  }

  async getQrisMap(tenantId: string): Promise<Record<string, string | null>> {
    await this.ensureQrisColumn();
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, qris_image_url FROM service_packages WHERE "tenantId" = $1;`,
        tenantId
      );
      const map: Record<string, string | null> = {};
      for (const r of rows) {
        map[String(r.id)] = r.qris_image_url || null;
      }
      return map;
    } catch {
      return {};
    }
  }

  private async assertTenantRegions(tx: any, tenantId: string, regionIds: string[]) {
    const uniqueIds = Array.from(new Set(regionIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    const found = await tx.region.findMany({
      where: { tenantId, id: { in: uniqueIds } },
      select: { id: true }
    });
    if (found.length !== uniqueIds.length) {
      const err: any = new Error('Satu atau lebih wilayah yang dipilih tidak valid atau bukan milik ISP Anda');
      err.statusCode = 400;
      throw err;
    }
    return uniqueIds;
  }

  async getPackages(tenantId: string, onlyActive = false, regionId?: string) {
    await this.ensureQrisColumn();
    const where: any = {
      tenantId,
      ...(onlyActive ? { isActive: true } : {})
    };

    if (regionId === 'GLOBAL') {
      where.regions = { none: {} };
    } else if (regionId && regionId !== 'ALL') {
      where.OR = [
        { regions: { none: {} } },
        { regions: { some: { regionId } } }
      ];
    }

    const [packages, qrisMap] = await Promise.all([
      prisma.servicePackage.findMany({
        where,
        include: {
          _count: {
            select: { customerServices: true }
          },
          regions: {
            include: {
              region: { select: { id: true, code: true, name: true } }
            }
          }
        },
        orderBy: { monthlyFee: 'asc' }
      }),
      this.getQrisMap(tenantId)
    ]);

    return packages.map((pkg) => {
      const regions = (pkg.regions || []).map((r) => r.region);
      return {
        ...pkg,
        regions,
        regionIds: regions.map((r) => r.id),
        isGlobal: regions.length === 0,
        qrisImageUrl: qrisMap[pkg.id] || null
      };
    });
  }

  async createPackage(tenantId: string, input: z.infer<typeof servicePackageSchema>) {
    await this.ensureQrisColumn();
    const created = await prisma.$transaction(async (tx) => {
      const validRegionIds = await this.assertTenantRegions(tx, tenantId, input.regionIds || []);
      const pkg = await tx.servicePackage.create({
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

      if (validRegionIds.length > 0) {
        await tx.servicePackageRegion.createMany({
          data: validRegionIds.map((regionId) => ({ packageId: pkg.id, regionId }))
        });
      }

      return tx.servicePackage.findUnique({
        where: { id: pkg.id },
        include: {
          regions: { include: { region: { select: { id: true, code: true, name: true } } } }
        }
      });
    });

    const qrisUrl = input.qrisImageUrl?.trim() || null;
    if (qrisUrl && created) {
      await prisma.$executeRawUnsafe(
        `UPDATE service_packages SET qris_image_url = $1::text WHERE id = $2 AND "tenantId" = $3;`,
        qrisUrl,
        created.id,
        tenantId
      );
    }

    const regions = (created?.regions || []).map((r) => r.region);
    return {
      ...created,
      regions,
      regionIds: regions.map((r) => r.id),
      isGlobal: regions.length === 0,
      qrisImageUrl: qrisUrl
    };
  }

  async updatePackage(tenantId: string, id: string, input: Partial<z.infer<typeof servicePackageSchema>>) {
    await this.ensureQrisColumn();
    const { qrisImageUrl, regionIds, ...prismaFields } = input;
    const updated = await prisma.$transaction(async (tx) => {
      const pkg = await tx.servicePackage.update({
        where: { id, tenantId },
        data: prismaFields
      });

      if (regionIds !== undefined) {
        const validRegionIds = await this.assertTenantRegions(tx, tenantId, regionIds);
        await tx.servicePackageRegion.deleteMany({ where: { packageId: pkg.id } });
        if (validRegionIds.length > 0) {
          await tx.servicePackageRegion.createMany({
            data: validRegionIds.map((regionId) => ({ packageId: pkg.id, regionId }))
          });
        }
      }

      return tx.servicePackage.findUnique({
        where: { id: pkg.id },
        include: {
          regions: { include: { region: { select: { id: true, code: true, name: true } } } }
        }
      });
    });

    if (qrisImageUrl !== undefined) {
      const cleanQr = qrisImageUrl?.trim() || null;
      await prisma.$executeRawUnsafe(
        `UPDATE service_packages SET qris_image_url = $1::text WHERE id = $2 AND "tenantId" = $3;`,
        cleanQr,
        id,
        tenantId
      );
      const regions = (updated?.regions || []).map((r) => r.region);
      return {
        ...updated,
        regions,
        regionIds: regions.map((r) => r.id),
        isGlobal: regions.length === 0,
        qrisImageUrl: cleanQr
      };
    }

    const qrisMap = await this.getQrisMap(tenantId);
    const regions = (updated?.regions || []).map((r) => r.region);
    return {
      ...updated,
      regions,
      regionIds: regions.map((r) => r.id),
      isGlobal: regions.length === 0,
      qrisImageUrl: qrisMap[id] || null
    };
  }

  async toggleActive(tenantId: string, id: string, isActive: boolean) {
    return prisma.servicePackage.update({
      where: { id, tenantId },
      data: { isActive }
    });
  }

  async deletePackage(tenantId: string, id: string) {
    const customerCount = await prisma.customerService.count({
      where: { packageId: id }
    });
    if (customerCount > 0) {
      throw httpError('Paket tidak dapat dihapus karena masih digunakan oleh pelanggan aktif. Silakan nonaktifkan paket ini jika tidak ingin ditawarkan lagi.', 409);
    }
    return prisma.servicePackage.delete({
      where: { id, tenantId }
    });
  }
}

