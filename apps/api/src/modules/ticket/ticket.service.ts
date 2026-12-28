import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import { TicketStatus, TicketPriority, TicketCategory, PlatformTicketCategory, AuditAction } from '@isp/shared';

// Map of valid, strict status transitions (NO STATUS JUMPING ALLOWED)
export const VALID_TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.OPEN]: [TicketStatus.IN_PROGRESS],
  [TicketStatus.IN_PROGRESS]: [TicketStatus.WAITING_RESPONSE, TicketStatus.RESOLVED],
  [TicketStatus.WAITING_RESPONSE]: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
  [TicketStatus.RESOLVED]: [TicketStatus.IN_PROGRESS]
};

export class TicketService {
  private hasEnsuredTables = false;

  async ensureTicketsTable() {
    if (this.hasEnsuredTables) return;

    try {
      // 1. Table support_tickets
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS support_tickets (
          id VARCHAR(64) PRIMARY KEY,
          ticket_number VARCHAR(32) NOT NULL,
          tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          customer_id VARCHAR(64) NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          category VARCHAR(64) NOT NULL DEFAULT 'GANGGUAN_INTERNET',
          priority VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
          status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
          assigned_to_user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
          resolved_at TIMESTAMP WITH TIME ZONE,
          resolved_by_user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
          resolution_notes TEXT,
          created_by_role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER',
          created_by_id VARCHAR(64) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. Table ticket_status_history (Audit Trail of every status change with exact timestamp)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS ticket_status_history (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
          previous_status VARCHAR(32) NOT NULL,
          new_status VARCHAR(32) NOT NULL,
          changed_by_name VARCHAR(128) NOT NULL,
          changed_by_role VARCHAR(32) NOT NULL,
          changed_by_id VARCHAR(64) NOT NULL,
          notes TEXT,
          changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 3. Table ticket_messages (Discussion & Attachment Replies)
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS ticket_messages (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
          sender_type VARCHAR(32) NOT NULL,
          sender_id VARCHAR(64) NOT NULL,
          sender_name VARCHAR(128) NOT NULL,
          message TEXT NOT NULL,
          attachment_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 4. Indexes for fast query performance (individual statements)
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_tickets_tenant_status ON support_tickets(tenant_id, status);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_tickets_customer ON support_tickets(customer_id);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_tickets_number ON support_tickets(ticket_number);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_ticket_history_ticket ON ticket_status_history(ticket_id, changed_at ASC);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id, created_at ASC);`);

      this.hasEnsuredTables = true;
    } catch (err) {
      console.error('Error ensuring support tickets tables:', err);
    }
  }

  /**
   * Strictly enforces that no status jumps occur.
   */
  validateStatusTransition(currentStatus: TicketStatus, nextStatus: TicketStatus) {
    if (currentStatus === nextStatus) {
      return;
    }

    const allowed = VALID_TICKET_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(nextStatus)) {
      const allowedStr = allowed.join(' atau ') || 'TIDAK ADA TRANSISI LAGI';
      throw httpError(
        `Perubahan status tidak sah: Tidak boleh loncat status dari '${currentStatus}' ke '${nextStatus}'. ` +
        `Alur resmi yang diizinkan dari status saat ini adalah: ${allowedStr}.`,
        400
      );
    }
  }

  /**
   * Generate sequential human-readable Ticket Number: TKT-YYYYMM-XXXX
   */
  private async generateTicketNumber(tenantId: string): Promise<string> {
    const now = new Date();
    const yyyymm = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit'
    })
      .format(now)
      .replace('-', '');
    const prefix = `TKT-${yyyymm}-`;

    const seqRows: Array<{ max_seq: number | null }> = await prisma.$queryRawUnsafe(
      `SELECT MAX(CAST(SPLIT_PART(ticket_number, '-', 3) AS INTEGER)) AS max_seq
       FROM support_tickets
       WHERE tenant_id = $1
         AND ticket_number LIKE $2
         AND SPLIT_PART(ticket_number, '-', 3) ~ '^[0-9]+$';`,
      tenantId,
      `${prefix}%`
    );

    const seq = Number(seqRows?.[0]?.max_seq || 0) + 1;
    return `${prefix}${String(seq).padStart(4, '0')}`;
  }

  /**
   * Get Tickets with filters for Tenant ISP Staff
   */
  async getTickets(
    tenantId: string,
    filters: {
      status?: string;
      priority?: string;
      category?: string;
      search?: string;
      customerId?: string;
      assignedToUserId?: string;
    } = {}
  ) {
    await this.ensureTicketsTable();

    let query = `
      SELECT 
        t.*,
        c."customerNumber" as customer_number,
        c."fullName" as customer_name,
        c."phone" as customer_phone,
        c."installationAddress" as customer_address,
        u."fullName" as assigned_to_name,
        ru."fullName" as resolved_by_name,
        (SELECT COUNT(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) as message_count,
        (SELECT COUNT(*)::int FROM ticket_status_history h WHERE h.ticket_id = t.id) as history_count
      FROM support_tickets t
      JOIN customers c ON t.customer_id = c.id
      LEFT JOIN users u ON t.assigned_to_user_id = u.id
      LEFT JOIN users ru ON t.resolved_by_user_id = ru.id
      WHERE t.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let paramIdx = 2;

    if (filters.status && filters.status !== 'ALL') {
      query += ` AND t.status = $${paramIdx++}`;
      params.push(filters.status);
    }

    if (filters.priority && filters.priority !== 'ALL') {
      query += ` AND t.priority = $${paramIdx++}`;
      params.push(filters.priority);
    }

    if (filters.category && filters.category !== 'ALL') {
      query += ` AND t.category = $${paramIdx++}`;
      params.push(filters.category);
    }

    if (filters.customerId) {
      query += ` AND t.customer_id = $${paramIdx++}`;
      params.push(filters.customerId);
    }

    if (filters.assignedToUserId) {
      query += ` AND t.assigned_to_user_id = $${paramIdx++}`;
      params.push(filters.assignedToUserId);
    }

    if (filters.search && filters.search.trim()) {
      const s = `%${filters.search.trim()}%`;
      query += ` AND (t.ticket_number ILIKE $${paramIdx} OR t.title ILIKE $${paramIdx} OR c."fullName" ILIKE $${paramIdx} OR c."customerNumber" ILIKE $${paramIdx} OR c."phone" ILIKE $${paramIdx})`;
      params.push(s);
      paramIdx++;
    }

    query += ` ORDER BY t.created_at DESC;`;

    const rows: any[] = await prisma.$queryRawUnsafe(query, ...params);

    return rows.map((r) => ({
      id: r.id,
      ticketNumber: r.ticket_number,
      tenantId: r.tenant_id,
      customerId: r.customer_id,
      customerNumber: r.customer_number,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      customerAddress: r.customer_address,
      title: r.title,
      description: r.description,
      category: r.category as TicketCategory,
      priority: r.priority as TicketPriority,
      status: r.status as TicketStatus,
      assignedToUserId: r.assigned_to_user_id,
      assignedToName: r.assigned_to_name,
      resolvedAt: r.resolved_at,
      resolvedByUserId: r.resolved_by_user_id,
      resolvedByName: r.resolved_by_name,
      resolutionNotes: r.resolution_notes,
      createdByRole: r.created_by_role,
      createdById: r.created_by_id,
      messageCount: r.message_count || 0,
      historyCount: r.history_count || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }

  /**
   * Get single ticket by ID with complete chronological status history and replies
   */
  async getTicketById(tenantId: string, ticketId: string, customerIdLimit?: string) {
    await this.ensureTicketsTable();

    let query = `
      SELECT 
        t.*,
        c."customerNumber" as customer_number,
        c."fullName" as customer_name,
        c."phone" as customer_phone,
        c."installationAddress" as customer_address,
        u."fullName" as assigned_to_name,
        ru."fullName" as resolved_by_name
      FROM support_tickets t
      JOIN customers c ON t.customer_id = c.id
      LEFT JOIN users u ON t.assigned_to_user_id = u.id
      LEFT JOIN users ru ON t.resolved_by_user_id = ru.id
      WHERE t.id = $1 AND t.tenant_id = $2
    `;
    const params: any[] = [ticketId, tenantId];

    if (customerIdLimit) {
      query += ` AND t.customer_id = $3`;
      params.push(customerIdLimit);
    }

    const rows: any[] = await prisma.$queryRawUnsafe(query, ...params);
    if (!rows || rows.length === 0) {
      throw httpError('Tiket bantuan tidak ditemukan', 404);
    }
    const r = rows[0];

    // Fetch chronological Status History with exact timestamps
    const historyRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM ticket_status_history WHERE ticket_id = $1 ORDER BY changed_at ASC;`,
      ticketId
    );

    // Fetch Discussion / Messages
    const messageRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM ticket_messages WHERE ticket_id = $1 ORDER BY created_at ASC;`,
      ticketId
    );

    return {
      id: r.id,
      ticketNumber: r.ticket_number,
      tenantId: r.tenant_id,
      customerId: r.customer_id,
      customerNumber: r.customer_number,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      customerAddress: r.customer_address,
      title: r.title,
      description: r.description,
      category: r.category as TicketCategory,
      priority: r.priority as TicketPriority,
      status: r.status as TicketStatus,
      assignedToUserId: r.assigned_to_user_id,
      assignedToName: r.assigned_to_name,
      resolvedAt: r.resolved_at,
      resolvedByUserId: r.resolved_by_user_id,
      resolvedByName: r.resolved_by_name,
      resolutionNotes: r.resolution_notes,
      createdByRole: r.created_by_role,
      createdById: r.created_by_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      history: historyRows.map((h) => ({
        id: h.id,
        ticketId: h.ticket_id,
        previousStatus: h.previous_status,
        newStatus: h.new_status as TicketStatus,
        changedByName: h.changed_by_name,
        changedByRole: h.changed_by_role,
        changedById: h.changed_by_id,
        notes: h.notes,
        changedAt: h.changed_at,
        createdAt: h.created_at
      })),
      messages: messageRows.map((m) => ({
        id: m.id,
        ticketId: m.ticket_id,
        senderType: m.sender_type,
        senderId: m.sender_id,
        senderName: m.sender_name,
        message: m.message,
        attachmentUrl: m.attachment_url,
        createdAt: m.created_at
      }))
    };
  }

  /**
   * Create a new Support Ticket (Customer or Staff)
   */
  async createTicket(
    tenantId: string,
    data: {
      customerId: string;
      title: string;
      description: string;
      category?: string;
      priority?: string;
      attachmentUrl?: string;
    },
    creator: {
      id: string;
      name: string;
      role: 'STAFF' | 'CUSTOMER';
    }
  ) {
    await this.ensureTicketsTable();

    // Verify customer belongs to tenant
    const customer = await prisma.customer.findFirst({
      where: { id: data.customerId, tenantId }
    });
    if (!customer) {
      throw httpError('Pelanggan tidak valid atau tidak terdaftar pada ISP ini', 404);
    }

    const ticketId = `tkt-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const ticketNumber = await this.generateTicketNumber(tenantId);
    const category = data.category || TicketCategory.GANGGUAN_INTERNET;
    const priority = data.priority || TicketPriority.MEDIUM;
    const initialStatus = TicketStatus.OPEN;

    // 1. Insert support ticket
    await prisma.$executeRawUnsafe(
      `INSERT INTO support_tickets (
        id, ticket_number, tenant_id, customer_id, title, description,
        category, priority, status, created_by_role, created_by_id, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);`,
      ticketId,
      ticketNumber,
      tenantId,
      customer.id,
      data.title.trim(),
      data.description.trim(),
      category,
      priority,
      initialStatus,
      creator.role,
      creator.id
    );

    // 2. Insert initial Status History entry (OPEN)
    const historyId = `tsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO ticket_status_history (
        id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
      ) VALUES ($1, $2, 'NONE', $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);`,
      historyId,
      ticketId,
      initialStatus,
      creator.name,
      creator.role,
      creator.id,
      `Tiket bantuan #${ticketNumber} berhasil dibuat oleh ${creator.name} (${creator.role}).`
    );

    // 3. If there is an attachment or initial message, insert into ticket_messages
    if (data.attachmentUrl) {
      const msgId = `tmsg-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO ticket_messages (
          id, ticket_id, sender_type, sender_id, sender_name, message, attachment_url, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP);`,
        msgId,
        ticketId,
        creator.role,
        creator.id,
        creator.name,
        `Lampiran awal: ${data.title}`,
        data.attachmentUrl
      );
    }

    // 4. Audit Log (safely handled)
    if (creator.role === 'STAFF') {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: creator.id,
            action: AuditAction.CREATE,
            entity: 'SUPPORT_TICKET',
            entityId: ticketId,
            details: JSON.stringify({ ticketNumber, customerId: customer.id, title: data.title })
          }
        });
      } catch (e) {
        // Ignore audit log error if user ID is not FK
      }
    }

    return this.getTicketById(tenantId, ticketId);
  }

  /**
   * Update Ticket Status with STRICT transition validation & complete audit logging
   */
  async updateTicketStatus(
    tenantId: string,
    ticketId: string,
    newStatus: TicketStatus,
    notes: string,
    executor: {
      id: string;
      name: string;
      role: 'STAFF' | 'CUSTOMER';
    }
  ) {
    await this.ensureTicketsTable();

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM support_tickets WHERE id = $1 AND tenant_id = $2;`,
      ticketId,
      tenantId
    );
    if (!existingRows || existingRows.length === 0) {
      throw httpError('Tiket tidak ditemukan', 404);
    }
    const currentTicket = existingRows[0];
    const currentStatus = currentTicket.status as TicketStatus;

    // Ownership guard for customer actions
    if (executor.role === 'CUSTOMER' && currentTicket.customer_id !== executor.id) {
      throw httpError('Anda tidak memiliki akses untuk mengubah status tiket ini', 403);
    }

    if (currentStatus === newStatus) {
      return this.getTicketById(tenantId, ticketId);
    }

    // Strict transition validation for Staff; Customers may directly confirm their own ticket as RESOLVED from OPEN/IN_PROGRESS/WAITING_RESPONSE
    const isCustomerSelfResolve =
      executor.role === 'CUSTOMER' && newStatus === TicketStatus.RESOLVED;
    if (!isCustomerSelfResolve) {
      this.validateStatusTransition(currentStatus, newStatus);
    }

    let resolvedAtSql = '';
    const params: any[] = [newStatus, ticketId, tenantId];

    if (newStatus === TicketStatus.RESOLVED) {
      let resolvedUserId: string | null = null;
      if (executor.role === 'STAFF') {
        const staffExists = await prisma.user.findFirst({ where: { id: executor.id, tenantId } });
        if (staffExists) resolvedUserId = staffExists.id;
      }
      resolvedAtSql = `, resolved_at = CURRENT_TIMESTAMP, resolved_by_user_id = $4, resolution_notes = $5`;
      params.push(resolvedUserId, notes || 'Masalah telah diselesaikan');
    } else if (currentStatus === TicketStatus.RESOLVED && newStatus === TicketStatus.IN_PROGRESS) {
      // Clear resolution metadata when reopening a resolved ticket
      resolvedAtSql = `, resolved_at = NULL, resolved_by_user_id = NULL, resolution_notes = NULL`;
    }

    // Update status in support_tickets
    await prisma.$executeRawUnsafe(
      `UPDATE support_tickets 
       SET status = $1, updated_at = CURRENT_TIMESTAMP ${resolvedAtSql}
       WHERE id = $2 AND tenant_id = $3;`,
      ...params
    );

    // Record in ticket_status_history with exact date and time (CURRENT_TIMESTAMP)
    const historyId = `tsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO ticket_status_history (
        id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);`,
      historyId,
      ticketId,
      currentStatus,
      newStatus,
      executor.name,
      executor.role,
      executor.id,
      notes || `Status diubah dari ${currentStatus} menjadi ${newStatus}.`
    );

    // If notes provided, also record as message
    if (notes && notes.trim()) {
      const msgId = `tmsg-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO ticket_messages (
          id, ticket_id, sender_type, sender_id, sender_name, message, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP);`,
        msgId,
        ticketId,
        executor.role,
        executor.id,
        executor.name,
        `[Catatan Status: ${newStatus}] ${notes}`
      );
    }

    // Audit log (safely handled)
    if (executor.role === 'STAFF') {
      try {
        const userExists = await prisma.user.findFirst({ where: { id: executor.id, tenantId } });
        if (userExists) {
          await prisma.auditLog.create({
            data: {
              tenantId,
              userId: executor.id,
              action: AuditAction.STATUS_CHANGE,
              entity: 'SUPPORT_TICKET',
              entityId: ticketId,
              details: JSON.stringify({
                previousStatus: currentStatus,
                newStatus,
                ticketNumber: currentTicket.ticket_number,
                notes
              })
            }
          });
        }
      } catch (e) {
        // Ignore audit log FK failure
      }
    }

    return this.getTicketById(tenantId, ticketId);
  }

  /**
   * List staff/technicians available for assignment
   */
  async getTechnicians(tenantId: string) {
    return prisma.user.findMany({
      where: {
        tenantId,
        isActive: true
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        subRole: true,
        phone: true
      },
      orderBy: { fullName: 'asc' }
    });
  }

  /**
   * Assign ticket to technician/staff
   */
  async assignTicket(
    tenantId: string,
    ticketId: string,
    staffUserId: string,
    executor: { id: string; name: string }
  ) {
    await this.ensureTicketsTable();

    const staff = await prisma.user.findFirst({
      where: { id: staffUserId, tenantId, isActive: true }
    });
    if (!staff) {
      throw httpError('Staf teknisi aktif tidak ditemukan pada ISP ini', 404);
    }

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM support_tickets WHERE id = $1 AND tenant_id = $2;`,
      ticketId,
      tenantId
    );
    if (!existingRows || existingRows.length === 0) {
      throw httpError('Tiket tidak ditemukan', 404);
    }
    const current = existingRows[0];

    let executorName = executor.name;
    try {
      const u = await prisma.user.findUnique({
        where: { id: executor.id },
        select: { fullName: true }
      });
      if (u?.fullName) executorName = u.fullName;
    } catch {
      // keep fallback
    }

    // Assign
    await prisma.$executeRawUnsafe(
      `UPDATE support_tickets 
       SET assigned_to_user_id = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 AND tenant_id = $3;`,
      staff.id,
      ticketId,
      tenantId
    );

    // If ticket was OPEN, automatically move to IN_PROGRESS upon technician assignment
    if (current.status === TicketStatus.OPEN) {
      await this.updateTicketStatus(
        tenantId,
        ticketId,
        TicketStatus.IN_PROGRESS,
        `Tiket ditugaskan ke teknisi ${staff.fullName} dan langsung masuk tahap penanganan (IN_PROGRESS).`,
        { id: executor.id, name: executorName, role: 'STAFF' }
      );
    } else {
      // Record note in status history
      const historyId = `tsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO ticket_status_history (
          id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
        ) VALUES ($1, $2, $3, $3, $4, 'STAFF', $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);`,
        historyId,
        ticketId,
        current.status,
        executorName,
        executor.id,
        `Tiket ditugaskan kepada teknisi: ${staff.fullName}.`
      );
    }

    return this.getTicketById(tenantId, ticketId);
  }

  /**
   * Add a Message / Discussion reply to Ticket
   */
  async addTicketMessage(
    tenantId: string,
    ticketId: string,
    data: {
      message: string;
      attachmentUrl?: string;
      markWaitingResponse?: boolean;
    },
    sender: {
      id: string;
      name: string;
      role: 'STAFF' | 'CUSTOMER';
    }
  ) {
    await this.ensureTicketsTable();

    const existingRows: any[] =
      sender.role === 'CUSTOMER'
        ? await prisma.$queryRawUnsafe(
            `SELECT * FROM support_tickets WHERE id = $1 AND tenant_id = $2 AND customer_id = $3;`,
            ticketId,
            tenantId,
            sender.id
          )
        : await prisma.$queryRawUnsafe(
            `SELECT * FROM support_tickets WHERE id = $1 AND tenant_id = $2;`,
            ticketId,
            tenantId
          );
    if (!existingRows || existingRows.length === 0) {
      const err: any = new Error('Tiket tidak ditemukan atau bukan milik Anda');
      err.statusCode = 404;
      throw err;
    }
    const ticket = existingRows[0];

    const msgId = `tmsg-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO ticket_messages (
        id, ticket_id, sender_type, sender_id, sender_name, message, attachment_url, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP);`,
      msgId,
      ticketId,
      sender.role,
      sender.id,
      sender.name,
      data.message.trim(),
      data.attachmentUrl || null
    );

    // Smart status handling based on who replied:
    // 1. If Customer replies and status is WAITING_RESPONSE -> Transition back to IN_PROGRESS
    if (sender.role === 'CUSTOMER' && ticket.status === TicketStatus.WAITING_RESPONSE) {
      await this.updateTicketStatus(
        tenantId,
        ticketId,
        TicketStatus.IN_PROGRESS,
        `Pelanggan memberikan balasan/konfirmasi. Status dilanjutkan ke penanganan aktif (IN_PROGRESS).`,
        sender
      );
    }
    // 2. If Staff requests response from customer -> Transition from IN_PROGRESS to WAITING_RESPONSE
    // Pass empty notes so updateTicketStatus does not create a duplicate ticket_messages row.
    else if (sender.role === 'STAFF' && data.markWaitingResponse && ticket.status === TicketStatus.IN_PROGRESS) {
      await this.updateTicketStatus(
        tenantId,
        ticketId,
        TicketStatus.WAITING_RESPONSE,
        '',
        sender
      );
    }

    return this.getTicketById(tenantId, ticketId);
  }

  /**
   * Get Summary Metrics for Helpdesk / Ticket Dashboard
   */
  async getTicketMetrics(tenantId: string) {
    await this.ensureTicketsTable();

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT status, priority, COUNT(*)::int as count 
       FROM support_tickets 
       WHERE tenant_id = $1 
       GROUP BY status, priority;`,
      tenantId
    );

    let total = 0;
    let open = 0;
    let inProgress = 0;
    let waitingResponse = 0;
    let resolved = 0;
    let critical = 0;

    for (const r of rows) {
      const c = r.count;
      total += c;
      if (r.status === TicketStatus.OPEN) open += c;
      if (r.status === TicketStatus.IN_PROGRESS) inProgress += c;
      if (r.status === TicketStatus.WAITING_RESPONSE) waitingResponse += c;
      if (r.status === TicketStatus.RESOLVED) resolved += c;
      if (r.priority === TicketPriority.CRITICAL && r.status !== TicketStatus.RESOLVED) {
        critical += c;
      }
    }

    return {
      total,
      open,
      inProgress,
      waitingResponse,
      resolved,
      critical
    };
  }

  /**
   * Delete a Ticket (Admin only)
   */
  async deleteTicket(tenantId: string, ticketId: string, staffUserId: string) {
    await this.ensureTicketsTable();

    const deletedCount = await prisma.$executeRawUnsafe(
      `DELETE FROM support_tickets WHERE id = $1 AND tenant_id = $2;`,
      ticketId,
      tenantId
    );
    if (!deletedCount) {
      const err: any = new Error('Tiket tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: staffUserId,
        action: AuditAction.DELETE,
        entity: 'SUPPORT_TICKET',
        entityId: ticketId,
        details: JSON.stringify({ ticketId })
      }
    });

    return { success: true, message: 'Tiket berhasil dihapus' };
  }

  // =========================================================================
  // TENANT PLATFORM TICKETS (ISP Staff/Owner -> Super Admin SaaS Platform)
  // Strictly isolated: ISP files tickets regarding system bugs / SaaS billing
  // =========================================================================

  private hasEnsuredPlatformTables = false;

  async ensurePlatformTicketsTable() {
    if (this.hasEnsuredPlatformTables) return;
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_tickets (
          id VARCHAR(64) PRIMARY KEY,
          ticket_number VARCHAR(32) NOT NULL,
          tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          category VARCHAR(64) NOT NULL DEFAULT 'BUG_SYSTEM',
          priority VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
          status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
          resolved_at TIMESTAMP WITH TIME ZONE,
          resolved_by_id VARCHAR(64),
          resolved_by_name VARCHAR(128),
          resolution_notes TEXT,
          created_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_ticket_status_history (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES platform_tickets(id) ON DELETE CASCADE,
          previous_status VARCHAR(32) NOT NULL,
          new_status VARCHAR(32) NOT NULL,
          changed_by_name VARCHAR(128) NOT NULL,
          changed_by_role VARCHAR(32) NOT NULL,
          changed_by_id VARCHAR(64) NOT NULL,
          notes TEXT,
          changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS platform_ticket_messages (
          id VARCHAR(64) PRIMARY KEY,
          ticket_id VARCHAR(64) NOT NULL REFERENCES platform_tickets(id) ON DELETE CASCADE,
          sender_type VARCHAR(32) NOT NULL,
          sender_id VARCHAR(64) NOT NULL,
          sender_name VARCHAR(128) NOT NULL,
          sender_role VARCHAR(32) NOT NULL,
          message TEXT NOT NULL,
          attachment_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_tickets_tenant ON platform_tickets(tenant_id);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_tickets_status ON platform_tickets(status);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_ticket_history ON platform_ticket_status_history(ticket_id, changed_at ASC);`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_platform_ticket_messages ON platform_ticket_messages(ticket_id, created_at ASC);`);

      this.hasEnsuredPlatformTables = true;
    } catch (err) {
      console.error('Error ensuring platform tickets tables:', err);
    }
  }

  async getTenantPlatformTickets(
    tenantId: string,
    params?: {
      status?: string;
      priority?: string;
      category?: string;
      search?: string;
    }
  ) {
    await this.ensurePlatformTicketsTable();

    // 1. Calculate Metrics for this Tenant
    const metricsRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        COUNT(*)::int as total,
        COUNT(*) FILTER (WHERE status = 'OPEN')::int as open,
        COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int as in_progress,
        COUNT(*) FILTER (WHERE status = 'WAITING_RESPONSE')::int as waiting_response,
        COUNT(*) FILTER (WHERE status = 'RESOLVED')::int as resolved,
        COUNT(*) FILTER (WHERE priority = 'CRITICAL' AND status != 'RESOLVED')::int as critical
      FROM platform_tickets
      WHERE tenant_id = $1;
    `, tenantId);

    const metrics = {
      total: metricsRes[0]?.total || 0,
      open: metricsRes[0]?.open || 0,
      inProgress: metricsRes[0]?.in_progress || 0,
      waitingResponse: metricsRes[0]?.waiting_response || 0,
      resolved: metricsRes[0]?.resolved || 0,
      critical: metricsRes[0]?.critical || 0
    };

    // 2. Query tickets for this tenant
    let query = `
      SELECT 
        pt.*,
        u."fullName" as created_by_name,
        u.role as created_by_role,
        u.phone as created_by_phone,
        u.email as created_by_email
      FROM platform_tickets pt
      JOIN users u ON pt.created_by_user_id = u.id
      WHERE pt.tenant_id = $1
    `;
    const queryParams: any[] = [tenantId];

    if (params?.status && params.status !== 'ALL') {
      queryParams.push(params.status);
      query += ` AND pt.status = $${queryParams.length}`;
    }
    if (params?.priority && params.priority !== 'ALL') {
      queryParams.push(params.priority);
      query += ` AND pt.priority = $${queryParams.length}`;
    }
    if (params?.category && params.category !== 'ALL') {
      queryParams.push(params.category);
      query += ` AND pt.category = $${queryParams.length}`;
    }
    if (params?.search && params.search.trim()) {
      queryParams.push(`%${params.search.trim().toLowerCase()}%`);
      query += ` AND (
        LOWER(pt.ticket_number) LIKE $${queryParams.length}
        OR LOWER(pt.title) LIKE $${queryParams.length}
      )`;
    }

    query += ` ORDER BY 
      CASE WHEN pt.status = 'OPEN' THEN 1 WHEN pt.status = 'IN_PROGRESS' THEN 2 WHEN pt.status = 'WAITING_RESPONSE' THEN 3 ELSE 4 END ASC,
      CASE WHEN pt.priority = 'CRITICAL' THEN 1 WHEN pt.priority = 'HIGH' THEN 2 WHEN pt.priority = 'MEDIUM' THEN 3 ELSE 4 END ASC,
      pt.created_at DESC;`;

    const rows: any[] = await prisma.$queryRawUnsafe(query, ...queryParams);

    const tickets = rows.map((r) => ({
      id: r.id,
      ticketNumber: r.ticket_number,
      tenantId: r.tenant_id,
      title: r.title,
      description: r.description,
      category: r.category,
      priority: r.priority,
      status: r.status,
      resolvedAt: r.resolved_at,
      resolvedById: r.resolved_by_id,
      resolvedByName: r.resolved_by_name,
      resolutionNotes: r.resolution_notes,
      createdByUserId: r.created_by_user_id,
      createdByName: r.created_by_name,
      createdByRole: r.created_by_role,
      createdByPhone: r.created_by_phone,
      createdByEmail: r.created_by_email,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));

    return { metrics, tickets };
  }

  async createTenantPlatformTicket(
    tenantId: string,
    staffUser: { id: string; fullName: string; role: string },
    data: {
      title: string;
      description: string;
      category?: PlatformTicketCategory;
      priority?: TicketPriority;
      attachmentUrl?: string;
    }
  ) {
    await this.ensurePlatformTicketsTable();

    if (!data.title?.trim()) throw httpError('Judul kendala platform sistem wajib diisi', 400);
    if (!data.description?.trim()) throw httpError('Uraian kendala wajib diisi dengan jelas', 400);

    const id = `ptk-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const category = data.category || PlatformTicketCategory.BUG_SYSTEM;
    const priority = data.priority || TicketPriority.MEDIUM;
    const status = TicketStatus.OPEN;

    // Generate Ticket Number (Format: #SYS-YYYYMM-XXXX) using numeric MAX (avoids COUNT+1 collision)
    const now = new Date();
    const yearMonth = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit'
    })
      .format(now)
      .replace('-', '');
    const sysPrefix = `#SYS-${yearMonth}-`;
    const seqRows: Array<{ max_seq: number | null }> = await prisma.$queryRawUnsafe(
      `SELECT MAX(CAST(SPLIT_PART(ticket_number, '-', 3) AS INTEGER)) AS max_seq
       FROM platform_tickets
       WHERE ticket_number LIKE $1
         AND SPLIT_PART(ticket_number, '-', 3) ~ '^[0-9]+$';`,
      `${sysPrefix}%`
    );
    const nextSeq = Number(seqRows?.[0]?.max_seq || 0) + 1;
    const ticketNumber = `${sysPrefix}${String(nextSeq).padStart(4, '0')}`;

    // 1. Insert into platform_tickets
    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_tickets (
        id, ticket_number, tenant_id, title, description, category, priority, status, created_by_user_id, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `,
      id,
      ticketNumber,
      tenantId,
      data.title.trim(),
      data.description.trim(),
      category,
      priority,
      status,
      staffUser.id
    );

    // 2. Audit Trail of Initial Status in platform_ticket_status_history
    const historyId = `ptsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_ticket_status_history (
        id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
      ) VALUES ($1, $2, 'NONE', $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `,
      historyId,
      id,
      TicketStatus.OPEN,
      staffUser.fullName,
      staffUser.role,
      staffUser.id,
      `Tiket dibuat oleh ISP (${staffUser.fullName})`
    );

    // 3. Optional initial attachment message
    if (data.attachmentUrl?.trim()) {
      const msgId = `ptm-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      await prisma.$executeRawUnsafe(`
        INSERT INTO platform_ticket_messages (
          id, ticket_id, sender_type, sender_id, sender_name, sender_role, message, attachment_url, created_at
        ) VALUES ($1, $2, 'TENANT_STAFF', $3, $4, $5, $6, $7, CURRENT_TIMESTAMP);
      `,
        msgId,
        id,
        staffUser.id,
        staffUser.fullName,
        staffUser.role,
        'Lampiran bukti kendala awal saat tiket dibuat',
        data.attachmentUrl.trim()
      );
    }

    return this.getTenantPlatformTicketDetail(tenantId, id);
  }

  async getTenantPlatformTicketDetail(tenantId: string, ticketId: string) {
    await this.ensurePlatformTicketsTable();

    const ticketRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        pt.*,
        u."fullName" as created_by_name,
        u.role as created_by_role,
        u.phone as created_by_phone,
        u.email as created_by_email
      FROM platform_tickets pt
      JOIN users u ON pt.created_by_user_id = u.id
      WHERE pt.id = $1 AND pt.tenant_id = $2;
    `, ticketId, tenantId);

    if (!ticketRes || ticketRes.length === 0) {
      throw httpError('Tiket bantuan platform tidak ditemukan', 404);
    }

    const t = ticketRes[0];

    // Fetch history
    const historyRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM platform_ticket_status_history
      WHERE ticket_id = $1
      ORDER BY changed_at ASC;
    `, ticketId);

    // Fetch messages
    const messagesRes: any[] = await prisma.$queryRawUnsafe(`
      SELECT * FROM platform_ticket_messages
      WHERE ticket_id = $1
      ORDER BY created_at ASC;
    `, ticketId);

    return {
      id: t.id,
      ticketNumber: t.ticket_number,
      tenantId: t.tenant_id,
      title: t.title,
      description: t.description,
      category: t.category,
      priority: t.priority,
      status: t.status,
      resolvedAt: t.resolved_at,
      resolvedById: t.resolved_by_id,
      resolvedByName: t.resolved_by_name,
      resolutionNotes: t.resolution_notes,
      createdByUserId: t.created_by_user_id,
      createdByName: t.created_by_name,
      createdByRole: t.created_by_role,
      createdByPhone: t.created_by_phone,
      createdByEmail: t.created_by_email,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      history: historyRes.map((h) => ({
        id: h.id,
        ticketId: h.ticket_id,
        previousStatus: h.previous_status,
        newStatus: h.new_status,
        changedByName: h.changed_by_name,
        changedByRole: h.changed_by_role,
        changedById: h.changed_by_id,
        notes: h.notes,
        changedAt: h.changed_at,
        createdAt: h.created_at
      })),
      messages: messagesRes.map((m) => ({
        id: m.id,
        ticketId: m.ticket_id,
        senderType: m.sender_type,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        message: m.message,
        attachmentUrl: m.attachment_url,
        createdAt: m.created_at
      }))
    };
  }

  async addTenantPlatformTicketMessage(
    tenantId: string,
    staffUser: { id: string; fullName: string; role: string },
    ticketId: string,
    data: { message: string; attachmentUrl?: string }
  ) {
    await this.ensurePlatformTicketsTable();
    if (!data.message?.trim()) throw httpError('Pesan balasan wajib diisi', 400);

    const checkRes: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM platform_tickets WHERE id = $1 AND tenant_id = $2;`,
      ticketId,
      tenantId
    );
    if (!checkRes || checkRes.length === 0) {
      throw httpError('Tiket bantuan platform tidak ditemukan', 404);
    }

    const currentTicket = checkRes[0];
    const msgId = `ptm-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_ticket_messages (
        id, ticket_id, sender_type, sender_id, sender_name, sender_role, message, attachment_url, created_at
      ) VALUES ($1, $2, 'TENANT_STAFF', $3, $4, $5, $6, $7, CURRENT_TIMESTAMP);
    `,
      msgId,
      ticketId,
      staffUser.id,
      staffUser.fullName,
      staffUser.role,
      data.message.trim(),
      data.attachmentUrl || null
    );

    // If status was WAITING_RESPONSE, move back to IN_PROGRESS so Super Admin knows ISP answered
    if (currentTicket.status === TicketStatus.WAITING_RESPONSE) {
      await this.updateTenantPlatformTicketStatus(
        tenantId,
        staffUser,
        ticketId,
        TicketStatus.IN_PROGRESS,
        'Mitra ISP telah mengirim respon/jawaban. Status kembali ke IN_PROGRESS.'
      );
    } else {
      await prisma.$executeRawUnsafe(`
        UPDATE platform_tickets SET updated_at = CURRENT_TIMESTAMP WHERE id = $1;
      `, ticketId);
    }

    return this.getTenantPlatformTicketDetail(tenantId, ticketId);
  }

  async updateTenantPlatformTicketStatus(
    tenantId: string,
    staffUser: { id: string; fullName: string; role: string },
    ticketId: string,
    newStatus: TicketStatus,
    notes?: string
  ) {
    await this.ensurePlatformTicketsTable();

    const existingRes: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM platform_tickets WHERE id = $1 AND tenant_id = $2;`,
      ticketId,
      tenantId
    );
    if (!existingRes || existingRes.length === 0) {
      throw httpError('Tiket bantuan platform tidak ditemukan', 404);
    }

    const currentTicket = existingRes[0];
    const previousStatus = currentTicket.status as TicketStatus;

    // Validate transition
    this.validateStatusTransition(previousStatus, newStatus);

    const isResolving = newStatus === TicketStatus.RESOLVED;
    const isReopening = previousStatus === TicketStatus.RESOLVED && newStatus === TicketStatus.IN_PROGRESS;

    const resolvedAt = isResolving ? new Date() : (isReopening ? null : currentTicket.resolved_at);
    const resolvedById = isResolving ? staffUser.id : (isReopening ? null : currentTicket.resolved_by_id);
    const resolvedByName = isResolving ? staffUser.fullName : (isReopening ? null : currentTicket.resolved_by_name);
    const resolutionNotes = isResolving ? (notes || 'Diselesaikan/Dikonfirmasi selesai oleh Mitra ISP.') : currentTicket.resolution_notes;

    // Update ticket
    await prisma.$executeRawUnsafe(`
      UPDATE platform_tickets SET
        status = $1,
        resolved_at = $2,
        resolved_by_id = $3,
        resolved_by_name = $4,
        resolution_notes = $5,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $6;
    `, newStatus, resolvedAt, resolvedById, resolvedByName, resolutionNotes, ticketId);

    // Record into status history
    const historyId = `ptsh-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    await prisma.$executeRawUnsafe(`
      INSERT INTO platform_ticket_status_history (
        id, ticket_id, previous_status, new_status, changed_by_name, changed_by_role, changed_by_id, notes, changed_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `,
      historyId,
      ticketId,
      previousStatus,
      newStatus,
      staffUser.fullName,
      staffUser.role,
      staffUser.id,
      notes || `Transisi status ke ${newStatus}`
    );

    return this.getTenantPlatformTicketDetail(tenantId, ticketId);
  }
}
