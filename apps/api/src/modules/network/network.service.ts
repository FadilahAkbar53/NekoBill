import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import { regionSchema, odcSchema, odpSchema } from '@isp/shared';
import { z } from 'zod';

export class NetworkService {
  // ---------------------------------------------------------
  // REGIONS
  // ---------------------------------------------------------
  async getRegions(tenantId: string) {
    return prisma.region.findMany({
      where: { tenantId },
      include: {
        _count: {
          select: { odcs: true }
        }
      },
      orderBy: { name: 'asc' }
    });
  }

  async createRegion(tenantId: string, input: z.infer<typeof regionSchema>) {
    return prisma.region.create({
      data: {
        tenantId,
        code: input.code.toUpperCase().trim(),
        name: input.name.trim(),
        description: input.description
      }
    });
  }

  async updateRegion(tenantId: string, id: string, input: Partial<z.infer<typeof regionSchema>>) {
    return prisma.region.update({
      where: { id, tenantId },
      data: {
        ...(input.code ? { code: input.code.toUpperCase().trim() } : {}),
        ...(input.name ? { name: input.name.trim() } : {}),
        description: input.description
      }
    });
  }

  async deleteRegion(tenantId: string, id: string) {
    const odcCount = await prisma.odc.count({
      where: { tenantId, regionId: id }
    });
    if (odcCount > 0) {
      throw httpError('Wilayah tidak dapat dihapus karena masih memiliki ODC aktif', 409);
    }
    return prisma.region.delete({
      where: { id, tenantId }
    });
  }

  // ---------------------------------------------------------
  // ODC
  // ---------------------------------------------------------
  async getOdcs(tenantId: string, regionId?: string) {
    return prisma.odc.findMany({
      where: {
        tenantId,
        ...(regionId ? { regionId } : {})
      },
      include: {
        region: { select: { id: true, name: true, code: true } },
        _count: { select: { odps: true } }
      },
      orderBy: { code: 'asc' }
    });
  }

  async createOdc(tenantId: string, input: z.infer<typeof odcSchema>) {
    const region = await prisma.region.findFirst({
      where: { id: input.regionId, tenantId },
      select: { id: true }
    });
    if (!region) {
      const err: any = new Error('Wilayah tidak ditemukan atau bukan milik ISP Anda');
      err.statusCode = 404;
      throw err;
    }
    return prisma.odc.create({
      data: {
        tenantId,
        regionId: input.regionId,
        code: input.code.toUpperCase().trim(),
        name: input.name.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        description: input.description
      }
    });
  }

  async updateOdc(tenantId: string, id: string, input: Partial<z.infer<typeof odcSchema>>) {
    if (input.regionId) {
      const region = await prisma.region.findFirst({
        where: { id: input.regionId, tenantId },
        select: { id: true }
      });
      if (!region) {
        const err: any = new Error('Wilayah tidak ditemukan atau bukan milik ISP Anda');
        err.statusCode = 404;
        throw err;
      }
    }
    return prisma.odc.update({
      where: { id, tenantId },
      data: {
        ...(input.regionId ? { regionId: input.regionId } : {}),
        ...(input.code ? { code: input.code.toUpperCase().trim() } : {}),
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        description: input.description
      }
    });
  }

  async deleteOdc(tenantId: string, id: string) {
    const odpCount = await prisma.odp.count({
      where: { tenantId, odcId: id }
    });
    if (odpCount > 0) {
      throw httpError('ODC tidak dapat dihapus karena masih memiliki ODP aktif', 409);
    }
    return prisma.odc.delete({
      where: { id, tenantId }
    });
  }

  // ---------------------------------------------------------
  // ODP & PORTS
  // ---------------------------------------------------------
  async getOdps(tenantId: string, odcId?: string) {
    const odps = await prisma.odp.findMany({
      where: {
        tenantId,
        ...(odcId ? { odcId } : {})
      },
      include: {
        odc: {
          select: {
            id: true,
            name: true,
            code: true,
            region: { select: { id: true, name: true } }
          }
        },
        ports: {
          orderBy: { portNumber: 'asc' },
          select: {
            id: true,
            portNumber: true,
            isUsed: true,
            customerServiceId: true
          }
        }
      },
      orderBy: { code: 'asc' }
    });

    return odps.map((odp) => {
      const usedPorts = odp.ports.filter((p) => p.isUsed).length;
      return {
        ...odp,
        usedPorts,
        availablePorts: odp.totalPorts - usedPorts,
        isFull: usedPorts >= odp.totalPorts
      };
    });
  }

  async createOdp(tenantId: string, input: z.infer<typeof odpSchema>) {
    const odc = await prisma.odc.findFirst({
      where: { id: input.odcId, tenantId },
      select: { id: true }
    });
    if (!odc) {
      const err: any = new Error('ODC tidak ditemukan atau bukan milik ISP Anda');
      err.statusCode = 404;
      throw err;
    }

    const portsCount = input.totalPorts || 8;

    return prisma.$transaction(async (tx) => {
      const odp = await tx.odp.create({
        data: {
          tenantId,
          odcId: input.odcId,
          code: input.code.toUpperCase().trim(),
          name: input.name.trim(),
          totalPorts: portsCount,
          latitude: input.latitude,
          longitude: input.longitude
        }
      });

      // Generate all individual ports (e.g. 1..8)
      const portData = Array.from({ length: portsCount }, (_, i) => ({
        odpId: odp.id,
        portNumber: i + 1,
        isUsed: false
      }));

      await tx.odpPort.createMany({
        data: portData
      });

      return odp;
    });
  }

  async updateOdp(
    tenantId: string,
    id: string,
    input: { odcId?: string; code?: string; name?: string; latitude?: number | null; longitude?: number | null }
  ) {
    if (input.odcId) {
      const odc = await prisma.odc.findFirst({
        where: { id: input.odcId, tenantId },
        select: { id: true }
      });
      if (!odc) {
        const err: any = new Error('ODC tidak ditemukan atau bukan milik ISP Anda');
        err.statusCode = 404;
        throw err;
      }
    }
    return prisma.odp.update({
      where: { id, tenantId },
      data: {
        ...(input.odcId ? { odcId: input.odcId } : {}),
        ...(input.code ? { code: input.code.toUpperCase().trim() } : {}),
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {})
      }
    });
  }

  async deleteOdp(tenantId: string, id: string) {
    return prisma.$transaction(async (tx) => {
      const odp = await tx.odp.findFirst({
        where: { id, tenantId },
        select: { id: true }
      });
      if (!odp) {
        const err: any = new Error('ODP tidak ditemukan atau bukan milik ISP Anda');
        err.statusCode = 404;
        throw err;
      }
      const usedCount = await tx.odpPort.count({
        where: { odpId: id, isUsed: true, odp: { tenantId } }
      });
      if (usedCount > 0) {
        const err: any = new Error('ODP tidak dapat dihapus karena masih ada port yang terhubung ke pelanggan');
        err.statusCode = 409;
        throw err;
      }
      await tx.odpPort.deleteMany({ where: { odpId: id, odp: { tenantId } } });
      return tx.odp.delete({ where: { id, tenantId } });
    });
  }

  async getAvailablePorts(tenantId: string) {
    return prisma.odpPort.findMany({
      where: {
        isUsed: false,
        odp: { tenantId }
      },
      include: {
        odp: {
          select: {
            id: true,
            code: true,
            name: true,
            odc: {
              select: {
                name: true,
                region: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: [
        { odp: { code: 'asc' } },
        { portNumber: 'asc' }
      ]
    });
  }
}

