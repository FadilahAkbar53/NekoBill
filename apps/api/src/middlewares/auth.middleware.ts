import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { UserRoleType, StaffSubRole, CustomerStatus } from '@isp/shared';

interface StaffJwtPayload {
  userId: string;
  tenantId: string | null;
  role: UserRoleType;
  subRole: StaffSubRole | null;
  email: string;
}

interface CustomerJwtPayload {
  customerId: string;
  tenantId: string;
  customerNumber: string;
  status: CustomerStatus;
}

export function requireStaffAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Autentikasi diperlukan' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.accessSecret) as StaffJwtPayload;

    if (!decoded.userId || !decoded.role) {
      return res.status(401).json({ success: false, message: 'Token tidak valid untuk staf' });
    }

    req.user = decoded;
    if (decoded.tenantId) {
      req.tenantId = decoded.tenantId;
    }

    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Sesi kedaluwarsa atau token tidak valid' });
  }
}

export function requireRole(allowedRoles: UserRoleType[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Akses ditolak: izin tidak mencukupi' });
    }
    return next();
  };
}

export function requireCustomerAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Autentikasi pelanggan diperlukan' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.accessSecret) as CustomerJwtPayload;

    if (!decoded.customerId || !decoded.tenantId) {
      return res.status(401).json({ success: false, message: 'Token pelanggan tidak valid' });
    }

    req.customer = decoded;
    req.tenantId = decoded.tenantId;

    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Sesi pelanggan kedaluwarsa atau tidak valid' });
  }
}

