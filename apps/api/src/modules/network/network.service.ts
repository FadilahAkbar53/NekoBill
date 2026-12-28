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
    if (input.latitude !== undefined && input.latitude !== null) {
      const lat = Number(input.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw httpError('Latitude harus berupa angka antara -90 dan 90', 400);
      }
      input.latitude = lat;
    }
    if (input.longitude !== undefined && input.longitude !== null) {
      const lng = Number(input.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw httpError('Longitude harus berupa angka antara -180 dan 180', 400);
      }
      input.longitude = lng;
    }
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
    if (input.latitude !== undefined && input.latitude !== null) {
      const lat = Number(input.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw httpError('Latitude harus berupa angka antara -90 dan 90', 400);
      }
      input.latitude = lat;
    }
    if (input.longitude !== undefined && input.longitude !== null) {
      const lng = Number(input.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw httpError('Longitude harus berupa angka antara -180 dan 180', 400);
      }
      input.longitude = lng;
    }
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

  // ---------------------------------------------------------
  // MAP TOPOLOGY (ODC -> ODP -> Ports -> Customers)
  // ---------------------------------------------------------
  async getMapTopology(tenantId: string) {
    const [regions, odcs, odps] = await Promise.all([
      prisma.region.findMany({
        where: { tenantId },
        select: { id: true, code: true, name: true },
        orderBy: { name: 'asc' }
      }),
      prisma.odc.findMany({
        where: { tenantId },
        include: {
          region: { select: { id: true, code: true, name: true } },
          _count: { select: { odps: true } }
        },
        orderBy: { code: 'asc' }
      }),
      prisma.odp.findMany({
        where: { tenantId },
        include: {
          odc: {
            select: {
              id: true,
              code: true,
              name: true,
              latitude: true,
              longitude: true,
              region: { select: { id: true, code: true, name: true } }
            }
          },
          ports: {
            orderBy: { portNumber: 'asc' },
            select: {
              id: true,
              portNumber: true,
              isUsed: true,
              customerService: {
                select: {
                  id: true,
                  status: true,
                  pppoeUsername: true,
                  package: {
                    select: { id: true, name: true, speedMbps: true }
                  },
                  customer: {
                    select: {
                      id: true,
                      customerNumber: true,
                      fullName: true,
                      phone: true,
                      status: true,
                      installationAddress: true
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: { code: 'asc' }
      })
    ]);

    const mappedOdps = odps.map((odp) => {
      const ports = odp.ports.map((p) => ({
        id: p.id,
        portNumber: p.portNumber,
        isUsed: p.isUsed,
        pppoeUsername: p.customerService?.pppoeUsername || null,
        serviceStatus: p.customerService?.status || null,
        packageName: p.customerService?.package?.name || null,
        speedMbps: p.customerService?.package?.speedMbps || null,
        customer: p.customerService?.customer || null
      }));
      const usedPorts = ports.filter((p) => p.isUsed).length;
      return {
        id: odp.id,
        odcId: odp.odcId,
        code: odp.code,
        name: odp.name,
        latitude: odp.latitude,
        longitude: odp.longitude,
        totalPorts: odp.totalPorts,
        usedPorts,
        availablePorts: odp.totalPorts - usedPorts,
        isFull: usedPorts >= odp.totalPorts,
        odc: odp.odc,
        ports
      };
    });

    const odpsByOdc = new Map<string, typeof mappedOdps>();
    for (const odp of mappedOdps) {
      const list = odpsByOdc.get(odp.odcId) || [];
      list.push(odp);
      odpsByOdc.set(odp.odcId, list);
    }

    const mappedOdcs = odcs.map((odc) => {
      const childOdps = odpsByOdc.get(odc.id) || [];
      const totalPorts = childOdps.reduce((sum, o) => sum + o.totalPorts, 0);
      const usedPorts = childOdps.reduce((sum, o) => sum + o.usedPorts, 0);
      return {
        id: odc.id,
        regionId: odc.regionId,
        code: odc.code,
        name: odc.name,
        description: odc.description,
        latitude: odc.latitude,
        longitude: odc.longitude,
        region: odc.region,
        odpCount: childOdps.length,
        totalPorts,
        usedPorts,
        availablePorts: totalPorts - usedPorts
      };
    });

    return {
      regions,
      odcs: mappedOdcs,
      odps: mappedOdps
    };
  }

  // ---------------------------------------------------------
  // RESOLVE SHAREABLE MAP LINKS (incl. maps.app.goo.gl / goo.gl)
  // ---------------------------------------------------------
  private extractCoordsFromUrlOrText(
    raw: string
  ): { latitude: number; longitude: number; precision: 'pin' | 'viewport'; source: string } | null {
    const text = raw.trim();
    let decoded = text;
    try {
      decoded = decodeURIComponent(text);
    } catch {
      decoded = text;
    }

    const tryPair = (latRaw: string, lngRaw: string, precision: 'pin' | 'viewport', source: string) => {
      const lat = Number(latRaw);
      const lng = Number(lngRaw);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), precision, source };
      }
      return null;
    };

    // 1. Google Maps exact pin (!8m2!3dLAT!4dLNG or !3dLAT!4dLNG)
    const gmData =
      text.match(/!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i) ||
      text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
    if (gmData) {
      const p = tryPair(gmData[1], gmData[2], 'pin', 'Pin Google Maps');
      if (p) return p;
    }

    // 2. OpenStreetMap ?mlat=..&mlon=..
    const mlat = text.match(/[?&]mlat=(-?\d+(?:\.\d+)?)/i);
    const mlon = text.match(/[?&]mlon=(-?\d+(?:\.\d+)?)/i);
    if (mlat && mlon) {
      const p = tryPair(mlat[1], mlon[1], 'pin', 'Pin OpenStreetMap');
      if (p) return p;
    }

    // 3. Google Maps path coordinates (/maps/search/LAT,+LNG or /maps/place/LAT,+LNG)
    const pathPin = decoded.match(/\/maps\/(?:search|place)\/\+?(-?\d+(?:\.\d+)?)\s*[,]\s*[+\s]*(-?\d+(?:\.\d+)?)/i);
    if (pathPin) {
      const p = tryPair(pathPin[1], pathPin[2], 'pin', 'Pin Google Maps');
      if (p) return p;
    }

    // 4. Google Maps ?q=lat,lng / ?ll=lat,lng / ?query=lat,lng / ?destination= / ?center= (incl. ,+ / %2C)
    const qPair = decoded.match(
      /[?&](?:q|ll|query|destination|center)=\+?(-?\d+(?:\.\d+)?)\s*[,]\s*[+\s]*(-?\d+(?:\.\d+)?)/i
    );
    if (qPair) {
      const p = tryPair(qPair[1], qPair[2], 'pin', 'Pin Google Maps');
      if (p) return p;
    }

    // 5. DMS coordinates (e.g. 7°03'04.4"S 107°45'18.5"E)
    const dms = decoded.match(
      /(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]?\s*([NS])[\s,+]+(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]?\s*([EW])/i
    );
    if (dms) {
      let lat = Number(dms[1]) + Number(dms[2]) / 60 + Number(dms[3]) / 3600;
      let lng = Number(dms[5]) + Number(dms[6]) / 60 + Number(dms[7]) / 3600;
      if (dms[4].toUpperCase() === 'S') lat = -lat;
      if (dms[8].toUpperCase() === 'W') lng = -lng;
      const p = tryPair(String(lat), String(lng), 'pin', 'Koordinat DMS');
      if (p) return p;
    }

    // 6. OpenStreetMap hash #map=zoom/lat/lng (viewport)
    const osmHash = text.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/i);
    if (osmHash) {
      const p = tryPair(osmHash[1], osmHash[2], 'viewport', 'Pusat peta OSM');
      if (p) return p;
    }

    // 7. Google Maps viewport (@lat,lng) — fallback only
    const gmAt = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (gmAt) {
      const p = tryPair(gmAt[1], gmAt[2], 'viewport', 'Pusat layar Google Maps');
      if (p) return p;
    }

    return null;
  }

  private isAllowedMapHost(hostname: string): boolean {
    const h = hostname.toLowerCase();
    return (
      h === 'maps.app.goo.gl' ||
      h === 'goo.gl' ||
      h === 'google.com' ||
      h === 'www.google.com' ||
      h === 'maps.google.com' ||
      h === 'google.co.id' ||
      h === 'www.google.co.id' ||
      h === 'maps.google.co.id' ||
      h === 'openstreetmap.org' ||
      h === 'www.openstreetmap.org' ||
      h === 'osm.org'
    );
  }

  async resolveMapLink(rawUrl: string) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      throw httpError('Link peta wajib diisi', 400);
    }

    // Try direct extraction first (no network call needed)
    const direct = this.extractCoordsFromUrlOrText(trimmed);
    if (direct) {
      return { ...direct, resolvedUrl: trimmed };
    }

    let currentUrl: URL;
    try {
      currentUrl = new URL(trimmed);
    } catch {
      throw httpError('Format link peta tidak valid', 400);
    }

    if (currentUrl.protocol !== 'https:' && currentUrl.protocol !== 'http:') {
      throw httpError('Protokol link tidak diizinkan', 400);
    }
    if (!this.isAllowedMapHost(currentUrl.hostname)) {
      throw httpError('Domain link tidak didukung. Gunakan link Google Maps atau OpenStreetMap.', 400);
    }

    // Follow up to 5 redirects manually, verifying every hop host (SSRF-safe)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      for (let hop = 0; hop < 5; hop++) {
        const res = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'NekoBill-MapResolver/1.0'
          }
        });

        const location = res.headers.get('location');
        if (location && res.status >= 300 && res.status < 400) {
          const nextUrl = new URL(location, currentUrl);
          if (nextUrl.protocol !== 'https:' && nextUrl.protocol !== 'http:') {
            throw httpError('Redirect link peta tidak valid', 400);
          }
          if (!this.isAllowedMapHost(nextUrl.hostname)) {
            throw httpError('Tujuan redirect link tidak diizinkan', 400);
          }
          const found = this.extractCoordsFromUrlOrText(nextUrl.toString());
          if (found) {
            return { ...found, resolvedUrl: nextUrl.toString() };
          }
          currentUrl = nextUrl;
          continue;
        }

        // Check final response URL or meta/canonical URL inside small HTML snippet
        const urlCoords = this.extractCoordsFromUrlOrText(res.url || currentUrl.toString());
        if (urlCoords) {
          return { ...urlCoords, resolvedUrl: res.url || currentUrl.toString() };
        }
        const html = (await res.text()).slice(0, 20000);
        const metaCoords = this.extractCoordsFromUrlOrText(html);
        if (metaCoords) {
          return { ...metaCoords, resolvedUrl: currentUrl.toString() };
        }
        break;
      }
    } catch (err: any) {
      if (err?.statusCode) throw err;
      throw httpError('Gagal membaca link pendek peta. Silakan salin link lengkap dari browser.', 400);
    } finally {
      clearTimeout(timer);
    }

    throw httpError('Koordinat tidak ditemukan di dalam link tersebut. Gunakan link Google Maps/OpenStreetMap yang berisi titik lokasi.', 400);
  }
}

