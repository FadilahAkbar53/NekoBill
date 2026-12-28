import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { TicketService } from './ticket.service.js';
import { TicketStatus, TicketPriority, TicketCategory } from '@isp/shared';

const ticketService = new TicketService();

async function getStaffDisplayName(userId: string): Promise<string> {
  try {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } });
    if (u?.fullName?.trim()) return u.fullName.trim();
  } catch {
    // fallback without exposing email
  }
  return 'Tim Support ISP';
}

export class TicketController {
  // --- ISP Staff Handlers ---

  async getTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const filters = {
        status: req.query.status as string,
        priority: req.query.priority as string,
        category: req.query.category as string,
        search: req.query.search as string,
        customerId: req.query.customerId as string,
        assignedToUserId: req.query.assignedToUserId as string
      };
      const tickets = await ticketService.getTickets(tenantId, filters);
      return res.json({ success: true, data: tickets });
    } catch (error) {
      return next(error);
    }
  }

  async getTicketMetrics(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const metrics = await ticketService.getTicketMetrics(tenantId);
      return res.json({ success: true, data: metrics });
    } catch (error) {
      return next(error);
    }
  }

  async getTechnicians(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const technicians = await ticketService.getTechnicians(tenantId);
      return res.json({ success: true, data: technicians });
    } catch (error) {
      return next(error);
    }
  }

  async getTicketById(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const ticketId = String(req.params.id);
      const ticket = await ticketService.getTicketById(tenantId, ticketId);
      return res.json({ success: true, data: ticket });
    } catch (error) {
      return next(error);
    }
  }

  async createTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffUser = req.user!;
      const { customerId, title, description, category, priority, attachmentUrl } = req.body;

      if (!customerId || !title || !description) {
        return res.status(400).json({ success: false, message: 'Pelanggan, judul, dan deskripsi tiket wajib diisi' });
      }

      const staffName = await getStaffDisplayName(staffUser.userId);
      const ticket = await ticketService.createTicket(
        tenantId,
        { customerId, title, description, category, priority, attachmentUrl },
        { id: staffUser.userId, name: staffName, role: 'STAFF' }
      );

      return res.status(201).json({
        success: true,
        message: 'Tiket bantuan berhasil dibuat',
        data: ticket
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateTicketStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffUser = req.user!;
      const ticketId = String(req.params.id);
      const { status, notes } = req.body;

      if (!status || !Object.values(TicketStatus).includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Status tidak valid. Harus salah satu dari: ${Object.values(TicketStatus).join(', ')}`
        });
      }

      const staffName = await getStaffDisplayName(staffUser.userId);
      const ticket = await ticketService.updateTicketStatus(
        tenantId,
        ticketId,
        status as TicketStatus,
        notes || '',
        { id: staffUser.userId, name: staffName, role: 'STAFF' }
      );

      return res.json({
        success: true,
        message: `Status tiket berhasil diubah menjadi ${status}`,
        data: ticket
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal mengubah status tiket'
      });
    }
  }

  async assignTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffUser = req.user!;
      const ticketId = String(req.params.id);
      const staffUserId = req.body.staffUserId || req.body.assignedToUserId;

      if (!staffUserId) {
        return res.status(400).json({ success: false, message: 'Staf teknisi wajib dipilih' });
      }

      const staffName = await getStaffDisplayName(staffUser.userId);
      const ticket = await ticketService.assignTicket(
        tenantId,
        ticketId,
        staffUserId,
        { id: staffUser.userId, name: staffName }
      );

      return res.json({
        success: true,
        message: 'Tiket berhasil ditugaskan ke teknisi',
        data: ticket
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal menugaskan tiket'
      });
    }
  }

  async addTicketMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffUser = req.user!;
      const ticketId = String(req.params.id);
      const { message, attachmentUrl, markWaitingResponse } = req.body;

      if (!message || !message.trim()) {
        return res.status(400).json({ success: false, message: 'Pesan balasan tidak boleh kosong' });
      }

      const staffName = await getStaffDisplayName(staffUser.userId);
      const ticket = await ticketService.addTicketMessage(
        tenantId,
        ticketId,
        { message, attachmentUrl, markWaitingResponse: Boolean(markWaitingResponse) },
        { id: staffUser.userId, name: staffName, role: 'STAFF' }
      );

      return res.json({
        success: true,
        message: 'Balasan pesan berhasil dikirim',
        data: ticket
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const staffUser = req.user!;
      const ticketId = String(req.params.id);

      const result = await ticketService.deleteTicket(tenantId, ticketId, staffUser.userId);
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }

  // --- Customer Portal Handlers ---

  async getCustomerTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const customer = req.customer!;
      const tickets = await ticketService.getTickets(tenantId, { customerId: customer.customerId });
      return res.json({ success: true, data: tickets });
    } catch (error) {
      return next(error);
    }
  }

  async getCustomerTicketById(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const customer = req.customer!;
      const ticketId = String(req.params.id);
      const ticket = await ticketService.getTicketById(tenantId, ticketId, customer.customerId);
      return res.json({ success: true, data: ticket });
    } catch (error) {
      return next(error);
    }
  }

  async createCustomerTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const customer = req.customer!;
      const { title, description, category, attachmentUrl } = req.body;

      if (!title || !description) {
        return res.status(400).json({ success: false, message: 'Judul dan rincian kendala wajib diisi' });
      }

      const ticket = await ticketService.createTicket(
        tenantId,
        {
          customerId: customer.customerId,
          title,
          description,
          category: category || TicketCategory.GANGGUAN_INTERNET,
          priority: TicketPriority.MEDIUM,
          attachmentUrl
        },
        { id: customer.customerId, name: customer.customerNumber, role: 'CUSTOMER' }
      );

      return res.status(201).json({
        success: true,
        message: 'Tiket kendala Anda telah berhasil diajukan ke tim teknis ISP.',
        data: ticket
      });
    } catch (error) {
      return next(error);
    }
  }

  async addCustomerTicketMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const customer = req.customer!;
      const ticketId = String(req.params.id);
      const { message, attachmentUrl } = req.body;

      if (!message || !message.trim()) {
        return res.status(400).json({ success: false, message: 'Pesan balasan tidak boleh kosong' });
      }

      const ticket = await ticketService.addTicketMessage(
        tenantId,
        ticketId,
        { message, attachmentUrl },
        { id: customer.customerId, name: customer.customerNumber, role: 'CUSTOMER' }
      );

      return res.json({
        success: true,
        message: 'Balasan berhasil dikirim',
        data: ticket
      });
    } catch (error) {
      return next(error);
    }
  }

  async confirmCustomerTicketResolved(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const customer = req.customer!;
      const ticketId = String(req.params.id);
      const { notes } = req.body;

      const ticket = await ticketService.updateTicketStatus(
        tenantId,
        ticketId,
        TicketStatus.RESOLVED,
        notes || 'Pelanggan mengonfirmasi kendala sudah terselesaikan dengan baik.',
        { id: customer.customerId, name: customer.customerNumber, role: 'CUSTOMER' }
      );

      return res.json({
        success: true,
        message: 'Terima kasih atas konfirmasi Anda. Tiket telah ditandai selesai.',
        data: ticket
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal menyelesaikan tiket'
      });
    }
  }

  // =========================================================================
  // TENANT PLATFORM TICKETS (ISP -> Super Admin Platform SaaS)
  // =========================================================================

  async getTenantPlatformTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const filters = {
        status: req.query.status as string,
        priority: req.query.priority as string,
        category: req.query.category as string,
        search: req.query.search as string
      };
      const data = await ticketService.getTenantPlatformTickets(tenantId, filters);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createTenantPlatformTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const user = req.user!;
      const staffUser = {
        id: user.userId,
        fullName: (user as any).fullName || 'Staf ISP',
        role: user.role
      };

      const ticket = await ticketService.createTenantPlatformTicket(tenantId, staffUser, req.body);
      return res.status(201).json({
        success: true,
        message: 'Tiket keluhan sistem berhasil dikirimkan ke Super Admin platform',
        data: ticket
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal membuat tiket bantuan platform'
      });
    }
  }

  async getTenantPlatformTicketDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const ticketId = String(req.params.id);
      const data = await ticketService.getTenantPlatformTicketDetail(tenantId, ticketId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async addTenantPlatformTicketMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const user = req.user!;
      const ticketId = String(req.params.id);
      const staffUser = {
        id: user.userId,
        fullName: (user as any).fullName || 'Staf ISP',
        role: user.role
      };

      const data = await ticketService.addTenantPlatformTicketMessage(tenantId, staffUser, ticketId, req.body);
      return res.json({
        success: true,
        message: 'Pesan balasan berhasil dikirimkan ke Super Admin',
        data
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal mengirim pesan balasan'
      });
    }
  }

  async updateTenantPlatformTicketStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const user = req.user!;
      const ticketId = String(req.params.id);
      const { status, notes } = req.body;
      const staffUser = {
        id: user.userId,
        fullName: (user as any).fullName || 'Staf ISP',
        role: user.role
      };

      const data = await ticketService.updateTenantPlatformTicketStatus(
        tenantId,
        staffUser,
        ticketId,
        status,
        notes
      );
      return res.json({
        success: true,
        message: 'Status tiket bantuan platform berhasil diperbarui',
        data
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Gagal mengubah status tiket bantuan platform'
      });
    }
  }
}
