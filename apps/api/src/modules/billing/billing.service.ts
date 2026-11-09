import { prisma } from '../../lib/prisma.js';
import {
  CustomerStatus,
  InvoiceStatus,
  BillingCycleMode,
  billingCycleConfigSchema
} from '@isp/shared';
import { z } from 'zod';

export class BillingService {
  /**
   * Get Billing Cycle Configuration (Default or Region-specific)
   */
  async getCycleConfigs(tenantId: string) {
    return prisma.billingCycleConfig.findMany({
      where: { tenantId },
      include: {
        region: { select: { id: true, code: true, name: true } }
      }
    });
  }

  /**
   * Save or Update Billing Cycle Config
   */
  async saveCycleConfig(tenantId: string, input: z.infer<typeof billingCycleConfigSchema>) {
    const regionId = input.regionId || null;

    const existing = await prisma.billingCycleConfig.findFirst({
      where: { tenantId, regionId }
    });

    if (existing) {
      return prisma.billingCycleConfig.update({
        where: { id: existing.id },
        data: {
          mode: input.mode,
          issueDay: input.issueDay,
          dueDaysOffset: input.dueDaysOffset,
          gracePeriodDays: input.gracePeriodDays,
          enableProrate: input.enableProrate,
          penaltyAmount: input.penaltyAmount,
          taxPercentage: input.taxPercentage
        }
      });
    }

    return prisma.billingCycleConfig.create({
      data: {
        tenantId,
        regionId,
        mode: input.mode,
        issueDay: input.issueDay,
        dueDaysOffset: input.dueDaysOffset,
        gracePeriodDays: input.gracePeriodDays,
        enableProrate: input.enableProrate,
        penaltyAmount: input.penaltyAmount,
        taxPercentage: input.taxPercentage
      }
    });
  }

  /**
   * Generate Invoices for a billing period
   * Enforces business rule: ISOLATED customers are suspended from new recurring invoices!
   */
  async generateInvoices(tenantId: string, billingPeriod: string) {
    // 1. Fetch default cycle config
    const defaultCycle = await prisma.billingCycleConfig.findFirst({
      where: { tenantId, regionId: null }
    });

    const dueDays = defaultCycle?.dueDaysOffset || 10;
    const now = new Date();
    const dueDate = new Date(now.getTime() + dueDays * 24 * 60 * 60 * 1000);

    // 2. Query eligible customers:
    // MUST BE ACTIVE ONLY!
    // Specifically excludes ISOLATED (suspended per user confirmation), TERMINATED, PROSPECT, REJECTED
    const eligibleCustomers = await prisma.customer.findMany({
      where: {
        tenantId,
        status: CustomerStatus.ACTIVE
      },
      include: {
        services: {
          where: { status: CustomerStatus.ACTIVE },
          include: { package: true }
        }
      }
    });

    let generatedCount = 0;
    let skippedCount = 0;

    for (const customer of eligibleCustomers) {
      if (customer.services.length === 0) {
        skippedCount++;
        continue;
      }

      const primaryService = customer.services[0];
      const monthlyFee = primaryService.customMonthlyFee || primaryService.package.monthlyFee;

      // Check if invoice already exists for this period (Idempotency)
      const existingInvoice = await prisma.invoice.findUnique({
        where: {
          tenantId_customerId_billingPeriod: {
            tenantId,
            customerId: customer.id,
            billingPeriod
          }
        }
      });

      if (existingInvoice) {
        skippedCount++;
        continue;
      }

      // Generate Invoice Number: INV-YYYYMM-XXXX
      const cleanPeriod = billingPeriod.replace('-', '');
      const currentMonthCount = await prisma.invoice.count({
        where: {
          tenantId,
          invoiceNumber: { startsWith: `INV-${cleanPeriod}-` }
        }
      });
      const seq = String(currentMonthCount + 1 + generatedCount).padStart(4, '0');
      const invoiceNumber = `INV-${cleanPeriod}-${seq}`;

      // Calculate Subtotal and Tax
      const taxRate = defaultCycle?.taxPercentage || 0;
      const taxAmount = (monthlyFee * taxRate) / 100;
      const totalAmount = monthlyFee + taxAmount;

      await prisma.$transaction(async (tx) => {
        const inv = await tx.invoice.create({
          data: {
            tenantId,
            customerId: customer.id,
            invoiceNumber,
            billingPeriod,
            packageNameSnap: primaryService.package.name,
            packageFeeSnap: monthlyFee,
            subtotal: monthlyFee,
            discount: 0,
            penaltyFee: 0,
            taxAmount,
            totalAmount,
            paidAmount: 0,
            remainingAmount: totalAmount,
            status: InvoiceStatus.ISSUED,
            issueDate: now,
            dueDate
          }
        });

        // Add line item
        await tx.invoiceItem.create({
          data: {
            invoiceId: inv.id,
            description: `Tagihan Internet ${primaryService.package.name} Periode ${billingPeriod}`,
            amount: monthlyFee,
            itemType: 'PACKAGE'
          }
        });

        if (taxAmount > 0) {
          await tx.invoiceItem.create({
            data: {
              invoiceId: inv.id,
              description: `PPN ${taxRate}%`,
              amount: taxAmount,
              itemType: 'TAX'
            }
          });
        }
      });

      generatedCount++;
    }

    return {
      billingPeriod,
      totalEligible: eligibleCustomers.length,
      generatedCount,
      skippedCount
    };
  }

  /**
   * Create Manual Invoice (e.g. installation fee, penalty, special adjustment)
   */
  async createManualInvoice(
    tenantId: string,
    data: {
      customerId: string;
      billingPeriod: string;
      dueDate: string;
      items: { description: string; amount: number; itemType: string }[];
      notes?: string;
    }
  ) {
    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId, tenantId }
    });
    if (!customer) throw new Error('Pelanggan tidak ditemukan');

    const cleanPeriod = data.billingPeriod.replace('-', '');
    const currentMonthCount = await prisma.invoice.count({
      where: {
        tenantId,
        invoiceNumber: { startsWith: `INV-${cleanPeriod}-` }
      }
    });
    const seq = String(currentMonthCount + 1).padStart(4, '0');
    const invoiceNumber = `INV-${cleanPeriod}-${seq}`;

    const subtotal = data.items.reduce((acc, item) => acc + item.amount, 0);

    return prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          tenantId,
          customerId: customer.id,
          invoiceNumber,
          billingPeriod: data.billingPeriod,
          packageNameSnap: 'Manual Invoice',
          packageFeeSnap: subtotal,
          subtotal,
          discount: 0,
          penaltyFee: 0,
          taxAmount: 0,
          totalAmount: subtotal,
          paidAmount: 0,
          remainingAmount: subtotal,
          status: InvoiceStatus.ISSUED,
          issueDate: new Date(),
          dueDate: new Date(data.dueDate),
          notes: data.notes
        }
      });

      for (const item of data.items) {
        await tx.invoiceItem.create({
          data: {
            invoiceId: inv.id,
            description: item.description,
            amount: item.amount,
            itemType: item.itemType
          }
        });
      }

      return inv;
    });
  }

  /**
   * Get Invoices List with filters
   */
  async getInvoices(
    tenantId: string,
    query: {
      status?: InvoiceStatus;
      customerId?: string;
      period?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.period) where.billingPeriod = query.period;

    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
        { customer: { fullName: { contains: query.search, mode: 'insensitive' } } },
        { customer: { customerNumber: { contains: query.search, mode: 'insensitive' } } }
      ];
    }

    const [total, invoices] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        include: {
          customer: {
            select: {
              id: true,
              customerNumber: true,
              fullName: true,
              phone: true,
              installationAddress: true,
              village: true,
              district: true
            }
          },
          items: true,
          tenant: {
            select: {
              name: true,
              phone: true,
              email: true,
              address: true,
              logoUrl: true,
              invoiceHeader: true,
              invoiceFooter: true,
              paymentMethods: {
                where: { isActive: true },
                orderBy: { displayOrder: 'asc' }
              }
            }
          }
        },
        orderBy: { issueDate: 'desc' }
      })
    ]);

    return {
      data: invoices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get Invoice by ID
   */
  async getInvoiceById(tenantId: string, id: string) {
    const invoice = await prisma.invoice.findUnique({
      where: { id, tenantId },
      include: {
        customer: true,
        items: true,
        allocations: {
          include: {
            payment: true
          }
        },
        tenant: {
          select: {
            name: true,
            phone: true,
            email: true,
            address: true,
            logoUrl: true,
            invoiceHeader: true,
            invoiceFooter: true,
            paymentMethods: {
              where: { isActive: true },
              orderBy: { displayOrder: 'asc' }
            }
          }
        }
      }
    });

    if (!invoice) throw new Error('Invoice tidak ditemukan');
    return invoice;
  }
}

