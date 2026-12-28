import { Request, Response, NextFunction } from 'express';
import { ReportService } from './report.service.js';

const service = new ReportService();

export class ReportController {
  async getFinancialSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, regionId, billingPeriod } = req.query as {
        startDate?: string;
        endDate?: string;
        regionId?: string;
        billingPeriod?: string;
      };
      const result = await service.getFinancialSummary(req.tenantId!, {
        startDate,
        endDate,
        regionId,
        billingPeriod
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getRegionalBilling(req: Request, res: Response, next: NextFunction) {
    try {
      const { billingPeriod, regionId } = req.query as {
        billingPeriod?: string;
        regionId?: string;
      };
      const result = await service.getRegionalBillingReport(req.tenantId!, {
        billingPeriod,
        regionId
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getAgingAr(req: Request, res: Response, next: NextFunction) {
    try {
      const { regionId } = req.query as { regionId?: string };
      const result = await service.getAgingArReport(req.tenantId!, regionId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getCashierRecap(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, regionId, billingPeriod } = req.query as {
        startDate?: string;
        endDate?: string;
        regionId?: string;
        billingPeriod?: string;
      };
      const result = await service.getCashierRecapReport(req.tenantId!, {
        startDate,
        endDate,
        regionId,
        billingPeriod
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getBillingEfficiency(req: Request, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, regionId } = req.query as {
        startDate?: string;
        endDate?: string;
        regionId?: string;
      };
      const result = await service.getBillingEfficiencyReport(req.tenantId!, {
        startDate,
        endDate,
        regionId
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}

