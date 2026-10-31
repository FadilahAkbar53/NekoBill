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
  BillingCycleMode
} from '@isp/shared';
import { z } from 'zod';

export class AuthService {
  /**
   * Staf ISP Login with Tenant Code + Email + Password
   */
  async staffLogin(input: z.infer<typeof staffLoginSchema>) {
    const { tenantCode, email, password } = input;

    // Find Tenant
    const tenant = await prisma.tenant.findUnique({
      where: { code: tenantCode.toLowerCase().trim() }
    });

    if (!tenant) {
      throw new Error('Kode ISP atau akun tidak ditemukan');
    }

    if (tenant.status === TenantStatus.SUSPENDED) {
      throw new Error('Layanan ISP ini sedang ditangguhkan. Silakan hubungi Administrator');
    }

    // Find User in Tenant
    const user = await prisma.user.findFirst({
      where: {
        tenantId: tenant.id,
        email: email.toLowerCase().trim(),
        isActive: true
      }
    });

    if (!user) {
      throw new Error('Email atau kata sandi salah');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new Error('Email atau kata sandi salah');
    }

    // Generate JWT
    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: tenant.id,
        role: user.role,
        subRole: user.subRole,
        email: user.email
      },
      config.jwt.accessSecret,
      { expiresIn: '1d' }
    );

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        subRole: user.subRole,
        tenant: {
          id: tenant.id,
          name: tenant.name,
          code: tenant.code,
          planTier: tenant.planTier,
          status: tenant.status,
          logoUrl: tenant.logoUrl
        }
      }
    };
  }

  /**
   * Customer Login with Tenant Code + Identifier (Phone/Email/CustomerNumber) + Password
   */
  async customerLogin(input: z.infer<typeof customerLoginSchema>) {
    const { tenantCode, identifier, password } = input;

    const tenant = await prisma.tenant.findUnique({
      where: { code: tenantCode.toLowerCase().trim() }
    });

    if (!tenant) {
      throw new Error('Kode ISP tidak ditemukan');
    }

    const cleanIdentifier = identifier.trim();

    // Find customer by customerNumber, phone, or email within tenant
    const customer = await prisma.customer.findFirst({
      where: {
        tenantId: tenant.id,
        OR: [
          { customerNumber: cleanIdentifier },
          { phone: cleanIdentifier },
          { email: cleanIdentifier }
        ]
      }
    });

    if (!customer) {
      throw new Error('Akun pelanggan tidak ditemukan');
    }

    if (!customer.passwordHash) {
      throw new Error('Akun belum diaktivasi oleh ISP atau belum disetel kata sandi');
    }

    const isMatch = await bcrypt.compare(password, customer.passwordHash);
    if (!isMatch) {
      throw new Error('Kata sandi salah');
    }

    const token = jwt.sign(
      {
        customerId: customer.id,
        tenantId: tenant.id,
        customerNumber: customer.customerNumber,
        status: customer.status
      },
      config.jwt.accessSecret,
      { expiresIn: '3d' }
    );

    return {
      token,
      customer: {
        id: customer.id,
        tenantId: customer.tenantId,
        customerNumber: customer.customerNumber,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        status: customer.status,
        firstLogin: customer.firstLogin,
        tenant: {
          id: tenant.id,
          name: tenant.name,
          code: tenant.code,
          logoUrl: tenant.logoUrl
        }
      }
    };
  }

  /**
   * Tenant Onboarding (Public ISP registration)
   */
  async registerTenant(input: z.infer<typeof tenantRegisterSchema>) {
    const { name, code, ownerName, email, phone, password, address } = input;
    const cleanCode = code.toLowerCase().trim();

    const existingCode = await prisma.tenant.findUnique({
      where: { code: cleanCode }
    });

    if (existingCode) {
      throw new Error('Kode ISP ini sudah digunakan oleh ISP lain');
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() }
    });

    if (existingUser) {
      throw new Error('Email pemilik sudah terdaftar di sistem');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Create Tenant + Owner User + Default Billing Cycle Config inside transaction
    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name,
          code: cleanCode,
          status: TenantStatus.TRIAL,
          planTier: SaasPlanTier.STARTER,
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

    const token = jwt.sign(
      {
        userId: result.owner.id,
        tenantId: result.tenant.id,
        role: result.owner.role,
        subRole: null,
        email: result.owner.email
      },
      config.jwt.accessSecret,
      { expiresIn: '1d' }
    );

    return {
      token,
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

    if (!user) throw new Error('Pengguna tidak ditemukan');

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

