import { Request, Response, NextFunction } from 'express';
import { BillingService } from './billing.service.js';
import { billingCycleConfigSchema, InvoiceStatus } from '@isp/shared';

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
      const result = await service.saveCycleConfig(req.tenantId!, validated);
      return res.json({ success: true, message: 'Konfigurasi siklus berhasil disimpan', data: result });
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
      const result = await service.createManualInvoice(req.tenantId!, req.body);
      return res.status(201).json({ success: true, message: 'Invoice manual berhasil dibuat', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, customerId, period, search, page, limit } = req.query;
      const result = await service.getInvoices(req.tenantId!, {
        status: status as InvoiceStatus,
        customerId: customerId as string,
        period: period as string,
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
      const result = await service.getInvoiceById(req.tenantId!, req.params.id as string);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}
