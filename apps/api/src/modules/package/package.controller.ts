import { Request, Response, NextFunction } from 'express';
import { PackageService } from './package.service.js';
import { servicePackageSchema } from '@isp/shared';

const service = new PackageService();

export class PackageController {
  async getPackages(req: Request, res: Response, next: NextFunction) {
    try {
      const onlyActive = req.query.active === 'true';
      const regionId = typeof req.query.regionId === 'string' ? req.query.regionId : undefined;
      const result = await service.getPackages(req.tenantId!, onlyActive, regionId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createPackage(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = servicePackageSchema.parse(req.body);
      const result = await service.createPackage(req.tenantId!, validated);
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updatePackage(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = servicePackageSchema.partial().parse(req.body);
      const result = await service.updatePackage(req.tenantId!, req.params.id as string, validated);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async toggleActive(req: Request, res: Response, next: NextFunction) {
    try {
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Field isActive wajib bertipe boolean (true/false)' });
      }
      const result = await service.toggleActive(req.tenantId!, req.params.id as string, isActive);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deletePackage(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.deletePackage(req.tenantId!, req.params.id as string);
      return res.json({ success: true, message: 'Paket berhasil dihapus', data: result });
    } catch (error) {
      return next(error);
    }
  }
}
