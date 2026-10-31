import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { UserRoleType, StaffSubRole } from '@isp/shared';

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

      const maxStaff = tenant.maxStaff ?? 2;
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
        return res.status(400).json({ success: false, message: 'Nama, email, dan password wajib diisi' });
      }

      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password minimal 6 karakter' });
      }

      // 1. Dynamic Quota Check (Never hardcoded, reads directly from tenant.maxStaff)
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { maxStaff: true, planTier: true }
      });

      const maxStaff = tenant?.maxStaff ?? 2;
      const currentCount = await prisma.user.count({
        where: { tenantId, role: UserRoleType.STAFF }
      });

      if (currentCount >= maxStaff) {
        return res.status(400).json({
          success: false,
          message: `Batas kuota akun staf untuk ISP Anda (${maxStaff} staf) telah penuh. Silakan upgrade paket atau hubungi Administrator untuk menambah kuota.`
        });
      }

      // 2. Email uniqueness check
      const cleanEmail = email.toLowerCase().trim();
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
      const passwordHash = await bcrypt.hash(password, 10);

      // 5. Create user
      const newStaff = await prisma.user.create({
        data: {
          tenantId,
          email: cleanEmail,
          passwordHash,
          fullName: fullName.trim(),
          phone: phone ? phone.trim() : null,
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
      if (fullName) updateData.fullName = fullName.trim();
      if (phone !== undefined) updateData.phone = phone ? phone.trim() : null;
      if (subRole && Object.values(StaffSubRole).includes(subRole)) {
        updateData.subRole = subRole;
      }
      if (typeof isActive === 'boolean') {
        updateData.isActive = isActive;
      }
      if (password && password.trim().length >= 6) {
        updateData.passwordHash = await bcrypt.hash(password.trim(), 10);
      }

      const updated = await prisma.user.update({
        where: { id: staffId },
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
        where: { id: staffId },
        data: { isActive: !existing.isActive },
        select: { id: true, email: true, fullName: true, isActive: true }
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

      await prisma.user.delete({
        where: { id: staffId }
      });

      return res.json({
        success: true,
        message: 'Akun staf berhasil dihapus'
      });
    } catch (error) {
      return next(error);
    }
  }
}
