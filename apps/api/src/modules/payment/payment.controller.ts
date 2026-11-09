import { Request, Response, NextFunction } from 'express';
import { PaymentService } from './payment.service.js';
import {
  cashierPaymentRecordSchema,
  voidPaymentSchema,
  verifyPaymentSchema,
  PaymentStatus
} from '@isp/shared';

const service = new PaymentService();

export class PaymentController {
  async getPaymentMethods(req: Request, res: Response, next: NextFunction) {
    try {
      const onlyActive = req.query.active === 'true';
      const result = await service.getPaymentMethods(req.tenantId!, onlyActive);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createPaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.createPaymentMethod(req.tenantId!, req.body);
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async togglePaymentMethodActive(req: Request, res: Response, next: NextFunction) {
    try {
      const { isActive } = req.body;
      const result = await service.togglePaymentMethodActive(req.tenantId!, req.params.id as string, Boolean(isActive));
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updatePaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updatePaymentMethod(req.tenantId!, req.params.id as string, req.body);
      return res.json({ success: true, message: 'Metode pembayaran berhasil diperbarui', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async movePaymentMethod(req: Request, res: Response, next: NextFunction) {
    try {
      const { direction } = req.body;
      if (direction !== 'up' && direction !== 'down') {
        return res.status(400).json({ success: false, message: 'Arah urutan harus up atau down' });
      }
      const result = await service.movePaymentMethodOrder(req.tenantId!, req.params.id as string, direction);
      return res.json({ success: true, message: 'Urutan metode pembayaran berhasil diubah', data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getPaymentById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getPaymentById(req.tenantId!, req.params.id as string);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async recordCashierPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = cashierPaymentRecordSchema.parse(req.body);
      const result = await service.recordCashierPayment(req.tenantId!, validated, req.user!.userId);
      return res.status(201).json({
        success: true,
        message: 'Pembayaran berhasil dicatat dan diverifikasi',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async voidPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = voidPaymentSchema.parse(req.body);
      const result = await service.voidPayment(req.tenantId!, req.params.id as string, validated, req.user!.userId);
      return res.json({
        success: true,
        message: 'Pembayaran berhasil dibatalkan (void)',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async verifyReportedPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = verifyPaymentSchema.parse(req.body);
      const result = await service.verifyReportedPayment(
        req.tenantId!,
        req.params.id as string,
        validated,
        req.user!.userId
      );
      return res.json({
        success: true,
        message:
          validated.action === 'CONFIRM'
            ? 'Pembayaran berhasil diverifikasi dan tagihan telah diperbarui'
            : 'Laporan pembayaran berhasil ditolak',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async getPaymentLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const { customerId, status, startDate, endDate, page, limit } = req.query;
      const result = await service.getPaymentLogs(req.tenantId!, {
        customerId: customerId as string,
        status: status as PaymentStatus,
        startDate: startDate as string,
        endDate: endDate as string,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined
      });
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }
}
