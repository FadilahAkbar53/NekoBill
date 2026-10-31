import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { CustomerStatus, InvoiceStatus, PaymentStatus } from '@isp/shared';

export class DashboardController {
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;

      const now = new Date();
      const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Generate last 6 months list for financial trend
      const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const last6Months = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${monthLabels[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
        const dateStart = d;
        const dateEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        last6Months.push({ period, label, dateStart, dateEnd });
      }

      // Concurrent queries for dashboard stats
      const [
        revenueResult,
        unpaidInvoices,
        activeCustomerCount,
        isolatedCustomerCount,
        prospectCount,
        surveyPendingCount,
        scheduledCount,
        terminatedCount,
        pendingPaymentCount,
        odpList,
        recentPayments,
        activeCustomerServices,
        criticalInvoices,
        currentMonthBilled,
        invoicesTrendRaw,
        paymentsTrendRaw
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

        // Prospect
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.PROSPECT }
        }),

        // Survey Pending
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.SURVEY_PENDING }
        }),

        // Scheduled installation
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.SCHEDULED }
        }),

        // Terminated customers
        prisma.customer.count({
          where: { tenantId, status: CustomerStatus.TERMINATED }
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
        }),

        // Active Customer Services (for MRR, ARPU & package popularity)
        prisma.customerService.findMany({
          where: {
            tenantId,
            customer: { status: CustomerStatus.ACTIVE }
          },
          include: {
            package: { select: { id: true, name: true, monthlyFee: true, speedMbps: true } }
          }
        }),

        // Top 5 Critical Invoices (Overdue or soon-to-be overdue)
        prisma.invoice.findMany({
          where: {
            tenantId,
            status: { in: [InvoiceStatus.OVERDUE, InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] },
            remainingAmount: { gt: 0 }
          },
          take: 5,
          orderBy: { dueDate: 'asc' },
          include: {
            customer: {
              select: {
                id: true,
                fullName: true,
                customerNumber: true,
                phone: true,
                installationAddress: true
              }
            }
          }
        }),

        // Total billed this month
        prisma.invoice.aggregate({
          where: {
            tenantId,
            billingPeriod: currentPeriod
          },
          _sum: { totalAmount: true }
        }),

        // Invoices for 6 months trend
        prisma.invoice.findMany({
          where: {
            tenantId,
            billingPeriod: { in: last6Months.map((m) => m.period) }
          },
          select: {
            billingPeriod: true,
            totalAmount: true,
            paidAmount: true
          }
        }),

        // Payments for 6 months trend
        prisma.payment.findMany({
          where: {
            tenantId,
            status: PaymentStatus.CONFIRMED,
            isVoided: false,
            paidAt: { gte: last6Months[0].dateStart }
          },
          select: {
            amount: true,
            paidAt: true
          }
        })
      ]);

      // Ports calculation
      const totalPorts = odpList.reduce((acc, odp) => acc + odp.totalPorts, 0);
      const usedPorts = odpList.reduce(
        (acc, odp) => acc + odp.ports.filter((p) => p.isUsed).length,
        0
      );

      // ODP capacity alerts (ODPs with >= 70% port utilization)
      const odpAlerts = odpList
        .map((odp) => {
          const used = odp.ports.filter((p) => p.isUsed).length;
          const total = odp.totalPorts;
          const percentage = total > 0 ? Math.round((used / total) * 100) : 0;
          return {
            id: odp.id,
            code: odp.code,
            name: odp.name,
            totalPorts: total,
            usedPorts: used,
            availablePorts: total - used,
            percentage
          };
        })
        .filter((o) => o.percentage >= 70)
        .sort((a, b) => b.percentage - a.percentage);

      // MRR & ARPU calculation
      const mrr = activeCustomerServices.reduce(
        (sum, cs) => sum + (cs.customMonthlyFee ?? cs.package?.monthlyFee ?? 0),
        0
      );
      const arpu = activeCustomerCount > 0 ? Math.round(mrr / activeCustomerCount) : 0;

      // Package distribution
      const packageMap = new Map<string, { name: string; count: number; speedMbps: number }>();
      for (const cs of activeCustomerServices) {
        if (cs.package) {
          const existing = packageMap.get(cs.package.id) || {
            name: cs.package.name,
            count: 0,
            speedMbps: cs.package.speedMbps
          };
          existing.count += 1;
          packageMap.set(cs.package.id, existing);
        }
      }
      const totalActivePackages = activeCustomerServices.length;
      const packageDistribution = Array.from(packageMap.values()).map((pkg) => ({
        name: pkg.name,
        speedMbps: pkg.speedMbps,
        count: pkg.count,
        percentage: totalActivePackages > 0 ? Math.round((pkg.count / totalActivePackages) * 100) : 0
      }));

      // Collection Rate this month
      const billedThisMonth = currentMonthBilled._sum.totalAmount || 0;
      const revenueThisMonth = revenueResult._sum.amount || 0;
      const collectionRate =
        billedThisMonth > 0 ? Math.min(100, Math.round((revenueThisMonth / billedThisMonth) * 100)) : 100;

      // Financial 6 months trend
      const monthlyTrend = last6Months.map((m) => {
        const billed = invoicesTrendRaw
          .filter((inv) => inv.billingPeriod === m.period)
          .reduce((sum, inv) => sum + inv.totalAmount, 0);

        const paid = paymentsTrendRaw
          .filter((p) => p.paidAt >= m.dateStart && p.paidAt < m.dateEnd)
          .reduce((sum, p) => sum + p.amount, 0);

        const rate = billed > 0 ? Math.min(100, Math.round((paid / billed) * 100)) : 100;

        return {
          period: m.period,
          label: m.label,
          billed,
          paid,
          collectionRate: rate
        };
      });

      return res.json({
        success: true,
        data: {
          revenueThisMonth,
          billedThisMonth,
          collectionRate,
          unpaidAmount: unpaidInvoices._sum.remainingAmount || 0,
          unpaidInvoiceCount: unpaidInvoices._count.id || 0,
          mrr,
          arpu,
          activeCustomerCount,
          isolatedCustomerCount,
          prospectCount,
          surveyPendingCount,
          scheduledCount,
          terminatedCount,
          pendingPaymentCount,
          totalOdpCount: odpList.length,
          totalPorts,
          usedPorts,
          availablePorts: totalPorts - usedPorts,
          portUtilizationPercentage: totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 100) : 0,
          odpAlerts,
          recentPayments,
          criticalInvoices,
          packageDistribution,
          monthlyTrend
        }
      });
    } catch (error) {
      return next(error);
    }
  }
}


