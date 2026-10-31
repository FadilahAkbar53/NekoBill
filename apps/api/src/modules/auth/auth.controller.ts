import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service.js';
import { staffLoginSchema, customerLoginSchema, tenantRegisterSchema } from '@isp/shared';

const authService = new AuthService();

export class AuthController {
  async staffLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = staffLoginSchema.parse(req.body);
      const result = await authService.staffLogin(validated);
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async customerLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = customerLoginSchema.parse(req.body);
      const result = await authService.customerLogin(validated);
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async registerTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = tenantRegisterSchema.parse(req.body);
      const result = await authService.registerTenant(validated);
      return res.status(201).json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Tidak terautentikasi' });
      }
      const result = await authService.getMe(req.user.userId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}

