import { Request, Response, NextFunction } from 'express';
import { CustomerService } from './customer.service.js';
import { customerRegisterSchema, CustomerStatus } from '@isp/shared';

const service = new CustomerService();

export class CustomerController {
  async checkDuplicates(req: Request, res: Response, next: NextFunction) {
    try {
      const { phone, email, nik, address } = req.body;
      const warnings = await service.checkDuplicates(req.tenantId!, { phone, email, nik, address });
      return res.json({ success: true, warnings });
    } catch (error) {
      return next(error);
    }
  }

  async registerCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = customerRegisterSchema.parse(req.body);
      const result = await service.registerCustomer(req.tenantId!, validated, req.user?.userId);
      return res.status(201).json({
        success: true,
        message: 'Pelanggan berhasil didaftarkan',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async getCustomers(req: Request, res: Response, next: NextFunction) {
    try {
      const { search, status, packageId, page, limit } = req.query;
      const result = await service.getCustomers(req.tenantId!, {
        search: search as string,
        status: status as CustomerStatus,
        packageId: packageId as string,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined
      });
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }

  async getCustomerById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.getCustomerById(req.tenantId!, req.params.id as string);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updateCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.updateCustomer(
        req.tenantId!,
        req.params.id as string,
        req.body,
        req.user?.userId
      );
      return res.json({
        success: true,
        message: 'Data pelanggan berhasil diperbarui',
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, reason } = req.body;
      const result = await service.updateStatus(
        req.tenantId!,
        req.params.id as string,
        status as CustomerStatus,
        reason,
        req.user?.userId
      );
      return res.json({
        success: true,
        message: `Status pelanggan berhasil diubah menjadi ${status}`,
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }
}
