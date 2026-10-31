import { Request, Response, NextFunction } from 'express';
import { UserRoleType } from '@isp/shared';

export function enforceTenantContext(req: Request, res: Response, next: NextFunction) {
  // Super Admin can operate globally or impersonate
  if (req.user?.role === UserRoleType.SUPER_ADMIN) {
    const headerTenant = req.headers['x-tenant-id'] as string;
    if (headerTenant) {
      req.tenantId = headerTenant;
    }
    return next();
  }

  // For regular staff and customers, tenantId MUST be set from their token
  if (!req.tenantId) {
    return res.status(403).json({
      success: false,
      message: 'Konteks tenant (ISP) tidak terdeteksi atau tidak valid'
    });
  }

  return next();
}

