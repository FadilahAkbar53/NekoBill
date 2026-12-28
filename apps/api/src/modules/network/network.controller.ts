import { Request, Response, NextFunction } from 'express';
import { NetworkService } from './network.service.js';
import { regionSchema, odcSchema, odpSchema } from '@isp/shared';

const service = new NetworkService();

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
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateRegion(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updateRegion(req.tenantId!, req.params.id as string, req.body);
      return res.json({ success: true, message: 'Wilayah berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteRegion(req: Request, res: Response, next: NextFunction) {
    try {
      await service.deleteRegion(req.tenantId!, req.params.id as string);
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
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateOdc(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updateOdc(req.tenantId!, req.params.id as string, req.body);
      return res.json({ success: true, message: 'ODC berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteOdc(req: Request, res: Response, next: NextFunction) {
    try {
      await service.deleteOdc(req.tenantId!, req.params.id as string);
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
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateOdp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updateOdp(req.tenantId!, req.params.id as string, req.body);
      return res.json({ success: true, message: 'ODP berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deleteOdp(req: Request, res: Response, next: NextFunction) {
    try {
      await service.deleteOdp(req.tenantId!, req.params.id as string);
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
