import { Request, Response, NextFunction } from 'express';
import { SuperAdminService } from './superadmin.service.js';
import { NotificationService } from '../notification/notification.service.js';

const service = new SuperAdminService();
const notificationService = new NotificationService();

export class SuperAdminController {
  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.getDashboard();
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getTenants(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, planTier, search } = req.query;
      const data = await service.getTenants({
        status: status as string,
        planTier: planTier as string,
        search: search as string
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getTenantDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const data = await service.getTenantDetail(tenantId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.createTenant({
        ...req.body,
        superAdminUserId: req.user?.userId
      });
      return res.status(201).json({
        success: true,
        message: 'Tenant ISP berhasil dibuat dan diaktivasi',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const data = await service.updateTenant(tenantId, {
        ...req.body,
        superAdminUserId: req.user?.userId
      });
      return res.json({
        success: true,
        message: 'Data tenant dan kuota berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateTenantStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const { status, reason } = req.body;
      const data = await service.updateTenantStatus(tenantId, status, reason, req.user?.userId);
      return res.json({
        success: true,
        message: `Status tenant berhasil diubah menjadi ${status}`,
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async impersonateTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const data = await service.impersonateTenant(tenantId, req.user!.userId);
      return res.json({
        success: true,
        message: 'Berhasil memulai sesi impersonasi tenant',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getAuditLogs({
        limit: req.query.limit ? Number(req.query.limit) : 100,
        page: req.query.page ? Number(req.query.page) : 1,
        tenantId: req.query.tenantId ? String(req.query.tenantId) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        action: req.query.action ? String(req.query.action) : undefined,
        role: req.query.role ? String(req.query.role) : undefined,
        startDate: req.query.startDate ? String(req.query.startDate) : undefined,
        endDate: req.query.endDate ? String(req.query.endDate) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        sortBy: req.query.sortBy ? String(req.query.sortBy) : 'createdAt',
        sortOrder: req.query.sortOrder ? String(req.query.sortOrder) : 'desc'
      });
      return res.json({
        success: true,
        data: result.rows,
        pagination: result.pagination,
        retentionDays: result.retentionDays
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const data = await service.deleteTenant(tenantId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Tenant ISP berhasil dihapus beserta seluruh datanya',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- SaaS Plans Controller Methods ---

  async getPlans(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.getPlans();
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createPlan(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.createPlan(req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Paket SaaS berhasil dibuat',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePlan(req: Request, res: Response, next: NextFunction) {
    try {
      const planId = String(req.params.id);
      const data = await service.updatePlan(planId, req.body, req.user?.userId);
      return res.json({
        success: true,
        message: 'Paket SaaS berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async deletePlan(req: Request, res: Response, next: NextFunction) {
    try {
      const planId = String(req.params.id);
      const data = await service.deletePlan(planId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Paket SaaS berhasil dihapus',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- SaaS Payment Methods Controller Methods ---

  async getSaasPaymentMethods(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.getSaasPaymentMethods();
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createSaasPaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.createSaasPaymentMethod(req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Metode pembayaran platform berhasil ditambahkan',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateSaasPaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const methodId = String(req.params.id);
      const data = await service.updateSaasPaymentMethod(methodId, req.body, req.user?.userId);
      return res.json({
        success: true,
        message: 'Metode pembayaran platform berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteSaasPaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const methodId = String(req.params.id);
      const data = await service.deleteSaasPaymentMethod(methodId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Metode pembayaran platform berhasil dihapus',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- SaaS Invoices & Auto-Suspension Controller Methods ---

  async getSaasInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, tenantId, search } = req.query;
      const data = await service.getSaasInvoices({
        status: status as string,
        tenantId: tenantId as string,
        search: search as string
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createSaasInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.createSaasInvoice(req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Faktur tagihan SaaS berhasil diterbitkan',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async generateMonthlySaasInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.generateMonthlySaasInvoices(req.user?.userId);
      return res.json({
        success: true,
        message: `Berhasil menerbitkan ${data.createdCount} tagihan lisensi SaaS bulanan (${data.skippedCount} sudah ada).`,
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async confirmSaasPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const invoiceId = String(req.params.id);
      const data = await service.confirmSaasPayment(invoiceId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Pembayaran tagihan SaaS berhasil dikonfirmasi LUNAS! Status mitra aktif kembali.',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateSaasInvoiceStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const invoiceId = String(req.params.id);
      const { status, notes } = req.body;
      const data = await service.updateSaasInvoiceStatus(invoiceId, status, notes, req.user?.userId);
      return res.json({
        success: true,
        message: 'Status faktur SaaS berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteSaasInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const invoiceId = String(req.params.id);
      const data = await service.deleteSaasInvoice(invoiceId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Faktur tagihan SaaS berhasil dihapus',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async runAutoSuspensionCheck(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.runAutoSuspensionCheck(req.user?.userId);
      return res.json({
        success: true,
        message: `Pengecekan selesai: ${data.totalOverdueInvoices} tagihan jatuh tempo, ${data.newlySuspendedTenants} mitra ISP otomatis ditangguhkan.`,
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async getTenantMonthlyRecap(req: Request, res: Response, next: NextFunction) {
    try {
      const month = req.query.month ? Number(req.query.month) : undefined;
      const year = req.query.year ? Number(req.query.year) : undefined;
      const tenantId = req.query.tenantId ? String(req.query.tenantId) : undefined;
      const data = await service.getTenantMonthlyRecap({ month, year, tenantId });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async previewTenantPerSubscriberBill(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = String(req.params.id);
      const planCode = req.query.planCode ? String(req.query.planCode) : undefined;
      const data = await service.computePerSubscriberBill(tenantId, null, planCode);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  // --- Tenant-Facing SaaS Billing Controller Methods ---

  async getTenantSaasBilling(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await service.getTenantSaasBilling(tenantId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async submitSaasPaymentProof(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const invoiceId = String(req.params.id);
      const data = await service.submitSaasPaymentProof(tenantId, invoiceId, req.body, req.user?.userId);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  // --- Platform Broadcasts (Super Admin) ---

  async getPlatformBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, category, search } = req.query;
      const data = await service.getPlatformBroadcasts({
        status: status as string,
        category: category as string,
        search: search as string
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createPlatformBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.createPlatformBroadcast(req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Pengumuman siaran platform berhasil diterbitkan',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePlatformBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const broadcastId = String(req.params.id);
      const data = await service.updatePlatformBroadcast(broadcastId, req.body, req.user?.userId);
      return res.json({
        success: true,
        message: 'Pengumuman siaran platform berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async deletePlatformBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const broadcastId = String(req.params.id);
      const data = await service.deletePlatformBroadcast(broadcastId, req.user?.userId);
      return res.json({
        success: true,
        message: 'Pengumuman siaran platform berhasil dihapus',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- Tenant-side Broadcasts Handlers ---

  async getTenantPlatformBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await service.getTenantPlatformBroadcasts(tenantId, req.user?.userId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markPlatformBroadcastAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const broadcastId = String(req.params.id);
      const data = await service.markPlatformBroadcastAsRead(tenantId, broadcastId, req.user?.userId);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  async markAllPlatformBroadcastsAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await service.markAllPlatformBroadcastsAsRead(tenantId, req.user?.userId);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  async getTenantCustomerBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await service.getTenantCustomerBroadcasts(tenantId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createTenantCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await service.createTenantCustomerBroadcast(tenantId, req.body, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Broadcast ke pelanggan berhasil diterbitkan',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateTenantCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const id = String(req.params.id);
      const data = await service.updateTenantCustomerBroadcast(tenantId, id, req.body, req.user?.userId);
      return res.json({
        success: true,
        message: 'Broadcast ke pelanggan berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteTenantCustomerBroadcast(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.user!.tenantId!;
      const id = String(req.params.id);
      const data = await service.deleteTenantCustomerBroadcast(tenantId, id, req.user?.userId);
      return res.json({
        success: true,
        message: 'Broadcast ke pelanggan berhasil dihapus',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- Customer Portal Broadcast Handlers ---

  async getCustomerPortalBroadcasts(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;
      const data = await service.getCustomerPortalBroadcasts(tenantId, customerId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markCustomerPortalBroadcastRead(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const broadcastId = String(req.params.id);
      const data = await service.markCustomerPortalBroadcastRead(customerId, broadcastId);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  // --- Platform Support Tickets Handlers (Super Admin side) ---

  async getPlatformTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, priority, category, tenantId, search } = req.query;
      const data = await service.getPlatformTickets({
        status: status as string,
        priority: priority as string,
        category: category as string,
        tenantId: tenantId as string,
        search: search as string
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getPlatformTicketDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const data = await service.getPlatformTicketDetail(id);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updatePlatformTicketStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const { status, notes } = req.body;
      const adminUser = req.user
        ? { id: req.user.userId, fullName: (req.user as any).fullName || 'Super Administrator' }
        : undefined;

      const data = await service.updatePlatformTicketStatus(id, status, notes, adminUser);
      return res.json({
        success: true,
        message: 'Status tiket bantuan platform berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async addPlatformTicketMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const { message, attachmentUrl } = req.body;
      const adminUser = req.user
        ? { id: req.user.userId, fullName: (req.user as any).fullName || 'Super Administrator' }
        : undefined;

      const data = await service.addPlatformTicketMessage(id, message, attachmentUrl, adminUser);
      return res.json({
        success: true,
        message: 'Pesan balasan berhasil dikirim ke mitra ISP',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  // --- SuperAdmin Unified Notifications ---

  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.getSuperAdminNotifications(req.user!.userId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markNotificationRead(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.body?.id || req.params.id || '');
      const data = await notificationService.markSuperAdminNotificationRead(req.user!.userId, id);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  async markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.markAllSuperAdminNotificationsRead(req.user!.userId);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  // --- Super Admin Profile & Credentials Management ---

  async getMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.getMyProfile(req.user!.userId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.updateMyProfile(req.user!.userId, req.body || {});
      return res.json({
        success: true,
        message: 'Profil Super Administrator berhasil diperbarui',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateMyPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.updateMyPassword(req.user!.userId, req.body || {});
      return res.json({
        success: true,
        message: 'Kata sandi Super Administrator berhasil diperbarui. Sesi di perangkat lain otomatis berakhir.',
        data
      });
    } catch (error) {
      return next(error);
    }
  }
}
