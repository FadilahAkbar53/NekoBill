import { Request, Response, NextFunction } from 'express';
import { BillingService } from './billing.service.js';
import { billingCycleConfigSchema, manualInvoiceSchema, voidInvoiceSchema, StaffSubRole, UserRoleType } from '@isp/shared';

const service = new BillingService();

export class BillingController {
  async getCycleConfigs(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getCycleConfigs(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async saveCycleConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = billingCycleConfigSchema.parse(req.body);
      const result = await service.saveCycleConfig(req.tenantId!, validated, req.user?.userId);
      return res.json({ success: true, message: 'Konfigurasi siklus berhasil disimpan', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getGenerationStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const billingPeriod = req.query.period as string | undefined;
      const result = await service.getGenerationStatus(req.tenantId!, billingPeriod);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async generateInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const { billingPeriod } = req.body;
      if (!billingPeriod || !/^\d{4}-\d{2}$/.test(billingPeriod)) {
        return res.status(400).json({ success: false, message: 'Format billingPeriod harus YYYY-MM' });
      }
      const result = await service.generateInvoices(req.tenantId!, billingPeriod);
      return res.json({ success: true, message: 'Generate invoice selesai', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createManualInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = manualInvoiceSchema.parse(req.body);
      const result = await service.createManualInvoice(req.tenantId!, validated);
      return res.status(201).json({ success: true, message: 'Invoice manual berhasil dibuat', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, customerId, period, regionId, packageId, search, page, limit } = req.query;
      const isTechnician =
        req.user?.role === UserRoleType.STAFF && req.user?.subRole === StaffSubRole.TECHNICIAN;
      const allowedTechStatuses = new Set(['UNPAID_ALL', 'ISSUED', 'PARTIALLY_PAID', 'OVERDUE']);
      const requestedStatus = String(status || '').trim().toUpperCase();
      const effectiveStatus = isTechnician
        ? allowedTechStatuses.has(requestedStatus)
          ? requestedStatus
          : 'UNPAID_ALL'
        : (status as string);

      const result = await service.getInvoices(req.tenantId!, {
        status: effectiveStatus,
        customerId: customerId as string,
        period: period as string,
        regionId: regionId as string,
        packageId: packageId as string,
        search: search as string,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined
      });
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async getInvoiceById(req: Request, res: Response, next: NextFunction) {
    try {
      const isTechnician =
        req.user?.role === UserRoleType.STAFF && req.user?.subRole === StaffSubRole.TECHNICIAN;
      const result = await service.getInvoiceById(
        req.tenantId!,
        req.params.id as string,
        isTechnician
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async voidInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = voidInvoiceSchema.parse(req.body);
      const result = await service.voidInvoice(
        req.tenantId!,
        req.params.id as string,
        validated.reason,
        req.user?.userId
      );
      return res.json({ success: true, message: 'Invoice berhasil dibatalkan (VOID)', data: result });
    } catch (error) {
      return next(error);
    }
  }
}
