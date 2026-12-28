import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma.js';
import { config } from '../../config/index.js';
import {
  staffLoginSchema,
  customerLoginSchema,
  tenantRegisterSchema,
  UserRoleType,
  TenantStatus,
  CustomerStatus,
  SaasPlanTier,
  BillingCycleMode,
  AuditAction
} from '@isp/shared';
import { z } from 'zod';

interface LoginRequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

function createHttpError(message: string, statusCode: number): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export class AuthService {
  private async recordLoginAudit(params: {
    tenantId: string | null;
    userId: string | null;
    entity: string;
    entityId: string;
    details: Record<string, any>;
    meta?: LoginRequestMeta;
  }) {
    try {
      await prisma.auditLog.create({
        data: {
          tenantId: params.tenantId,
          userId: params.userId,
          action: AuditAction.LOGIN,
          entity: params.entity,
          entityId: params.entityId,
          ipAddress: params.meta?.ipAddress || null,
          userAgent: params.meta?.userAgent || null,
          details: JSON.stringify({
            status: 'SUCCESS',
            ...params.details,
            loggedInAt: new Date().toISOString()
          })
        }
      });
    } catch (err) {
      console.error('[AuthService] Failed to write login audit log:', err);
    }
  }

  private async recordFailedLoginAudit(params: {
    tenantId?: string | null;
    userId?: string | null;
    entity: string;
    entityId?: string | null;
    portal: 'SUPER_ADMIN' | 'STAFF' | 'CUSTOMER_PORTAL';
    role: string;
    identifier: string;
    reason: string;
    meta?: LoginRequestMeta;
  }) {
    try {
      await prisma.auditLog.create({
        data: {
          tenantId: params.tenantId || null,
          userId: params.userId || null,
          action: AuditAction.LOGIN,
          entity: params.entity,
          entityId: params.entityId || params.identifier.slice(0, 120),
          ipAddress: params.meta?.ipAddress || null,
          userAgent: params.meta?.userAgent || null,
          details: JSON.stringify({
            status: 'FAILED',
            actorType: params.role,
            role: params.role,
            identifier: params.identifier.slice(0, 120),
            reason: params.reason,
            portal: params.portal,
            attemptedAt: new Date().toISOString()
          })
        }
      });
    } catch (err) {
      console.error('[AuthService] Failed to write failed-login audit log:', err);
    }
  }

  /**
   * Dedicated Super Admin Login (Platform SaaS Level)
   * Does not require tenant code
   */
  async superAdminLogin(input: { email: string; password: string }, meta?: LoginRequestMeta) {
    const cleanEmail = input.email.toLowerCase().trim();

    const superAdmin = await prisma.user.findFirst({
      where: {
        email: cleanEmail,
        role: UserRoleType.SUPER_ADMIN,
        isActive: true
      }
    });

    if (!superAdmin) {
      void this.recordFailedLoginAudit({
        entity: 'USER_SESSION_FAILED',
        portal: 'SUPER_ADMIN',
        role: UserRoleType.SUPER_ADMIN,
        identifier: cleanEmail,
        reason: 'Akun Super Admin tidak ditemukan atau nonaktif',
        meta
      });
      throw createHttpError('Email atau kata sandi Super Admin tidak valid', 401);
    }

    const isMatch = await bcrypt.compare(input.password, superAdmin.passwordHash);
    if (!isMatch) {
      void this.recordFailedLoginAudit({
        userId: superAdmin.id,
        entity: 'USER_SESSION_FAILED',
        entityId: superAdmin.id,
        portal: 'SUPER_ADMIN',
        role: UserRoleType.SUPER_ADMIN,
        identifier: cleanEmail,
        reason: 'Kata sandi salah',
        meta
      });
      throw createHttpError('Email atau kata sandi Super Admin tidak valid', 401);
    }

    const token = jwt.sign(
      {
        userId: superAdmin.id,
        tenantId: null,
        role: UserRoleType.SUPER_ADMIN,
        subRole: null,
        email: superAdmin.email,
        fullName: superAdmin.fullName,
        pwdAt: superAdmin.passwordChangedAt?.getTime() ?? null,
        tokenType: 'staff'
      },
      config.jwt.accessSecret,
      { expiresIn: '5h' }
    );

    void this.recordLoginAudit({
      tenantId: null,
      userId: superAdmin.id,
      entity: 'USER_SESSION',
      entityId: superAdmin.id,
      meta,
      details: {
        actorType: 'SUPER_ADMIN',
        role: UserRoleType.SUPER_ADMIN,
        subRole: null,
        fullName: superAdmin.fullName,
        email: superAdmin.email,
        sessionTtl: '5h',
        portal: 'SUPER_ADMIN'
      }
    });

    return {
      token,
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        fullName: superAdmin.fullName,
        phone: superAdmin.phone,
        role: UserRoleType.SUPER_ADMIN,
        subRole: null,
        tenant: {
          id: 'global-platform',
          name: 'Pusat Kontrol Platform SaaS (NekoBill)',
          code: 'superadmin',
          planTier: 'SUPER_ADMIN',
          status: 'ACTIVE',
          logoUrl: null
        }
      }
    };
  }

  /**
   * Staf ISP Login with Email + Password
   * Does NOT require tenantCode (uses globally unique email in users table)
   */
  async staffLogin(input: z.infer<typeof staffLoginSchema>, meta?: LoginRequestMeta) {
    const { tenantCode, email, password } = input;
    const cleanEmail = email.toLowerCase().trim();

    // 1. Guard: If superadmin attempts to login via staff portal, direct them to /admin/login
    const isSuperAdminAccount = await prisma.user.findFirst({
      where: {
        email: cleanEmail,
        role: UserRoleType.SUPER_ADMIN
      }
    });

    if (isSuperAdminAccount) {
      await this.recordFailedLoginAudit({
        userId: isSuperAdminAccount.id,
        entity: 'USER_SESSION_FAILED',
        entityId: isSuperAdminAccount.id,
        portal: 'STAFF',
        role: UserRoleType.SUPER_ADMIN,
        identifier: cleanEmail,
        reason: 'Super Admin mencoba login melalui portal staf',
        meta
      });
      throw createHttpError('Akun Super Administrator harus masuk melalui portal khusus di /admin/login', 403);
    }

    // 2. Find User by email (globally unique across users table)
    const user = await prisma.user.findUnique({
      where: {
        email: cleanEmail
      },
      include: {
        tenant: true
      }
    });

    if (!user || !user.isActive) {
      await this.recordFailedLoginAudit({
        tenantId: user?.tenantId || null,
        userId: user?.id || null,
        entity: 'USER_SESSION_FAILED',
        entityId: user?.id || cleanEmail,
        portal: 'STAFF',
        role: user?.role || 'STAFF',
        identifier: cleanEmail,
        reason: user && !user.isActive ? 'Akun staf dinonaktifkan' : 'Email staf tidak terdaftar',
        meta
      });
      throw createHttpError('Email atau kata sandi salah', 401);
    }

    // Optional backwards compatibility: If tenantCode was provided, verify it matches
    if (tenantCode && tenantCode.trim()) {
      const cleanTenantCode = tenantCode.toLowerCase().trim();
      if (user.tenant && user.tenant.code.toLowerCase() !== cleanTenantCode) {
        await this.recordFailedLoginAudit({
          tenantId: user.tenantId,
          userId: user.id,
          entity: 'USER_SESSION_FAILED',
          entityId: user.id,
          portal: 'STAFF',
          role: user.subRole || user.role,
          identifier: cleanEmail,
          reason: `Kode ISP tidak sesuai (${cleanTenantCode})`,
          meta
        });
        throw createHttpError('Kode ISP atau akun tidak sesuai', 401);
      }
    }

    if (!user.tenant) {
      await this.recordFailedLoginAudit({
        userId: user.id,
        entity: 'USER_SESSION_FAILED',
        entityId: user.id,
        portal: 'STAFF',
        role: user.role,
        identifier: cleanEmail,
        reason: 'Akun tidak terhubung dengan tenant',
        meta
      });
      throw createHttpError('Akun ini tidak terhubung dengan tenant ISP manapun', 403);
    }

    if (user.tenant.status === TenantStatus.PENDING_CONFIRMATION) {
      await this.recordFailedLoginAudit({
        tenantId: user.tenant.id,
        userId: user.id,
        entity: 'USER_SESSION_FAILED',
        entityId: user.id,
        portal: 'STAFF',
        role: user.subRole || user.role,
        identifier: cleanEmail,
        reason: 'ISP menunggu konfirmasi aktivasi',
        meta
      });
      throw createHttpError('Pendaftaran ISP Anda sedang menunggu konfirmasi & aktivasi dari Super Administrator.', 403);
    }

    if (user.tenant.status === TenantStatus.SUSPENDED) {
      await this.recordFailedLoginAudit({
        tenantId: user.tenant.id,
        userId: user.id,
        entity: 'USER_SESSION_FAILED',
        entityId: user.id,
        portal: 'STAFF',
        role: user.subRole || user.role,
        identifier: cleanEmail,
        reason: 'Layanan ISP sedang ditangguhkan (SUSPENDED)',
        meta
      });
      throw createHttpError('Layanan ISP ini sedang ditangguhkan. Silakan hubungi Administrator', 403);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await this.recordFailedLoginAudit({
        tenantId: user.tenant.id,
        userId: user.id,
        entity: 'USER_SESSION_FAILED',
        entityId: user.id,
        portal: 'STAFF',
        role: user.subRole || user.role,
        identifier: cleanEmail,
        reason: 'Kata sandi salah',
        meta
      });
      throw createHttpError('Email atau kata sandi salah', 401);
    }

    // Generate JWT (12h for Owner, Billing Admin / Kasir, and Technician)
    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenant.id,
        role: user.role,
        subRole: user.subRole,
        email: user.email,
        fullName: user.fullName,
        pwdAt: user.passwordChangedAt?.getTime() ?? null,
        tokenType: 'staff'
      },
      config.jwt.accessSecret,
      { expiresIn: '12h' }
    );

    void this.recordLoginAudit({
      tenantId: user.tenant.id,
      userId: user.id,
      entity: 'USER_SESSION',
      entityId: user.id,
      meta,
      details: {
        actorType: 'STAFF',
        role: user.role,
        subRole: user.subRole,
        fullName: user.fullName,
        email: user.email,
        tenantCode: user.tenant.code,
        tenantName: user.tenant.name,
        sessionTtl: '12h',
        portal: 'STAFF'
      }
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        subRole: user.subRole,
        tenant: {
          id: user.tenant.id,
          name: user.tenant.name,
          code: user.tenant.code,
          planTier: user.tenant.planTier,
          status: user.tenant.status,
          logoUrl: user.tenant.logoUrl
        }
      }
    };
  }

  /**
   * Customer Login with Identifier (Customer Number / ID / Phone / Email) + Password
   * Does NOT require tenantCode!
   */
  async customerLogin(input: z.infer<typeof customerLoginSchema>, meta?: LoginRequestMeta) {
    const { tenantCode, identifier, password } = input;
    const cleanIdentifier = identifier.trim();

    // 1. Build lookup conditions (Customer Number, Phone, Email, or UUID id)
    const orConditions: any[] = [
      { customerNumber: { equals: cleanIdentifier, mode: 'insensitive' } },
      { phone: cleanIdentifier },
      { email: { equals: cleanIdentifier, mode: 'insensitive' } }
    ];

    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanIdentifier)) {
      orConditions.push({ id: cleanIdentifier });
    }

    // Tenant filter if tenantCode is provided — never fall back to cross-tenant lookup if not found
    let tenantFilter = {};
    if (tenantCode && tenantCode.trim()) {
      const cleanTenantCode = tenantCode.toLowerCase().trim();
      const tenant = await prisma.tenant.findUnique({
        where: { code: cleanTenantCode }
      });
      if (!tenant) {
        await this.recordFailedLoginAudit({
          entity: 'CUSTOMER_SESSION_FAILED',
          portal: 'CUSTOMER_PORTAL',
          role: 'CUSTOMER',
          identifier: cleanIdentifier,
          reason: `Kode ISP tidak ditemukan: ${cleanTenantCode}`,
          meta
        });
        const err: any = new Error('Akun pelanggan atau kode ISP tidak valid.');
        err.statusCode = 401;
        throw err;
      }
      tenantFilter = { tenantId: tenant.id };
    }

    const customers = await prisma.customer.findMany({
      where: {
        ...tenantFilter,
        OR: orConditions
      },
      select: {
        id: true,
        tenantId: true,
        customerNumber: true,
        fullName: true,
        phone: true,
        email: true,
        passwordHash: true,
        status: true,
        firstLogin: true,
        tenant: {
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            logoUrl: true
          }
        }
      }
    });

    if (!customers || customers.length === 0) {
      void this.recordFailedLoginAudit({
        entity: 'CUSTOMER_SESSION_FAILED',
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: 'Akun pelanggan tidak ditemukan',
        meta
      });
      throw createHttpError('Akun pelanggan tidak ditemukan. Periksa kembali ID Pelanggan, Nomor HP, atau Email Anda.', 401);
    }

    // 2. Find matching customer by verifying password
    let matchedCustomer = null;
    for (const c of customers) {
      if (c.passwordHash) {
        const isMatch = await bcrypt.compare(password, c.passwordHash);
        if (isMatch) {
          matchedCustomer = c;
          break;
        }
      }
    }

    if (!matchedCustomer) {
      const firstCust = customers[0];
      void this.recordFailedLoginAudit({
        tenantId: firstCust.tenantId,
        entity: 'CUSTOMER_SESSION_FAILED',
        entityId: firstCust.id,
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: firstCust.passwordHash ? 'Kata sandi pelanggan salah' : 'Akun pelanggan belum memiliki kata sandi',
        meta
      });
      throw createHttpError('Kata sandi salah atau akun belum diatur kata sandi', 401);
    }

    if (matchedCustomer.tenant.status === TenantStatus.SUSPENDED) {
      void this.recordFailedLoginAudit({
        tenantId: matchedCustomer.tenantId,
        entity: 'CUSTOMER_SESSION_FAILED',
        entityId: matchedCustomer.id,
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: 'ISP penyedia pelanggan sedang ditangguhkan',
        meta
      });
      throw createHttpError('Layanan ISP penyedia Anda sedang ditangguhkan. Silakan hubungi pengelola ISP.', 403);
    }

    if (matchedCustomer.tenant.status === TenantStatus.PENDING_CONFIRMATION) {
      void this.recordFailedLoginAudit({
        tenantId: matchedCustomer.tenantId,
        entity: 'CUSTOMER_SESSION_FAILED',
        entityId: matchedCustomer.id,
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: 'ISP penyedia menunggu verifikasi platform',
        meta
      });
      throw createHttpError('Layanan ISP penyedia Anda sedang menunggu proses verifikasi dan aktivasi platform.', 403);
    }

    if (matchedCustomer.status === CustomerStatus.TERMINATED) {
      void this.recordFailedLoginAudit({
        tenantId: matchedCustomer.tenantId,
        entity: 'CUSTOMER_SESSION_FAILED',
        entityId: matchedCustomer.id,
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: 'Akun pelanggan berstatus TERMINATED (diberhentikan)',
        meta
      });
      throw createHttpError(
        'Layanan Anda telah diberhentikan. Untuk pengaktifan kembali atau informasi lebih lanjut, silakan hubungi layanan pelanggan ISP.',
        403
      );
    }

    if (matchedCustomer.status === CustomerStatus.REJECTED) {
      void this.recordFailedLoginAudit({
        tenantId: matchedCustomer.tenantId,
        entity: 'CUSTOMER_SESSION_FAILED',
        entityId: matchedCustomer.id,
        portal: 'CUSTOMER_PORTAL',
        role: 'CUSTOMER',
        identifier: cleanIdentifier,
        reason: 'Akun pelanggan berstatus REJECTED (ditolak)',
        meta
      });
      throw createHttpError(
        'Pendaftaran layanan Anda telah ditolak. Silakan hubungi layanan pelanggan ISP untuk informasi lebih lanjut.',
        403
      );
    }

    const token = jwt.sign(
      {
        customerId: matchedCustomer.id,
        tenantId: matchedCustomer.tenant.id,
        customerNumber: matchedCustomer.customerNumber,
        status: matchedCustomer.status,
        tokenType: 'customer'
      },
      config.jwt.accessSecret,
      { expiresIn: '3d' }
    );

    void this.recordLoginAudit({
      tenantId: matchedCustomer.tenant.id,
      userId: null,
      entity: 'CUSTOMER_SESSION',
      entityId: matchedCustomer.id,
      meta,
      details: {
        actorType: 'CUSTOMER',
        role: 'CUSTOMER',
        subRole: null,
        fullName: matchedCustomer.fullName,
        customerNumber: matchedCustomer.customerNumber,
        phone: matchedCustomer.phone,
        email: matchedCustomer.email,
        tenantCode: matchedCustomer.tenant.code,
        tenantName: matchedCustomer.tenant.name,
        sessionTtl: '3d',
        portal: 'CUSTOMER_PORTAL'
      }
    });

    return {
      token,
      customer: {
        id: matchedCustomer.id,
        tenantId: matchedCustomer.tenantId,
        customerNumber: matchedCustomer.customerNumber,
        fullName: matchedCustomer.fullName,
        phone: matchedCustomer.phone,
        email: matchedCustomer.email,
        status: matchedCustomer.status,
        firstLogin: matchedCustomer.firstLogin,
        tenant: {
          id: matchedCustomer.tenant.id,
          name: matchedCustomer.tenant.name,
          code: matchedCustomer.tenant.code,
          logoUrl: matchedCustomer.tenant.logoUrl
        }
      }
    };
  }

  /**
   * Tenant Onboarding (Public ISP registration)
   * No trial: chooses SaaS plan, sets status PENDING_CONFIRMATION, activates upon confirmation.
   */
  async registerTenant(input: z.infer<typeof tenantRegisterSchema>) {
    const { name, code, ownerName, email, phone, password, address, planTier } = input;
    const cleanCode = code.toLowerCase().trim();

    const existingCode = await prisma.tenant.findUnique({
      where: { code: cleanCode }
    });

    if (existingCode) {
      throw createHttpError('Kode ISP ini sudah digunakan oleh ISP lain', 409);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() }
    });

    if (existingUser) {
      throw createHttpError('Email pemilik sudah terdaftar di sistem', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const selectedPlan = planTier || SaasPlanTier.STARTER;

    // Define quota limits based on SaaS Plan
    let maxCustomers = 100;
    let maxStaff = 3;
    if (selectedPlan === SaasPlanTier.BUSINESS) {
      maxCustomers = 500;
      maxStaff = 10;
    } else if (selectedPlan === SaasPlanTier.PRO) {
      maxCustomers = 999999;
      maxStaff = 999999;
    }

    // Create Tenant + Owner User + Default Billing Cycle Config inside transaction
    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name,
          code: cleanCode,
          status: TenantStatus.PENDING_CONFIRMATION,
          planTier: selectedPlan,
          maxCustomers,
          maxStaff,
          email: email.toLowerCase().trim(),
          phone,
          address
        }
      });

      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: email.toLowerCase().trim(),
          passwordHash,
          fullName: ownerName,
          phone,
          role: UserRoleType.OWNER
        }
      });

      // Default Billing Cycle Config
      await tx.billingCycleConfig.create({
        data: {
          tenantId: tenant.id,
          regionId: null, // Default ISP
          mode: BillingCycleMode.FIXED_DATE,
          issueDay: 1,
          dueDaysOffset: 10,
          gracePeriodDays: 3,
          enableProrate: false,
          penaltyAmount: 0,
          taxPercentage: 0
        }
      });

      return { tenant, owner };
    });

    return {
      message: 'Pendaftaran ISP berhasil. Akun Anda sedang menunggu konfirmasi dan aktivasi dari Super Administrator.',
      tenant: result.tenant,
      user: {
        id: result.owner.id,
        email: result.owner.email,
        fullName: result.owner.fullName,
        role: result.owner.role
      }
    };
  }

  /**
   * Get current authenticated user profile
   */
  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        tenant: true
      }
    });

    if (!user) throw createHttpError('Pengguna tidak ditemukan', 404);

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      subRole: user.subRole,
      tenant: user.tenant
        ? {
            id: user.tenant.id,
            name: user.tenant.name,
            code: user.tenant.code,
            planTier: user.tenant.planTier,
            status: user.tenant.status,
            logoUrl: user.tenant.logoUrl,
            phone: user.tenant.phone,
            email: user.tenant.email
          }
        : null
    };
  }
}

