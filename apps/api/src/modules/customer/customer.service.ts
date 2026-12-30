import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';
import { InvoiceStatus } from '@prisma/client';
import { encryptSensitive, maskNik, decryptSensitive } from '../../lib/crypto.js';
import {
  customerRegisterSchema,
  CustomerStatus,
  AuditAction,
  DeviceOwnership,
  UserRoleType,
  StaffSubRole
} from '@isp/shared';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

let hasEnsuredTerminatedAtColumn = false;
let hasEnsuredKtpImageUrlColumn = false;

async function ensureTerminatedAtColumn() {
  if (hasEnsuredTerminatedAtColumn) return;
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE customers ADD COLUMN IF NOT EXISTS terminated_at TIMESTAMP;`
    );
    hasEnsuredTerminatedAtColumn = true;
  } catch {
    // non-fatal
  }
}

async function ensureKtpImageUrlColumn(): Promise<boolean> {
  if (hasEnsuredKtpImageUrlColumn) return true;
  try {
    const existing = await prisma.$queryRawUnsafe<Array<{ column_name: string }>>(
      `SELECT column_name
         FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'customers'
          AND column_name = 'ktp_image_url'
        LIMIT 1;`
    );
    if (existing && existing.length > 0) {
      hasEnsuredKtpImageUrlColumn = true;
      return true;
    }

    await prisma.$executeRawUnsafe(
      `ALTER TABLE customers ADD COLUMN IF NOT EXISTS ktp_image_url TEXT;`
    );
    hasEnsuredKtpImageUrlColumn = true;
    return true;
  } catch (err: any) {
    console.error(
      '[CustomerService] Unable to ensure customers.ktp_image_url column (run manually as DB owner: ALTER TABLE customers ADD COLUMN IF NOT EXISTS ktp_image_url TEXT;):',
      err?.message || err
    );
    return false;
  }
}

function sanitizeSafeMediaUrl(url?: string | null): string | null {
  const raw = String(url || '').trim();
  if (!raw) return null;
  if (raw.startsWith('/uploads/') && !raw.includes('..')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return raw;
  } catch {
    // invalid url
  }
  return null;
}

export class CustomerService {
  /**
   * Check for duplicate warnings before or during registration
   */
  async checkDuplicates(
    tenantId: string,
    params: {
      phone: string;
      email?: string | null;
      nik?: string | null;
      address?: string | null;
      pppoeUsername?: string | null;
    }
  ) {
    const warnings: string[] = [];

    const existingPhone = await prisma.customer.findFirst({
      where: { tenantId, phone: params.phone.trim() }
    });
    if (existingPhone) {
      warnings.push(`Nomor telepon ${params.phone} sudah terdaftar atas nama ${existingPhone.fullName} (${existingPhone.customerNumber})`);
    }

    if (params.email && params.email.trim()) {
      const existingEmail = await prisma.customer.findFirst({
        where: { tenantId, email: params.email.trim() }
      });
      if (existingEmail) {
        warnings.push(`Email ${params.email} sudah terdaftar atas nama ${existingEmail.fullName} (${existingEmail.customerNumber})`);
      }
    }

    if (params.pppoeUsername && params.pppoeUsername.trim()) {
      const cleanPppoe = params.pppoeUsername.trim();
      const existingPppoe = await prisma.customerService.findFirst({
        where: {
          tenantId,
          pppoeUsername: { equals: cleanPppoe, mode: 'insensitive' }
        },
        include: { customer: { select: { fullName: true, customerNumber: true } } }
      });
      if (existingPppoe) {
        warnings.push(
          `Username PPPoE "${cleanPppoe}" sudah digunakan oleh ${existingPppoe.customer.fullName} (${existingPppoe.customer.customerNumber})`
        );
      }
    }

    return warnings;
  }

  /**
   * Ensure a region-restricted package is allowed for the chosen ODP port's region.
   */
  private async assertPackageAllowedForPortRegion(
    tx: any,
    tenantId: string,
    packageId: string,
    odpPortId?: string | null
  ) {
    if (!odpPortId) return;

    const pkg = await tx.servicePackage.findUnique({
      where: { id: packageId, tenantId },
      select: {
        name: true,
        regions: { select: { regionId: true, region: { select: { name: true } } } }
      }
    });
    if (!pkg || !pkg.regions || pkg.regions.length === 0) return;

    const port = await tx.odpPort.findUnique({
      where: { id: odpPortId },
      select: {
        odp: {
          select: {
            tenantId: true,
            odc: { select: { regionId: true, region: { select: { name: true } } } }
          }
        }
      }
    });
    if (!port || port.odp?.tenantId !== tenantId) return;

    const portRegionId = port.odp.odc?.regionId;
    const allowedIds = pkg.regions.map((r: any) => r.regionId);
    if (portRegionId && !allowedIds.includes(portRegionId)) {
      const allowedNames = pkg.regions.map((r: any) => r.region?.name).filter(Boolean).join(', ');
      const err: any = new Error(
        `Paket "${pkg.name}" hanya berlaku untuk wilayah: ${allowedNames}. Tidak tersedia untuk wilayah ODP ${port.odp.odc?.region?.name || '-'}.`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  /**
   * Digital Customer Registration by ISP Staff
   */
  async registerCustomer(
    tenantId: string,
    input: z.infer<typeof customerRegisterSchema>,
    creatorStaffId?: string,
    creatorMeta?: { role?: UserRoleType; subRole?: StaffSubRole | null; fullName?: string }
  ) {
    // 1. Validate tenant exists & load billing model before transaction
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, planTier: true, maxCustomers: true }
    });
    if (!tenant) throw httpError('Tenant tidak ditemukan', 404);

    // Check if tenant uses PER_SUBSCRIBER / unlimited customers billing model
    let billingModel = 'FLAT';
    try {
      const bmRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT billing_model FROM tenants WHERE id = $1 LIMIT 1;`,
        tenantId
      );
      if (bmRows?.[0]?.billing_model) {
        billingModel = String(bmRows[0].billing_model).toUpperCase();
      }
    } catch {
      // ignore if column not yet migrated
    }

    const isUnlimitedCustomers =
      billingModel === 'PER_SUBSCRIBER' ||
      String(tenant.planTier) === 'PER_SUBSCRIBER' ||
      tenant.maxCustomers <= 0;

    // 2. Fetch service package
    const servicePkg = await prisma.servicePackage.findUnique({
      where: { id: input.packageId, tenantId }
    });
    if (!servicePkg) throw httpError('Paket layanan tidak ditemukan', 404);

    const effectiveMonthlyFee = input.customMonthlyFee ?? servicePkg.monthlyFee;
    if (!effectiveMonthlyFee || effectiveMonthlyFee <= 0) {
      const err: any = new Error('Biaya langganan bulanan harus lebih dari Rp 0 (tidak ada paket gratis)');
      err.statusCode = 400;
      throw err;
    }

    // 3. Generate random unique 8-digit Customer Number
    let customerNumber = '';
    let isUnique = false;
    while (!isUnique) {
      // 8-digit random number (10000000 - 99999999)
      customerNumber = Math.floor(10000000 + Math.random() * 90000000).toString();
      const existing = await prisma.customer.findUnique({
        where: {
          tenantId_customerNumber: {
            tenantId,
            customerNumber
          }
        }
      });
      if (!existing) {
        isUnique = true;
      }
    }

    // 4. Encrypt sensitive NIK & optional PPPoE secret
    const nikEncrypted = input.nik ? encryptSensitive(input.nik) : null;
    const cleanPppoeUsername = input.pppoeUsername?.trim() || null;
    const pppoePasswordEncrypted =
      input.pppoePassword && input.pppoePassword.length > 0
        ? encryptSensitive(input.pppoePassword)
        : null;

    if (cleanPppoeUsername) {
      const dupPppoe = await prisma.customerService.findFirst({
        where: {
          tenantId,
          pppoeUsername: { equals: cleanPppoeUsername, mode: 'insensitive' }
        },
        include: { customer: { select: { fullName: true, customerNumber: true } } }
      });
      if (dupPppoe) {
        const err: any = new Error(
          `Username PPPoE "${cleanPppoeUsername}" sudah digunakan oleh ${dupPppoe.customer.fullName} (${dupPppoe.customer.customerNumber})`
        );
        err.statusCode = 409;
        throw err;
      }
    }

    // 5. Portal login password: use Owner/Staff-provided password or fallback to last 6 digits of phone
    const rawPortalPassword =
      input.portalPassword && input.portalPassword.trim().length > 0
        ? input.portalPassword
        : input.phone.slice(-6);
    const passwordHash = await bcrypt.hash(rawPortalPassword, 10);
    const hasCustomPassword = Boolean(input.portalPassword && input.portalPassword.trim().length > 0);

    // 6. Ensure additive ktp_image_url column exists BEFORE entering the transaction (avoids DDL lock inside tx)
    const safeKtpUrl = sanitizeSafeMediaUrl(input.ktpImageUrl);
    const canPersistKtpUrl = safeKtpUrl ? await ensureKtpImageUrlColumn() : false;

    // 7. Execute atomic transaction
    const isTechnicianCreator =
      creatorMeta?.role === UserRoleType.STAFF && creatorMeta?.subRole === StaffSubRole.TECHNICIAN;
    // Enforce server-side: customers registered by TECHNICIAN MUST start as WAITING_CONFIRMATION
    const initialStatus = isTechnicianCreator
      ? CustomerStatus.WAITING_CONFIRMATION
      : input.initialStatus || CustomerStatus.SURVEY_PENDING;

    return prisma.$transaction(async (tx) => {
      // Atomic quota check under transaction advisory lock (prevents race condition exceeding maxCustomers)
      if (!isUnlimitedCustomers) {
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtext($1));`,
          `cust-quota:${tenantId}`
        );
        const activeCount = await tx.customer.count({
          where: { tenantId, status: CustomerStatus.ACTIVE }
        });
        if (activeCount >= tenant.maxCustomers) {
          const err: any = new Error(
            `Batas kuota pelanggan aktif untuk paket SaaS Anda (${tenant.maxCustomers}) telah tercapai. Silakan upgrade paket.`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // Create Customer
      const customer = await tx.customer.create({
        data: {
          tenantId,
          customerNumber,
          fullName: input.fullName.trim(),
          nikEncrypted,
          email: input.email ? input.email.trim() : null,
          phone: input.phone.trim(),
          altPhone: input.altPhone ? input.altPhone.trim() : null,
          ktpAddress: input.ktpAddress || input.installationAddress,
          installationAddress: input.installationAddress.trim(),
          rtRw: input.rtRw,
          village: input.village.trim(),
          district: input.district.trim(),
          regency: input.regency.trim(),
          province: input.province.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          status: initialStatus,
          passwordHash,
          firstLogin: !hasCustomPassword,
          notes: input.notes
        }
      });

      // Validate package eligibility for selected ODP region (if region-scoped)
      if (input.odpPortId) {
        await this.assertPackageAllowedForPortRegion(tx, tenantId, servicePkg.id, input.odpPortId);
      }

      // Persist optional KTP image URL only when column is confirmed available
      if (safeKtpUrl && canPersistKtpUrl) {
        await tx.$executeRawUnsafe(
          `UPDATE customers SET ktp_image_url = $1 WHERE id = $2 AND "tenantId" = $3;`,
          safeKtpUrl,
          customer.id,
          tenantId
        );
      }

      // Create CustomerService
      const customerService = await tx.customerService.create({
        data: {
          tenantId,
          customerId: customer.id,
          packageId: servicePkg.id,
          serviceType: input.serviceType,
          customMonthlyFee: input.customMonthlyFee ?? servicePkg.monthlyFee,
          pppoeUsername: cleanPppoeUsername,
          pppoePasswordEncrypted,
          status: initialStatus,
          activatedAt: initialStatus === CustomerStatus.ACTIVE ? new Date() : null,
          odpPortId: input.odpPortId || null
        }
      });

      // If ODP port selected, atomically verify tenant ownership & availability before claiming
      if (input.odpPortId) {
        const claimed = await tx.odpPort.updateMany({
          where: {
            id: input.odpPortId,
            isUsed: false,
            odp: { tenantId }
          },
          data: {
            isUsed: true,
            customerServiceId: customerService.id
          }
        });
        if (claimed.count === 0) {
          const err: any = new Error('Port ODP tidak tersedia atau bukan milik ISP Anda');
          err.statusCode = 409;
          throw err;
        }
      }

      // Record Device (Informasi Alat: ONT/Modem, Kabel FO/LAN, Serial Number)
      if (input.deviceModel || input.deviceSerialNumber || input.cableDetails) {
        await tx.device.create({
          data: {
            tenantId,
            customerId: customer.id,
            deviceType: input.deviceType || 'ONT/Modem',
            brandModel: input.deviceModel ? input.deviceModel.trim() : 'ONT Standar FTTH',
            serialNumber: input.deviceSerialNumber ? input.deviceSerialNumber.trim() : `SN-${Date.now().toString().slice(-8)}`,
            macAddress: input.deviceMac ? input.deviceMac.trim() : null,
            cableDetails: input.cableDetails ? input.cableDetails.trim() : null,
            ownership: DeviceOwnership.ISP_OWNED
          }
        });
      }

      // Record PDP Consent
      await tx.consentRecord.create({
        data: {
          tenantId,
          customerId: customer.id,
          consentType: 'TERMS_AND_PRIVACY_PDP',
          agreed: true
        }
      });

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: creatorStaffId,
          action: AuditAction.CREATE,
          entity: 'CUSTOMER',
          entityId: customer.id,
          details: JSON.stringify({
            customerNumber,
            fullName: customer.fullName,
            packageName: servicePkg.name,
            initialStatus,
            createdByRole: creatorMeta?.role || null,
            createdBySubRole: creatorMeta?.subRole || null,
            createdByName: creatorMeta?.fullName || null
          })
        }
      });

      return {
        customer,
        customerService: {
          ...customerService,
          pppoePasswordEncrypted: undefined,
          hasPppoePassword: Boolean(customerService.pppoePasswordEncrypted)
        },
        defaultPortalPassword: rawPortalPassword
      };
    });
  }

  /**
   * Get Customers list with filters and pagination
   */
  async getCustomers(
    tenantId: string,
    query: {
      search?: string;
      status?: CustomerStatus;
      packageId?: string;
      regionId?: string;
      odpId?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 2000);
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { customerNumber: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search } },
        { installationAddress: { contains: query.search, mode: 'insensitive' } },
        { services: { some: { pppoeUsername: { contains: query.search, mode: 'insensitive' } } } }
      ];
    }

    const serviceFilter: any = {};
    if (query.packageId) {
      serviceFilter.packageId = query.packageId;
    }
    if (query.odpId === 'UNASSIGNED') {
      serviceFilter.odpPortId = null;
    } else {
      const odpPortFilter: any = {};
      if (query.odpId) {
        odpPortFilter.odpId = query.odpId;
      }
      if (query.regionId) {
        odpPortFilter.odp = { odc: { regionId: query.regionId } };
      }
      if (Object.keys(odpPortFilter).length > 0) {
        serviceFilter.odpPort = odpPortFilter;
      }
    }

    if (Object.keys(serviceFilter).length > 0) {
      where.services = { some: serviceFilter };
    }

    const [total, customers, statusGroups, tenantInfo] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        include: {
          services: {
            include: {
              package: { select: { id: true, name: true, speedMbps: true, monthlyFee: true } },
              odpPort: {
                include: {
                  odp: {
                    select: {
                      id: true,
                      code: true,
                      name: true,
                      odc: {
                        select: {
                          id: true,
                          code: true,
                          name: true,
                          region: { select: { id: true, name: true } }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          devices: {
            select: {
              id: true,
              deviceType: true,
              brandModel: true,
              serialNumber: true,
              macAddress: true,
              cableDetails: true,
              ownership: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.customer.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: { _all: true }
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { maxCustomers: true, planTier: true }
      })
    ]);

    let billingModel = 'FLAT';
    try {
      const bmRows: any[] = await prisma.$queryRawUnsafe(
        `SELECT billing_model FROM tenants WHERE id = $1 LIMIT 1;`,
        tenantId
      );
      if (bmRows?.[0]?.billing_model) {
        billingModel = String(bmRows[0].billing_model).toUpperCase();
      }
    } catch {
      // ignore if column not yet migrated
    }

    const countsByStatus: Record<string, number> = {};
    let totalCustomers = 0;
    for (const grp of statusGroups) {
      countsByStatus[grp.status] = grp._count._all;
      totalCustomers += grp._count._all;
    }

    const formatted = customers.map((c) => {
      const activeService = c.services[0];
      const rawNik = c.nikEncrypted ? decryptSensitive(c.nikEncrypted) : null;
      return {
        ...c,
        nikMasked: rawNik ? maskNik(rawNik) : null,
        nikEncrypted: undefined,
        passwordHash: undefined,
        activeService: activeService
          ? {
              id: activeService.id,
              packageId: activeService.packageId,
              packageName: activeService.package.name,
              speedMbps: activeService.package.speedMbps,
              monthlyFee: activeService.customMonthlyFee ?? activeService.package.monthlyFee,
              odpPortId: activeService.odpPortId || null,
              odpId: activeService.odpPort?.odp?.id || null,
              odpCode: activeService.odpPort?.odp?.code || null,
              regionId: activeService.odpPort?.odp?.odc?.region?.id || null,
              regionName: activeService.odpPort?.odp?.odc?.region?.name || null,
              portNumber: activeService.odpPort?.portNumber || null,
              pppoeUsername: activeService.pppoeUsername || null,
              hasPppoePassword: Boolean(activeService.pppoePasswordEncrypted),
              serviceType: activeService.serviceType,
              status: activeService.status
            }
          : null,
        devices: c.devices
      };
    });

    const isUnlimited =
      billingModel === 'PER_SUBSCRIBER' ||
      String(tenantInfo?.planTier) === 'PER_SUBSCRIBER' ||
      (tenantInfo?.maxCustomers ?? 0) <= 0;

    return {
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1)
      },
      summary: {
        totalCustomers,
        activeCount: countsByStatus[CustomerStatus.ACTIVE] || 0,
        isolatedCount: countsByStatus[CustomerStatus.ISOLATED] || 0,
        waitingConfirmationCount: countsByStatus[CustomerStatus.WAITING_CONFIRMATION] || 0,
        maxCustomers: tenantInfo?.maxCustomers ?? 0,
        planTier: tenantInfo?.planTier || 'STARTER',
        billingModel,
        isUnlimited
      }
    };
  }

  /**
   * Get Customer Detail by ID
   */
  async getCustomerById(tenantId: string, id: string) {
    const customer = await prisma.customer.findUnique({
      where: { id, tenantId },
      include: {
        services: {
          include: {
            package: true,
            odpPort: {
              include: {
                odp: {
                  include: { odc: { include: { region: true } } }
                }
              }
            }
          }
        },
        devices: true,
        invoices: {
          orderBy: { issueDate: 'desc' },
          take: 12
        },
        payments: {
          orderBy: { paidAt: 'desc' },
          take: 12
        }
      }
    });

    if (!customer) throw httpError('Pelanggan tidak ditemukan', 404);

    const rawNik = customer.nikEncrypted ? decryptSensitive(customer.nikEncrypted) : null;
    const hasKtpCol = await ensureKtpImageUrlColumn();
    const ktpRows = hasKtpCol
      ? await prisma.$queryRawUnsafe<Array<{ ktp_image_url: string | null }>>(
          `SELECT ktp_image_url FROM customers WHERE id = $1 AND "tenantId" = $2 LIMIT 1;`,
          customer.id,
          tenantId
        ).catch(() => [])
      : [];
    const ktpImageUrl = ktpRows?.[0]?.ktp_image_url || null;

    return {
      ...customer,
      ktpImageUrl,
      services: customer.services.map((s) => ({
        ...s,
        pppoePasswordEncrypted: undefined,
        hasPppoePassword: Boolean(s.pppoePasswordEncrypted)
      })),
      nikMasked: rawNik ? maskNik(rawNik) : null,
      nikEncrypted: undefined,
      passwordHash: undefined
    };
  }

  /**
   * Reveal decrypted PPPoE Secret (strictly OWNER & TECHNICIAN, logged in AuditLog)
   */
  async getPppoeSecret(tenantId: string, customerId: string, actorUserId?: string) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId, tenantId },
      select: {
        id: true,
        customerNumber: true,
        fullName: true,
        services: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            pppoeUsername: true,
            pppoePasswordEncrypted: true
          }
        }
      }
    });

    if (!customer) {
      const err: any = new Error('Pelanggan tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    const svc = customer.services[0];
    const pppoePassword = svc?.pppoePasswordEncrypted
      ? decryptSensitive(svc.pppoePasswordEncrypted)
      : null;

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: actorUserId || null,
        action: AuditAction.UPDATE,
        entity: 'CUSTOMER_PPPOE_SECRET',
        entityId: customer.id,
        details: JSON.stringify({
          action: 'VIEW_PPPOE_SECRET',
          customerNumber: customer.customerNumber,
          pppoeUsername: svc?.pppoeUsername || null
        })
      }
    });

    return {
      pppoeUsername: svc?.pppoeUsername || null,
      pppoePassword: pppoePassword || null,
      hasPppoePassword: Boolean(svc?.pppoePasswordEncrypted)
    };
  }

  /**
   * Update Customer Details
   */
  async updateCustomer(
    tenantId: string,
    id: string,
    input: {
      fullName: string;
      phone: string;
      altPhone?: string | null;
      email?: string | null;
      installationAddress: string;
      rtRw?: string | null;
      village?: string | null;
      district?: string | null;
      regency?: string | null;
      province?: string | null;
      notes?: string | null;
      packageId?: string;
      odpPortId?: string | null;
      pppoeUsername?: string | null;
      pppoePassword?: string | null;
      deviceModel?: string | null;
      deviceSerialNumber?: string | null;
      deviceType?: string | null;
      deviceMac?: string | null;
      cableDetails?: string | null;
      newPassword?: string;
      confirmNewPassword?: string;
    },
    staffUserId?: string,
    actorRole?: UserRoleType
  ) {
    const customer = await prisma.customer.findUnique({
      where: { id, tenantId },
      include: {
        services: true
      }
    });

    if (!customer) throw httpError('Pelanggan tidak ditemukan', 404);

    let newPasswordHash: string | undefined;
    if (input.newPassword && input.newPassword.length > 0) {
      if (actorRole !== UserRoleType.OWNER && actorRole !== UserRoleType.SUPER_ADMIN) {
        const err: any = new Error('Hanya Owner / Pimpinan ISP yang berwenang mengubah password login pelanggan');
        err.statusCode = 403;
        throw err;
      }
      if (input.newPassword.length < 6) {
        const err: any = new Error('Password baru pelanggan minimal 6 karakter');
        err.statusCode = 400;
        throw err;
      }
      if (input.newPassword.length > 64) {
        const err: any = new Error('Password baru pelanggan maksimal 64 karakter');
        err.statusCode = 400;
        throw err;
      }
      if (input.confirmNewPassword !== undefined && input.newPassword !== input.confirmNewPassword) {
        const err: any = new Error('Konfirmasi password baru pelanggan tidak cocok');
        err.statusCode = 400;
        throw err;
      }
      newPasswordHash = await bcrypt.hash(input.newPassword, 10);
    }

    return prisma.$transaction(async (tx) => {
      // 1. Update Customer personal, address & optional portal password
      const updatedCustomer = await tx.customer.update({
        where: { id, tenantId },
        data: {
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
          altPhone: input.altPhone ? input.altPhone.trim() : null,
          email: input.email ? input.email.trim() : null,
          installationAddress: input.installationAddress.trim(),
          rtRw: input.rtRw || null,
          village: input.village || customer.village,
          district: input.district || customer.district,
          regency: input.regency || customer.regency,
          province: input.province || customer.province,
          notes: input.notes !== undefined ? input.notes : customer.notes,
          ...(newPasswordHash ? { passwordHash: newPasswordHash, firstLogin: false } : {})
        }
      });

      // 2. Handle package / ODP port / PPPoE update if services exist
      const activeService = customer.services[0];
      let pppoePasswordChanged = false;
      if (activeService) {
        let newPackageFee = activeService.customMonthlyFee;
        const targetPackageId = input.packageId || activeService.packageId;
        if (input.packageId && input.packageId !== activeService.packageId) {
          const pkg = await tx.servicePackage.findUnique({
            where: { id: input.packageId, tenantId }
          });
          if (!pkg) {
            const err: any = new Error('Paket layanan tidak ditemukan atau bukan milik ISP Anda');
            err.statusCode = 404;
            throw err;
          }
          newPackageFee = pkg.monthlyFee;
        }

        // Port change logic (tenant-scoped & atomic):
        const targetPortId =
          input.odpPortId !== undefined
            ? input.odpPortId
              ? input.odpPortId
              : null
            : activeService.odpPortId;

        // Validate region-scoped package compatibility when package or port changes
        if (input.packageId !== undefined || input.odpPortId !== undefined) {
          await this.assertPackageAllowedForPortRegion(tx, tenantId, targetPackageId, targetPortId);
        }

        if (input.odpPortId !== undefined && targetPortId !== activeService.odpPortId) {
          // Free old port
          if (activeService.odpPortId) {
            await tx.odpPort.updateMany({
              where: { id: activeService.odpPortId, odp: { tenantId } },
              data: { isUsed: false, customerServiceId: null }
            });
          }
          // Claim new port if provided
          if (targetPortId) {
            const claimed = await tx.odpPort.updateMany({
              where: { id: targetPortId, isUsed: false, odp: { tenantId } },
              data: { isUsed: true, customerServiceId: activeService.id }
            });
            if (claimed.count === 0) {
              const err: any = new Error('Port ODP tujuan tidak tersedia atau bukan milik ISP Anda');
              err.statusCode = 409;
              throw err;
            }
          }
        }

        let nextPppoeUsername = activeService.pppoeUsername;
        if (input.pppoeUsername !== undefined) {
          const cleaned = input.pppoeUsername ? input.pppoeUsername.trim() : '';
          if (cleaned && !/^[a-zA-Z0-9._@-]{1,64}$/.test(cleaned)) {
            const err: any = new Error(
              'Username PPPoE hanya boleh huruf, angka, titik, garis bawah, strip, atau @ (maks. 64 karakter)'
            );
            err.statusCode = 400;
            throw err;
          }
          if (cleaned) {
            const dup = await tx.customerService.findFirst({
              where: {
                tenantId,
                id: { not: activeService.id },
                pppoeUsername: { equals: cleaned, mode: 'insensitive' }
              },
              include: { customer: { select: { fullName: true, customerNumber: true } } }
            });
            if (dup) {
              const err: any = new Error(
                `Username PPPoE "${cleaned}" sudah digunakan oleh ${dup.customer.fullName} (${dup.customer.customerNumber})`
              );
              err.statusCode = 409;
              throw err;
            }
          }
          nextPppoeUsername = cleaned || null;
        }

        let nextPppoePasswordEncrypted = activeService.pppoePasswordEncrypted;
        if (input.pppoePassword !== undefined && input.pppoePassword !== null && input.pppoePassword !== '') {
          if (input.pppoePassword.length < 4 || input.pppoePassword.length > 64) {
            const err: any = new Error('Password PPPoE harus antara 4 hingga 64 karakter');
            err.statusCode = 400;
            throw err;
          }
          nextPppoePasswordEncrypted = encryptSensitive(input.pppoePassword);
          pppoePasswordChanged = true;
        }

        await tx.customerService.update({
          where: { id: activeService.id },
          data: {
            packageId: targetPackageId,
            customMonthlyFee: newPackageFee,
            odpPortId: targetPortId,
            pppoeUsername: nextPppoeUsername,
            pppoePasswordEncrypted: nextPppoePasswordEncrypted
          }
        });
      }

      // 3. Handle Device update or creation
      if (input.deviceModel !== undefined || input.deviceSerialNumber !== undefined || input.cableDetails !== undefined) {
        const existingDevice = await tx.device.findFirst({
          where: { customerId: id, tenantId }
        });

        if (existingDevice) {
          await tx.device.update({
            where: { id: existingDevice.id },
            data: {
              brandModel: input.deviceModel ? input.deviceModel.trim() : existingDevice.brandModel,
              serialNumber: input.deviceSerialNumber ? input.deviceSerialNumber.trim() : existingDevice.serialNumber,
              macAddress: input.deviceMac !== undefined ? (input.deviceMac ? input.deviceMac.trim() : null) : existingDevice.macAddress,
              cableDetails: input.cableDetails !== undefined ? (input.cableDetails ? input.cableDetails.trim() : null) : existingDevice.cableDetails
            }
          });
        } else if (input.deviceModel || input.deviceSerialNumber || input.cableDetails) {
          await tx.device.create({
            data: {
              tenantId,
              customerId: id,
              deviceType: input.deviceType || 'ONT/Modem',
              brandModel: input.deviceModel ? input.deviceModel.trim() : 'ONT Standar FTTH',
              serialNumber: input.deviceSerialNumber ? input.deviceSerialNumber.trim() : `SN-${Date.now().toString().slice(-8)}`,
              macAddress: input.deviceMac ? input.deviceMac.trim() : null,
              cableDetails: input.cableDetails ? input.cableDetails.trim() : null,
              ownership: DeviceOwnership.ISP_OWNED
            }
          });
        }
      }

      // Record audit log (exclude raw password keys)
      const safeUpdatedFields = Object.keys(input).filter(
        (k) => k !== 'newPassword' && k !== 'confirmNewPassword' && k !== 'pppoePassword'
      );
      if (newPasswordHash) safeUpdatedFields.push('portalPasswordChanged');
      if (pppoePasswordChanged) safeUpdatedFields.push('pppoePasswordChanged');

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: staffUserId,
          action: AuditAction.UPDATE,
          entity: 'CUSTOMER',
          entityId: id,
          details: JSON.stringify({
            updatedFields: safeUpdatedFields,
            passwordUpdated: Boolean(newPasswordHash),
            customerNumber: customer.customerNumber
          })
        }
      });

      return updatedCustomer;
    });
  }

  /**
   * Update Customer Status (e.g. Activate, Isolate, Reactivate, Terminate)
   */
  async updateStatus(
    tenantId: string,
    customerId: string,
    newStatus: CustomerStatus,
    reason?: string,
    actorStaffId?: string
  ) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId, tenantId },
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

    if (!customer) throw httpError('Pelanggan tidak ditemukan', 404);

    const oldStatus = customer.status;

    // Ensure terminated_at column once outside the transaction (avoids ACCESS EXCLUSIVE locks per request)
    await ensureTerminatedAtColumn();

    return prisma.$transaction(async (tx) => {
      const updated = await tx.customer.update({
        where: { id: customerId },
        data: {
          status: newStatus,
          notes: reason ? `${customer.notes || ''}\n[Status ${newStatus}]: ${reason}`.trim() : customer.notes
        }
      });

      // Update primary service status as well
      if (customer.services.length > 0) {
        await tx.customerService.updateMany({
          where: { customerId: customer.id },
          data: {
            status: newStatus,
            ...(newStatus === CustomerStatus.ACTIVE && !customer.services[0].activatedAt
              ? { activatedAt: new Date() }
              : {})
          }
        });
      }

      // If terminated, release ODP port AND clear customerService.odpPortId (@unique) so the port can be reused
      let earlyTerminationPenaltyInvoice: any = null;
      if (newStatus === CustomerStatus.TERMINATED) {
        const primaryService =
          customer.services.find((s) => s.odpPort?.odp?.odc?.region) || customer.services[0];
        const regionObj = primaryService?.odpPort?.odp?.odc?.region || null;
        const odpCodeSnap = primaryService?.odpPort?.odp?.code || null;

        for (const s of customer.services) {
          if (s.odpPortId) {
            await tx.odpPort.updateMany({
              where: { id: s.odpPortId, odp: { tenantId } },
              data: { isUsed: false, customerServiceId: null }
            });
            await tx.customerService.update({
              where: { id: s.id },
              data: { odpPortId: null }
            });
          }
        }

        // Apply early-termination penalty if leaving ACTIVE/ISOLATED with tenure <= minSubscriptionMonths (default 6 months)
        if (oldStatus === CustomerStatus.ACTIVE || oldStatus === CustomerStatus.ISOLATED) {
          const regionCycle = regionObj?.id
            ? await tx.billingCycleConfig.findFirst({ where: { tenantId, regionId: regionObj.id } })
            : null;
          const defaultCycle = await tx.billingCycleConfig.findFirst({ where: { tenantId, regionId: null } });
          const effectiveCycle = regionCycle || defaultCycle;
          const penaltyAmount = Math.max(0, Number(effectiveCycle?.penaltyAmount ?? 0));
          const minMonths = Math.max(0, Number(effectiveCycle?.minSubscriptionMonths ?? 6));

          if (penaltyAmount > 0 && minMonths > 0) {
            const startDate = primaryService?.activatedAt || customer.createdAt;
            const now = new Date();
            const tenureMonths =
              (now.getFullYear() - startDate.getFullYear()) * 12 +
              (now.getMonth() - startDate.getMonth()) -
              (now.getDate() < startDate.getDate() ? 1 : 0);
            const normalizedTenure = Math.max(0, tenureMonths);

            if (normalizedTenure <= minMonths) {
              const yyyymm = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit'
              }).format(now);
              const cleanPeriod = yyyymm.replace('-', '');
              const seqPrefix = `INV-${cleanPeriod}-`;
              const seqRows: Array<{ max_seq: number | null }> = await tx.$queryRawUnsafe(
                `SELECT MAX(CAST(SPLIT_PART("invoiceNumber", '-', 3) AS INTEGER)) AS max_seq
                 FROM invoices
                 WHERE "tenantId" = $1
                   AND "invoiceNumber" LIKE $2
                   AND SPLIT_PART("invoiceNumber", '-', 3) ~ '^[0-9]+$';`,
                tenantId,
                `${seqPrefix}%`
              );
              const invoiceNumber = `${seqPrefix}${String(Number(seqRows?.[0]?.max_seq || 0) + 1).padStart(4, '0')}`;
              // Use distinct period tag if a non-VOID invoice already exists for this month
              const hasCurrentInv = await tx.invoice.findFirst({
                where: {
                  tenantId,
                  customerId: customer.id,
                  billingPeriod: yyyymm,
                  status: { not: InvoiceStatus.VOID }
                },
                select: { id: true }
              });
              const billingPeriod = hasCurrentInv ? `${yyyymm}-TERM` : yyyymm;
              const dueDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

              earlyTerminationPenaltyInvoice = await tx.invoice.create({
                data: {
                  tenantId,
                  customerId: customer.id,
                  invoiceNumber,
                  billingPeriod,
                  customerNumberSnap: customer.customerNumber,
                  customerNameSnap: customer.fullName,
                  customerPhoneSnap: customer.phone,
                  regionIdSnap: regionObj?.id || null,
                  regionNameSnap: regionObj?.name || null,
                  odpCodeSnap,
                  packageNameSnap: 'Denda Berhenti Dini',
                  packageFeeSnap: penaltyAmount,
                  subtotal: penaltyAmount,
                  discount: 0,
                  penaltyFee: penaltyAmount,
                  taxAmount: 0,
                  totalAmount: penaltyAmount,
                  paidAmount: 0,
                  remainingAmount: penaltyAmount,
                  status: InvoiceStatus.ISSUED,
                  issueDate: now,
                  dueDate,
                  notes: `Denda berhenti berlangganan dini (lama berlangganan: ${normalizedTenure} bulan <= batas minimum ${minMonths} bulan)`
                }
              });

              await tx.invoiceItem.create({
                data: {
                  invoiceId: earlyTerminationPenaltyInvoice.id,
                  description: `Denda Berhenti Dini (Berlangganan ${normalizedTenure} bln ≤ ${minMonths} bln)`,
                  amount: penaltyAmount,
                  itemType: 'PENALTY'
                }
              });
            }
          }
        }
      }

      // Track terminated_at timestamp for accurate monthly churn / nonaktif reporting
      try {
        if (newStatus === CustomerStatus.TERMINATED) {
          await tx.$executeRawUnsafe(
            `UPDATE customers SET terminated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
            customerId
          );
        } else if (oldStatus === CustomerStatus.TERMINATED && newStatus === CustomerStatus.ACTIVE) {
          await tx.$executeRawUnsafe(
            `UPDATE customers SET terminated_at = NULL WHERE id = $1;`,
            customerId
          );
        }
      } catch {
        // non-fatal
      }

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorStaffId,
          action:
            newStatus === CustomerStatus.ISOLATED
              ? AuditAction.ISOLATE
              : newStatus === CustomerStatus.ACTIVE
              ? AuditAction.REACTIVATE
              : AuditAction.STATUS_CHANGE,
          entity: 'CUSTOMER',
          entityId: customerId,
          details: JSON.stringify({
            oldStatus,
            newStatus,
            reason,
            ...(earlyTerminationPenaltyInvoice
              ? {
                  earlyTerminationPenaltyInvoiceId: earlyTerminationPenaltyInvoice.id,
                  earlyTerminationPenaltyAmount: earlyTerminationPenaltyInvoice.totalAmount
                }
              : {})
          })
        }
      });

      return earlyTerminationPenaltyInvoice
        ? { ...updated, earlyTerminationPenaltyInvoice }
        : updated;
    });
  }

  async deleteCustomer(tenantId: string, id: string, actorStaffId?: string) {
    const customer = await prisma.customer.findUnique({
      where: { id, tenantId },
      include: {
        services: {
          orderBy: { createdAt: 'desc' },
          include: {
            odpPort: {
              include: {
                odp: {
                  include: {
                    odc: { include: { region: true } }
                  }
                }
              }
            }
          }
        },
        invoices: {
          where: {
            status: {
              in: [
                InvoiceStatus.DRAFT,
                InvoiceStatus.ISSUED,
                InvoiceStatus.PARTIALLY_PAID,
                InvoiceStatus.OVERDUE
              ]
            }
          }
        },
        payments: {
          where: { status: 'PENDING_VERIFICATION' }
        }
      }
    });

    if (!customer) {
      const err: any = new Error('Pelanggan tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }
    if (customer.invoices && customer.invoices.length > 0) {
      const err: any = new Error(
        `Pelanggan tidak dapat dihapus karena masih memiliki ${customer.invoices.length} tagihan belum lunas`
      );
      err.statusCode = 409;
      throw err;
    }
    if (customer.payments && customer.payments.length > 0) {
      const err: any = new Error(
        `Pelanggan tidak dapat dihapus karena masih memiliki ${customer.payments.length} laporan/setoran pembayaran menunggu verifikasi`
      );
      err.statusCode = 409;
      throw err;
    }

    const regionService =
      customer.services.find((s) => s.odpPort?.odp?.odc?.region) || customer.services[0];
    const snapRegion = regionService?.odpPort?.odp?.odc?.region || null;
    const snapOdpCode = regionService?.odpPort?.odp?.code || null;

    return prisma.$transaction(async (tx) => {
      // 1. Preserve immutable snapshots on ALL historical invoices & payments before deleting customer
      await tx.invoice.updateMany({
        where: { tenantId, customerId: id, customerNumberSnap: null },
        data: { customerNumberSnap: customer.customerNumber }
      });
      await tx.invoice.updateMany({
        where: { tenantId, customerId: id, customerNameSnap: null },
        data: { customerNameSnap: customer.fullName }
      });
      await tx.invoice.updateMany({
        where: { tenantId, customerId: id, customerPhoneSnap: null },
        data: { customerPhoneSnap: customer.phone }
      });
      if (snapRegion) {
        await tx.invoice.updateMany({
          where: { tenantId, customerId: id, regionIdSnap: null },
          data: { regionIdSnap: snapRegion.id, regionNameSnap: snapRegion.name }
        });
      }
      if (snapOdpCode) {
        await tx.invoice.updateMany({
          where: { tenantId, customerId: id, odpCodeSnap: null },
          data: { odpCodeSnap: snapOdpCode }
        });
      }

      await tx.payment.updateMany({
        where: { tenantId, customerId: id, customerNumberSnap: null },
        data: { customerNumberSnap: customer.customerNumber }
      });
      await tx.payment.updateMany({
        where: { tenantId, customerId: id, customerNameSnap: null },
        data: { customerNameSnap: customer.fullName }
      });
      if (snapRegion) {
        await tx.payment.updateMany({
          where: { tenantId, customerId: id, regionIdSnap: null },
          data: { regionIdSnap: snapRegion.id, regionNameSnap: snapRegion.name }
        });
      }

      // 2. Release all assigned ODP ports & clear odpPortId
      for (const s of customer.services) {
        if (s.odpPortId) {
          await tx.odpPort.updateMany({
            where: { id: s.odpPortId, odp: { tenantId } },
            data: { isUsed: false, customerServiceId: null }
          });
        }
      }

      // 3. Delete customer services, devices, consents (invoices & payments remain permanently via ON DELETE SET NULL!)
      await tx.device.deleteMany({ where: { customerId: id, tenantId } });
      await tx.consentRecord.deleteMany({ where: { customerId: id, tenantId } });
      await tx.customerService.deleteMany({ where: { customerId: id, tenantId } });

      // 4. Record Audit Log
      const [preservedInvoices, preservedPayments] = await Promise.all([
        tx.invoice.count({ where: { tenantId, customerId: id } }),
        tx.payment.count({ where: { tenantId, customerId: id } })
      ]);

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorStaffId || null,
          action: AuditAction.DELETE,
          entity: 'CUSTOMER',
          entityId: id,
          details: JSON.stringify({
            customerNumber: customer.customerNumber,
            fullName: customer.fullName,
            preservedInvoices,
            preservedPayments
          })
        }
      });

      // 5. Permanently delete customer PII (financial ledger stays intact with customerId = null + snapshots)
      return tx.customer.delete({ where: { id, tenantId } });
    });
  }
}

