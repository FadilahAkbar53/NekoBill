import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import {
  cashierPaymentRecordSchema,
  voidPaymentSchema,
  PaymentStatus,
  InvoiceStatus,
  CustomerStatus,
  AuditAction,
  PaymentMethodType,
  UserRoleType,
  StaffSubRole
} from '@isp/shared';
import { z } from 'zod';

interface PaymentActor {
  userId: string;
  role: UserRoleType;
  subRole: StaffSubRole | null;
}

const PAYMENT_RECEIPT_INCLUDE = {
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
    orderBy: { createdAt: 'desc' as const }
  }
};

function getJakartaDateParts(now = new Date()): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const parts = formatter.formatToParts(now);
  return {
    year: Number(parts.find((p) => p.type === 'year')?.value),
    month: Number(parts.find((p) => p.type === 'month')?.value),
    day: Number(parts.find((p) => p.type === 'day')?.value)
  };
}

function getJakartaTodayUtcMidnight(now = new Date()): number {
  const { year, month, day } = getJakartaDateParts(now);
  return Date.UTC(year, month - 1, day);
}

function toUtcDateMidnight(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function parseJakartaDateBoundary(value: string, endOfDay: boolean): Date {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+07:00`);
  }
  return new Date(trimmed);
}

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
    if (data.type === PaymentMethodType.QRIS_STATIC && !data.qrImageUrl?.trim()) {
      throw httpError('Gambar QRIS Statis wajib diunggah sebagai backup metode pembayaran QRIS', 400);
    }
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
      if (!current) throw httpError('Metode pembayaran tidak ditemukan', 404);

      const nextType = data.type !== undefined ? data.type : current.type;
      const nextQr = data.qrImageUrl !== undefined ? data.qrImageUrl : current.qrImageUrl;
      if (nextType === PaymentMethodType.QRIS_STATIC && !nextQr?.trim()) {
        throw httpError('Gambar QRIS Statis wajib diunggah sebagai backup metode pembayaran QRIS', 400);
      }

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
    if (!current) throw httpError('Metode pembayaran tidak ditemukan', 404);

    const newOrder = direction === 'up' ? current.displayOrder - 1 : current.displayOrder + 1;
    return this.updatePaymentMethod(tenantId, id, { displayOrder: newOrder });
  }

  async deletePaymentMethod(tenantId: string, id: string) {
    const existing = await prisma.paymentMethod.findUnique({
      where: { id, tenantId }
    });
    if (!existing) {
      const err: any = new Error('Metode pembayaran tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    // Because Payment now preserves immutable methodName/methodType/accountNumber snapshots
    // and links paymentMethodId with ON DELETE SET NULL, deleting a payment method never corrupts history.
    return prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          tenantId,
          action: AuditAction.DELETE,
          entity: 'PAYMENT_METHOD',
          entityId: id,
          details: JSON.stringify({ name: existing.name, type: existing.type })
        }
      });
      const deleted = await tx.paymentMethod.delete({
        where: { id, tenantId }
      });
      await this.normalizeDisplayOrders(tx, tenantId);
      return deleted;
    });
  }

  /**
   * Close any sibling PENDING_VERIFICATION reports whose allocated invoices have all become PAID.
   */
  private async autoCloseDuplicatePendingPayments(
    tx: any,
    tenantId: string,
    paidInvoiceIds: string[],
    closingReceiptNumber: string,
    actorUserId: string,
    now: Date,
    excludePaymentId?: string
  ) {
    if (paidInvoiceIds.length === 0) return;

    const candidates = await tx.payment.findMany({
      where: {
        tenantId,
        status: PaymentStatus.PENDING_VERIFICATION,
        ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
        allocations: {
          some: {
            invoiceId: { in: paidInvoiceIds }
          }
        }
      },
      include: {
        allocations: {
          include: {
            invoice: {
              select: { id: true, status: true, remainingAmount: true }
            }
          }
        }
      }
    });

    const reason = `Ditutup otomatis: Tagihan sudah lunas terkonfirmasi melalui referensi ${closingReceiptNumber}`;

    for (const dup of candidates) {
      const allInvoicesPaid =
        dup.allocations.length > 0 &&
        dup.allocations.every(
          (a: any) => a.invoice.status === InvoiceStatus.PAID || a.invoice.remainingAmount <= 0
        );
      if (!allInvoicesPaid) continue;

      await tx.payment.update({
        where: { id: dup.id },
        data: {
          status: PaymentStatus.REJECTED,
          rejectionReason: reason,
          confirmedAt: now,
          confirmedByUserId: actorUserId
        }
      });

      await tx.paymentEvent.create({
        data: {
          tenantId,
          paymentId: dup.id,
          action: AuditAction.UPDATE,
          actorUserId,
          notes: reason,
          previousState: JSON.stringify({ status: PaymentStatus.PENDING_VERIFICATION }),
          newState: JSON.stringify({ status: PaymentStatus.REJECTED, rejectionReason: reason })
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorUserId,
          action: AuditAction.UPDATE,
          entity: 'PAYMENT',
          entityId: dup.id,
          details: JSON.stringify({
            action: 'AUTO_REJECTED_DUPLICATE',
            reason,
            receiptNumber: dup.receiptNumber,
            supersededBy: closingReceiptNumber
          })
        }
      });
    }
  }

  // -------------------------------------------------------------
  // CASHIER RECORD PAYMENT (Jalur A) & TECHNICIAN CASH COLLECTION
  // -------------------------------------------------------------
  async recordCashierPayment(
    tenantId: string,
    input: z.infer<typeof cashierPaymentRecordSchema>,
    actor: PaymentActor | string
  ) {
    const resolvedActor: PaymentActor =
      typeof actor === 'string'
        ? { userId: actor, role: UserRoleType.OWNER, subRole: null }
        : actor;
    const isTechnician =
      resolvedActor.role === UserRoleType.STAFF &&
      resolvedActor.subRole === StaffSubRole.TECHNICIAN;

    const customer = await prisma.customer.findUnique({
      where: { id: input.customerId, tenantId },
      include: {
        services: {
          orderBy: { createdAt: 'desc' },
          include: {
            odpPort: {
              include: {
                odp: {
                  include: {
                    odc: { include: { region: { select: { id: true, name: true } } } }
                  }
                }
              }
            }
          }
        }
      }
    });
    if (!customer) {
      const err: any = new Error('Pelanggan tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }
    const custRegionService =
      customer.services?.find((s) => s.odpPort?.odp?.odc?.region) || customer.services?.[0];
    const custRegionObj = custRegionService?.odpPort?.odp?.odc?.region || null;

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
      const err: any = new Error('Tidak ada tagihan yang belum lunas pada pilihan invoice ini');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date();
    const { year, month } = getJakartaDateParts(now);
    const cleanPeriod = `${year}${String(month).padStart(2, '0')}`;
    const receiptPrefix = `RCT-${cleanPeriod}-`;

    const generateNextReceiptNumber = async (tx: any) => {
      const seqRows: Array<{ max_seq: number | null }> = await tx.$queryRawUnsafe(
        `SELECT MAX(CAST(SPLIT_PART("receiptNumber", '-', 3) AS INTEGER)) AS max_seq
         FROM payments
         WHERE "tenantId" = $1
           AND "receiptNumber" LIKE $2
           AND SPLIT_PART("receiptNumber", '-', 3) ~ '^[0-9]+$';`,
        tenantId,
        `${receiptPrefix}%`
      );
      const lastSeq = Number(seqRows?.[0]?.max_seq || 0);
      return `${receiptPrefix}${String(lastSeq + 1).padStart(4, '0')}`;
    };

    // TECHNICIAN flow: force CASH & PENDING_VERIFICATION until cash handover is confirmed by Owner/Cashier
    if (isTechnician) {
      const techUser = await prisma.user.findUnique({
        where: { id: resolvedActor.userId },
        select: { fullName: true }
      });
      const collectorName = techUser?.fullName || 'Teknisi';

      return prisma.$transaction(async (tx) => {
        // Prevent duplicate pending reports on the same invoice(s)
        const existingPending = await tx.paymentAllocation.findFirst({
          where: {
            invoiceId: { in: invoices.map((i) => i.id) },
            payment: {
              tenantId,
              status: PaymentStatus.PENDING_VERIFICATION
            }
          },
          include: {
            payment: { select: { receiptNumber: true } },
            invoice: { select: { invoiceNumber: true } }
          }
        });
        if (existingPending) {
          const err: any = new Error(
            `Tagihan ${existingPending.invoice.invoiceNumber} sudah memiliki titipan/laporan pembayaran (${existingPending.payment.receiptNumber}) yang menunggu verifikasi.`
          );
          err.statusCode = 409;
          throw err;
        }

        const receiptNumber = await generateNextReceiptNumber(tx);
        const collectorTag = `Dititipkan tunai melalui Teknisi: ${collectorName}`;
        const finalNotes = input.notes?.trim()
          ? `${collectorTag} — ${input.notes.trim()}`
          : collectorTag;

        const payment = await tx.payment.create({
          data: {
            tenantId,
            customerId: customer.id,
            receiptNumber,
            amount: input.amount,
            methodType: PaymentMethodType.CASH,
            methodName: 'Titipan Tunai (Teknisi)',
            customerNumberSnap: customer.customerNumber,
            customerNameSnap: customer.fullName,
            regionIdSnap: custRegionObj?.id || null,
            regionNameSnap: custRegionObj?.name || null,
            collectedByNameSnap: collectorName,
            proofUrl: input.proofUrl || null,
            status: PaymentStatus.PENDING_VERIFICATION,
            paidAt: new Date(input.paidAt),
            notes: finalNotes
          }
        });

        let remainingPool = input.amount;
        for (let idx = 0; idx < invoices.length; idx++) {
          const inv = invoices[idx];
          if (remainingPool <= 0) break;
          const allocAmt =
            idx === invoices.length - 1 ? remainingPool : Math.min(inv.remainingAmount, remainingPool);
          await tx.paymentAllocation.create({
            data: {
              paymentId: payment.id,
              invoiceId: inv.id,
              amount: allocAmt
            }
          });
          remainingPool -= allocAmt;
        }

        await tx.paymentEvent.create({
          data: {
            tenantId,
            paymentId: payment.id,
            action: AuditAction.CREATE,
            actorUserId: resolvedActor.userId,
            notes: `${collectorTag} sebesar Rp ${input.amount.toLocaleString('id-ID')} (menunggu setoran & konfirmasi Owner/Kasir)`,
            newState: JSON.stringify({
              status: PaymentStatus.PENDING_VERIFICATION,
              methodType: PaymentMethodType.CASH,
              collectorUserId: resolvedActor.userId,
              collectorName,
              amount: input.amount
            })
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId: resolvedActor.userId,
            action: AuditAction.CREATE,
            entity: 'PAYMENT',
            entityId: payment.id,
            details: JSON.stringify({
              action: 'TECHNICIAN_CASH_COLLECTION',
              receiptNumber,
              amount: input.amount,
              collectorName,
              invoiceNumbers: invoices.map((i) => i.invoiceNumber)
            })
          }
        });

        return tx.payment.findUnique({
          where: { id: payment.id },
          include: PAYMENT_RECEIPT_INCLUDE
        });
      });
    }

    const cashierUserId = resolvedActor.userId;

    return prisma.$transaction(async (tx) => {
      // Lock & re-read customer and invoices inside the transaction to prevent lost updates
      await tx.$executeRawUnsafe(
        `SELECT pg_advisory_xact_lock(hashtext($1));`,
        `pay-cust:${tenantId}:${customer.id}`
      );

      const freshCustomer = await tx.customer.findUnique({
        where: { id: customer.id, tenantId }
      });
      if (!freshCustomer) {
        const err: any = new Error('Pelanggan tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      const freshInvoices = await tx.invoice.findMany({
        where: {
          id: { in: input.invoiceIds },
          tenantId,
          customerId: freshCustomer.id,
          status: { notIn: [InvoiceStatus.PAID, InvoiceStatus.VOID] }
        },
        orderBy: { dueDate: 'asc' }
      });

      if (freshInvoices.length === 0) {
        const err: any = new Error('Tidak ada tagihan yang belum lunas pada pilihan invoice ini');
        err.statusCode = 409;
        throw err;
      }

      // Generate unique receipt number using max sequence (avoids count() collision bug)
      const receiptNumber = await generateNextReceiptNumber(tx);

      const cashierUser = await tx.user.findUnique({
        where: { id: cashierUserId },
        select: { fullName: true }
      });

      // 1. Create Payment with immutable customer, region, payment method & cashier snapshots
      const payment = await tx.payment.create({
        data: {
          tenantId,
          customerId: freshCustomer.id,
          paymentMethodId: input.paymentMethodId || null,
          receiptNumber,
          amount: input.amount,
          methodType: input.methodType,
          methodName: input.methodName,
          accountNumber: input.accountNumber,
          accountHolder: input.accountHolder,
          customerNumberSnap: freshCustomer.customerNumber,
          customerNameSnap: freshCustomer.fullName,
          regionIdSnap: custRegionObj?.id || null,
          regionNameSnap: custRegionObj?.name || null,
          confirmedByNameSnap: cashierUser?.fullName || null,
          proofUrl: input.proofUrl,
          status: PaymentStatus.CONFIRMED,
          paidAt: new Date(input.paidAt),
          confirmedAt: now,
          confirmedByUserId: cashierUserId,
          notes: input.notes
        }
      });

      // 2. Allocate payment across fresh locked invoices
      let remainingPaymentPool = input.amount;
      const paidInvoiceIds: string[] = [];

      // Validate special settlement (Bayar Khusus & Lunas): requires explicit reason
      const isDiscountFull = input.settlementMode === 'DISCOUNT_FULL';
      if (isDiscountFull) {
        const totalRemainingBefore = freshInvoices.reduce((s, inv) => s + Number(inv.remainingAmount || 0), 0);
        if (input.amount < totalRemainingBefore && (!input.notes || input.notes.trim().length < 5)) {
          const err: any = new Error(
            'Catatan/alasan wajib diisi (minimal 5 karakter) untuk konfirmasi Bayar Khusus & Lunas.'
          );
          err.statusCode = 400;
          throw err;
        }
      }

      const waivedDiscounts: Array<{ invoiceId: string; invoiceNumber: string; amount: number }> = [];
      let totalDiscountWaived = 0;

      for (const inv of freshInvoices) {
        if (remainingPaymentPool <= 0 && !isDiscountFull) break;

        const needed = inv.remainingAmount;
        const allocationAmount = remainingPaymentPool > 0 ? Math.min(needed, remainingPaymentPool) : 0;

        if (allocationAmount > 0) {
          await tx.paymentAllocation.create({
            data: {
              paymentId: payment.id,
              invoiceId: inv.id,
              amount: allocationAmount
            }
          });
        }

        const newPaidAmount = inv.paidAmount + allocationAmount;
        const rawRemaining = Math.max(0, inv.totalAmount - newPaidAmount);

        if (isDiscountFull && rawRemaining > 0) {
          // Record the unpaid shortfall as an audited discount so real cash received stays accurate
          const waived = rawRemaining;
          const settlementTag = `[Lunas Khusus: Potongan Rp ${waived.toLocaleString('id-ID')} — ${(input.notes || '').trim()}]`;
          const updatedNotes = inv.notes ? `${inv.notes}\n${settlementTag}` : settlementTag;

          await tx.invoice.update({
            where: { id: inv.id },
            data: {
              discount: inv.discount + waived,
              totalAmount: Math.max(0, inv.totalAmount - waived),
              paidAmount: newPaidAmount,
              remainingAmount: 0,
              status: InvoiceStatus.PAID,
              notes: updatedNotes
            }
          });

          waivedDiscounts.push({
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            amount: waived
          });
          totalDiscountWaived += waived;
          paidInvoiceIds.push(inv.id);
        } else {
          const newRemainingAmount = rawRemaining;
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

          if (newStatus === InvoiceStatus.PAID) {
            paidInvoiceIds.push(inv.id);
          }
        }

        remainingPaymentPool = Math.max(0, remainingPaymentPool - allocationAmount);
      }

      await this.autoCloseDuplicatePendingPayments(
        tx,
        tenantId,
        paidInvoiceIds,
        payment.receiptNumber,
        cashierUserId,
        now
      );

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

      // 5. Append-only Payment Event & Audit Log
      await tx.paymentEvent.create({
        data: {
          tenantId,
          paymentId: payment.id,
          action: AuditAction.CREATE,
          actorUserId: cashierUserId,
          notes:
            totalDiscountWaived > 0
              ? `Pembayaran khusus & lunas: diterima Rp ${input.amount.toLocaleString('id-ID')}, potongan/diskon Rp ${totalDiscountWaived.toLocaleString('id-ID')} (${(input.notes || '').trim()})`
              : `Pembayaran kasir dicatat: Rp ${input.amount.toLocaleString('id-ID')}`,
          newState: JSON.stringify({
            status: PaymentStatus.CONFIRMED,
            amount: input.amount,
            settlementMode: totalDiscountWaived > 0 ? 'DISCOUNT_FULL' : 'PARTIAL',
            totalDiscountWaived,
            waivedDiscounts
          })
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: cashierUserId,
          action: AuditAction.CREATE,
          entity: 'PAYMENT',
          entityId: payment.id,
          details: JSON.stringify({
            action: totalDiscountWaived > 0 ? 'CASHIER_SPECIAL_FULL_SETTLEMENT' : 'CASHIER_PAYMENT_RECORDED',
            receiptNumber: payment.receiptNumber,
            amount: input.amount,
            settlementMode: totalDiscountWaived > 0 ? 'DISCOUNT_FULL' : 'PARTIAL',
            totalDiscountWaived,
            waivedDiscounts,
            reason: input.notes || null,
            methodType: input.methodType,
            methodName: input.methodName,
            invoiceNumbers: invoices.map((i) => i.invoiceNumber)
          })
        }
      });

      return tx.payment.findUnique({
        where: { id: payment.id },
        include: PAYMENT_RECEIPT_INCLUDE
      });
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
    const todayUtc = getJakartaTodayUtcMidnight();

    return prisma.$transaction(async (tx) => {
      const actorUser = await tx.user.findUnique({
        where: { id: userId },
        select: { fullName: true }
      });

      // Atomic claim: only one concurrent void can flip CONFIRMED -> VOID
      const claim = await tx.payment.updateMany({
        where: {
          id: paymentId,
          tenantId,
          isVoided: false,
          status: PaymentStatus.CONFIRMED
        },
        data: {
          isVoided: true,
          status: PaymentStatus.VOID,
          voidReason: input.reason.trim(),
          voidedAt: new Date(),
          voidedByUserId: userId,
          voidedByNameSnap: actorUser?.fullName || null
        }
      });

      if (claim.count === 0) {
        const current = await tx.payment.findUnique({
          where: { id: paymentId, tenantId },
          select: { id: true, status: true, isVoided: true }
        });
        if (!current) {
          const err: any = new Error('Data pembayaran tidak ditemukan');
          err.statusCode = 404;
          throw err;
        }
        if (current.isVoided || current.status === PaymentStatus.VOID) {
          const err: any = new Error('Pembayaran ini sudah pernah dibatalkan (void)');
          err.statusCode = 409;
          throw err;
        }
        const err: any = new Error(
          `Hanya pembayaran berstatus CONFIRMED yang dapat di-void (status saat ini: ${current.status})`
        );
        err.statusCode = 400;
        throw err;
      }

      const payment = await tx.payment.findUnique({
        where: { id: paymentId, tenantId },
        include: {
          customer: { select: { id: true, balance: true } },
          allocations: {
            include: { invoice: true }
          }
        }
      });
      if (!payment) {
        const err: any = new Error('Data pembayaran tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      // 1. Check if this payment included any special-settlement waived discounts so void restores them cleanly
      const createEvent = await tx.paymentEvent.findFirst({
        where: { tenantId, paymentId: payment.id, action: AuditAction.CREATE },
        orderBy: { createdAt: 'asc' }
      });
      const restoredDiscountByInvoice: Record<string, number> = {};
      if (createEvent?.newState) {
        try {
          const parsed = JSON.parse(createEvent.newState);
          if (Array.isArray(parsed?.waivedDiscounts)) {
            for (const wd of parsed.waivedDiscounts) {
              if (wd?.invoiceId && Number(wd?.amount) > 0) {
                restoredDiscountByInvoice[wd.invoiceId] =
                  (restoredDiscountByInvoice[wd.invoiceId] || 0) + Number(wd.amount);
              }
            }
          }
        } catch {
          // ignore malformed event state
        }
      }

      // 2. Recompute each invoice total from remaining valid CONFIRMED payments
      const affectedInvoiceIds = new Set<string>([
        ...payment.allocations.map((a) => a.invoiceId),
        ...Object.keys(restoredDiscountByInvoice)
      ]);

      for (const invoiceId of affectedInvoiceIds) {
        const inv = await tx.invoice.findUnique({ where: { id: invoiceId, tenantId } });
        if (!inv) continue;

        const restoredAmt = restoredDiscountByInvoice[inv.id] || 0;
        const effectiveTotal = inv.totalAmount + restoredAmt;
        const effectiveDiscount = Math.max(0, inv.discount - restoredAmt);

        const remainingConfirmedAgg = await tx.paymentAllocation.aggregate({
          where: {
            invoiceId: inv.id,
            payment: {
              id: { not: payment.id },
              status: PaymentStatus.CONFIRMED,
              isVoided: false
            }
          },
          _sum: { amount: true }
        });

        const rawConfirmedPaid = remainingConfirmedAgg._sum.amount || 0;
        const newPaidAmount = Math.min(effectiveTotal, rawConfirmedPaid);
        const newRemainingAmount = Math.max(0, effectiveTotal - newPaidAmount);
        const isPastDue = toUtcDateMidnight(inv.dueDate) < todayUtc;
        const newStatus =
          inv.status === InvoiceStatus.VOID
            ? InvoiceStatus.VOID
            : newRemainingAmount === 0
            ? InvoiceStatus.PAID
            : newPaidAmount === 0
            ? isPastDue
              ? InvoiceStatus.OVERDUE
              : InvoiceStatus.ISSUED
            : InvoiceStatus.PARTIALLY_PAID;

        await tx.invoice.update({
          where: { id: inv.id },
          data: {
            discount: effectiveDiscount,
            totalAmount: effectiveTotal,
            paidAmount: newPaidAmount,
            remainingAmount: newRemainingAmount,
            status: newStatus
          }
        });
      }

      // 2. Rollback any excess payment that had been credited to customer.balance
      const totalAllocated = payment.allocations.reduce((sum, a) => sum + Number(a.amount || 0), 0);
      const excessCredited = Math.max(0, Number(payment.amount) - totalAllocated);
      let balanceShortfall = 0;
      if (excessCredited > 0 && payment.customer) {
        const freshCustomer = await tx.customer.findUnique({
          where: { id: payment.customer.id },
          select: { balance: true }
        });
        const currentBal = Number(freshCustomer?.balance || 0);
        const deducted = Math.min(currentBal, excessCredited);
        balanceShortfall = Math.max(0, excessCredited - deducted);
        await tx.customer.update({
          where: { id: payment.customer.id },
          data: { balance: Math.max(0, currentBal - excessCredited) }
        });
      }

      const updatedPayment = payment;

      // 3. Append to PaymentEvent & AuditLog (Immutable Audit Trail)
      await tx.paymentEvent.create({
        data: {
          tenantId,
          paymentId: payment.id,
          action: AuditAction.VOID,
          actorUserId: userId,
          notes:
            balanceShortfall > 0
              ? `Pembayaran di-void: ${input.reason} (Peringatan: Rp ${balanceShortfall.toLocaleString('id-ID')} kelebihan bayar sudah terpakai pada tagihan lain)`
              : `Pembayaran di-void: ${input.reason}`,
          previousState: JSON.stringify({ status: PaymentStatus.CONFIRMED, isVoided: false }),
          newState: JSON.stringify({
            status: PaymentStatus.VOID,
            isVoided: true,
            reason: input.reason,
            excessBalanceRolledBack: excessCredited - balanceShortfall,
            excessBalanceShortfall: balanceShortfall
          })
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: AuditAction.VOID,
          entity: 'PAYMENT',
          entityId: payment.id,
          details: JSON.stringify({
            receiptNumber: payment.receiptNumber,
            amount: payment.amount,
            excessBalanceRolledBack: excessCredited - balanceShortfall,
            excessBalanceShortfall: balanceShortfall,
            reason: input.reason.trim()
          })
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
    const now = new Date();

    return prisma.$transaction(async (tx) => {
      const verifierUser = await tx.user.findUnique({
        where: { id: cashierUserId },
        select: { fullName: true }
      });

      // Atomic claim: prevent double-click / concurrent double confirmation
      const claimStatus =
        input.action === 'CONFIRM' ? PaymentStatus.CONFIRMED : PaymentStatus.REJECTED;
      const claim = await tx.payment.updateMany({
        where: {
          id: paymentId,
          tenantId,
          status: PaymentStatus.PENDING_VERIFICATION
        },
        data: {
          status: claimStatus,
          confirmedAt: now,
          confirmedByUserId: cashierUserId,
          confirmedByNameSnap: verifierUser?.fullName || null
        }
      });

      if (claim.count === 0) {
        const current = await tx.payment.findUnique({
          where: { id: paymentId, tenantId },
          select: { id: true, status: true }
        });
        if (!current) {
          const err: any = new Error('Data pembayaran tidak ditemukan');
          err.statusCode = 404;
          throw err;
        }
        const err: any = new Error(
          `Pembayaran ini sudah diproses atau tidak dapat diverifikasi karena berstatus ${current.status}`
        );
        err.statusCode = 409;
        throw err;
      }

      const payment = await tx.payment.findUnique({
        where: { id: paymentId, tenantId },
        include: {
          customer: true,
          allocations: {
            include: { invoice: true }
          }
        }
      });

      if (!payment) {
        const err: any = new Error('Data pembayaran tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      // Serialize against concurrent cashier payments for the same customer
      await tx.$executeRawUnsafe(
        `SELECT pg_advisory_xact_lock(hashtext($1));`,
        `pay-cust:${tenantId}:${payment.customer?.id || payment.id}`
      );

      if (input.action === 'CONFIRM') {
        const paidInvoiceIds: string[] = [];
        let totalAppliedToInvoices = 0;

        // 1. Validate & update each allocated invoice atomically
        for (const alloc of payment.allocations) {
          const inv = await tx.invoice.findUnique({
            where: { id: alloc.invoiceId }
          });
          if (!inv || inv.status === InvoiceStatus.VOID) {
            const err: any = new Error(
              `Tagihan ${alloc.invoice.invoiceNumber} tidak valid atau sudah dibatalkan (VOID)`
            );
            err.statusCode = 400;
            throw err;
          }
          if (inv.status === InvoiceStatus.PAID || inv.remainingAmount <= 0) {
            const err: any = new Error(
              `Tagihan ${inv.invoiceNumber} sudah berstatus LUNAS! Gunakan tombol Tolak agar tidak terjadi pencatatan pembayaran ganda.`
            );
            err.statusCode = 409;
            throw err;
          }

          const appliedAmount = Math.min(alloc.amount, inv.remainingAmount);
          totalAppliedToInvoices += appliedAmount;

          // Keep allocation amount equal to what was actually applied so overpayment excess
          // is consistently tracked as (payment.amount - sum(allocations.amount)).
          if (appliedAmount !== alloc.amount) {
            await tx.paymentAllocation.update({
              where: { id: alloc.id },
              data: { amount: appliedAmount }
            });
          }

          const newPaidAmount = inv.paidAmount + appliedAmount;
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

          if (newStatus === InvoiceStatus.PAID) {
            paidInvoiceIds.push(inv.id);
          }
        }

        // Credit any excess overpayment to customer balance instead of silently dropping it
        const excessAmount = Math.max(0, Number(payment.amount) - totalAppliedToInvoices);
        if (excessAmount > 0 && payment.customer) {
          await tx.customer.update({
            where: { id: payment.customer.id },
            data: {
              balance: { increment: excessAmount }
            }
          });
        }

        // 2. Mark payment as CONFIRMED — preserve collector/technician note by appending verifier note
        const trimmedInputNote = input.notes?.trim();
        const mergedNotes = trimmedInputNote
          ? payment.notes
            ? `${payment.notes}\n[Verifikasi Kasir]: ${trimmedInputNote}`
            : trimmedInputNote
          : payment.notes;

        const updated = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.CONFIRMED,
            confirmedAt: now,
            confirmedByUserId: cashierUserId,
            notes: mergedNotes
          }
        });

        // 2b. Auto-close sibling duplicate pending reports for invoices just marked PAID
        await this.autoCloseDuplicatePendingPayments(
          tx,
          tenantId,
          paidInvoiceIds,
          payment.receiptNumber,
          cashierUserId,
          now,
          payment.id
        );

        // 3. Reactivate customer if isolated and all overdue unpaid invoices are cleared
        if (payment.customer && payment.customer.status === CustomerStatus.ISOLATED) {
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
                action: AuditAction.REACTIVATE,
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
            notes:
              excessAmount > 0
                ? `Kasir memverifikasi pembayaran (kelebihan Rp ${excessAmount.toLocaleString('id-ID')} masuk ke saldo pelanggan)`
                : 'Kasir memverifikasi dan menyetujui bukti pembayaran pelanggan',
            previousState: JSON.stringify({ status: PaymentStatus.PENDING_VERIFICATION }),
            newState: JSON.stringify({
              status: PaymentStatus.CONFIRMED,
              confirmedBy: cashierUserId,
              excessCredited: excessAmount
            })
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId: cashierUserId,
            action: AuditAction.UPDATE,
            entity: 'PAYMENT',
            entityId: payment.id,
            details: JSON.stringify({
              action: 'CONFIRMED',
              receiptNumber: payment.receiptNumber,
              amount: payment.amount,
              excessCredited: excessAmount
            })
          }
        });

        return tx.payment.findUnique({
          where: { id: updated.id },
          include: PAYMENT_RECEIPT_INCLUDE
        });
      } else {
        // REJECT (Bukti palsu / salah nominal / tidak masuk mutasi bank)
        if (!input.rejectionReason || input.rejectionReason.trim().length < 3) {
          throw httpError('Alasan penolakan wajib diisi (minimal 3 karakter)', 400);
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
  async getPaymentById(tenantId: string, id: string, restrictToUserId?: string) {
    const payment = await prisma.payment.findUnique({
      where: { id, tenantId },
      include: PAYMENT_RECEIPT_INCLUDE
    });

    if (!payment) {
      const err: any = new Error('Pembayaran tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    if (restrictToUserId) {
      const isCreator = payment.events.some(
        (ev) => ev.action === AuditAction.CREATE && ev.actorUserId === restrictToUserId
      );
      if (!isCreator) {
        const err: any = new Error('Akses ditolak: Anda hanya dapat melihat setoran yang Anda catat sendiri');
        err.statusCode = 403;
        throw err;
      }
    }

    return payment;
  }

  async getPaymentLogs(
    tenantId: string,
    query: {
      customerId?: string;
      status?: PaymentStatus;
      methodType?: PaymentMethodType;
      regionId?: string;
      confirmedByUserId?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
      restrictToUserId?: string;
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(2000, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    const andConditions: any[] = [];

    if (query.customerId) where.customerId = query.customerId;
    if (query.status) where.status = query.status;
    if (query.methodType) where.methodType = query.methodType;
    if (query.confirmedByUserId) where.confirmedByUserId = query.confirmedByUserId;

    if (query.regionId && query.regionId !== 'ALL') {
      andConditions.push({
        OR: [
          {
            customer: {
              services: {
                some: {
                  odpPort: {
                    odp: {
                      odc: { regionId: query.regionId }
                    }
                  }
                }
              }
            }
          },
          {
            customerId: null,
            regionIdSnap: query.regionId
          }
        ]
      });
    }

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      andConditions.push({
        OR: [
          { receiptNumber: { contains: q, mode: 'insensitive' } },
          { methodName: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } },
          { customerNameSnap: { contains: q, mode: 'insensitive' } },
          { customerNumberSnap: { contains: q, mode: 'insensitive' } },
          { customer: { fullName: { contains: q, mode: 'insensitive' } } },
          { customer: { customerNumber: { contains: q, mode: 'insensitive' } } }
        ]
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    if (query.startDate || query.endDate) {
      where.paidAt = {};
      if (query.startDate) where.paidAt.gte = parseJakartaDateBoundary(query.startDate, false);
      if (query.endDate) where.paidAt.lte = parseJakartaDateBoundary(query.endDate, true);
    }

    if (query.restrictToUserId) {
      where.events = {
        some: {
          action: AuditAction.CREATE,
          actorUserId: query.restrictToUserId
        }
      };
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
                select: {
                  id: true,
                  invoiceNumber: true,
                  billingPeriod: true,
                  totalAmount: true,
                  remainingAmount: true,
                  status: true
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
        },
        orderBy: { paidAt: 'desc' }
      })
    ]);

    const verifierIds = Array.from(
      new Set(
        payments
          .map((p) => p.confirmedByUserId)
          .filter((id): id is string => Boolean(id))
      )
    );
    const verifiers =
      verifierIds.length > 0
        ? await prisma.user.findMany({
            where: { tenantId, id: { in: verifierIds } },
            select: { id: true, fullName: true, email: true, role: true, subRole: true }
          })
        : [];
    const verifierMap = new Map(verifiers.map((u) => [u.id, u]));

    const enriched = payments.map((p) => {
      const liveVerifier = p.confirmedByUserId ? verifierMap.get(p.confirmedByUserId) || null : null;
      return {
        ...p,
        confirmedByUser:
          liveVerifier ||
          (p.confirmedByNameSnap
            ? {
                id: p.confirmedByUserId || 'DELETED_USER',
                fullName: p.confirmedByNameSnap,
                email: '-',
                role: 'STAFF',
                subRole: null,
                isDeleted: true
              }
            : null)
      };
    });

    return {
      data: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    };
  }
}

