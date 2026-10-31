import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { CustomerStatus, InvoiceStatus, PaymentStatus } from '@isp/shared';

export class DashboardController {
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Concurrent queries for dashboard stats
      const [
        revenueResult,
        unpaidInvoices,
        activeCustomerCount,
        isolatedCustomerCount,
        prospectCount,
        pendingPaymentCount,
        odpList,
        recentPayments
      ] = await Promise.all([
        // Confirmed revenue this month
        prisma.payment.aggregate({
          where: {
            tenantId,
            status: PaymentStatus.CONFIRMED,
            isVoided: false,
            paidAt: { gte: startOfMonth }
          },
          _sum: { amount: true }
        }),

        // Total unpaid / outstanding invoice amount
        prisma.invoice.aggregate({
          where: {
            tenantId,
            status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
          },
          _sum: { remainingAmount: true },
          _count: { id: true }
        }),

        // Active customers
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.ACTIVE }
        }),

        // Isolated customers
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.ISOLATED }
        }),

        // Prospect / New installations pending
        prisma.customer.count({
          where: {
            tenantId,
            status: { in: [CustomerStatus.PROSPECT, CustomerStatus.SURVEY_PENDING, CustomerStatus.SCHEDULED] }
          }
        }),

        // Pending verifications
        prisma.payment.count({
          where: { tenantId, status: PaymentStatus.PENDING_VERIFICATION }
        }),

        // ODP capacity & port calculation
        prisma.odp.findMany({
          where: { tenantId },
          include: {
            ports: { select: { isUsed: true } }
          }
        }),

        // Recent 5 payments
        prisma.payment.findMany({
          where: { tenantId, isVoided: false },
          take: 5,
          orderBy: { paidAt: 'desc' },
          include: {
            customer: { select: { fullName: true, customerNumber: true } }
          }
        })
      ]);

      const totalPorts = odpList.reduce((acc, odp) => acc + odp.totalPorts, 0);
      const usedPorts = odpList.reduce(
        (acc, odp) => acc + odp.ports.filter((p) => p.isUsed).length,
        0
      );

      return res.json({
        success: true,
        data: {
          revenueThisMonth: revenueResult._sum.amount || 0,
          unpaidAmount: unpaidInvoices._sum.remainingAmount || 0,
          unpaidInvoiceCount: unpaidInvoices._count.id || 0,
          activeCustomerCount,
          isolatedCustomerCount,
          prospectCount,
          pendingPaymentCount,
          totalOdpCount: odpList.length,
          totalPorts,
          usedPorts,
          availablePorts: totalPorts - usedPorts,
          portUtilizationPercentage: totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 100) : 0,
          recentPayments
        }
      });
    } catch (error) {
      return next(error);
    }
  }
}

