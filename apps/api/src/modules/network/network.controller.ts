import { Request, Response, NextFunction } from 'express';
import { NetworkService } from './network.service.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { AuditAction, regionSchema, odcSchema, odpSchema } from '@isp/shared';

const service = new NetworkService();

const logNetwork = (
  req: Request,
  action: AuditAction,
  entity: 'REGION' | 'ODC' | 'ODP',
  entityId: string | null,
  details: Record<string, unknown>
) => {
  void recordAuditLog({
    tenantId: req.tenantId!,
    userId: req.user?.userId || null,
    action,
    entity,
    entityId,
    details,
    ipAddress: req.ip || null,
    userAgent: req.headers['user-agent'] || null
  });
};

export class NetworkController {
  // REGIONS
  async getRegions(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getRegions(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createRegion(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = regionSchema.parse(req.body);
      const result = await service.createRegion(req.tenantId!, validated);
      logNetwork(req, AuditAction.CREATE, 'REGION', result?.id || null, {
        summary: `Menambahkan wilayah layanan ${validated.name}`,
        name: validated.name
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateRegion(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const result = await service.updateRegion(req.tenantId!, id, req.body);
      logNetwork(req, AuditAction.UPDATE, 'REGION', id, {
        summary: `Memperbarui wilayah layanan ${result?.name || id}`,
        name: result?.name
      });
      return res.json({ success: true, message: 'Wilayah berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteRegion(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      await service.deleteRegion(req.tenantId!, id);
      logNetwork(req, AuditAction.DELETE, 'REGION', id, {
        summary: 'Menghapus wilayah layanan'
      });
      return res.json({ success: true, message: 'Wilayah berhasil dihapus' });
    } catch (error) {
      return next(error);
    }
  }

  // ODC
  async getOdcs(req: Request, res: Response, next: NextFunction) {
    try {
      const regionId = req.query.regionId as string | undefined;
      const result = await service.getOdcs(req.tenantId!, regionId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createOdc(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = odcSchema.parse(req.body);
      const result = await service.createOdc(req.tenantId!, validated);
      logNetwork(req, AuditAction.CREATE, 'ODC', result?.id || null, {
        summary: `Menambahkan kabinet ODC ${validated.code} (${validated.name})`,
        code: validated.code,
        name: validated.name
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateOdc(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const result = await service.updateOdc(req.tenantId!, id, req.body);
      logNetwork(req, AuditAction.UPDATE, 'ODC', id, {
        summary: `Memperbarui kabinet ODC ${result?.code || id}`,
        code: result?.code,
        name: result?.name
      });
      return res.json({ success: true, message: 'ODC berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteOdc(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      await service.deleteOdc(req.tenantId!, id);
      logNetwork(req, AuditAction.DELETE, 'ODC', id, {
        summary: 'Menghapus kabinet ODC'
      });
      return res.json({ success: true, message: 'ODC berhasil dihapus' });
    } catch (error) {
      return next(error);
    }
  }

  // ODP
  async getOdps(req: Request, res: Response, next: NextFunction) {
    try {
      const odcId = req.query.odcId as string | undefined;
      const result = await service.getOdps(req.tenantId!, odcId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createOdp(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = odpSchema.parse(req.body);
      const result = await service.createOdp(req.tenantId!, validated);
      logNetwork(req, AuditAction.CREATE, 'ODP', result?.id || null, {
        summary: `Menambahkan titik ODP ${validated.code} (${validated.name})`,
        code: validated.code,
        name: validated.name
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateOdp(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const result = await service.updateOdp(req.tenantId!, id, req.body);
      logNetwork(req, AuditAction.UPDATE, 'ODP', id, {
        summary: `Memperbarui titik ODP ${result?.code || id}`,
        code: result?.code,
        name: result?.name
      });
      return res.json({ success: true, message: 'ODP berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteOdp(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      await service.deleteOdp(req.tenantId!, id);
      logNetwork(req, AuditAction.DELETE, 'ODP', id, {
        summary: 'Menghapus titik ODP'
      });
      return res.json({ success: true, message: 'ODP berhasil dihapus' });
    } catch (error) {
      return next(error);
    }
  }

  async getAvailablePorts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getAvailablePorts(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getMapTopology(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getMapTopology(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async resolveMapLink(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.resolveMapLink(String(req.body?.url || ''));
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}
