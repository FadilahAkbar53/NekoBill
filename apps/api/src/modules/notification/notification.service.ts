import { prisma } from '../../lib/prisma.js';
import { CustomerStatus, InvoiceStatus, PaymentStatus } from '@isp/shared';
import { SuperAdminService } from '../superadmin/superadmin.service.js';

const superAdminService = new SuperAdminService();

export interface AppNotificationItem {
  id: string;
  category: 'PAYMENT' | 'OPERATIONAL' | 'ANNOUNCEMENT' | 'SAAS_PAYMENT' | 'PARTNER_TICKET' | 'INVOICE' | 'TICKET';
  type: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  link?: string;
  actionRequired?: boolean;
  meta?: Record<string, any>;
}

export class NotificationService {
  private hasEnsuredTable = false;

  async ensureTable() {
    if (this.hasEnsuredTable) return;
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS notification_reads (
          user_key VARCHAR(128) NOT NULL,
          notification_id VARCHAR(191) NOT NULL,
          read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_key, notification_id)
        );
      `);
      this.hasEnsuredTable = true;
    } catch (err) {
      console.error('[NotificationService] ensureTable error:', err);
    }
  }

  private async getReadIds(userKey: string): Promise<Set<string>> {
    await this.ensureTable();
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT notification_id FROM notification_reads WHERE user_key = $1`,
        userKey
      );
      return new Set(rows.map((r) => String(r.notification_id)));
    } catch (err) {
      console.error('[NotificationService] getReadIds error:', err);
      return new Set();
    }
  }

  async markRead(userKey: string, notificationId: string) {
    await this.ensureTable();
    if (!notificationId) return { success: false };
    await prisma.$executeRawUnsafe(
      `INSERT INTO notification_reads (user_key, notification_id, read_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (user_key, notification_id) DO NOTHING`,
      userKey,
      notificationId.slice(0, 191)
    );
    return { success: true, notificationId };
  }

  async markManyRead(userKey: string, notificationIds: string[]) {
    await this.ensureTable();
    for (const id of notificationIds) {
      if (!id) continue;
      await prisma.$executeRawUnsafe(
        `INSERT INTO notification_reads (user_key, notification_id, read_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (user_key, notification_id) DO NOTHING`,
        userKey,
        id.slice(0, 191)
      );
    }
    return { success: true, count: notificationIds.length };
  }

  private async safeRawQuery(sql: string, ...params: any[]): Promise<any[]> {
    try {
      return await prisma.$queryRawUnsafe(sql, ...params);
    } catch (err) {
      console.error('[NotificationService] safeRawQuery error:', err);
      return [];
    }
  }

  // =========================================================================
  // 1. TENANT STAFF / OWNER NOTIFICATIONS
  //    Covers: Customer Payment Proofs, SaaS Invoice Status, Customer Tickets,
  //    Overdue Invoices Summary, Auto-Generate Billing Runs, Platform Ticket Replies,
  //    and Platform Broadcasts. (Explicitly excludes new manual customer registrations)
  // =========================================================================
  async getTenantNotifications(params: {
    tenantId: string;
    userId: string;
    role: string;
    subRole?: string | null;
  }) {
    const { tenantId, userId, role, subRole } = params;
    const userKey = `STAFF:${userId}`;
    const isOwner = role === 'OWNER' || role === 'SUPER_ADMIN';
    const isBilling = isOwner || subRole === 'BILLING_ADMIN';
    const since14Days = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const now = new Date();

    const readSet = await this.getReadIds(userKey);
    const items: AppNotificationItem[] = [];

    // 1) Customer payments: pending verification proofs + recent confirmed customer payments (Owner & Billing Admin)
    if (isBilling) {
      const pendingPayments = await prisma.payment.findMany({
        where: { tenantId, status: PaymentStatus.PENDING_VERIFICATION, isVoided: false },
        include: {
          customer: { select: { fullName: true, customerNumber: true } },
          allocations: { include: { invoice: { select: { invoiceNumber: true } } } }
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      });

      for (const p of pendingPayments) {
        const invNum = p.allocations?.[0]?.invoice?.invoiceNumber || '-';
        const id = `PAY_PENDING:${p.id}`;
        items.push({
          id,
          category: 'PAYMENT',
          type: 'CUSTOMER_PAYMENT_PROOF',
          title: `Bukti Bayar Pelanggan — ${p.customer?.fullName || 'Pelanggan'}`,
          message: `${p.receiptNumber} · Rp ${Math.round(p.amount).toLocaleString('id-ID')} via ${p.methodName} (${invNum}). Menunggu verifikasi kasir.`,
          createdAt: p.createdAt.toISOString(),
          isRead: readSet.has(id),
          priority: 'HIGH',
          actionRequired: true,
          link: '/payments',
          meta: { paymentId: p.id, receiptNumber: p.receiptNumber }
        });
      }

      const confirmedPayments = await prisma.payment.findMany({
        where: {
          tenantId,
          status: PaymentStatus.CONFIRMED,
          isVoided: false,
          paidAt: { gte: since14Days }
        },
        include: {
          customer: { select: { fullName: true, customerNumber: true } },
          allocations: { include: { invoice: { select: { invoiceNumber: true } } } }
        },
        orderBy: { paidAt: 'desc' },
        take: 15
      });

      for (const p of confirmedPayments) {
        const invNum = p.allocations?.[0]?.invoice?.invoiceNumber || '-';
        const id = `PAY_CONF:${p.id}`;
        items.push({
          id,
          category: 'PAYMENT',
          type: 'CUSTOMER_PAYMENT_RECEIVED',
          title: `Pembayaran Pelanggan Diterima — ${p.customer?.fullName || 'Pelanggan'}`,
          message: `${p.receiptNumber} · Rp ${Math.round(p.amount).toLocaleString('id-ID')} via ${p.methodName} (${invNum}). Status: Lunas.`,
          createdAt: (p.confirmedAt || p.paidAt || p.createdAt).toISOString(),
          isRead: readSet.has(id),
          priority: 'NORMAL',
          link: '/payments',
          meta: { paymentId: p.id, receiptNumber: p.receiptNumber }
        });
      }

      // 2) Overdue unpaid customer invoices summary
      const overdueInvoices = await prisma.invoice.findMany({
        where: {
          tenantId,
          status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] },
          remainingAmount: { gt: 0 },
          dueDate: { lt: now }
        },
        select: { id: true, remainingAmount: true, dueDate: true },
        orderBy: { dueDate: 'desc' }
      });

      if (overdueInvoices.length > 0) {
        const totalOverdue = overdueInvoices.reduce((acc, i) => acc + (i.remainingAmount || 0), 0);
        const latestDue = overdueInvoices[0].dueDate;
        const todayKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Jakarta',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(now);
        const id = `CUST_OVERDUE_SUM:${todayKey}:${overdueInvoices.length}`;
        items.push({
          id,
          category: 'OPERATIONAL',
          type: 'CUSTOMER_OVERDUE',
          title: `${overdueInvoices.length} Tagihan Pelanggan Lewat Jatuh Tempo`,
          message: `Total piutang jatuh tempo sebesar Rp ${Math.round(totalOverdue).toLocaleString('id-ID')}. Segera lakukan penagihan atau isolir sesuai ketentuan.`,
          createdAt: latestDue.toISOString(),
          isRead: readSet.has(id),
          priority: 'HIGH',
          actionRequired: true,
          link: '/billing',
          meta: { count: overdueInvoices.length, totalOverdue }
        });
      }

      // 3) Auto-generate billing execution logs (last 14 days)
      const autoRuns = await prisma.auditLog.findMany({
        where: {
          tenantId,
          entity: 'BILLING_AUTO_RUN',
          createdAt: { gte: since14Days }
        },
        orderBy: { createdAt: 'desc' },
        take: 3
      });

      for (const run of autoRuns) {
        let details: any = {};
        try {
          details = run.details ? JSON.parse(run.details) : {};
        } catch {
          details = {};
        }
        const id = `AUTO_BILL:${run.id}`;
        const genCount = Number(details.generatedCount || 0);
        items.push({
          id,
          category: 'OPERATIONAL',
          type: 'AUTO_BILLING_RUN',
          title: `Auto-Generate Tagihan Periode ${run.entityId || ''}`,
          message: `${genCount} invoice baru diterbitkan otomatis (${details.totalEligible || 0} pelanggan aktif diproses).`,
          createdAt: run.createdAt.toISOString(),
          isRead: readSet.has(id),
          priority: 'NORMAL',
          link: '/billing',
          meta: { billingPeriod: run.entityId }
        });
      }

      // 3b) New customer registrations submitted by TECHNICIAN (notify Owner & Kasir)
      const techRegLogs = await prisma.auditLog.findMany({
        where: {
          tenantId,
          action: 'CREATE',
          entity: 'CUSTOMER',
          createdAt: { gte: since14Days }
        },
        orderBy: { createdAt: 'desc' },
        take: 30
      });

      const techRegs = techRegLogs
        .map((log) => {
          let details: any = {};
          try {
            details = log.details ? JSON.parse(log.details) : {};
          } catch {
            details = {};
          }
          return { log, details };
        })
        .filter(({ details }) => details.createdBySubRole === 'TECHNICIAN');

      if (techRegs.length > 0) {
        const custIds = techRegs
          .map(({ log }) => log.entityId)
          .filter((id): id is string => typeof id === 'string' && id.length > 0);
        const custStatuses =
          custIds.length > 0
            ? await prisma.customer.findMany({
                where: { tenantId, id: { in: custIds } },
                select: { id: true, status: true }
              })
            : [];
        const statusMap = new Map(custStatuses.map((c) => [c.id, c.status]));

        for (const { log, details } of techRegs) {
          const currentStatus = (log.entityId ? statusMap.get(log.entityId) : undefined) || details.initialStatus;
          const stillWaiting = currentStatus === CustomerStatus.WAITING_CONFIRMATION;
          const id = `TECH_CUST_REG:${log.id}`;
          const techName = details.createdByName || 'Teknisi';
          items.push({
            id,
            category: 'OPERATIONAL',
            type: 'NEW_CUSTOMER_BY_TECH',
            title: `Pendaftar Baru (Teknisi) — ${details.fullName || 'Pelanggan'}`,
            message: `${details.customerNumber || '-'} · ${details.packageName || '-'} · Diinput oleh ${techName}.${stillWaiting ? ' Menunggu konfirmasi.' : ` Status: ${currentStatus}.`}`,
            createdAt: log.createdAt.toISOString(),
            isRead: readSet.has(id),
            priority: stillWaiting ? 'HIGH' : 'NORMAL',
            actionRequired: stillWaiting,
            link: '/customers',
            meta: { customerId: log.entityId, createdByName: techName }
          });
        }
      }
    }

    // 4) SaaS Platform Billing Notifications (Owner only)
    if (isOwner) {
      const saasInvoices = await this.safeRawQuery(
        `SELECT id, invoice_number, period, amount, due_date, status, updated_at, paid_at
         FROM saas_invoices
         WHERE tenant_id = $1
         ORDER BY updated_at DESC
         LIMIT 10`,
        tenantId
      );

      for (const inv of saasInvoices) {
        const status = String(inv.status || '');
        if (status === 'UNPAID' || status === 'OVERDUE') {
          const id = `SAAS_INV:${inv.id}:${status}`;
          items.push({
            id,
            category: 'PAYMENT',
            type: status === 'OVERDUE' ? 'SAAS_INVOICE_OVERDUE' : 'SAAS_INVOICE_DUE',
            title:
              status === 'OVERDUE'
                ? `Tagihan SaaS Jatuh Tempo — ${inv.invoice_number}`
                : `Tagihan Layanan SaaS Terbit — ${inv.invoice_number}`,
            message: `Periode ${inv.period} · Rp ${Math.round(Number(inv.amount || 0)).toLocaleString('id-ID')}. Segera lakukan pembayaran & unggah bukti.`,
            createdAt: new Date(inv.updated_at || inv.due_date).toISOString(),
            isRead: readSet.has(id),
            priority: status === 'OVERDUE' ? 'URGENT' : 'HIGH',
            actionRequired: true,
            link: '/settings/profile',
            meta: { saasInvoiceId: inv.id }
          });
        } else if (status === 'PENDING_CONFIRMATION') {
          const ts = inv.updated_at ? new Date(inv.updated_at).getTime() : 0;
          const id = `SAAS_INV:${inv.id}:PENDING:${ts}`;
          items.push({
            id,
            category: 'PAYMENT',
            type: 'SAAS_PAYMENT_PROOF',
            title: `Bukti Bayar SaaS Diverifikasi — ${inv.invoice_number}`,
            message: `Periode ${inv.period} · Rp ${Math.round(Number(inv.amount || 0)).toLocaleString('id-ID')}. Sedang ditinjau oleh SuperAdmin Platform.`,
            createdAt: new Date(inv.updated_at || inv.due_date).toISOString(),
            isRead: readSet.has(id),
            priority: 'NORMAL',
            link: '/settings/profile',
            meta: { saasInvoiceId: inv.id }
          });
        } else if (status === 'PAID' && inv.paid_at && new Date(inv.paid_at) >= since14Days) {
          const id = `SAAS_PAID:${inv.id}`;
          items.push({
            id,
            category: 'PAYMENT',
            type: 'SAAS_PAYMENT_CONFIRMED',
            title: `Pembayaran SaaS Lunas — ${inv.invoice_number}`,
            message: `Bukti pembayaran periode ${inv.period} (Rp ${Math.round(Number(inv.amount || 0)).toLocaleString('id-ID')}) telah dikonfirmasi SuperAdmin.`,
            createdAt: new Date(inv.paid_at).toISOString(),
            isRead: readSet.has(id),
            priority: 'NORMAL',
            link: '/settings/profile',
            meta: { saasInvoiceId: inv.id }
          });
        }
      }

      // Platform ticket replies from SuperAdmin (last 14 days)
      const ptReplies = await this.safeRawQuery(
        `SELECT m.id as msg_id, m.message, m.created_at, t.id as ticket_id, t.ticket_number, t.title
         FROM platform_ticket_messages m
         JOIN platform_tickets t ON t.id = m.ticket_id
         WHERE t.tenant_id = $1
           AND m.sender_type = 'SUPER_ADMIN'
           AND m.created_at >= $2
         ORDER BY m.created_at DESC
         LIMIT 5`,
        tenantId,
        since14Days
      );

      for (const r of ptReplies) {
        const id = `PTKT_REPLY:${r.msg_id}`;
        items.push({
          id,
          category: 'OPERATIONAL',
          type: 'PLATFORM_TICKET_REPLY',
          title: `Balasan SuperAdmin — ${r.ticket_number}`,
          message: `"${String(r.message || '').slice(0, 90)}" (${r.title})`,
          createdAt: new Date(r.created_at).toISOString(),
          isRead: readSet.has(id),
          priority: 'HIGH',
          link: '/platform-tickets',
          meta: { ticketId: r.ticket_id }
        });
      }
    }

    // 5) Customer support tickets (OPEN or recent customer message in last 14 days)
    const openCustomerTickets = await this.safeRawQuery(
      `SELECT st.id, st.ticket_number, st.title, st.priority, st.status, st.updated_at, c."fullName" as customer_name
       FROM support_tickets st
       JOIN customers c ON c.id = st.customer_id
       WHERE st.tenant_id = $1
         AND (st.status = 'OPEN' OR (st.status IN ('IN_PROGRESS', 'WAITING_RESPONSE') AND st.updated_at >= $2))
       ORDER BY st.updated_at DESC
       LIMIT 10`,
      tenantId,
      since14Days
    );

    for (const t of openCustomerTickets) {
      const ts = t.updated_at ? new Date(t.updated_at).getTime() : 0;
      const id = `CUST_TKT:${t.id}:${t.status}:${ts}`;
      items.push({
        id,
        category: 'OPERATIONAL',
        type: 'CUSTOMER_TICKET',
        title:
          t.status === 'OPEN'
            ? `Tiket Baru ${t.ticket_number} — ${t.customer_name}`
            : `Update Tiket ${t.ticket_number} (${t.status})`,
        message: `${t.title} · Prioritas ${t.priority}`,
        createdAt: new Date(t.updated_at).toISOString(),
        isRead: readSet.has(id),
        priority: t.priority === 'CRITICAL' ? 'URGENT' : t.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
        actionRequired: t.status === 'OPEN',
        link: '/tickets',
        meta: { ticketId: t.id }
      });
    }

    // 6) Platform Broadcasts (merged cleanly into notifications)
    const broadcastData = await superAdminService.getTenantPlatformBroadcasts(tenantId, userId);
    for (const b of broadcastData.announcements || []) {
      items.push({
        id: `ANNOUNCE:${b.id}`,
        category: 'ANNOUNCEMENT',
        type: 'PLATFORM_ANNOUNCEMENT',
        title: b.title,
        message: b.content,
        createdAt: new Date(b.createdAt).toISOString(),
        isRead: Boolean(b.isRead),
        priority: b.priority === 'URGENT' ? 'URGENT' : b.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
        link: '/broadcasts',
        meta: { broadcastId: b.id, announcement: b }
      });
    }

    // Sort newest first, prioritizing unread action-required items cleanly
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const unreadCount = items.filter((i) => !i.isRead).length;
    return {
      items,
      unreadCount,
      counts: {
        ALL: unreadCount,
        PAYMENT: items.filter((i) => i.category === 'PAYMENT' && !i.isRead).length,
        OPERATIONAL: items.filter((i) => i.category === 'OPERATIONAL' && !i.isRead).length,
        ANNOUNCEMENT: items.filter((i) => i.category === 'ANNOUNCEMENT' && !i.isRead).length
      },
      bannerAnnouncement: broadcastData.bannerAnnouncement || null
    };
  }

  async markTenantNotificationRead(tenantId: string, userId: string, id: string) {
    if (id.startsWith('ANNOUNCE:')) {
      const broadcastId = id.replace('ANNOUNCE:', '');
      return superAdminService.markPlatformBroadcastAsRead(tenantId, broadcastId, userId);
    }
    return this.markRead(`STAFF:${userId}`, id);
  }

  async markAllTenantNotificationsRead(params: {
    tenantId: string;
    userId: string;
    role: string;
    subRole?: string | null;
  }) {
    const data = await this.getTenantNotifications(params);
    const nonBroadcastIds = data.items
      .filter((i) => !i.id.startsWith('ANNOUNCE:'))
      .map((i) => i.id);
    await this.markManyRead(`STAFF:${params.userId}`, nonBroadcastIds);
    await superAdminService.markAllPlatformBroadcastsAsRead(params.tenantId, params.userId);
    return { success: true };
  }

  // =========================================================================
  // 2. SUPERADMIN PLATFORM NOTIFICATIONS
  //    Covers: Owner SaaS Payment Proofs (PENDING_CONFIRMATION),
  //    Overdue SaaS Invoices, New ISP Registrations, Platform Tickets,
  //    and Tenants Approaching Quota (>= 80%).
  // =========================================================================
  async getSuperAdminNotifications(userId: string) {
    const userKey = `SUPERADMIN:${userId}`;
    const since14Days = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const readSet = await this.getReadIds(userKey);
    const items: AppNotificationItem[] = [];

    // 1) SaaS Payment Proofs awaiting SuperAdmin confirmation
    const pendingProofs = await this.safeRawQuery(`
      SELECT si.id, si.invoice_number, si.amount, si.period, si.updated_at,
             t.name as tenant_name, t.code as tenant_code,
             spm.name as method_name
      FROM saas_invoices si
      JOIN tenants t ON t.id = si.tenant_id
      LEFT JOIN saas_payment_methods spm ON spm.id = si.payment_method_id
      WHERE si.status = 'PENDING_CONFIRMATION'
      ORDER BY si.updated_at DESC
      LIMIT 25
    `);

    for (const inv of pendingProofs) {
      const id = `SAAS_PROOF:${inv.id}`;
      items.push({
        id,
        category: 'SAAS_PAYMENT',
        type: 'SAAS_PAYMENT_PROOF',
        title: `Bukti Bayar SaaS Masuk — ${inv.tenant_name}`,
        message: `${inv.invoice_number} (${inv.period}) · Rp ${Math.round(Number(inv.amount || 0)).toLocaleString('id-ID')} via ${inv.method_name || 'Transfer'}. Menunggu konfirmasi.`,
        createdAt: new Date(inv.updated_at).toISOString(),
        isRead: readSet.has(id),
        priority: 'URGENT',
        actionRequired: true,
        link: '/superadmin?tab=invoices',
        meta: { saasInvoiceId: inv.id, tenantCode: inv.tenant_code }
      });
    }

    // 2) Overdue SaaS Invoices
    const overdueSaas = await this.safeRawQuery(`
      SELECT si.id, si.invoice_number, si.amount, si.period, si.due_date,
             t.name as tenant_name, t.code as tenant_code
      FROM saas_invoices si
      JOIN tenants t ON t.id = si.tenant_id
      WHERE si.status = 'OVERDUE'
      ORDER BY si.due_date DESC
      LIMIT 15
    `);

    for (const inv of overdueSaas) {
      const id = `SAAS_OVERDUE:${inv.id}`;
      items.push({
        id,
        category: 'SAAS_PAYMENT',
        type: 'SAAS_OVERDUE',
        title: `Faktur SaaS Overdue — ${inv.tenant_name}`,
        message: `${inv.invoice_number} (${inv.period}) sebesar Rp ${Math.round(Number(inv.amount || 0)).toLocaleString('id-ID')} melewati jatuh tempo.`,
        createdAt: new Date(inv.due_date).toISOString(),
        isRead: readSet.has(id),
        priority: 'HIGH',
        link: '/superadmin?tab=invoices',
        meta: { saasInvoiceId: inv.id }
      });
    }

    // 3) New ISP Partner Registrations (PENDING_CONFIRMATION / recent TRIAL)
    const newTenants = await prisma.tenant.findMany({
      where: {
        OR: [
          { status: 'PENDING_CONFIRMATION' },
          { status: 'TRIAL', createdAt: { gte: since14Days } }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 15
    });

    for (const t of newTenants) {
      const id = `NEW_TENANT:${t.id}:${t.status}`;
      items.push({
        id,
        category: 'PARTNER_TICKET',
        type: 'NEW_ISP_TENANT',
        title:
          t.status === 'PENDING_CONFIRMATION'
            ? `Pendaftaran ISP Menunggu Aktivasi — ${t.name}`
            : `Mitra ISP Baru (Trial) — ${t.name}`,
        message: `Kode: ${t.code} · Paket ${t.planTier} · Kontak: ${t.phone}`,
        createdAt: t.createdAt.toISOString(),
        isRead: readSet.has(id),
        priority: t.status === 'PENDING_CONFIRMATION' ? 'HIGH' : 'NORMAL',
        actionRequired: t.status === 'PENDING_CONFIRMATION',
        link: '/superadmin?tab=tenants',
        meta: { tenantId: t.id }
      });
    }

    // 4) Platform Support Tickets (OPEN or recent ISP replies)
    const platformTickets = await this.safeRawQuery(
      `SELECT pt.id, pt.ticket_number, pt.title, pt.priority, pt.status, pt.updated_at,
              t.name as tenant_name, t.code as tenant_code
       FROM platform_tickets pt
       JOIN tenants t ON t.id = pt.tenant_id
       WHERE pt.status = 'OPEN'
          OR (pt.status IN ('IN_PROGRESS', 'WAITING_RESPONSE') AND pt.updated_at >= $1)
       ORDER BY pt.updated_at DESC
       LIMIT 15`,
      since14Days
    );

    for (const pt of platformTickets) {
      const id = `SA_PTKT:${pt.id}:${pt.status}`;
      items.push({
        id,
        category: 'PARTNER_TICKET',
        type: 'PLATFORM_TICKET',
        title:
          pt.status === 'OPEN'
            ? `Tiket Platform Baru ${pt.ticket_number} — ${pt.tenant_name}`
            : `Tiket Platform ${pt.ticket_number} (${pt.status})`,
        message: `${pt.title} · Prioritas ${pt.priority}`,
        createdAt: new Date(pt.updated_at).toISOString(),
        isRead: readSet.has(id),
        priority: pt.priority === 'CRITICAL' ? 'URGENT' : pt.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
        actionRequired: pt.status === 'OPEN',
        link: '/superadmin?tab=tickets',
        meta: { ticketId: pt.id }
      });
    }

    // 5) Tenants approaching customer quota (>= 80%)
    const activeTenants = await prisma.tenant.findMany({
      where: { status: { in: ['ACTIVE', 'TRIAL'] }, maxCustomers: { gt: 0 } },
      select: {
        id: true,
        name: true,
        code: true,
        planTier: true,
        maxCustomers: true,
        updatedAt: true,
        _count: { select: { customers: true } }
      }
    });

    for (const t of activeTenants) {
      const pct = Math.round((t._count.customers / Math.max(1, t.maxCustomers)) * 100);
      if (pct >= 80) {
        const id = `QUOTA_WARN:${t.id}:${pct >= 100 ? '100' : '80'}`;
        items.push({
          id,
          category: 'PARTNER_TICKET',
          type: 'TENANT_QUOTA_WARNING',
          title: `Kuota Pelanggan ${pct}% — ${t.name}`,
          message: `${t._count.customers}/${t.maxCustomers} pelanggan terpakai (Paket ${t.planTier}). Potensi upgrade paket.`,
          createdAt: t.updatedAt.toISOString(),
          isRead: readSet.has(id),
          priority: pct >= 100 ? 'HIGH' : 'NORMAL',
          link: '/superadmin?tab=tenants',
          meta: { tenantId: t.id, usagePercent: pct }
        });
      }
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const saUnreadCount = items.filter((i) => !i.isRead).length;
    return {
      items,
      unreadCount: saUnreadCount,
      counts: {
        ALL: saUnreadCount,
        SAAS_PAYMENT: items.filter((i) => i.category === 'SAAS_PAYMENT' && !i.isRead).length,
        PARTNER_TICKET: items.filter((i) => i.category === 'PARTNER_TICKET' && !i.isRead).length
      }
    };
  }

  async markSuperAdminNotificationRead(userId: string, id: string) {
    return this.markRead(`SUPERADMIN:${userId}`, id);
  }

  async markAllSuperAdminNotificationsRead(userId: string) {
    const data = await this.getSuperAdminNotifications(userId);
    await this.markManyRead(
      `SUPERADMIN:${userId}`,
      data.items.map((i) => i.id)
    );
    return { success: true };
  }

  // =========================================================================
  // 3. CUSTOMER PORTAL INBOX
  //    Covers: Payment Confirmation / Rejection, Active Invoices & Due Alerts,
  //    Staff Replies on Trouble Tickets, and ISP Announcements.
  // =========================================================================
  async getCustomerInbox(tenantId: string, customerId: string) {
    const userKey = `CUSTOMER:${customerId}`;
    const since30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const readSet = await this.getReadIds(userKey);
    const items: AppNotificationItem[] = [];

    // 1) Recent Payments (Confirmed / Rejected / Pending Review)
    const payments = await prisma.payment.findMany({
      where: {
        tenantId,
        customerId,
        isVoided: false,
        OR: [
          { updatedAt: { gte: since30Days } },
          { confirmedAt: { gte: since30Days } }
        ]
      },
      include: {
        allocations: {
          include: {
            invoice: { select: { invoiceNumber: true, billingPeriod: true, remainingAmount: true, status: true } }
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      take: 15
    });

    for (const p of payments) {
      const invNumber = p.allocations?.[0]?.invoice?.invoiceNumber || '';
      const totalRem = (p.allocations || []).reduce(
        (s: number, a: any) => s + Number(a.invoice?.remainingAmount || 0),
        0
      );
      const isPartial = (p.allocations || []).some(
        (a: any) => a.invoice?.status === InvoiceStatus.PARTIALLY_PAID || Number(a.invoice?.remainingAmount || 0) > 0
      );

      if (p.status === PaymentStatus.CONFIRMED) {
        const id = `CPAY_CONF:${p.id}`;
        items.push({
          id,
          category: 'PAYMENT',
          type: 'PAYMENT_CONFIRMED',
          title: isPartial
            ? `Pembayaran Sebagian Diterima — ${p.receiptNumber}`
            : `Pembayaran Lunas Dikonfirmasi — ${p.receiptNumber}`,
          message: isPartial
            ? `Pembayaran sebesar Rp ${Math.round(p.amount).toLocaleString('id-ID')} melalui ${p.methodName}${invNumber ? ` (${invNumber})` : ''} telah diterima. Sisa tagihan Anda sebesar Rp ${Math.round(totalRem).toLocaleString('id-ID')}. Mohon selesaikan sebelum jatuh tempo.`
            : `Pembayaran sebesar Rp ${Math.round(p.amount).toLocaleString('id-ID')} melalui ${p.methodName}${invNumber ? ` (${invNumber})` : ''} telah kami terima dengan status Lunas. Terima kasih, layanan internet Anda aktif.`,
          createdAt: (p.confirmedAt || p.updatedAt).toISOString(),
          isRead: readSet.has(id),
          priority: 'NORMAL',
          meta: { targetNav: 'history', historySubTab: 'payments', paymentId: p.id }
        });
      } else if (p.status === PaymentStatus.REJECTED) {
        const id = `CPAY_REJ:${p.id}`;
        items.push({
          id,
          category: 'PAYMENT',
          type: 'PAYMENT_REJECTED',
          title: `Laporan Pembayaran Ditolak — ${p.receiptNumber}`,
          message: `Alasan: "${p.rejectionReason || 'Bukti transfer tidak sesuai mutasi rekening.'}". Silakan periksa kembali bukti transfer dan lakukan konfirmasi ulang melalui menu Bayar & Konfirmasi Pembayaran.`,
          createdAt: (p.confirmedAt || p.updatedAt).toISOString(),
          isRead: readSet.has(id),
          priority: 'URGENT',
          meta: { targetNav: 'history', historySubTab: 'payments', paymentId: p.id }
        });
      } else if (p.status === PaymentStatus.PENDING_VERIFICATION) {
        const id = `CPAY_PEND:${p.id}`;
        items.push({
          id,
          category: 'PAYMENT',
          type: 'PAYMENT_PENDING',
          title: `Laporan Pembayaran Menunggu Verifikasi — ${p.receiptNumber}`,
          message: `Laporan pembayaran sebesar Rp ${Math.round(p.amount).toLocaleString('id-ID')} telah kami terima dan sedang menunggu verifikasi kasir.`,
          createdAt: p.createdAt.toISOString(),
          isRead: readSet.has(id),
          priority: 'NORMAL',
          meta: { targetNav: 'history', historySubTab: 'payments', paymentId: p.id }
        });
      }
    }

    // 2) Active Unpaid Invoices (Issued / Overdue / Partially Paid)
    const unpaidInvoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        customerId,
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] },
        remainingAmount: { gt: 0 }
      },
      orderBy: { dueDate: 'asc' },
      take: 5
    });

    const now = new Date();
    for (const inv of unpaidInvoices) {
      const isOverdue = inv.status === InvoiceStatus.OVERDUE || new Date(inv.dueDate) < now;
      const id = `CINV:${inv.id}:${isOverdue ? 'OVERDUE' : 'ISSUED'}`;
      items.push({
        id,
        category: 'INVOICE',
        type: isOverdue ? 'INVOICE_OVERDUE' : 'INVOICE_ISSUED',
        title: isOverdue
          ? `Tagihan Jatuh Tempo — ${inv.invoiceNumber}`
          : `Tagihan Periode ${inv.billingPeriod} Telah Terbit`,
        message: isOverdue
          ? `Nominal Rp ${Math.round(inv.remainingAmount).toLocaleString('id-ID')}, jatuh tempo ${new Date(inv.dueDate).toLocaleDateString('id-ID')}. Mohon segera lakukan pembayaran agar layanan tidak terisolir.`
          : `No. Invoice ${inv.invoiceNumber}, nominal Rp ${Math.round(inv.remainingAmount).toLocaleString('id-ID')}, jatuh tempo ${new Date(inv.dueDate).toLocaleDateString('id-ID')}. Silakan lakukan pembayaran melalui menu Bayar & Konfirmasi Pembayaran.`,
        createdAt: inv.issueDate.toISOString(),
        isRead: readSet.has(id),
        priority: isOverdue ? 'URGENT' : 'HIGH',
        meta: { targetNav: 'home', invoiceId: inv.id }
      });
    }

    // 3) Ticket updates & staff/technician replies (last 30 days)
    const staffReplies = await this.safeRawQuery(
      `SELECT m.id as msg_id, m.sender_name, m.message, m.created_at,
              st.id as ticket_id, st.ticket_number, st.title
       FROM ticket_messages m
       JOIN support_tickets st ON st.id = m.ticket_id
       WHERE st.tenant_id = $1
         AND st.customer_id = $2
         AND m.sender_type <> 'CUSTOMER'
         AND m.created_at >= $3
       ORDER BY m.created_at DESC
       LIMIT 10`,
      tenantId,
      customerId,
      since30Days
    );

    for (const r of staffReplies) {
      const id = `CTKT_MSG:${r.msg_id}`;
      const rawMsg = String(r.message || '');
      const snippet = rawMsg.length > 100 ? `${rawMsg.slice(0, 100)}...` : rawMsg;
      items.push({
        id,
        category: 'TICKET',
        type: 'TICKET_REPLY',
        title: `Balasan dari ${r.sender_name} — ${r.ticket_number}`,
        message: `"${snippet}" (${r.title})`,
        createdAt: new Date(r.created_at).toISOString(),
        isRead: readSet.has(id),
        priority: 'HIGH',
        meta: { targetNav: 'account', accountSubView: 'tickets', ticketId: r.ticket_id }
      });
    }

    // 4) Customer Broadcast Announcements from ISP
    const broadcasts = await superAdminService.getCustomerPortalBroadcasts(tenantId, customerId);
    for (const b of broadcasts) {
      items.push({
        id: `CANNOUNCE:${b.id}`,
        category: 'ANNOUNCEMENT',
        type: 'ISP_ANNOUNCEMENT',
        title: b.title,
        message: b.content,
        createdAt: new Date(b.createdAt).toISOString(),
        isRead: Boolean(b.isRead),
        priority: b.priority === 'URGENT' ? 'URGENT' : b.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
        meta: { broadcastId: b.id, category: b.category }
      });
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      items,
      unreadCount: items.filter((i) => !i.isRead).length
    };
  }

  async markCustomerInboxRead(customerId: string, id: string, tenantId?: string) {
    if (id.startsWith('CANNOUNCE:')) {
      const broadcastId = id.replace('CANNOUNCE:', '');
      return superAdminService.markCustomerPortalBroadcastRead(customerId, broadcastId, tenantId);
    }
    return this.markRead(`CUSTOMER:${customerId}`, id);
  }

  async markAllCustomerInboxRead(tenantId: string, customerId: string) {
    const data = await this.getCustomerInbox(tenantId, customerId);
    const nonBroadcastIds = data.items
      .filter((i) => !i.id.startsWith('CANNOUNCE:'))
      .map((i) => i.id);
    await this.markManyRead(`CUSTOMER:${customerId}`, nonBroadcastIds);

    const broadcastIds = data.items
      .filter((i) => i.id.startsWith('CANNOUNCE:') && !i.isRead)
      .map((i) => i.id.replace('CANNOUNCE:', ''));
    for (const bid of broadcastIds) {
      await superAdminService.markCustomerPortalBroadcastRead(customerId, bid);
    }
    return { success: true };
  }
}
