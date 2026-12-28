import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { prisma } from '../lib/prisma.js';
import { UserRoleType, StaffSubRole, CustomerStatus, TenantStatus } from '@isp/shared';

interface StaffJwtPayload {
  userId: string;
  tenantId: string | null;
  role: UserRoleType;
  subRole: StaffSubRole | null;
  email: string;
  fullName?: string;
  pwdAt?: number | null;
  iat?: number;
  tokenType?: 'staff' | 'customer';
}

interface CustomerJwtPayload {
  customerId: string;
  tenantId: string;
  customerNumber: string;
  status: CustomerStatus;
  tokenType?: 'staff' | 'customer';
}

function isTokenRevokedByPasswordChange(
  decoded: { pwdAt?: number | null; iat?: number },
  passwordChangedAt: Date | null | undefined
): boolean {
  if (!passwordChangedAt) return false;
  const changedMs = passwordChangedAt.getTime();
  if (typeof decoded.pwdAt === 'number' && decoded.pwdAt === changedMs) {
    return false;
  }
  if (typeof decoded.iat === 'number' && decoded.iat * 1000 > changedMs) {
    return false;
  }
  return true;
}

export async function requireStaffAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Autentikasi diperlukan' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.accessSecret) as StaffJwtPayload;

    if (!decoded.userId || !decoded.role || decoded.tokenType !== 'staff') {
      return res.status(401).json({ success: false, message: 'Token tidak valid untuk staf' });
    }

    // Revoke deactivated staff, password-changed tokens, or suspended tenants immediately
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        role: true,
        subRole: true,
        tenantId: true,
        passwordChangedAt: true,
        tenant: { select: { status: true } }
      }
    });

    if (!dbUser || !dbUser.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Akun Anda sudah tidak aktif. Silakan hubungi pimpinan/admin.'
      });
    }

    if (isTokenRevokedByPasswordChange(decoded, dbUser.passwordChangedAt)) {
      return res.status(401).json({
        success: false,
        message: 'Kata sandi telah diubah. Silakan login kembali.'
      });
    }

    if (
      dbUser.role !== UserRoleType.SUPER_ADMIN &&
      dbUser.tenant?.status === TenantStatus.SUSPENDED
    ) {
      return res.status(403).json({
        success: false,
        message: 'Akun ISP sedang ditangguhkan (SUSPENDED).'
      });
    }

    req.user = {
      ...decoded,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role as UserRoleType,
      subRole: (dbUser.subRole as StaffSubRole | null) ?? null
    };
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

/**
 * Allows tenant OWNER, impersonating SUPER_ADMIN, or STAFF matching allowedSubRoles.
 */
export function requireTenantAccess(allowedSubRoles: StaffSubRole[] = []) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Autentikasi diperlukan' });
    }
    const { role, subRole, tenantId } = req.user;
    if (role === UserRoleType.OWNER) {
      return next();
    }
    if (role === UserRoleType.SUPER_ADMIN && (tenantId || req.tenantId)) {
      return next();
    }
    if (role === UserRoleType.STAFF && subRole && allowedSubRoles.includes(subRole)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda tidak memiliki izin untuk fitur ini'
    });
  };
}

export async function requireCustomerAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Autentikasi pelanggan diperlukan' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.accessSecret) as CustomerJwtPayload;

    if (!decoded.customerId || !decoded.tenantId || decoded.tokenType !== 'customer') {
      return res.status(401).json({ success: false, message: 'Token pelanggan tidak valid' });
    }

    const dbCustomer = await prisma.customer.findUnique({
      where: { id: decoded.customerId },
      select: { id: true, tenantId: true, status: true, tenant: { select: { status: true } } }
    });
    if (!dbCustomer || dbCustomer.tenantId !== decoded.tenantId) {
      return res.status(401).json({ success: false, message: 'Sesi pelanggan tidak valid' });
    }
    if (
      dbCustomer.status === CustomerStatus.TERMINATED ||
      dbCustomer.status === CustomerStatus.REJECTED
    ) {
      return res.status(401).json({
        success: false,
        message:
          dbCustomer.status === CustomerStatus.TERMINATED
            ? 'Layanan Anda telah diberhentikan. Silakan hubungi layanan pelanggan ISP.'
            : 'Pendaftaran layanan Anda telah ditolak. Silakan hubungi layanan pelanggan ISP.'
      });
    }
    if (dbCustomer.tenant?.status === TenantStatus.SUSPENDED) {
      return res.status(403).json({
        success: false,
        message: 'Layanan portal sedang ditangguhkan sementara oleh penyedia ISP.'
      });
    }

    req.customer = { ...decoded, status: dbCustomer.status as CustomerStatus };
    req.tenantId = decoded.tenantId;

    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Sesi pelanggan kedaluwarsa atau tidak valid' });
  }
}

export async function requireAnyAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Autentikasi diperlukan untuk mengunggah berkas' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.accessSecret) as Partial<StaffJwtPayload & CustomerJwtPayload>;

    if (decoded.customerId && decoded.tenantId && decoded.tokenType === 'customer') {
      const dbCustomer = await prisma.customer.findUnique({
        where: { id: decoded.customerId },
        select: { id: true, tenantId: true, status: true, tenant: { select: { status: true } } }
      });
      if (!dbCustomer || dbCustomer.tenantId !== decoded.tenantId) {
        return res.status(401).json({ success: false, message: 'Sesi pelanggan tidak valid' });
      }
      if (
        dbCustomer.status === CustomerStatus.TERMINATED ||
        dbCustomer.status === CustomerStatus.REJECTED
      ) {
        return res.status(401).json({
          success: false,
          message: 'Akun pelanggan sudah tidak aktif.'
        });
      }
      if (dbCustomer.tenant?.status === TenantStatus.SUSPENDED) {
        return res.status(403).json({
          success: false,
          message: 'Layanan portal sedang ditangguhkan sementara oleh penyedia ISP.'
        });
      }
      req.customer = { ...(decoded as CustomerJwtPayload), status: dbCustomer.status as CustomerStatus };
      req.tenantId = decoded.tenantId;
      return next();
    }

    if (decoded.userId && decoded.role && decoded.tokenType === 'staff') {
      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          isActive: true,
          role: true,
          subRole: true,
          tenantId: true,
          passwordChangedAt: true,
          tenant: { select: { status: true } }
        }
      });
      if (!dbUser || !dbUser.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Akun Anda sudah tidak aktif. Silakan hubungi pimpinan/admin.'
        });
      }
      if (isTokenRevokedByPasswordChange(decoded, dbUser.passwordChangedAt)) {
        return res.status(401).json({
          success: false,
          message: 'Kata sandi telah diubah. Silakan login kembali.'
        });
      }
      if (
        dbUser.role !== UserRoleType.SUPER_ADMIN &&
        dbUser.tenant?.status === TenantStatus.SUSPENDED
      ) {
        return res.status(403).json({
          success: false,
          message: 'Akun ISP sedang ditangguhkan (SUSPENDED).'
        });
      }
      req.user = {
        ...(decoded as StaffJwtPayload),
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: dbUser.role as UserRoleType,
        subRole: (dbUser.subRole as StaffSubRole | null) ?? null
      };
      if (decoded.tenantId) {
        req.tenantId = decoded.tenantId;
      }
      return next();
    }

    return res.status(401).json({ success: false, message: 'Token sesi tidak valid' });
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Sesi kedaluwarsa atau token tidak valid' });
  }
}

