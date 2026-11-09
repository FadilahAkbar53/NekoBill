import { prisma } from '../../lib/prisma.js';
import {
  cashierPaymentRecordSchema,
  voidPaymentSchema,
  PaymentStatus,
  InvoiceStatus,
  CustomerStatus,
  AuditAction,
  PaymentMethodType
} from '@isp/shared';
import { z } from 'zod';

export class PaymentService {
  // -------------------------------------------------------------
  // PAYMENT METHODS
  // -------------------------------------------------------------
  async getPaymentMethods(tenantId: string, onlyActive = false) {
    return prisma.paymentMethod.findMany({
      where: {
        tenantId,
        ...(onlyActive ? { isActive: true } : {})
      },
      orderBy: { displayOrder: 'asc' }
    });
  }

  async createPaymentMethod(
    tenantId: string,
    data: {
      name: string;
      type: PaymentMethodType;
      provider?: string;
      accountNumber?: string;
      accountHolder?: string;
      qrImageUrl?: string;
      instructions?: string;
      displayOrder?: number;
    }
  ) {
    return prisma.paymentMethod.create({
      data: {
        tenantId,
        name: data.name,
        type: data.type,
        provider: data.provider,
        accountNumber: data.accountNumber,
        accountHolder: data.accountHolder,
        qrImageUrl: data.qrImageUrl,
        instructions: data.instructions,
        displayOrder: data.displayOrder || 0,
        isActive: true
      }
    });
  }

  async togglePaymentMethodActive(tenantId: string, id: string, isActive: boolean) {
    return prisma.paymentMethod.update({
      where: { id, tenantId },
      data: { isActive }
    });
  }

  async updatePaymentMethod(
    tenantId: string,
    id: string,
    data: {
      name?: string;
      type?: PaymentMethodType;
      provider?: string | null;
      accountNumber?: string | null;
      accountHolder?: string | null;
      qrImageUrl?: string | null;
      instructions?: string | null;
      displayOrder?: number;
      isActive?: boolean;
    }
  ) {
    return prisma.paymentMethod.update({
      where: { id, tenantId },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.type !== undefined && { type: data.type }),
        ...(data.provider !== undefined && { provider: data.provider }),
        ...(data.accountNumber !== undefined && { accountNumber: data.accountNumber }),
        ...(data.accountHolder !== undefined && { accountHolder: data.accountHolder }),
        ...(data.qrImageUrl !== undefined && { qrImageUrl: data.qrImageUrl }),
        ...(data.instructions !== undefined && { instructions: data.instructions }),
        ...(data.displayOrder !== undefined && { displayOrder: data.displayOrder }),
        ...(data.isActive !== undefined && { isActive: data.isActive })
      }
    });
  }

  // -------------------------------------------------------------
  // CASHIER RECORD PAYMENT (Jalur A)
  // -------------------------------------------------------------
  async recordCashierPayment(
    tenantId: string,
    input: z.infer<typeof cashierPaymentRecordSchema>,
    cashierUserId: string
  ) {
    const customer = await prisma.customer.findUnique({
      where: { id: input.customerId, tenantId }
    });
    if (!customer) throw new Error('Pelanggan tidak ditemukan');

    // Fetch invoices to pay
    const invoices = await prisma.invoice.findMany({
      where: {
        id: { in: input.invoiceIds },
        tenantId,
        customerId: customer.id,
        status: { notIn: [InvoiceStatus.PAID, InvoiceStatus.VOID] }
      },
      orderBy: { dueDate: 'asc' }
    });

    if (invoices.length === 0) {
      throw new Error('Tidak ada tagihan yang belum lunas pada pilihan invoice ini');
    }

    // Generate unique receipt number: RCT-YYYYMM-XXXX
    const now = new Date();
    const cleanPeriod = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const countThisMonth = await prisma.payment.count({
      where: {
        tenantId,
        receiptNumber: { startsWith: `RCT-${cleanPeriod}-` }
      }
    });
    const seq = String(countThisMonth + 1).padStart(4, '0');
    const receiptNumber = `RCT-${cleanPeriod}-${seq}`;

    return prisma.$transaction(async (tx) => {
      // 1. Create Payment
      const payment = await tx.payment.create({
        data: {
          tenantId,
          customerId: customer.id,
          receiptNumber,
          amount: input.amount,
          methodType: input.methodType,
          methodName: input.methodName,
          accountNumber: input.accountNumber,
          accountHolder: input.accountHolder,
          proofUrl: input.proofUrl,
          status: PaymentStatus.CONFIRMED,
          paidAt: new Date(input.paidAt),
          confirmedAt: now,
          confirmedByUserId: cashierUserId,
          notes: input.notes
        }
      });

      // 2. Allocate payment across invoices
      let remainingPaymentPool = input.amount;

      for (const inv of invoices) {
        if (remainingPaymentPool <= 0) break;

        const needed = inv.remainingAmount;
        const allocationAmount = Math.min(needed, remainingPaymentPool);

        await tx.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            invoiceId: inv.id,
            amount: allocationAmount
          }
        });

        const newPaidAmount = inv.paidAmount + allocationAmount;
        const newRemainingAmount = Math.max(0, inv.totalAmount - newPaidAmount);
        const newStatus =
          newRemainingAmount === 0 ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID;

        await tx.invoice.update({
          where: { id: inv.id },
          data: {
            paidAmount: newPaidAmount,
            remainingAmount: newRemainingAmount,
            status: newStatus
          }
        });

        remainingPaymentPool -= allocationAmount;
      }

      // 3. Excess payment to customer balance
      if (remainingPaymentPool > 0) {
        await tx.customer.update({
          where: { id: customer.id },
          data: {
            balance: { increment: remainingPaymentPool }
          }
        });
      }

      // 4. Auto-Reactivation if customer was ISOLATED and has no overdue unpaid invoices
      if (customer.status === CustomerStatus.ISOLATED) {
        const remainingUnpaidCount = await tx.invoice.count({
          where: {
            tenantId,
            customerId: customer.id,
            status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
          }
        });

        if (remainingUnpaidCount === 0) {
          await tx.customer.update({
            where: { id: customer.id },
            data: { status: CustomerStatus.ACTIVE }
          });

          await tx.customerService.updateMany({
            where: { customerId: customer.id },
            data: { status: CustomerStatus.ACTIVE }
          });

          await tx.auditLog.create({
            data: {
              tenantId,
              userId: cashierUserId,
              action: AuditAction.REACTIVATE,
              entity: 'CUSTOMER',
              entityId: customer.id,
              details: JSON.stringify({
                reason: 'Otomatis diaktifkan kembali setelah pelunasan tagihan'
              })
            }
          });
        }
      }

      // 5. Append-only Payment Event
      await tx.paymentEvent.create({
        data: {
          tenantId,
          paymentId: payment.id,
          action: AuditAction.CREATE,
          actorUserId: cashierUserId,
          notes: `Pembayaran kasir dicatat: Rp ${input.amount.toLocaleString('id-ID')}`,
          newState: JSON.stringify({ status: PaymentStatus.CONFIRMED, amount: input.amount })
        }
      });

      return payment;
    });
  }

  // -------------------------------------------------------------
  // VOID PAYMENT (Append-only cancellation)
  // -------------------------------------------------------------
  async voidPayment(
    tenantId: string,
    paymentId: string,
    input: z.infer<typeof voidPaymentSchema>,
    userId: string
  ) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId, tenantId },
      include: {
        allocations: {
          include: { invoice: true }
        }
      }
    });

    if (!payment) throw new Error('Data pembayaran tidak ditemukan');
    if (payment.isVoided) throw new Error('Pembayaran ini sudah pernah dibatalkan (void)');

    return prisma.$transaction(async (tx) => {
      // 1. Revert each invoice allocation
      for (const alloc of payment.allocations) {
        const inv = alloc.invoice;
        const newPaidAmount = Math.max(0, inv.paidAmount - alloc.amount);
        const newRemainingAmount = inv.totalAmount - newPaidAmount;
        const newStatus =
          newPaidAmount === 0 ? InvoiceStatus.ISSUED : InvoiceStatus.PARTIALLY_PAID;

        await tx.invoice.update({
          where: { id: inv.id },
          data: {
            paidAmount: newPaidAmount,
            remainingAmount: newRemainingAmount,
            status: newStatus
          }
        });
      }

      // 2. Update payment status to VOID
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          isVoided: true,
          status: PaymentStatus.VOID,
          voidReason: input.reason.trim(),
          voidedAt: new Date(),
          voidedByUserId: userId
        }
      });

      // 3. Append to PaymentEvent (Immutable Audit Trail)
      await tx.paymentEvent.create({
        data: {
          tenantId,
          paymentId: payment.id,
          action: AuditAction.VOID,
          actorUserId: userId,
          notes: `Pembayaran di-void: ${input.reason}`,
          previousState: JSON.stringify({ status: payment.status, isVoided: false }),
          newState: JSON.stringify({ status: PaymentStatus.VOID, isVoided: true, reason: input.reason })
        }
      });

      return updatedPayment;
    });
  }

  // -------------------------------------------------------------
  // PAYMENT DETAIL (RECEIPT) & LOGS
  // -------------------------------------------------------------
  async getPaymentById(tenantId: string, id: string) {
    const payment = await prisma.payment.findUnique({
      where: { id, tenantId },
      include: {
        customer: {
          select: {
            id: true,
            customerNumber: true,
            fullName: true,
            phone: true,
            installationAddress: true,
            rtRw: true,
            village: true,
            district: true
          }
        },
        allocations: {
          include: {
            invoice: {
              include: {
                items: true
              }
            }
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
            invoiceFooter: true
          }
        },
        events: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!payment) throw new Error('Pembayaran tidak ditemukan');
    return payment;
  }

  async getPaymentLogs(
    tenantId: string,
    query: {
      customerId?: string;
      status?: PaymentStatus;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.customerId) where.customerId = query.customerId;
    if (query.status) where.status = query.status;

    if (query.startDate || query.endDate) {
      where.paidAt = {};
      if (query.startDate) where.paidAt.gte = new Date(query.startDate);
      if (query.endDate) where.paidAt.lte = new Date(query.endDate);
    }

    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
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
          allocations: {
            include: {
              invoice: {
                select: { id: true, invoiceNumber: true, billingPeriod: true, totalAmount: true, remainingAmount: true }
              }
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
              invoiceFooter: true
            }
          },
          events: {
            orderBy: { createdAt: 'desc' }
          }
        },
        orderBy: { paidAt: 'desc' }
      })
    ]);

    return {
      data: payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }
}

