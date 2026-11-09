import { Request, Response, NextFunction } from 'express';
import { ReportService } from './report.service.js';

const service = new ReportService();

export class ReportController {
  async getFinancialSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
      const result = await service.getFinancialSummary(req.tenantId!, { startDate, endDate });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getAgingAr(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getAgingArReport(req.tenantId!);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getCashierRecap(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
      const result = await service.getCashierRecapReport(req.tenantId!, { startDate, endDate });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getBillingEfficiency(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
      const result = await service.getBillingEfficiencyReport(req.tenantId!, { startDate, endDate });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}

