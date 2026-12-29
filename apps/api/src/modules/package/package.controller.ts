import { Request, Response, NextFunction } from 'express';
import { PackageService } from './package.service.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { AuditAction, servicePackageSchema } from '@isp/shared';

const service = new PackageService();

export class PackageController {
  async getPackages(req: Request, res: Response, next: NextFunction) {
    try {
      const onlyActive = req.query.active === 'true';
      const regionId = typeof req.query.regionId === 'string' ? req.query.regionId : undefined;
      const result = await service.getPackages(req.tenantId!, onlyActive, regionId);
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async createPackage(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = servicePackageSchema.parse(req.body);
      const result = await service.createPackage(req.tenantId!, validated);
      void recordAuditLog({
        tenantId: req.tenantId!,
        userId: req.user?.userId || null,
        action: AuditAction.CREATE,
        entity: 'SERVICE_PACKAGE',
        entityId: result?.id || null,
        details: {
          summary: `Membuat paket layanan ${validated.name} (${validated.speedMbps} Mbps)`,
          name: validated.name,
          speedMbps: validated.speedMbps,
          monthlyFee: validated.monthlyFee
        },
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async updatePackage(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const validated = servicePackageSchema.partial().parse(req.body);
      const result = await service.updatePackage(req.tenantId!, id, validated);
      void recordAuditLog({
        tenantId: req.tenantId!,
        userId: req.user?.userId || null,
        action: AuditAction.UPDATE,
        entity: 'SERVICE_PACKAGE',
        entityId: id,
        details: {
          summary: `Memperbarui paket layanan ${result?.name || id}`,
          name: result?.name,
          monthlyFee: result?.monthlyFee
        },
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async toggleActive(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Field isActive wajib bertipe boolean (true/false)' });
      }
      const result = await service.toggleActive(req.tenantId!, id, isActive);
      void recordAuditLog({
        tenantId: req.tenantId!,
        userId: req.user?.userId || null,
        action: AuditAction.STATUS_CHANGE,
        entity: 'SERVICE_PACKAGE',
        entityId: id,
        details: {
          summary: `${isActive ? 'Mengaktifkan' : 'Menonaktifkan'} paket layanan ${result?.name || id}`,
          isActive
        },
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async deletePackage(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const result = await service.deletePackage(req.tenantId!, id);
      void recordAuditLog({
        tenantId: req.tenantId!,
        userId: req.user?.userId || null,
        action: AuditAction.DELETE,
        entity: 'SERVICE_PACKAGE',
        entityId: id,
        details: {
          summary: `Menghapus paket layanan ${(result as any)?.name || id}`
        },
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null
      });
      return res.json({ success: true, message: 'Paket berhasil dihapus', data: result });
    } catch (error) {
      return next(error);
    }
  }
}
