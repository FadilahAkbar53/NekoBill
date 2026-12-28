import { prisma } from '../../lib/prisma.js';
import { PaymentStatus, InvoiceStatus, PaymentMethodType, CustomerStatus } from '@isp/shared';

function formatJakartaYmd(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

function getJakartaCurrentPeriod(now = new Date()): string {
  return formatJakartaYmd(now).slice(0, 7);
}

function getJakartaTodayUtcMidnight(now = new Date()): number {
  const [y, m, d] = formatJakartaYmd(now).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function toUtcDateMidnight(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function parseDateRange(startDate?: string, endDate?: string, billingPeriod?: string) {
  if (billingPeriod && /^\d{4}-\d{2}$/.test(billingPeriod)) {
    const [yearStr, monthStr] = billingPeriod.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const start = new Date(`${yearStr}-${monthStr}-01T00:00:00.000+07:00`);
    const end = new Date(`${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}T23:59:59.999+07:00`);
    return { start, end };
  }

  const nowYmd = formatJakartaYmd(new Date());
  const currentPeriod = nowYmd.slice(0, 7);
  const [curY, curM] = currentPeriod.split('-').map(Number);
  const curLastDay = new Date(Date.UTC(curY, curM, 0)).getUTCDate();

  let start: Date;
  let end: Date;

  if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate.trim())) {
    start = new Date(`${startDate.trim()}T00:00:00.000+07:00`);
  } else if (startDate) {
    const s = new Date(startDate);
    start = isNaN(s.getTime()) ? new Date(`${currentPeriod}-01T00:00:00.000+07:00`) : s;
  } else {
    start = new Date(`${currentPeriod}-01T00:00:00.000+07:00`);
  }

  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
    end = new Date(`${endDate.trim()}T23:59:59.999+07:00`);
  } else if (endDate) {
    const e = new Date(endDate);
    end = isNaN(e.getTime())
      ? new Date(`${currentPeriod}-${String(curLastDay).padStart(2, '0')}T23:59:59.999+07:00`)
      : e;
  } else {
    end = new Date(`${currentPeriod}-${String(curLastDay).padStart(2, '0')}T23:59:59.999+07:00`);
  }

  return { start, end };
}

type ResolvedRegion = {
  regionId: string;
  regionCode: string;
  regionName: string;
  odpCode: string;
  portNumber: number | null;
};

function resolveCustomerRegion(
  customer: any,
  snap?: {
    regionIdSnap?: string | null;
    regionNameSnap?: string | null;
    odpCodeSnap?: string | null;
  }
): ResolvedRegion {
  const services = customer?.services || [];
  const withPort = services.find((s: any) => s?.odpPort?.odp?.odc?.region);
  const primary = withPort || services[0];
  const region = primary?.odpPort?.odp?.odc?.region;

  if (region?.id) {
    return {
      regionId: region.id,
      regionCode: region.code || '-',
      regionName: region.name || 'Belum Dipetakan (Tanpa ODP)',
      odpCode: primary?.odpPort?.odp?.code || snap?.odpCodeSnap || '-',
      portNumber: primary?.odpPort?.portNumber ?? null
    };
  }

  if (snap?.regionIdSnap || snap?.regionNameSnap) {
    return {
      regionId: snap.regionIdSnap || 'UNASSIGNED',
      regionCode: '-',
      regionName: snap.regionNameSnap || 'Belum Dipetakan (Tanpa ODP)',
      odpCode: snap.odpCodeSnap || '-',
      portNumber: null
    };
  }

  return {
    regionId: 'UNASSIGNED',
    regionCode: '-',
    regionName: 'Belum Dipetakan (Tanpa ODP)',
    odpCode: primary?.odpPort?.odp?.code || '-',
    portNumber: primary?.odpPort?.portNumber ?? null
  };
}

function matchesRegionFilter(resolvedRegionId: string, regionFilter?: string): boolean {
  if (!regionFilter || regionFilter === 'ALL') return true;
  return resolvedRegionId === regionFilter;
}

const CUSTOMER_REGION_INCLUDE = {
  services: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      package: { select: { id: true, name: true, speedMbps: true, monthlyFee: true } },
      odpPort: {
        select: {
          portNumber: true,
          odp: {
            select: {
              code: true,
              name: true,
              odc: {
                select: {
                  region: { select: { id: true, code: true, name: true } }
                }
              }
            }
          }
        }
      }
    }
  }
};

export class ReportService {
  /**
   * 1. Ringkasan Finansial & Arus Kas (Revenue & Cash Flow) - Global atau Per Wilayah
   */
  async getFinancialSummary(
    tenantId: string,
    filter: { startDate?: string; endDate?: string; regionId?: string; billingPeriod?: string }
  ) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate, filter.billingPeriod);
    const regionFilter = filter.regionId || 'ALL';

    const allPayments = await prisma.payment.findMany({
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
            district: true,
            ...CUSTOMER_REGION_INCLUDE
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

    const payments = allPayments.filter((p) =>
      matchesRegionFilter(resolveCustomerRegion(p.customer, p).regionId, regionFilter)
    );

    const invoiceWhere: any = {
      tenantId,
      status: { not: InvoiceStatus.VOID },
      ...(filter.billingPeriod && /^\d{4}-\d{2}$/.test(filter.billingPeriod)
        ? { billingPeriod: filter.billingPeriod }
        : { issueDate: { gte: start, lte: end } })
    };

    const allInvoices = await prisma.invoice.findMany({
      where: invoiceWhere,
      select: {
        id: true,
        invoiceNumber: true,
        totalAmount: true,
        paidAmount: true,
        remainingAmount: true,
        status: true,
        issueDate: true,
        dueDate: true,
        regionIdSnap: true,
        regionNameSnap: true,
        odpCodeSnap: true,
        customer: {
          select: {
            id: true,
            ...CUSTOMER_REGION_INCLUDE
          }
        }
      }
    });

    const invoices = allInvoices.filter((inv) =>
      matchesRegionFilter(resolveCustomerRegion(inv.customer, inv).regionId, regionFilter)
    );

    const allVoidedPayments = await prisma.payment.findMany({
      where: {
        tenantId,
        isVoided: true,
        OR: [
          { voidedAt: { gte: start, lte: end } },
          { voidedAt: null, paidAt: { gte: start, lte: end } }
        ]
      },
      select: {
        id: true,
        amount: true,
        receiptNumber: true,
        voidReason: true,
        voidedAt: true,
        regionIdSnap: true,
        regionNameSnap: true,
        customer: {
          select: {
            ...CUSTOMER_REGION_INCLUDE
          }
        }
      }
    });

    const voidedPayments = allVoidedPayments.filter((p) =>
      matchesRegionFilter(resolveCustomerRegion(p.customer, p).regionId, regionFilter)
    );

    // Metrik Utama
    const totalRevenue = payments.reduce((acc, p) => acc + p.amount, 0);
    const totalTransactions = payments.length;

    const totalInvoiced = invoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
    const totalInvoicesCount = invoices.length;
    const totalPaidInvoicesCount = invoices.filter((i) => i.status === InvoiceStatus.PAID).length;
    const totalUnpaidInvoicesCount = invoices.filter((i) =>
      [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID].includes(i.status as InvoiceStatus)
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

    // Breakdown per Paket Layanan (termasuk saldo / kelebihan bayar agar total = 100%)
    const packageMap = new Map<string, { packageName: string; totalAmount: number; count: number }>();
    for (const p of payments) {
      if (p.allocations && p.allocations.length > 0) {
        let allocatedSum = 0;
        for (const alloc of p.allocations) {
          const pkgName = alloc.invoice?.packageNameSnap || 'Paket Reguler';
          const existing = packageMap.get(pkgName) || { packageName: pkgName, totalAmount: 0, count: 0 };
          existing.totalAmount += alloc.amount;
          existing.count += 1;
          packageMap.set(pkgName, existing);
          allocatedSum += alloc.amount;
        }
        const excess = Math.max(0, Number(p.amount) - allocatedSum);
        if (excess > 0) {
          const creditKey = 'Saldo / Kelebihan Bayar';
          const existing = packageMap.get(creditKey) || { packageName: creditKey, totalAmount: 0, count: 0 };
          existing.totalAmount += excess;
          existing.count += 1;
          packageMap.set(creditKey, existing);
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

    // Breakdown per Wilayah (Region Layanan)
    const areaMap = new Map<string, { areaName: string; totalAmount: number; count: number }>();
    for (const p of payments) {
      const resolved = resolveCustomerRegion(p.customer, p);
      const areaLabel = resolved.regionId !== 'UNASSIGNED' ? resolved.regionName : (p.customer?.village || p.regionNameSnap || resolved.regionName);
      const existing = areaMap.get(areaLabel) || { areaName: areaLabel, totalAmount: 0, count: 0 };
      existing.totalAmount += p.amount;
      existing.count += 1;
      areaMap.set(areaLabel, existing);
    }
    const areasBreakdown = Array.from(areaMap.values())
      .map((a) => ({
        ...a,
        percentage: totalRevenue > 0 ? Number(((a.totalAmount / totalRevenue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Arus Kas Harian (berdasarkan tanggal kalender WIB / Asia/Jakarta)
    const dailyMap = new Map<string, { date: string; totalAmount: number; count: number; cashAmount: number; nonCashAmount: number }>();
    for (const p of payments) {
      const dateKey = formatJakartaYmd(p.paidAt);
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
        endDate: end.toISOString(),
        billingPeriod: filter.billingPeriod || null,
        regionId: regionFilter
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
   * 2. Laporan Tagihan & Status Bayar Pelanggan Global & Per Wilayah (Per Periode Bulan YYYY-MM)
   */
  async getRegionalBillingReport(
    tenantId: string,
    filter: { billingPeriod?: string; regionId?: string }
  ) {
    const now = new Date();
    const fallbackPeriod = getJakartaCurrentPeriod(now);
    const billingPeriod =
      filter.billingPeriod && /^\d{4}-\d{2}$/.test(filter.billingPeriod)
        ? filter.billingPeriod
        : fallbackPeriod;
    const regionFilter = filter.regionId || 'ALL';

    const [regions, activeCustomers, orphanedInvoices] = await Promise.all([
      prisma.region.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
        select: { id: true, code: true, name: true }
      }),
      prisma.customer.findMany({
        where: {
          tenantId,
          OR: [
            { status: { in: [CustomerStatus.ACTIVE, CustomerStatus.ISOLATED] } },
            {
              invoices: {
                some: {
                  billingPeriod,
                  status: { not: InvoiceStatus.VOID }
                }
              }
            }
          ]
        },
        include: {
          ...CUSTOMER_REGION_INCLUDE,
          invoices: {
            where: {
              billingPeriod,
              status: { not: InvoiceStatus.VOID }
            },
            include: {
              allocations: {
                include: {
                  payment: {
                    select: {
                      paidAt: true,
                      methodName: true,
                      methodType: true,
                      status: true,
                      isVoided: true
                    }
                  }
                }
              }
            },
            take: 1
          }
        },
        orderBy: { fullName: 'asc' }
      }),
      prisma.invoice.findMany({
        where: {
          tenantId,
          customerId: null,
          billingPeriod,
          status: { not: InvoiceStatus.VOID }
        },
        include: {
          allocations: {
            include: {
              payment: {
                select: {
                  paidAt: true,
                  methodName: true,
                  methodType: true,
                  status: true,
                  isVoided: true
                }
              }
            }
          }
        },
        orderBy: { invoiceNumber: 'asc' }
      })
    ]);

    type RegionAgg = {
      regionId: string;
      regionCode: string;
      regionName: string;
      totalCustomers: number;
      activeCustomers: number;
      isolatedCustomers: number;
      paidCount: number;
      unpaidCount: number;
      noInvoiceCount: number;
      totalBilled: number;
      totalPaid: number;
      totalRemaining: number;
      collectionRate: number;
    };

    const regionMap = new Map<string, RegionAgg>();
    for (const r of regions) {
      regionMap.set(r.id, {
        regionId: r.id,
        regionCode: r.code,
        regionName: r.name,
        totalCustomers: 0,
        activeCustomers: 0,
        isolatedCustomers: 0,
        paidCount: 0,
        unpaidCount: 0,
        noInvoiceCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        totalRemaining: 0,
        collectionRate: 0
      });
    }

    const customerRows: any[] = [];

    for (const cust of activeCustomers) {
      const inv = cust.invoices?.[0] || null;
      const resolved = resolveCustomerRegion(cust, inv || undefined);
      const primaryService =
        cust.services?.find((s) => s?.odpPort?.odp?.odc?.region) || cust.services?.[0];
      const pkg = primaryService?.package;
      const estimatedFee = Number(primaryService?.customMonthlyFee ?? pkg?.monthlyFee ?? 0);

      let paymentState: 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE' | 'NO_INVOICE' = 'NO_INVOICE';
      let isPaid = false;
      let paidAt: string | null = null;
      let paymentMethodName: string | null = null;

      if (inv) {
        const todayUtc = getJakartaTodayUtcMidnight(now);
        const isPastDue = toUtcDateMidnight(new Date(inv.dueDate)) < todayUtc;
        if (inv.status === InvoiceStatus.PAID || inv.remainingAmount <= 0) {
          paymentState = 'PAID';
          isPaid = true;
        } else if (inv.status === InvoiceStatus.PARTIALLY_PAID) {
          paymentState = 'PARTIAL';
        } else if (inv.status === InvoiceStatus.OVERDUE || isPastDue) {
          paymentState = 'OVERDUE';
        } else {
          paymentState = 'UNPAID';
        }

        const validPayments = (inv.allocations || [])
          .map((a) => a.payment)
          .filter((p) => p && p.status === PaymentStatus.CONFIRMED && !p.isVoided);
        if (validPayments.length > 0) {
          const latest = validPayments.reduce((acc, curr) => (curr.paidAt > acc.paidAt ? curr : acc), validPayments[0]);
          paidAt = latest.paidAt.toISOString();
          paymentMethodName = latest.methodName;
        }
      }

      if (!regionMap.has(resolved.regionId)) {
        regionMap.set(resolved.regionId, {
          regionId: resolved.regionId,
          regionCode: resolved.regionCode,
          regionName: resolved.regionName,
          totalCustomers: 0,
          activeCustomers: 0,
          isolatedCustomers: 0,
          paidCount: 0,
          unpaidCount: 0,
          noInvoiceCount: 0,
          totalBilled: 0,
          totalPaid: 0,
          totalRemaining: 0,
          collectionRate: 0
        });
      }

      const agg = regionMap.get(resolved.regionId)!;
      agg.totalCustomers += 1;
      if (cust.status === CustomerStatus.ACTIVE) agg.activeCustomers += 1;
      if (cust.status === CustomerStatus.ISOLATED) agg.isolatedCustomers += 1;

      if (isPaid) {
        agg.paidCount += 1;
      } else if (inv) {
        agg.unpaidCount += 1;
      } else {
        agg.noInvoiceCount += 1;
      }

      if (inv) {
        agg.totalBilled += inv.totalAmount;
        agg.totalPaid += inv.paidAmount;
        agg.totalRemaining += inv.remainingAmount;
      }

      if (matchesRegionFilter(resolved.regionId, regionFilter)) {
        customerRows.push({
          customerId: cust.id,
          customerNumber: cust.customerNumber,
          fullName: cust.fullName,
          phone: cust.phone,
          village: cust.village,
          customerStatus: cust.status,
          regionId: resolved.regionId,
          regionCode: resolved.regionCode,
          regionName: resolved.regionName,
          odpCode: resolved.odpCode,
          portNumber: resolved.portNumber,
          packageName: inv?.packageNameSnap || pkg?.name || '-',
          monthlyFee: estimatedFee,
          invoiceId: inv?.id || null,
          invoiceNumber: inv?.invoiceNumber || null,
          invoiceStatus: inv?.status || null,
          billingPeriod,
          totalAmount: inv ? inv.totalAmount : estimatedFee,
          paidAmount: inv ? inv.paidAmount : 0,
          remainingAmount: inv ? inv.remainingAmount : 0,
          dueDate: inv?.dueDate ? inv.dueDate.toISOString() : null,
          paidAt,
          paymentMethodName,
          isPaid,
          paymentState
        });
      }
    }

    for (const inv of orphanedInvoices) {
      const resolved = resolveCustomerRegion(null, inv);
      let paymentState: 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE' | 'NO_INVOICE' = 'UNPAID';
      let isPaid = false;
      let paidAt: string | null = null;
      let paymentMethodName: string | null = null;

      const todayUtc = getJakartaTodayUtcMidnight(now);
      const isPastDue = toUtcDateMidnight(new Date(inv.dueDate)) < todayUtc;
      if (inv.status === InvoiceStatus.PAID || inv.remainingAmount <= 0) {
        paymentState = 'PAID';
        isPaid = true;
      } else if (inv.status === InvoiceStatus.PARTIALLY_PAID) {
        paymentState = 'PARTIAL';
      } else if (inv.status === InvoiceStatus.OVERDUE || isPastDue) {
        paymentState = 'OVERDUE';
      }

      const validPayments = (inv.allocations || [])
        .map((a) => a.payment)
        .filter((p) => p && p.status === PaymentStatus.CONFIRMED && !p.isVoided);
      if (validPayments.length > 0) {
        const latest = validPayments.reduce((acc, curr) => (curr.paidAt > acc.paidAt ? curr : acc), validPayments[0]);
        paidAt = latest.paidAt.toISOString();
        paymentMethodName = latest.methodName;
      }

      if (!regionMap.has(resolved.regionId)) {
        regionMap.set(resolved.regionId, {
          regionId: resolved.regionId,
          regionCode: resolved.regionCode,
          regionName: resolved.regionName,
          totalCustomers: 0,
          activeCustomers: 0,
          isolatedCustomers: 0,
          paidCount: 0,
          unpaidCount: 0,
          noInvoiceCount: 0,
          totalBilled: 0,
          totalPaid: 0,
          totalRemaining: 0,
          collectionRate: 0
        });
      }

      const agg = regionMap.get(resolved.regionId)!;
      agg.totalCustomers += 1;
      if (isPaid) agg.paidCount += 1;
      else agg.unpaidCount += 1;
      agg.totalBilled += inv.totalAmount;
      agg.totalPaid += inv.paidAmount;
      agg.totalRemaining += inv.remainingAmount;

      if (matchesRegionFilter(resolved.regionId, regionFilter)) {
        customerRows.push({
          customerId: null,
          customerNumber: inv.customerNumberSnap || '-',
          fullName: inv.customerNameSnap || 'Pelanggan Dihapus',
          phone: inv.customerPhoneSnap || '',
          village: '-',
          customerStatus: 'DELETED',
          regionId: resolved.regionId,
          regionCode: resolved.regionCode,
          regionName: resolved.regionName,
          odpCode: resolved.odpCode,
          portNumber: null,
          packageName: inv.packageNameSnap || '-',
          monthlyFee: inv.packageFeeSnap || inv.totalAmount,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          invoiceStatus: inv.status,
          billingPeriod,
          totalAmount: inv.totalAmount,
          paidAmount: inv.paidAmount,
          remainingAmount: inv.remainingAmount,
          dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
          paidAt,
          paymentMethodName,
          isPaid,
          paymentState
        });
      }
    }

    const regionalSummary = Array.from(regionMap.values())
      .filter((r) => r.regionId !== 'UNASSIGNED' || r.totalCustomers > 0)
      .map((r) => ({
        ...r,
        collectionRate: r.totalBilled > 0 ? Number(((r.totalPaid / r.totalBilled) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => {
        if (a.regionId === 'UNASSIGNED') return 1;
        if (b.regionId === 'UNASSIGNED') return -1;
        return a.regionName.localeCompare(b.regionName);
      });

    const totals = customerRows.reduce(
      (acc, row) => {
        acc.totalCustomers += 1;
        if (row.isPaid) acc.paidCount += 1;
        else if (row.invoiceId) acc.unpaidCount += 1;
        else acc.noInvoiceCount += 1;

        if (row.invoiceId) {
          acc.totalBilled += row.totalAmount;
          acc.totalPaid += row.paidAmount;
          acc.totalRemaining += row.remainingAmount;
        }
        return acc;
      },
      {
        totalCustomers: 0,
        paidCount: 0,
        unpaidCount: 0,
        noInvoiceCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        totalRemaining: 0,
        collectionRate: 0
      }
    );
    totals.collectionRate =
      totals.totalBilled > 0 ? Number(((totals.totalPaid / totals.totalBilled) * 100).toFixed(1)) : 0;

    return {
      billingPeriod,
      regionId: regionFilter,
      regions: regionalSummary.map((r) => ({
        id: r.regionId,
        code: r.regionCode,
        name: r.regionName,
        totalCustomers: r.totalCustomers
      })),
      regionalSummary,
      totals,
      customers: customerRows
    };
  }

  /**
   * 3. Laporan Aging Piutang (Accounts Receivable Aging & Tunggakan) - Global atau Per Wilayah
   */
  async getAgingArReport(tenantId: string, regionId?: string) {
    const now = new Date();
    const regionFilter = regionId || 'ALL';

    const allUnpaidInvoices = await prisma.invoice.findMany({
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
            ...CUSTOMER_REGION_INCLUDE
          }
        }
      },
      orderBy: { dueDate: 'asc' }
    });

    const unpaidInvoices = allUnpaidInvoices.filter((inv) =>
      matchesRegionFilter(resolveCustomerRegion(inv.customer, inv).regionId, regionFilter)
    );

    const buckets = {
      current: { label: 'Belum Jatuh Tempo (Lancar)', count: 0, totalAmount: 0, percentage: 0 },
      days1_30: { label: 'Tunggakan 1 – 30 Hari', count: 0, totalAmount: 0, percentage: 0 },
      days31_60: { label: 'Tunggakan 31 – 60 Hari', count: 0, totalAmount: 0, percentage: 0 },
      daysOver60: { label: 'Tunggakan > 60 Hari (Macet)', count: 0, totalAmount: 0, percentage: 0 }
    };

    let grandTotalOutstanding = 0;

    const categorizedInvoices = unpaidInvoices.map((inv) => {
      const todayUtc = getJakartaTodayUtcMidnight(now);
      const dueDayUtc = toUtcDateMidnight(new Date(inv.dueDate));
      const daysOverdue = Math.floor((todayUtc - dueDayUtc) / (1000 * 60 * 60 * 24));
      const resolved = resolveCustomerRegion(inv.customer, inv);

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
        customerNumber: inv.customer?.customerNumber || inv.customerNumberSnap || '-',
        customerName: inv.customer?.fullName || inv.customerNameSnap || 'Pelanggan Dihapus',
        customerPhone: inv.customer?.phone || inv.customerPhoneSnap || '',
        customerVillage: inv.customer?.village || '-',
        regionName: resolved.regionName,
        customerStatus: inv.customer?.status || 'DELETED',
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

    if (grandTotalOutstanding > 0) {
      buckets.current.percentage = Number(((buckets.current.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.days1_30.percentage = Number(((buckets.days1_30.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.days31_60.percentage = Number(((buckets.days31_60.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
      buckets.daysOver60.percentage = Number(((buckets.daysOver60.totalAmount / grandTotalOutstanding) * 100).toFixed(1));
    }

    return {
      asOfDate: now.toISOString(),
      regionId: regionFilter,
      grandTotalOutstanding,
      totalUnpaidCount: unpaidInvoices.length,
      buckets,
      invoices: categorizedInvoices
    };
  }

  /**
   * 4. Rekapitulasi Kasir & Tutup Buku Harian (Cashier Shift & Reconciliation) - Global atau Per Wilayah
   */
  async getCashierRecapReport(
    tenantId: string,
    filter: { startDate?: string; endDate?: string; regionId?: string; billingPeriod?: string }
  ) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate, filter.billingPeriod);
    const regionFilter = filter.regionId || 'ALL';

    const staffList = await prisma.user.findMany({
      where: { tenantId },
      select: { id: true, fullName: true, email: true, role: true, subRole: true }
    });
    const staffMap = new Map(staffList.map((s) => [s.id, s]));

    const allPayments = await prisma.payment.findMany({
      where: {
        tenantId,
        status: PaymentStatus.CONFIRMED,
        isVoided: false,
        OR: [
          { confirmedAt: { gte: start, lte: end } },
          { confirmedAt: null, paidAt: { gte: start, lte: end } }
        ]
      },
      include: {
        customer: {
          select: {
            customerNumber: true,
            fullName: true,
            ...CUSTOMER_REGION_INCLUDE
          }
        }
      },
      orderBy: [{ confirmedAt: 'desc' }, { paidAt: 'desc' }]
    });

    const payments = allPayments.filter((p) =>
      matchesRegionFilter(resolveCustomerRegion(p.customer, p).regionId, regionFilter)
    );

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
      const liveStaff = p.confirmedByUserId ? staffMap.get(p.confirmedByUserId) : undefined;
      const cashierId =
        p.confirmedByUserId ||
        (p.confirmedByNameSnap ? `DELETED:${p.confirmedByNameSnap}` : 'SYSTEM_OR_AUTO');
      const staffInfo = liveStaff;
      const cashierName =
        staffInfo?.fullName ||
        p.confirmedByNameSnap ||
        (cashierId === 'SYSTEM_OR_AUTO' ? 'Verifikasi Mandiri / Sistem' : 'Staf Dihapus');

      const existing = cashierMap.get(cashierId) || {
        cashierId,
        cashierName,
        email: staffInfo?.email || (p.confirmedByNameSnap ? 'Akun telah dihapus' : '-'),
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
      const dKey = formatJakartaYmd(p.confirmedAt || p.paidAt);
      const cashierName =
        staffMap.get(p.confirmedByUserId || '')?.fullName ||
        p.confirmedByNameSnap ||
        'Sistem';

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
        endDate: end.toISOString(),
        regionId: regionFilter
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
   * 5. Efisiensi Penagihan (Billing Efficiency)
   */
  async getBillingEfficiencyReport(
    tenantId: string,
    filter: { startDate?: string; endDate?: string; regionId?: string }
  ) {
    const { start, end } = parseDateRange(filter.startDate, filter.endDate);
    const regionFilter = filter.regionId || 'ALL';

    const allInvoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        status: { not: InvoiceStatus.VOID },
        issueDate: { gte: start, lte: end }
      },
      include: {
        customer: {
          select: {
            ...CUSTOMER_REGION_INCLUDE
          }
        },
        allocations: {
          include: {
            payment: {
              select: { paidAt: true, status: true, isVoided: true }
            }
          }
        }
      }
    });

    const invoices = allInvoices.filter((inv) =>
      matchesRegionFilter(resolveCustomerRegion(inv.customer, inv).regionId, regionFilter)
    );

    let paidOnTimeCount = 0;
    let paidLateCount = 0;
    let unpaidCount = 0;
    const totalInvoices = invoices.length;

    for (const inv of invoices) {
      if (inv.status === InvoiceStatus.PAID) {
        const validPayments = inv.allocations
          .map((a) => a.payment)
          .filter((p) => p && p.status === PaymentStatus.CONFIRMED && !p.isVoided);

        if (validPayments.length > 0) {
          const lastPaidAt = validPayments.reduce((latest, curr) =>
            curr.paidAt > latest ? curr.paidAt : latest, validPayments[0].paidAt
          );

          // Compare calendar dates (WIB payment date vs invoice due date YYYY-MM-DD)
          const paidDateYmd = formatJakartaYmd(lastPaidAt);
          const dueDateYmd = inv.dueDate.toISOString().slice(0, 10);
          if (paidDateYmd <= dueDateYmd) {
            paidOnTimeCount += 1;
          } else {
            paidLateCount += 1;
          }
        } else if (inv.totalAmount === 0) {
          // Settled automatically via existing customer credit balance on issue date
          paidOnTimeCount += 1;
        } else {
          // Paid invoice with no confirmed payment allocation — do not assume on-time
          unpaidCount += 1;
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
        endDate: end.toISOString(),
        regionId: regionFilter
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
