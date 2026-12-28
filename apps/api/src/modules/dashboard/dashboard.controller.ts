import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { CustomerStatus, InvoiceStatus, PaymentStatus, StaffSubRole, UserRoleType } from '@isp/shared';

function getJakartaYearMonth(now = new Date()): { year: number; month: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit'
  });
  const parts = formatter.formatToParts(now);
  return {
    year: Number(parts.find((p) => p.type === 'year')?.value),
    month: Number(parts.find((p) => p.type === 'month')?.value)
  };
}

export class DashboardController {
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.tenantId!;
      const canSeeFinancials =
        req.user?.role === UserRoleType.OWNER ||
        req.user?.role === UserRoleType.SUPER_ADMIN ||
        (req.user?.role === UserRoleType.STAFF && req.user?.subRole === StaffSubRole.BILLING_ADMIN);

      const { year: curYear, month: curMonth } = getJakartaYearMonth();
      const currentPeriod = `${curYear}-${String(curMonth).padStart(2, '0')}`;
      const startOfMonth = new Date(`${currentPeriod}-01T00:00:00.000+07:00`);

      // Generate last 6 months list for financial trend in WIB
      const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const last6Months = [];
      for (let i = 5; i >= 0; i--) {
        const ref = new Date(Date.UTC(curYear, curMonth - 1 - i, 1));
        const y = ref.getUTCFullYear();
        const m = ref.getUTCMonth() + 1;
        const period = `${y}-${String(m).padStart(2, '0')}`;
        const label = `${monthLabels[m - 1]} ${String(y).slice(2)}`;
        const nextRef = new Date(Date.UTC(y, m, 1));
        const nextPeriod = `${nextRef.getUTCFullYear()}-${String(nextRef.getUTCMonth() + 1).padStart(2, '0')}`;
        const dateStart = new Date(`${period}-01T00:00:00.000+07:00`);
        const dateEnd = new Date(`${nextPeriod}-01T00:00:00.000+07:00`);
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
        subscribedCustomerServices,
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
          where: { tenantId, status: PaymentStatus.PENDING_VERIFICATION, isVoided: false }
        }),

        // ODP capacity & port calculation
        prisma.odp.findMany({
          where: { tenantId },
          include: {
            ports: { select: { isUsed: true } }
          }
        }),

        // Recent 5 confirmed payments
        prisma.payment.findMany({
          where: { tenantId, status: PaymentStatus.CONFIRMED, isVoided: false },
          take: 5,
          orderBy: { paidAt: 'desc' },
          include: {
            customer: { select: { fullName: true, customerNumber: true } }
          }
        }),

        // Active Customer Services (for MRR & ARPU — strictly active paying subscribers)
        prisma.customerService.findMany({
          where: {
            tenantId,
            status: CustomerStatus.ACTIVE,
            customer: { status: CustomerStatus.ACTIVE }
          },
          include: {
            package: { select: { id: true, name: true, monthlyFee: true, speedMbps: true } }
          }
        }),

        // Subscribed Customer Services (for package distribution — synced with ACTIVE & ISOLATED customers)
        prisma.customerService.findMany({
          where: {
            tenantId,
            status: { in: [CustomerStatus.ACTIVE, CustomerStatus.ISOLATED] },
            customer: { status: { in: [CustomerStatus.ACTIVE, CustomerStatus.ISOLATED] } }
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

        // Total billed this month (exclude VOID & DRAFT)
        prisma.invoice.aggregate({
          where: {
            tenantId,
            billingPeriod: currentPeriod,
            status: { notIn: [InvoiceStatus.VOID, InvoiceStatus.DRAFT] }
          },
          _sum: { totalAmount: true }
        }),

        // Invoices for 6 months trend (exclude VOID & DRAFT)
        prisma.invoice.findMany({
          where: {
            tenantId,
            billingPeriod: { in: last6Months.map((m) => m.period) },
            status: { notIn: [InvoiceStatus.VOID, InvoiceStatus.DRAFT] }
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

      // Package distribution (synced with active & isolated customers)
      const packageMap = new Map<string, { name: string; count: number; speedMbps: number }>();
      for (const cs of subscribedCustomerServices) {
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
      const totalSubscribedPackages = subscribedCustomerServices.filter((cs) => Boolean(cs.package)).length;
      const packageDistribution = Array.from(packageMap.values())
        .map((pkg) => ({
          name: pkg.name,
          speedMbps: pkg.speedMbps,
          count: pkg.count,
          percentage: totalSubscribedPackages > 0 ? Math.round((pkg.count / totalSubscribedPackages) * 100) : 0
        }))
        .sort((a, b) => b.count - a.count);

      // Collection Rate this month
      const billedThisMonth = currentMonthBilled._sum.totalAmount || 0;
      const revenueThisMonth = revenueResult._sum.amount || 0;
      const collectionRate =
        billedThisMonth > 0 ? Math.min(100, Math.round((revenueThisMonth / billedThisMonth) * 100)) : 0;

      // Financial 6 months trend
      const monthlyTrend = last6Months.map((m) => {
        const billed = invoicesTrendRaw
          .filter((inv) => inv.billingPeriod === m.period)
          .reduce((sum, inv) => sum + inv.totalAmount, 0);

        const paid = paymentsTrendRaw
          .filter((p) => p.paidAt >= m.dateStart && p.paidAt < m.dateEnd)
          .reduce((sum, p) => sum + p.amount, 0);

        const rate = billed > 0 ? Math.min(100, Math.round((paid / billed) * 100)) : 0;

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
          revenueThisMonth: canSeeFinancials ? revenueThisMonth : 0,
          billedThisMonth: canSeeFinancials ? billedThisMonth : 0,
          collectionRate: canSeeFinancials ? collectionRate : 0,
          unpaidAmount: canSeeFinancials ? unpaidInvoices._sum.remainingAmount || 0 : 0,
          unpaidInvoiceCount: canSeeFinancials ? unpaidInvoices._count.id || 0 : 0,
          mrr: canSeeFinancials ? mrr : 0,
          arpu: canSeeFinancials ? arpu : 0,
          activeCustomerCount,
          isolatedCustomerCount,
          prospectCount,
          surveyPendingCount,
          scheduledCount,
          terminatedCount,
          pendingPaymentCount: canSeeFinancials ? pendingPaymentCount : 0,
          totalOdpCount: odpList.length,
          totalPorts,
          usedPorts,
          availablePorts: Math.max(0, totalPorts - usedPorts),
          portUtilizationPercentage: totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 100) : 0,
          odpAlerts,
          recentPayments: canSeeFinancials ? recentPayments : [],
          criticalInvoices: canSeeFinancials ? criticalInvoices : [],
          packageDistribution,
          monthlyTrend: canSeeFinancials ? monthlyTrend : []
        }
      });
    } catch (error) {
      return next(error);
    }
  }
}


