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
  // PAYMENT METHODS (WITH AUTOMATIC SHIFTING & RE-INDEXING)
  // -------------------------------------------------------------
  /**
   * Helper to normalize display orders so there are never duplicates or gaps (1, 2, 3...)
   */
  private async normalizeDisplayOrders(tx: any, tenantId: string) {
    const methods = await tx.paymentMethod.findMany({
      where: { tenantId },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }]
    });

    for (let i = 0; i < methods.length; i++) {
      const expectedOrder = i + 1;
      if (methods[i].displayOrder !== expectedOrder) {
        await tx.paymentMethod.update({
          where: { id: methods[i].id },
          data: { displayOrder: expectedOrder }
        });
      }
    }
  }

  async getPaymentMethods(tenantId: string, onlyActive = false) {
    await this.normalizeDisplayOrders(prisma, tenantId);

    return prisma.paymentMethod.findMany({
      where: {
        tenantId,
        ...(onlyActive ? { isActive: true } : {})
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }]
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
    return prisma.$transaction(async (tx) => {
      // 1. Normalize existing orders first
      await this.normalizeDisplayOrders(tx, tenantId);

      const existingCount = await tx.paymentMethod.count({ where: { tenantId } });

      // Determine target position:
      // If user inputs "2", targetOrder = 2.
      // If user inputs nothing or > existingCount + 1, place at end (existingCount + 1).
      let targetOrder = Number(data.displayOrder);
      if (!targetOrder || targetOrder < 1) {
        targetOrder = existingCount + 1;
      } else if (targetOrder > existingCount + 1) {
        targetOrder = existingCount + 1;
      }

      // 2. Shift all existing methods with displayOrder >= targetOrder by +1
      await tx.paymentMethod.updateMany({
        where: {
          tenantId,
          displayOrder: { gte: targetOrder }
        },
        data: {
          displayOrder: { increment: 1 }
        }
      });

      // 3. Create the new method exactly at targetOrder
      const created = await tx.paymentMethod.create({
        data: {
          tenantId,
          name: data.name,
          type: data.type,
          provider: data.provider,
          accountNumber: data.accountNumber,
          accountHolder: data.accountHolder,
          qrImageUrl: data.qrImageUrl,
          instructions: data.instructions,
          displayOrder: targetOrder,
          isActive: true
        }
      });

      // 4. Final normalization to guarantee clean 1, 2, 3...
      await this.normalizeDisplayOrders(tx, tenantId);

      return created;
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
    return prisma.$transaction(async (tx) => {
      const current = await tx.paymentMethod.findUnique({
        where: { id, tenantId }
      });
      if (!current) throw new Error('Metode pembayaran tidak ditemukan');

      // 1. Normalize list first to know exact current positions
      await this.normalizeDisplayOrders(tx, tenantId);

      const refreshedCurrent = await tx.paymentMethod.findUnique({
        where: { id, tenantId }
      });
      const oldOrder = refreshedCurrent?.displayOrder || current.displayOrder;
      const totalMethods = await tx.paymentMethod.count({ where: { tenantId } });

      let newOrder = data.displayOrder !== undefined ? Number(data.displayOrder) : oldOrder;
      if (newOrder < 1) newOrder = 1;
      if (newOrder > totalMethods) newOrder = totalMethods;

      // 2. If order changed, shift intermediate items
      if (data.displayOrder !== undefined && newOrder !== oldOrder) {
        if (newOrder < oldOrder) {
          // Moving UP (e.g. from 4 to 2) -> Shift items from newOrder up to oldOrder - 1 by +1
          await tx.paymentMethod.updateMany({
            where: {
              tenantId,
              id: { not: id },
              displayOrder: {
                gte: newOrder,
                lt: oldOrder
              }
            },
            data: {
              displayOrder: { increment: 1 }
            }
          });
        } else {
          // Moving DOWN (e.g. from 2 to 4) -> Shift items from oldOrder + 1 to newOrder by -1
          await tx.paymentMethod.updateMany({
            where: {
              tenantId,
              id: { not: id },
              displayOrder: {
                gt: oldOrder,
                lte: newOrder
              }
            },
            data: {
              displayOrder: { decrement: 1 }
            }
          });
        }
      }

      // 3. Update the record
      const updated = await tx.paymentMethod.update({
        where: { id, tenantId },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.type !== undefined && { type: data.type }),
          ...(data.provider !== undefined && { provider: data.provider }),
          ...(data.accountNumber !== undefined && { accountNumber: data.accountNumber }),
          ...(data.accountHolder !== undefined && { accountHolder: data.accountHolder }),
          ...(data.qrImageUrl !== undefined && { qrImageUrl: data.qrImageUrl }),
          ...(data.instructions !== undefined && { instructions: data.instructions }),
          ...(data.displayOrder !== undefined && { displayOrder: newOrder }),
          ...(data.isActive !== undefined && { isActive: data.isActive })
        }
      });

      // 4. Final normalization
      await this.normalizeDisplayOrders(tx, tenantId);

      return updated;
    });
  }

  async movePaymentMethodOrder(tenantId: string, id: string, direction: 'up' | 'down') {
    const current = await prisma.paymentMethod.findUnique({
      where: { id, tenantId }
    });
    if (!current) throw new Error('Metode pembayaran tidak ditemukan');

    const newOrder = direction === 'up' ? current.displayOrder - 1 : current.displayOrder + 1;
    return this.updatePaymentMethod(tenantId, id, { displayOrder: newOrder });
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
  // VERIFY / REJECT CUSTOMER REPORTED PAYMENT (Jalur B)
  // -------------------------------------------------------------
  async verifyReportedPayment(
    tenantId: string,
    paymentId: string,
    input: { action: 'CONFIRM' | 'REJECT'; rejectionReason?: string; notes?: string },
    cashierUserId: string
  ) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId, tenantId },
      include: {
        customer: true,
        allocations: {
          include: { invoice: true }
        }
      }
    });

    if (!payment) throw new Error('Data pembayaran tidak ditemukan');
    if (payment.status !== PaymentStatus.PENDING_VERIFICATION) {
      throw new Error(`Pembayaran ini tidak dapat diverifikasi karena berstatus ${payment.status}`);
    }

    const now = new Date();

    return prisma.$transaction(async (tx) => {
      if (input.action === 'CONFIRM') {
        // 1. Update each allocated invoice
        for (const alloc of payment.allocations) {
          const inv = alloc.invoice;
          const newPaidAmount = inv.paidAmount + alloc.amount;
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
        }

        // 2. Mark payment as CONFIRMED
        const updated = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.CONFIRMED,
            confirmedAt: now,
            confirmedByUserId: cashierUserId,
            notes: input.notes ? input.notes.trim() : payment.notes
          }
        });

        // 3. Reactivate customer if isolated and all overdue unpaid invoices are cleared
        if (payment.customer.status === CustomerStatus.ISOLATED) {
          const remainingUnpaidCount = await tx.invoice.count({
            where: {
              tenantId,
              customerId: payment.customer.id,
              status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
            }
          });

          if (remainingUnpaidCount === 0) {
            await tx.customer.update({
              where: { id: payment.customer.id },
              data: { status: CustomerStatus.ACTIVE }
            });

            await tx.customerService.updateMany({
              where: { customerId: payment.customer.id },
              data: { status: CustomerStatus.ACTIVE }
            });

            await tx.auditLog.create({
              data: {
                tenantId,
                userId: cashierUserId,
                action: AuditAction.UPDATE,
                entity: 'CUSTOMER',
                entityId: payment.customer.id,
                details: JSON.stringify({ reason: 'Auto-reactivated after reported payment confirmed' })
              }
            });
          }
        }

        // 4. Audit Log & Event
        await tx.paymentEvent.create({
          data: {
            tenantId,
            paymentId: payment.id,
            action: AuditAction.UPDATE,
            actorUserId: cashierUserId,
            notes: 'Kasir memverifikasi dan menyetujui bukti pembayaran pelanggan',
            previousState: JSON.stringify({ status: PaymentStatus.PENDING_VERIFICATION }),
            newState: JSON.stringify({ status: PaymentStatus.CONFIRMED, confirmedBy: cashierUserId })
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId: cashierUserId,
            action: AuditAction.UPDATE,
            entity: 'PAYMENT',
            entityId: payment.id,
            details: JSON.stringify({ action: 'CONFIRMED', receiptNumber: payment.receiptNumber, amount: payment.amount })
          }
        });

        return updated;
      } else {
        // REJECT (Bukti palsu / salah nominal / tidak masuk mutasi bank)
        if (!input.rejectionReason || input.rejectionReason.trim().length < 3) {
          throw new Error('Alasan penolakan wajib diisi (minimal 3 karakter)');
        }

        const reason = input.rejectionReason.trim();

        // 1. Mark payment as REJECTED (Invoices stay untouched/unpaid!)
        const updated = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.REJECTED,
            rejectionReason: reason,
            confirmedAt: now,
            confirmedByUserId: cashierUserId
          }
        });

        // 2. Audit Log & Event
        await tx.paymentEvent.create({
          data: {
            tenantId,
            paymentId: payment.id,
            action: AuditAction.UPDATE,
            actorUserId: cashierUserId,
            notes: `Kasir menolak bukti pembayaran. Alasan: ${reason}`,
            previousState: JSON.stringify({ status: PaymentStatus.PENDING_VERIFICATION }),
            newState: JSON.stringify({ status: PaymentStatus.REJECTED, rejectionReason: reason })
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId: cashierUserId,
            action: AuditAction.UPDATE,
            entity: 'PAYMENT',
            entityId: payment.id,
            details: JSON.stringify({ action: 'REJECTED', reason, receiptNumber: payment.receiptNumber })
          }
        });

        return updated;
      }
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

