import { Request, Response, NextFunction } from 'express';
import { TenantService } from './tenant.service.js';

const service = new TenantService();

export class TenantController {
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getProfile(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updateProfile(req.tenantId!, req.body);
      return res.json({
        success: true,
        message: 'Profil ISP berhasil diperbarui',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }
}

