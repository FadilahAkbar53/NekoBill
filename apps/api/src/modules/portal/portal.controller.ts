import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { PaymentStatus, InvoiceStatus, AuditAction, customerPaymentReportSchema } from '@isp/shared';

export class PortalController {
  /**
   * Get Customer Dashboard Overview
   */
  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;

      const customer = await prisma.customer.findUnique({
        where: { id: customerId, tenantId },
        include: {
          services: {
            include: {
              package: true,
              odpPort: {
                include: { odp: true }
              }
            }
          },
          invoices: {
            where: {
              status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
            },
            orderBy: { dueDate: 'asc' },
            include: { items: true }
          },
          tenant: {
            select: {
              name: true,
              code: true,
              phone: true,
              email: true,
              address: true,
              logoUrl: true
            }
          }
        }
      });

      if (!customer) throw new Error('Pelanggan tidak ditemukan');

      const activeService = customer.services[0] || null;
      const totalOutstanding = customer.invoices.reduce((sum, inv) => sum + inv.remainingAmount, 0);

      return res.json({
        success: true,
        data: {
          customerNumber: customer.customerNumber,
          fullName: customer.fullName,
          status: customer.status,
          phone: customer.phone,
          installationAddress: customer.installationAddress,
          balance: customer.balance,
          activePackage: activeService
            ? {
                id: activeService.package.id,
                name: activeService.package.name,
                speedMbps: activeService.package.speedMbps,
                monthlyFee: activeService.customMonthlyFee || activeService.package.monthlyFee,
                description: activeService.package.description,
                serviceType: activeService.package.serviceType,
                installationFeeDefault: activeService.package.installationFeeDefault,
                odpCode: activeService.odpPort?.odp?.code || null,
                odpName: activeService.odpPort?.odp?.name || null,
                portNumber: activeService.odpPort?.portNumber || null,
                pppoeUsername: activeService.pppoeUsername || null,
                activatedAt: activeService.activatedAt || activeService.createdAt
              }
            : null,
          totalOutstanding,
          unpaidInvoices: customer.invoices,
          isp: customer.tenant
        }
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Get Available Packages for Customer Browsing
   */
  async getPackages(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.customer!.tenantId;
      const packages = await prisma.servicePackage.findMany({
        where: { tenantId, isActive: true },
        orderBy: { monthlyFee: 'asc' }
      });
      return res.json({ success: true, data: packages });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Get Customer Payment Methods of their ISP
   */
  async getPaymentMethods(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.customer!.tenantId;
      const methods = await prisma.paymentMethod.findMany({
        where: { tenantId, isActive: true },
        orderBy: { displayOrder: 'asc' }
      });
      return res.json({ success: true, data: methods });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Get Invoices History for Customer
   */
  async getInvoiceHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;

      const invoices = await prisma.invoice.findMany({
        where: { customerId, tenantId },
        include: { items: true },
        orderBy: { issueDate: 'desc' }
      });

      return res.json({ success: true, data: invoices });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Get Payment History for Customer
   */
  async getPaymentHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;

      const payments = await prisma.payment.findMany({
        where: { customerId, tenantId },
        include: {
          allocations: {
            include: {
              invoice: { select: { invoiceNumber: true, billingPeriod: true } }
            }
          }
        },
        orderBy: { paidAt: 'desc' }
      });

      return res.json({ success: true, data: payments });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Customer Reports Payment (Jalur B)
   */
  async reportPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;

      const validated = customerPaymentReportSchema.parse(req.body);

      // Verify invoice
      const invoice = await prisma.invoice.findUnique({
        where: { id: validated.invoiceId, customerId, tenantId }
      });
      if (!invoice) throw new Error('Invoice tidak ditemukan atau bukan milik Anda');

      // Verify payment method
      const method = await prisma.paymentMethod.findUnique({
        where: { id: validated.paymentMethodId, tenantId }
      });
      if (!method) throw new Error('Metode pembayaran tidak valid');

      const now = new Date();
      const cleanPeriod = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const count = await prisma.payment.count({
        where: { tenantId, receiptNumber: { startsWith: `RCT-${cleanPeriod}-` } }
      });
      const seq = String(count + 1).padStart(4, '0');
      const receiptNumber = `RCT-${cleanPeriod}-${seq}`;

      const payment = await prisma.$transaction(async (tx) => {
        const p = await tx.payment.create({
          data: {
            tenantId,
            customerId,
            receiptNumber,
            amount: validated.amount,
            methodType: method.type,
            methodName: method.name,
            accountNumber: method.accountNumber,
            accountHolder: method.accountHolder,
            proofUrl: validated.proofUrl,
            status: PaymentStatus.PENDING_VERIFICATION,
            paidAt: new Date(validated.paidAt),
            notes: validated.notes
          }
        });

        await tx.paymentAllocation.create({
          data: {
            paymentId: p.id,
            invoiceId: invoice.id,
            amount: validated.amount
          }
        });

        await tx.paymentEvent.create({
          data: {
            tenantId,
            paymentId: p.id,
            action: AuditAction.CREATE,
            actorCustomerId: customerId,
            notes: `Pelanggan melaporkan pembayaran sebesar Rp ${validated.amount.toLocaleString('id-ID')}`
          }
        });

        return p;
      });

      return res.status(201).json({
        success: true,
        message: 'Laporan pembayaran Anda telah diterima dan sedang menunggu verifikasi kasir',
        data: payment
      });
    } catch (error) {
      return next(error);
    }
  }
}

