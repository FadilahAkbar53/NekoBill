import { prisma } from '../../lib/prisma.js';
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

  async deleteRegion(tenantId: string, id: string) {
    const odcCount = await prisma.odc.count({
      where: { tenantId, regionId: id }
    });
    if (odcCount > 0) {
      throw new Error('Wilayah tidak dapat dihapus karena masih memiliki ODC aktif');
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

  async deleteOdc(tenantId: string, id: string) {
    const odpCount = await prisma.odp.count({
      where: { tenantId, odcId: id }
    });
    if (odpCount > 0) {
      throw new Error('ODC tidak dapat dihapus karena masih memiliki ODP aktif');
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

