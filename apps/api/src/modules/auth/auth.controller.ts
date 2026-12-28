import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service.js';
import { staffLoginSchema, customerLoginSchema, tenantRegisterSchema } from '@isp/shared';

const authService = new AuthService();

function extractRequestMeta(req: Request) {
  // Use Express req.ip (honors trust proxy=1) to prevent X-Forwarded-For spoofing in audit logs
  const rawIp = req.ip || req.socket?.remoteAddress || '';
  const ipAddress = rawIp ? rawIp.replace(/^::ffff:/, '').slice(0, 128) : undefined;
  const rawUa = req.headers['user-agent'];
  const userAgent = typeof rawUa === 'string' ? rawUa.slice(0, 512) : undefined;
  return { ipAddress, userAgent };
}

export class AuthController {
  async superAdminLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !email.includes('@') || password.length < 6) {
        return res.status(400).json({ success: false, message: 'Email valid dan kata sandi (min 6 karakter) wajib diisi' });
      }
      const result = await authService.superAdminLogin({ email, password }, extractRequestMeta(req));
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async staffLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = staffLoginSchema.parse(req.body);
      const result = await authService.staffLogin(validated, extractRequestMeta(req));
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async customerLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = customerLoginSchema.parse(req.body);
      const result = await authService.customerLogin(validated, extractRequestMeta(req));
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

