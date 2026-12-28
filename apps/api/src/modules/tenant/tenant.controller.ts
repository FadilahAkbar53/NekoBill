import { Request, Response, NextFunction } from 'express';
import { TenantService } from './tenant.service.js';
import { SuperAdminService } from '../superadmin/superadmin.service.js';
import { NotificationService } from '../notification/notification.service.js';

const service = new TenantService();
const superAdminService = new SuperAdminService();
const notificationService = new NotificationService();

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

  async getSaasBilling(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await superAdminService.getTenantSaasBilling(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async submitSaasPaymentProof(req: Request, res: Response, next: NextFunction) {
    try {
      const invoiceId = String(req.params.id);
      const result = await superAdminService.submitSaasPaymentProof(
        req.tenantId!,
        invoiceId,
        req.body,
        req.user?.userId
      );
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }

  // --- Broadcasts & Announcements (Tenant ISP) ---

  async getPlatformBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await superAdminService.getTenantPlatformBroadcasts(req.tenantId!, req.user?.userId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async markPlatformBroadcastRead(req: Request, res: Response, next: NextFunction) {
    try {
      const broadcastId = String(req.params.id);
      const result = await superAdminService.markPlatformBroadcastAsRead(req.tenantId!, broadcastId, req.user?.userId);
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }

  async markAllPlatformBroadcastsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await superAdminService.markAllPlatformBroadcastsAsRead(req.tenantId!, req.user?.userId);
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }

  async getCustomerBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await superAdminService.getTenantCustomerBroadcasts(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await superAdminService.createTenantCustomerBroadcast(req.tenantId!, req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Pengumuman siaran ke pelanggan berhasil diterbitkan',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const result = await superAdminService.updateTenantCustomerBroadcast(req.tenantId!, id, req.body, req.user?.userId);
      return res.json({
        success: true,
        message: 'Pengumuman siaran pelanggan berhasil diperbarui',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const result = await superAdminService.deleteTenantCustomerBroadcast(req.tenantId!, id, req.user?.userId);
      return res.json({
        success: true,
        message: 'Pengumuman siaran pelanggan berhasil dihapus',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- Unified Notifications (Tenant Owner / Staff) ---

  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.getTenantNotifications({
        tenantId: req.tenantId!,
        userId: req.user!.userId,
        role: req.user!.role,
        subRole: (req.user as any)?.subRole || null
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markNotificationRead(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.body?.id || req.params.id || '');
      const data = await notificationService.markTenantNotificationRead(
        req.tenantId!,
        req.user!.userId,
        id
      );
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  async markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.markAllTenantNotificationsRead({
        tenantId: req.tenantId!,
        userId: req.user!.userId,
        role: req.user!.role,
        subRole: (req.user as any)?.subRole || null
      });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }
}


