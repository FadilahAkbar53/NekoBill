import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { UserRoleType, StaffSubRole, AuditAction } from '@isp/shared';

export class StaffController {
  /**
   * Get all staff members and dynamic quota status for the current tenant
   */
  async getStaffAndQuota(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;

      // Dynamic maxStaff from tenant table (can be updated in admin panel anytime)
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          planTier: true,
          maxStaff: true
        }
      });

      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Tenant ISP tidak ditemukan' });
      }

      // Query only staff users belonging to this tenant
      const staffList = await prisma.user.findMany({
        where: {
          tenantId,
          role: UserRoleType.STAFF
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          subRole: true,
          isActive: true,
          createdAt: true,
          updatedAt: true
        }
      });

      const maxStaff = tenant.maxStaff ?? 3;
      const currentCount = staffList.length;
      const remainingSlots = Math.max(0, maxStaff - currentCount);
      const isQuotaFull = currentCount >= maxStaff;

      return res.json({
        success: true,
        data: {
          staffList,
          quota: {
            currentCount,
            maxStaff,
            planTier: tenant.planTier,
            remainingSlots,
            isQuotaFull
          }
        }
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Create a new staff account (Kasir / Teknisi) with quota validation
   */
  async createStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const { fullName, email, password, phone, subRole } = req.body;

      if (!fullName || !email || !password) {
        return res.status(400).json({ success: false, message: 'Nama lengkap, email, dan password wajib diisi' });
      }

      const trimmedName = String(fullName).trim();
      if (trimmedName.length < 3 || trimmedName.length > 70) {
        return res.status(400).json({
          success: false,
          message: 'Nama lengkap pegawai harus antara 3 hingga 70 karakter'
        });
      }

      const cleanEmail = String(email).toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Format alamat email tidak valid atau melebihi batas (maks. 100 karakter)'
        });
      }

      const trimmedPassword = String(password);
      if (trimmedPassword.length < 6 || trimmedPassword.length > 64) {
        return res.status(400).json({
          success: false,
          message: 'Password awal login harus antara 6 hingga 64 karakter'
        });
      }

      let cleanPhone: string | null = null;
      if (phone !== undefined && phone !== null && String(phone).trim() !== '') {
        const rawPhone = String(phone).trim();
        if (!/^[0-9]+$/.test(rawPhone)) {
          return res.status(400).json({
            success: false,
            message: 'Nomor WhatsApp / HP hanya boleh berupa angka tanpa huruf atau simbol'
          });
        }
        if (rawPhone.length < 10 || rawPhone.length > 15) {
          return res.status(400).json({
            success: false,
            message: 'Panjang nomor WhatsApp / HP harus antara 10 hingga 15 digit (contoh: 081234567890)'
          });
        }
        cleanPhone = rawPhone;
      }

      // 1. Dynamic Quota Check (reads directly from tenant.maxStaff, schema default 3)
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { maxStaff: true, planTier: true }
      });

      const maxStaff = tenant?.maxStaff ?? 3;

      // 2. Email uniqueness check
      const existingUser = await prisma.user.findUnique({
        where: { email: cleanEmail }
      });

      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Alamat email ini sudah terdaftar di sistem' });
      }

      // 3. SubRole validation (BILLING_ADMIN, TECHNICIAN, CUSTOMER_SERVICE)
      const validSubRole =
        subRole && Object.values(StaffSubRole).includes(subRole)
          ? subRole
          : StaffSubRole.BILLING_ADMIN;

      // 4. Hash password
      const passwordHash = await bcrypt.hash(trimmedPassword, 10);

      // 5. Create user atomically inside transaction with advisory lock (prevents race condition)
      const newStaff = await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtext($1));`,
          `staff-quota:${tenantId}`
        );
        const currentCount = await tx.user.count({
          where: { tenantId, role: UserRoleType.STAFF }
        });
        if (currentCount >= maxStaff) {
          const err: any = new Error(
            `Batas kuota akun staf untuk ISP Anda (${maxStaff} staf) telah penuh. Silakan upgrade paket atau hubungi Administrator untuk menambah kuota.`
          );
          err.statusCode = 400;
          throw err;
        }
        return tx.user.create({
          data: {
            tenantId,
            email: cleanEmail,
            passwordHash,
            fullName: trimmedName,
            phone: cleanPhone,
            role: UserRoleType.STAFF,
            subRole: validSubRole,
            isActive: true
          },
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            role: true,
            subRole: true,
            isActive: true,
            createdAt: true
          }
        });
      });

      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: req.user?.userId || null,
          action: AuditAction.CREATE,
          entity: 'STAFF',
          entityId: newStaff.id,
          details: JSON.stringify({
            fullName: newStaff.fullName,
            email: newStaff.email,
            subRole: newStaff.subRole
          })
        }
      });

      return res.status(201).json({
        success: true,
        message: 'Akun staf berhasil dibuat',
        data: newStaff
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Update staff account details or reset password
   */
  async updateStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffId = String(req.params.id);
      const { fullName, phone, subRole, isActive, password } = req.body;

      // Ensure staff belongs to this tenant and is a STAFF
      const existing = await prisma.user.findFirst({
        where: { id: staffId, tenantId, role: UserRoleType.STAFF }
      });

      if (!existing) {
        return res.status(404).json({ success: false, message: 'Akun staf tidak ditemukan' });
      }

      const updateData: any = {};
      if (fullName !== undefined) {
        const trimmedName = String(fullName).trim();
        if (trimmedName.length < 3 || trimmedName.length > 70) {
          return res.status(400).json({
            success: false,
            message: 'Nama lengkap pegawai harus antara 3 hingga 70 karakter'
          });
        }
        updateData.fullName = trimmedName;
      }

      if (phone !== undefined) {
        if (phone === null || String(phone).trim() === '') {
          updateData.phone = null;
        } else {
          const rawPhone = String(phone).trim();
          if (!/^[0-9]+$/.test(rawPhone)) {
            return res.status(400).json({
              success: false,
              message: 'Nomor WhatsApp / HP hanya boleh berupa angka tanpa huruf atau simbol'
            });
          }
          if (rawPhone.length < 10 || rawPhone.length > 15) {
            return res.status(400).json({
              success: false,
              message: 'Panjang nomor WhatsApp / HP harus antara 10 hingga 15 digit (contoh: 081234567890)'
            });
          }
          updateData.phone = rawPhone;
        }
      }

      if (subRole && Object.values(StaffSubRole).includes(subRole)) {
        updateData.subRole = subRole;
      }
      if (typeof isActive === 'boolean') {
        updateData.isActive = isActive;
      }
      if (password !== undefined && String(password).trim() !== '') {
        const trimmedPassword = String(password).trim();
        if (trimmedPassword.length < 6 || trimmedPassword.length > 64) {
          return res.status(400).json({
            success: false,
            message: 'Password baru harus antara 6 hingga 64 karakter'
          });
        }
        updateData.passwordHash = await bcrypt.hash(trimmedPassword, 10);
      }

      const updated = await prisma.user.update({
        where: { id: staffId, tenantId },
        data: updateData,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          subRole: true,
          isActive: true,
          updatedAt: true
        }
      });

      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: req.user?.userId || null,
          action: AuditAction.UPDATE,
          entity: 'STAFF',
          entityId: staffId,
          details: JSON.stringify({
            fullName: updated.fullName,
            updatedFields: Object.keys(updateData).filter((k) => k !== 'passwordHash'),
            passwordReset: Boolean(updateData.passwordHash)
          })
        }
      });

      return res.json({
        success: true,
        message: 'Data staf berhasil diperbarui',
        data: updated
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Toggle staff active status (activate / suspend)
   */
  async toggleStaffStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffId = String(req.params.id);

      const existing = await prisma.user.findFirst({
        where: { id: staffId, tenantId, role: UserRoleType.STAFF }
      });

      if (!existing) {
        return res.status(404).json({ success: false, message: 'Akun staf tidak ditemukan' });
      }

      const updated = await prisma.user.update({
        where: { id: staffId, tenantId },
        data: { isActive: !existing.isActive },
        select: { id: true, email: true, fullName: true, isActive: true }
      });

      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: req.user?.userId || null,
          action: AuditAction.STATUS_CHANGE,
          entity: 'STAFF',
          entityId: staffId,
          details: JSON.stringify({
            fullName: updated.fullName,
            isActive: updated.isActive
          })
        }
      });

      return res.json({
        success: true,
        message: `Status akun staf ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}`,
        data: updated
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Delete a staff member
   */
  async deleteStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffId = String(req.params.id);

      const existing = await prisma.user.findFirst({
        where: { id: staffId, tenantId, role: UserRoleType.STAFF }
      });

      if (!existing) {
        return res.status(404).json({ success: false, message: 'Akun staf tidak ditemukan' });
      }

      await prisma.$transaction(async (tx) => {
        // Preserve staff name snapshots in payments before permanently deleting user account
        await tx.payment.updateMany({
          where: { tenantId, confirmedByUserId: staffId, confirmedByNameSnap: null },
          data: { confirmedByNameSnap: existing.fullName }
        });
        await tx.payment.updateMany({
          where: { tenantId, voidedByUserId: staffId, voidedByNameSnap: null },
          data: { voidedByNameSnap: existing.fullName }
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId: req.user?.userId || null,
            action: AuditAction.DELETE,
            entity: 'STAFF',
            entityId: staffId,
            details: JSON.stringify({
              fullName: existing.fullName,
              email: existing.email,
              subRole: existing.subRole
            })
          }
        });

        await tx.user.delete({
          where: { id: staffId, tenantId }
        });
      });

      return res.json({
        success: true,
        message: 'Akun staf berhasil dihapus (riwayat laporan & nama kasir tetap tersimpan)'
      });
    } catch (error) {
      return next(error);
    }
  }
}
