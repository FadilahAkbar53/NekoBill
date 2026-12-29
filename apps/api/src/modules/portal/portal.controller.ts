import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import {
  PaymentStatus,
  PaymentMethodType,
  InvoiceStatus,
  AuditAction,
  BillingCycleMode,
  customerPaymentReportSchema
} from '@isp/shared';
import { SuperAdminService } from '../superadmin/superadmin.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { PackageService } from '../package/package.service.js';
import { recordAuditLog } from '../audit/audit.service.js';

const superAdminService = new SuperAdminService();
const notificationService = new NotificationService();
const packageService = new PackageService();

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
                include: {
                  odp: {
                    include: { odc: true }
                  }
                }
              }
            }
          },
          invoices: {
            where: {
              status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
            },
            orderBy: { dueDate: 'asc' },
            include: {
              items: true,
              allocations: {
                include: { payment: true }
              }
            }
          },
          tenant: {
            select: {
              name: true,
              code: true,
              phone: true,
              email: true,
              address: true,
              logoUrl: true,
              invoiceHeader: true,
              invoiceFooter: true
            }
          }
        }
      });

      if (!customer) throw httpError('Pelanggan tidak ditemukan', 404);

      const activeService = customer.services[0] || null;
      const totalOutstanding = customer.invoices.reduce((sum, inv) => sum + inv.remainingAmount, 0);
      const packageQrisMap = await packageService.getQrisMap(tenantId);

      // Fetch real-time billing cycle config (region-specific or ISP default), latest payment & latest invoice
      const [cycleConfigs, lastPayment, latestInvoice] = await Promise.all([
        prisma.billingCycleConfig.findMany({ where: { tenantId } }),
        prisma.payment.findFirst({
          where: {
            tenantId,
            customerId,
            status: PaymentStatus.CONFIRMED,
            isVoided: false
          },
          orderBy: { paidAt: 'desc' },
          select: {
            id: true,
            receiptNumber: true,
            amount: true,
            paidAt: true,
            confirmedAt: true,
            methodName: true,
            allocations: {
              select: {
                invoice: {
                  select: { invoiceNumber: true, billingPeriod: true }
                }
              }
            }
          }
        }),
        prisma.invoice.findFirst({
          where: {
            tenantId,
            customerId,
            status: { not: InvoiceStatus.VOID }
          },
          orderBy: [{ billingPeriod: 'desc' }, { createdAt: 'desc' }],
          select: {
            id: true,
            invoiceNumber: true,
            billingPeriod: true,
            issueDate: true,
            dueDate: true,
            status: true,
            totalAmount: true,
            paidAmount: true,
            remainingAmount: true
          }
        })
      ]);

      const customerRegionId = activeService?.odpPort?.odp?.odc?.regionId || null;
      const effectiveCycle =
        (customerRegionId && cycleConfigs.find((c) => c.regionId === customerRegionId)) ||
        cycleConfigs.find((c) => !c.regionId) || {
          mode: BillingCycleMode.FIXED_DATE,
          issueDay: 1,
          dueDaysOffset: 10,
          gracePeriodDays: 3,
          penaltyAmount: 0,
          minSubscriptionMonths: 6,
          taxPercentage: 0
        };

      const calcCycleDatesForPeriod = (period: string) => {
        const [yStr, mStr] = period.split('-');
        const y = parseInt(yStr, 10);
        const m = parseInt(mStr, 10);
        const maxDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
        let day = effectiveCycle.issueDay || 1;
        if (effectiveCycle.mode === BillingCycleMode.ANNIVERSARY && activeService?.activatedAt) {
          day = new Date(activeService.activatedAt).getUTCDate();
        }
        const clampedDay = Math.max(1, Math.min(day, maxDays));
        const dueDays = effectiveCycle.dueDaysOffset ?? 10;
        const graceDays = effectiveCycle.gracePeriodDays ?? 3;
        const issueDate = new Date(Date.UTC(y, m - 1, clampedDay, 0, 0, 0));
        const dueDate = new Date(Date.UTC(y, m - 1, clampedDay + dueDays, 0, 0, 0));
        // Matches BillingCyclePage & auto-isolation scheduler: grace covers due+1..due+grace, isolation runs on due+grace+1
        const isolationDate = new Date(Date.UTC(y, m - 1, clampedDay + dueDays + graceDays + 1, 0, 0, 0));
        return { issueDate, dueDate, isolationDate, effectiveIssueDay: clampedDay };
      };

      const now = new Date();
      const jakartaYmd = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(now);
      const currentPeriod = jakartaYmd.slice(0, 7);
      const basePeriod =
        latestInvoice && latestInvoice.billingPeriod >= currentPeriod
          ? latestInvoice.billingPeriod
          : null;

      let nextPeriod = currentPeriod;
      if (basePeriod) {
        const [by, bm] = basePeriod.split('-').map((n) => parseInt(n, 10));
        const nextMonthDate = new Date(Date.UTC(by, bm, 1)); // bm is already 1-based next month index
        nextPeriod = `${nextMonthDate.getUTCFullYear()}-${String(nextMonthDate.getUTCMonth() + 1).padStart(2, '0')}`;
      }

      const nextDates = calcCycleDatesForPeriod(nextPeriod);
      const primaryUnpaid = customer.invoices[0] || null;
      const graceDays = effectiveCycle.gracePeriodDays ?? 3;
      const currentIsolationDate = primaryUnpaid
        ? new Date(new Date(primaryUnpaid.dueDate).getTime() + (graceDays + 1) * 24 * 60 * 60 * 1000)
        : null;

      return res.json({
        success: true,
        data: {
          customerNumber: customer.customerNumber,
          fullName: customer.fullName,
          status: customer.status,
          phone: customer.phone,
          installationAddress: customer.installationAddress,
          village: customer.village,
          district: customer.district,
          balance: customer.balance,
          serverTime: now.toISOString(),
          activePackage: activeService
            ? {
                id: activeService.package.id,
                name: activeService.package.name,
                speedMbps: activeService.package.speedMbps,
                monthlyFee: activeService.customMonthlyFee ?? activeService.package.monthlyFee,
                description: activeService.package.description,
                serviceType: activeService.package.serviceType,
                installationFeeDefault: activeService.package.installationFeeDefault,
                qrisImageUrl: packageQrisMap[activeService.package.id] || null,
                odpCode: activeService.odpPort?.odp?.code || null,
                odpName: activeService.odpPort?.odp?.name || null,
                portNumber: activeService.odpPort?.portNumber || null,
                pppoeUsername: activeService.pppoeUsername || null,
                activatedAt: activeService.activatedAt || activeService.createdAt
              }
            : null,
          totalOutstanding,
          unpaidInvoices: customer.invoices,
          latestInvoice,
          lastPayment: lastPayment
            ? {
                receiptNumber: lastPayment.receiptNumber,
                amount: lastPayment.amount,
                paidAt: lastPayment.paidAt,
                confirmedAt: lastPayment.confirmedAt,
                methodName: lastPayment.methodName,
                invoiceNumber: lastPayment.allocations?.[0]?.invoice?.invoiceNumber || null,
                billingPeriod: lastPayment.allocations?.[0]?.invoice?.billingPeriod || null
              }
            : null,
          billingSchedule: {
            mode: effectiveCycle.mode,
            issueDay: nextDates.effectiveIssueDay,
            dueDaysOffset: effectiveCycle.dueDaysOffset ?? 10,
            gracePeriodDays: graceDays,
            penaltyAmount: effectiveCycle.penaltyAmount ?? 0,
            minSubscriptionMonths: effectiveCycle.minSubscriptionMonths ?? 6,
            taxPercentage: effectiveCycle.taxPercentage ?? 0,
            currentIsolationDate,
            nextPeriod,
            nextIssueDate: nextDates.issueDate,
            nextDueDate: nextDates.dueDate,
            nextIsolationDate: nextDates.isolationDate
          },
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
      const customerId = req.customer!.customerId;
      const svc = await prisma.customerService.findFirst({
        where: { tenantId, customerId },
        orderBy: { createdAt: 'desc' },
        select: {
          odpPort: {
            select: {
              odp: { select: { odc: { select: { regionId: true } } } }
            }
          }
        }
      });
      const regionId = svc?.odpPort?.odp?.odc?.regionId || undefined;
      const packages = await packageService.getPackages(tenantId, true, regionId);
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
        where: { tenantId, isActive: true, type: { not: PaymentMethodType.CASH } },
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
        include: {
          items: true,
          allocations: {
            include: { payment: true }
          }
        },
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

      const payment = await prisma.$transaction(async (tx) => {
        // Advisory lock prevents concurrent duplicate PENDING_VERIFICATION submissions for the same invoice
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtext($1));`,
          `rpt-pay:${tenantId}:${validated.invoiceId}`
        );

        // Verify invoice inside transaction
        const invoice = await tx.invoice.findUnique({
          where: { id: validated.invoiceId, customerId, tenantId }
        });
        if (!invoice) {
          const err: any = new Error('Invoice tidak ditemukan atau bukan milik Anda');
          err.statusCode = 404;
          throw err;
        }
        if (invoice.status === InvoiceStatus.VOID) {
          const err: any = new Error('Tagihan ini sudah dibatalkan (VOID)');
          err.statusCode = 400;
          throw err;
        }
        if (invoice.status === InvoiceStatus.PAID || invoice.remainingAmount <= 0) {
          const err: any = new Error('Tagihan ini sudah berstatus lunas');
          err.statusCode = 400;
          throw err;
        }

        // Prevent duplicate PENDING_VERIFICATION payment reports for the same invoice
        const existingPending = await tx.paymentAllocation.findFirst({
          where: {
            invoiceId: invoice.id,
            payment: {
              tenantId,
              status: PaymentStatus.PENDING_VERIFICATION
            }
          },
          include: {
            payment: {
              select: { id: true, receiptNumber: true }
            }
          }
        });

        if (existingPending) {
          const err: any = new Error(
            `Laporan pembayaran untuk tagihan ini sudah dikirim (${existingPending.payment.receiptNumber}) dan sedang menunggu verifikasi kasir.`
          );
          err.statusCode = 409;
          throw err;
        }

        // Verify payment method is active and allowed for remote self-reporting (no CASH)
        const method = await tx.paymentMethod.findUnique({
          where: { id: validated.paymentMethodId, tenantId }
        });
        if (!method || !method.isActive) {
          const err: any = new Error('Metode pembayaran tidak valid atau sedang dinonaktifkan');
          err.statusCode = 400;
          throw err;
        }
        if (method.type === PaymentMethodType.CASH) {
          const err: any = new Error(
            'Pembayaran tunai tidak dapat dilaporkan mandiri melalui portal. Silakan bayar langsung di loket kasir atau titipkan kepada teknisi.'
          );
          err.statusCode = 400;
          throw err;
        }

        const now = new Date();
        const jakartaYm = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Jakarta',
          year: 'numeric',
          month: '2-digit'
        }).format(now);
        const cleanPeriod = jakartaYm.replace('-', '');
        const prefix = `RCT-${cleanPeriod}-`;
        const latestPayment = await tx.payment.findFirst({
          where: { tenantId, receiptNumber: { startsWith: prefix } },
          orderBy: { receiptNumber: 'desc' },
          select: { receiptNumber: true }
        });
        const lastSeq = latestPayment
          ? parseInt(latestPayment.receiptNumber.replace(prefix, ''), 10) || 0
          : 0;
        const receiptNumber = `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;

        const custSnap = await tx.customer.findUnique({
          where: { id: customerId, tenantId },
          include: {
            services: {
              orderBy: { createdAt: 'desc' },
              include: {
                odpPort: {
                  include: {
                    odp: {
                      include: { odc: { include: { region: { select: { id: true, name: true } } } } }
                    }
                  }
                }
              }
            }
          }
        });
        const regionSvc =
          custSnap?.services?.find((s) => s.odpPort?.odp?.odc?.region) || custSnap?.services?.[0];
        const regionObj = regionSvc?.odpPort?.odp?.odc?.region || null;

        const p = await tx.payment.create({
          data: {
            tenantId,
            customerId,
            paymentMethodId: method.id,
            receiptNumber,
            amount: validated.amount,
            methodType: method.type,
            methodName: method.name,
            accountNumber: method.accountNumber,
            accountHolder: method.accountHolder,
            customerNumberSnap: custSnap?.customerNumber || null,
            customerNameSnap: custSnap?.fullName || null,
            regionIdSnap: regionObj?.id || null,
            regionNameSnap: regionObj?.name || null,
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

      void recordAuditLog({
        tenantId,
        userId: null,
        action: AuditAction.CREATE,
        entity: 'PAYMENT',
        entityId: payment.id,
        details: {
          role: 'CUSTOMER',
          actorType: 'CUSTOMER',
          customerNumber: payment.customerNumberSnap,
          customerName: payment.customerNameSnap,
          receiptNumber: payment.receiptNumber,
          amount: payment.amount,
          methodName: payment.methodName,
          summary: `Pelanggan melaporkan pembayaran ${payment.receiptNumber} sebesar Rp ${payment.amount.toLocaleString('id-ID')}`
        },
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null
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

  async getAnnouncements(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const tenantId = req.customer!.tenantId;
      const data = await superAdminService.getCustomerPortalBroadcasts(tenantId, customerId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markAnnouncementRead(req: Request, res: Response, next: NextFunction) {
    try {
      const customerId = req.customer!.customerId;
      const broadcastId = String(req.params.id);
      const data = await superAdminService.markCustomerPortalBroadcastRead(
        customerId,
        broadcastId,
        req.customer!.tenantId
      );
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  // --- Customer Portal Inbox ---

  async getInbox(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.getCustomerInbox(
        req.customer!.tenantId,
        req.customer!.customerId
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markInboxRead(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.body?.id || req.params.id || '');
      const data = await notificationService.markCustomerInboxRead(
        req.customer!.customerId,
        id,
        req.customer!.tenantId
      );
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }

  async markAllInboxRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.markAllCustomerInboxRead(
        req.customer!.tenantId,
        req.customer!.customerId
      );
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }
}

