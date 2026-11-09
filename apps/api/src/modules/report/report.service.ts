import { prisma } from '../../lib/prisma.js';
import { PaymentStatus, InvoiceStatus, PaymentMethodType } from '@isp/shared';

function parseDateRange(startDate?: string, endDate?: string) {
  const now = new Date();
  let start: Date;
  let end: Date;

  if (startDate) {
    const s = new Date(startDate);
    start = isNaN(s.getTime()) ? new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0) : s;
    start.setHours(0, 0, 0, 0);
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  }

  if (endDate) {
    const e = new Date(endDate);
    end = isNaN(e.getTime()) ? new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999) : e;
    end.setHours(23, 59, 59, 999);
  } else {
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  }

  return { start, end };
}

export class ReportService {
  /**
   * 1. Ringkasan Finansial & Arus Kas (Revenue & Cash Flow)
   * Menyajikan total pendapatan riil, tagihan terbit, piutang tertagih, dan breakdown per metode / paket / wilayah.
   */
  async getFinancialSummary(tenantId: string, filter: { startDate?: string; endDate?: string }) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate);

    // Ambil pembayaran terkonfirmasi & valid dalam periode
    const payments = await prisma.payment.findMany({
      where: {
        tenantId,
        status: PaymentStatus.CONFIRMED,
        isVoided: false,
        paidAt: { gte: start, lte: end }
      },
      include: {
        customer: {
          select: {
            id: true,
            customerNumber: true,
            fullName: true,
            village: true,
            district: true
          }
        },
        allocations: {
          include: {
            invoice: {
              select: {
                id: true,
                invoiceNumber: true,
                packageNameSnap: true,
                billingPeriod: true
              }
            }
          }
        }
      },
      orderBy: { paidAt: 'asc' }
    });

    // Ambil tagihan yang diterbitkan dalam periode
    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        issueDate: { gte: start, lte: end }
      },
      select: {
        id: true,
        invoiceNumber: true,
        totalAmount: true,
        paidAmount: true,
        remainingAmount: true,
        status: true,
        issueDate: true,
        dueDate: true
      }
    });

    // Ambil data pembayaran dibatalkan (VOID) untuk transparansi audit
    const voidedPayments = await prisma.payment.findMany({
      where: {
        tenantId,
        isVoided: true,
        paidAt: { gte: start, lte: end }
      },
      select: {
        id: true,
        amount: true,
        receiptNumber: true,
        voidReason: true,
        voidedAt: true
      }
    });

    // Perhitungan Metrik Utama
    const totalRevenue = payments.reduce((acc, p) => acc + p.amount, 0);
    const totalTransactions = payments.length;

    const totalInvoiced = invoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
    const totalInvoicesCount = invoices.length;
    const totalPaidInvoicesCount = invoices.filter((i) => i.status === 'PAID').length;
    const totalUnpaidInvoicesCount = invoices.filter((i) =>
      ['ISSUED', 'OVERDUE', 'PARTIALLY_PAID'].includes(i.status)
    ).length;
    const totalRemainingInvoiced = invoices.reduce((acc, inv) => acc + inv.remainingAmount, 0);
    const totalCollectedFromInvoices = totalInvoiced - totalRemainingInvoiced;
    const collectionRate = totalInvoiced > 0 ? (totalCollectedFromInvoices / totalInvoiced) * 100 : 0;

    const totalVoidedAmount = voidedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalVoidedCount = voidedPayments.length;

    // Breakdown per Metode Pembayaran
    const methodMap = new Map<string, { name: string; type: string; totalAmount: number; count: number }>();
    for (const p of payments) {
      const key = `${p.methodType}_${p.methodName}`;
      const existing = methodMap.get(key) || {
        name: p.methodName || p.methodType,
        type: p.methodType,
        totalAmount: 0,
        count: 0
      };
      existing.totalAmount += p.amount;
      existing.count += 1;
      methodMap.set(key, existing);
    }
    const paymentMethodsBreakdown = Array.from(methodMap.values())
      .map((m) => ({
        ...m,
        percentage: totalRevenue > 0 ? Number(((m.totalAmount / totalRevenue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Breakdown per Paket Layanan (dari snapshot invoice)
    const packageMap = new Map<string, { packageName: string; totalAmount: number; count: number }>();
    for (const p of payments) {
      if (p.allocations && p.allocations.length > 0) {
        for (const alloc of p.allocations) {
          const pkgName = alloc.invoice?.packageNameSnap || 'Paket Reguler';
          const existing = packageMap.get(pkgName) || { packageName: pkgName, totalAmount: 0, count: 0 };
          existing.totalAmount += alloc.amount;
          existing.count += 1;
          packageMap.set(pkgName, existing);
        }
      } else {
        const pkgName = 'Pembayaran Langsung';
        const existing = packageMap.get(pkgName) || { packageName: pkgName, totalAmount: 0, count: 0 };
        existing.totalAmount += p.amount;
        existing.count += 1;
        packageMap.set(pkgName, existing);
      }
    }
    const packagesBreakdown = Array.from(packageMap.values())
      .map((pkg) => ({
        ...pkg,
        percentage: totalRevenue > 0 ? Number(((pkg.totalAmount / totalRevenue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Breakdown per Wilayah (Desa / Kelurahan)
    const areaMap = new Map<string, { areaName: string; totalAmount: number; count: number }>();
    for (const p of payments) {
      const village = p.customer?.village || 'Area Tidak Terdaftar';
      const existing = areaMap.get(village) || { areaName: village, totalAmount: 0, count: 0 };
      existing.totalAmount += p.amount;
      existing.count += 1;
      areaMap.set(village, existing);
    }
    const areasBreakdown = Array.from(areaMap.values())
      .map((a) => ({
        ...a,
        percentage: totalRevenue > 0 ? Number(((a.totalAmount / totalRevenue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Arus Kas Harian (Daily Cashflow Trend)
    const dailyMap = new Map<string, { date: string; totalAmount: number; count: number; cashAmount: number; nonCashAmount: number }>();
    for (const p of payments) {
      const dateKey = p.paidAt.toISOString().slice(0, 10);
      const existing = dailyMap.get(dateKey) || {
        date: dateKey,
        totalAmount: 0,
        count: 0,
        cashAmount: 0,
        nonCashAmount: 0
      };
      existing.totalAmount += p.amount;
      existing.count += 1;
      if (p.methodType === PaymentMethodType.CASH) {
        existing.cashAmount += p.amount;
      } else {
        existing.nonCashAmount += p.amount;
      }
      dailyMap.set(dateKey, existing);
    }
    const dailyCashflow = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return {
      period: {
        startDate: start.toISOString(),
        endDate: end.toISOString()
      },
      summary: {
        totalRevenue,
        totalTransactions,
        totalInvoiced,
        totalInvoicesCount,
        totalPaidInvoicesCount,
        totalUnpaidInvoicesCount,
        totalRemainingInvoiced,
        totalCollectedFromInvoices,
        collectionRate: Number(collectionRate.toFixed(1)),
        totalVoidedAmount,
        totalVoidedCount
      },
      paymentMethodsBreakdown,
      packagesBreakdown,
      areasBreakdown,
      dailyCashflow
    };
  }

  /**
   * 2. Laporan Aging Piutang (Accounts Receivable Aging & Tunggakan)
   * Mengelompokkan umur tunggakan: Lancar (<=0 hari), 1-30 hari, 31-60 hari, >60 hari.
   */
  async getAgingArReport(tenantId: string) {
    const now = new Date();

    const unpaidInvoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] },
        remainingAmount: { gt: 0 }
      },
      include: {
        customer: {
          select: {
            id: true,
            customerNumber: true,
            fullName: true,
            phone: true,
            status: true,
            village: true,
            services: {
              select: {
                package: {
                  select: { name: true, speedMbps: true }
                }
              }
            }
          }
        }
      },
      orderBy: { dueDate: 'asc' }
    });

    const buckets = {
      current: { label: 'Belum Jatuh Tempo (Lancar)', count: 0, totalAmount: 0, percentage: 0 },
      days1_30: { label: 'Tunggakan 1 – 30 Hari', count: 0, totalAmount: 0, percentage: 0 },
      days31_60: { label: 'Tunggakan 31 – 60 Hari', count: 0, totalAmount: 0, percentage: 0 },
      daysOver60: { label: 'Tunggakan > 60 Hari (Macet)', count: 0, totalAmount: 0, percentage: 0 }
    };

    let grandTotalOutstanding = 0;

    const categorizedInvoices = unpaidInvoices.map((inv) => {
      const dueDate = new Date(inv.dueDate);
      const diffTime = now.getTime() - dueDate.getTime();
      const daysOverdue = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      grandTotalOutstanding += inv.remainingAmount;

      let category: 'current' | 'days1_30' | 'days31_60' | 'daysOver60';
      let urgency: 'NORMAL' | 'WARNING' | 'CRITICAL';

      if (daysOverdue <= 0) {
        category = 'current';
        urgency = 'NORMAL';
        buckets.current.count += 1;
        buckets.current.totalAmount += inv.remainingAmount;
      } else if (daysOverdue <= 30) {
        category = 'days1_30';
        urgency = 'WARNING';
        buckets.days1_30.count += 1;
        buckets.days1_30.totalAmount += inv.remainingAmount;
      } else if (daysOverdue <= 60) {
        category = 'days31_60';
        urgency = 'CRITICAL';
        buckets.days31_60.count += 1;
        buckets.days31_60.totalAmount += inv.remainingAmount;
      } else {
        category = 'daysOver60';
        urgency = 'CRITICAL';
        buckets.daysOver60.count += 1;
        buckets.daysOver60.totalAmount += inv.remainingAmount;
      }

      const activePackage = inv.customer?.services?.[0]?.package?.name || inv.packageNameSnap;

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        billingPeriod: inv.billingPeriod,
        customerId: inv.customerId,
        customerNumber: inv.customer?.customerNumber || '-',
        customerName: inv.customer?.fullName || 'Tanpa Nama',
        customerPhone: inv.customer?.phone || '',
        customerVillage: inv.customer?.village || '-',
        customerStatus: inv.customer?.status || 'UNKNOWN',
        packageName: activePackage,
        totalAmount: inv.totalAmount,
        paidAmount: inv.paidAmount,
        remainingAmount: inv.remainingAmount,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        daysOverdue: Math.max(0, daysOverdue),
        category,
        urgency
      };
    });

    // Hitung persentase tiap bucket
    if (grandTotalOutstanding > 0) {
      buckets.current.percentage = Number(((buckets.current.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.days1_30.percentage = Number(((buckets.days1_30.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.days31_60.percentage = Number(((buckets.days31_60.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.daysOver60.percentage = Number(((buckets.daysOver60.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
    }

    return {
      asOfDate: now.toISOString(),
      grandTotalOutstanding,
      totalUnpaidCount: unpaidInvoices.length,
      buckets,
      invoices: categorizedInvoices
    };
  }

  /**
   * 3. Rekapitulasi Kasir & Tutup Buku Harian (Cashier Shift & Reconciliation)
   * Menyajikan rekapitulasi penerimaan uang kas fisik vs transfer per kasir dan per hari.
   */
  async getCashierRecapReport(tenantId: string, filter: { startDate?: string; endDate?: string }) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate);

    // Ambil seluruh user staf pada tenant
    const staffList = await prisma.user.findMany({
      where: { tenantId },
      select: { id: true, fullName: true, email: true, role: true, subRole: true }
    });
    const staffMap = new Map(staffList.map((s) => [s.id, s]));

    // Ambil seluruh pembayaran valid dalam rentang tanggal
    const payments = await prisma.payment.findMany({
      where: {
        tenantId,
        status: PaymentStatus.CONFIRMED,
        isVoided: false,
        paidAt: { gte: start, lte: end }
      },
      include: {
        customer: { select: { customerNumber: true, fullName: true } }
      },
      orderBy: { paidAt: 'desc' }
    });

    // Kelompokkan per Kasir
    const cashierMap = new Map<
      string,
      {
        cashierId: string;
        cashierName: string;
        email: string;
        role: string;
        subRole: string;
        transactionCount: number;
        cashAmount: number;
        transferAmount: number;
        qrisAmount: number;
        otherAmount: number;
        totalAmount: number;
      }
    >();

    let grandTotalCash = 0;
    let grandTotalNonCash = 0;
    let grandTotalAll = 0;

    for (const p of payments) {
      const cashierId = p.confirmedByUserId || 'SYSTEM_OR_AUTO';
      const staffInfo = staffMap.get(cashierId);
      const cashierName = staffInfo?.fullName || (cashierId === 'SYSTEM_OR_AUTO' ? 'Verifikasi Mandiri / Sistem' : 'Kasir Lain');

      const existing = cashierMap.get(cashierId) || {
        cashierId,
        cashierName,
        email: staffInfo?.email || '-',
        role: staffInfo?.role || 'STAFF',
        subRole: staffInfo?.subRole || 'BILLING_ADMIN',
        transactionCount: 0,
        cashAmount: 0,
        transferAmount: 0,
        qrisAmount: 0,
        otherAmount: 0,
        totalAmount: 0
      };

      existing.transactionCount += 1;
      existing.totalAmount += p.amount;
      grandTotalAll += p.amount;

      if (p.methodType === PaymentMethodType.CASH) {
        existing.cashAmount += p.amount;
        grandTotalCash += p.amount;
      } else if (p.methodType === PaymentMethodType.BANK_TRANSFER) {
        existing.transferAmount += p.amount;
        grandTotalNonCash += p.amount;
      } else if (p.methodType === PaymentMethodType.QRIS_STATIC) {
        existing.qrisAmount += p.amount;
        grandTotalNonCash += p.amount;
      } else {
        existing.otherAmount += p.amount;
        grandTotalNonCash += p.amount;
      }

      cashierMap.set(cashierId, existing);
    }

    const cashiers = Array.from(cashierMap.values()).sort((a, b) => b.totalAmount - a.totalAmount);

    // Rekap Buku Kas Harian (Daily Cashbook Log)
    const dailyBookMap = new Map<
      string,
      {
        date: string;
        transactionCount: number;
        cashTotal: number;
        nonCashTotal: number;
        grandTotal: number;
        cashiersInvolved: Set<string>;
      }
    >();

    for (const p of payments) {
      const dKey = p.paidAt.toISOString().slice(0, 10);
      const cashierName = staffMap.get(p.confirmedByUserId || '')?.fullName || 'Sistem';

      const existing = dailyBookMap.get(dKey) || {
        date: dKey,
        transactionCount: 0,
        cashTotal: 0,
        nonCashTotal: 0,
        grandTotal: 0,
        cashiersInvolved: new Set<string>()
      };

      existing.transactionCount += 1;
      existing.grandTotal += p.amount;
      existing.cashiersInvolved.add(cashierName);

      if (p.methodType === PaymentMethodType.CASH) {
        existing.cashTotal += p.amount;
      } else {
        existing.nonCashTotal += p.amount;
      }

      dailyBookMap.set(dKey, existing);
    }

    const dailyCashbook = Array.from(dailyBookMap.values())
      .map((item) => ({
        ...item,
        cashiersInvolved: Array.from(item.cashiersInvolved)
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      period: {
        startDate: start.toISOString(),
        endDate: end.toISOString()
      },
      summary: {
        grandTotalCash,
        grandTotalNonCash,
        grandTotalAll,
        totalTransactions: payments.length
      },
      cashiers,
      dailyCashbook
    };
  }

  /**
   * 4. Efisiensi Penagihan (Billing Efficiency)
   * Mengukur tingkat kepatuhan pembayaran tepat waktu vs terlambat.
   */
  async getBillingEfficiencyReport(tenantId: string, filter: { startDate?: string; endDate?: string }) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate);

    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        issueDate: { gte: start, lte: end }
      },
      include: {
        allocations: {
          include: {
            payment: {
              select: { paidAt: true, status: true, isVoided: true }
            }
          }
        }
      }
    });

    let paidOnTimeCount = 0;
    let paidLateCount = 0;
    let unpaidCount = 0;
    let totalInvoices = invoices.length;

    for (const inv of invoices) {
      if (inv.status === 'PAID') {
        // Cek tanggal pembayaran terakhir
        const validPayments = inv.allocations
          .map((a) => a.payment)
          .filter((p) => p && p.status === 'CONFIRMED' && !p.isVoided);

        if (validPayments.length > 0) {
          const lastPaidAt = validPayments.reduce((latest, curr) =>
            curr.paidAt > latest ? curr.paidAt : latest, validPayments[0].paidAt
          );

          if (lastPaidAt <= inv.dueDate) {
            paidOnTimeCount += 1;
          } else {
            paidLateCount += 1;
          }
        } else {
          paidOnTimeCount += 1;
        }
      } else {
        unpaidCount += 1;
      }
    }

    const onTimeRate = totalInvoices > 0 ? Number(((paidOnTimeCount / totalInvoices) * 100).toFixed(1)) : 0;
    const paidRate = totalInvoices > 0 ? Number((((paidOnTimeCount + paidLateCount) / totalInvoices) * 100).toFixed(1)) : 0;

    return {
      period: {
        startDate: start.toISOString(),
        endDate: end.toISOString()
      },
      totalInvoices,
      paidOnTimeCount,
      paidLateCount,
      unpaidCount,
      onTimeRate,
      paidRate
    };
  }
}
