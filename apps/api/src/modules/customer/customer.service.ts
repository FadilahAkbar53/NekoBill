import { prisma } from '../../lib/prisma.js';
import { encryptSensitive, maskNik, decryptSensitive } from '../../lib/crypto.js';
import { customerRegisterSchema, CustomerStatus, AuditAction, DeviceOwnership } from '@isp/shared';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

export class CustomerService {
  /**
   * Check for duplicate warnings before or during registration
   */
  async checkDuplicates(
    tenantId: string,
    params: { phone: string; email?: string | null; nik?: string | null; address?: string | null }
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

    return warnings;
  }

  /**
   * Digital Customer Registration by ISP Staff
   */
  async registerCustomer(tenantId: string, input: z.infer<typeof customerRegisterSchema>, creatorStaffId?: string) {
    // 1. Check Tenant active customer limit against SaaS plan
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: {
            customers: { where: { status: CustomerStatus.ACTIVE } }
          }
        }
      }
    });

    if (!tenant) throw new Error('Tenant tidak ditemukan');
    if (tenant._count.customers >= tenant.maxCustomers) {
      throw new Error(`Batas kuota pelanggan aktif untuk paket SaaS Anda (${tenant.maxCustomers}) telah tercapai. Silakan upgrade paket.`);
    }

    // 2. Fetch service package
    const servicePkg = await prisma.servicePackage.findUnique({
      where: { id: input.packageId, tenantId }
    });
    if (!servicePkg) throw new Error('Paket layanan tidak ditemukan');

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

    // 4. Encrypt sensitive NIK
    const nikEncrypted = input.nik ? encryptSensitive(input.nik) : null;

    // 5. Default portal password: last 6 digits of phone number
    const defaultPassword = input.phone.slice(-6);
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // 6. Execute atomic transaction
    const initialStatus = input.initialStatus || CustomerStatus.SURVEY_PENDING;

    return prisma.$transaction(async (tx) => {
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
          firstLogin: true,
          notes: input.notes
        }
      });

      // Create CustomerService
      const customerService = await tx.customerService.create({
        data: {
          tenantId,
          customerId: customer.id,
          packageId: servicePkg.id,
          serviceType: input.serviceType,
          customMonthlyFee: input.customMonthlyFee || servicePkg.monthlyFee,
          status: initialStatus,
          activatedAt: initialStatus === CustomerStatus.ACTIVE ? new Date() : null,
          odpPortId: input.odpPortId || null
        }
      });

      // If ODP port selected, mark as used and assign
      if (input.odpPortId) {
        await tx.odpPort.update({
          where: { id: input.odpPortId },
          data: {
            isUsed: true,
            customerServiceId: customerService.id
          }
        });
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
            packageName: servicePkg.name
          })
        }
      });

      return {
        customer,
        customerService,
        defaultPortalPassword: defaultPassword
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
      page?: number;
      limit?: number;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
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
        { installationAddress: { contains: query.search, mode: 'insensitive' } }
      ];
    }

    if (query.packageId) {
      where.services = {
        some: { packageId: query.packageId }
      };
    }

    const [total, customers] = await Promise.all([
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
                  odp: { select: { id: true, code: true, name: true } }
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
      })
    ]);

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
              monthlyFee: activeService.customMonthlyFee || activeService.package.monthlyFee,
              odpPortId: activeService.odpPortId || null,
              odpId: activeService.odpPort?.odp?.id || null,
              odpCode: activeService.odpPort?.odp?.code || null,
              portNumber: activeService.odpPort?.portNumber || null,
              serviceType: activeService.serviceType,
              status: activeService.status
            }
          : null,
        devices: c.devices
      };
    });

    return {
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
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

    if (!customer) throw new Error('Pelanggan tidak ditemukan');

    const rawNik = customer.nikEncrypted ? decryptSensitive(customer.nikEncrypted) : null;

    return {
      ...customer,
      nikMasked: rawNik ? maskNik(rawNik) : null,
      passwordHash: undefined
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
      deviceModel?: string | null;
      deviceSerialNumber?: string | null;
      deviceType?: string | null;
      deviceMac?: string | null;
      cableDetails?: string | null;
    },
    staffUserId?: string
  ) {
    const customer = await prisma.customer.findUnique({
      where: { id, tenantId },
      include: {
        services: true
      }
    });

    if (!customer) throw new Error('Pelanggan tidak ditemukan');

    return prisma.$transaction(async (tx) => {
      // 1. Update Customer personal & address info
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
          notes: input.notes !== undefined ? input.notes : customer.notes
        }
      });

      // 2. Handle package / ODP port update if services exist
      const activeService = customer.services[0];
      if (activeService) {
        let newPackageFee = activeService.customMonthlyFee;
        if (input.packageId && input.packageId !== activeService.packageId) {
          const pkg = await tx.servicePackage.findUnique({
            where: { id: input.packageId, tenantId }
          });
          if (pkg) {
            newPackageFee = pkg.monthlyFee;
          }
        }

        // Port change logic:
        const targetPortId = input.odpPortId ? input.odpPortId : null;
        if (input.odpPortId !== undefined && targetPortId !== activeService.odpPortId) {
          // Free old port
          if (activeService.odpPortId) {
            await tx.odpPort.update({
              where: { id: activeService.odpPortId },
              data: { isUsed: false, customerServiceId: null }
            });
          }
          // Claim new port if provided
          if (targetPortId) {
            await tx.odpPort.update({
              where: { id: targetPortId },
              data: { isUsed: true, customerServiceId: activeService.id }
            });
          }
        }

        await tx.customerService.update({
          where: { id: activeService.id },
          data: {
            packageId: input.packageId || activeService.packageId,
            customMonthlyFee: newPackageFee,
            odpPortId: input.odpPortId !== undefined ? targetPortId : activeService.odpPortId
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

      // Record audit log
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: staffUserId,
          action: AuditAction.UPDATE,
          entity: 'CUSTOMER',
          entityId: id,
          details: JSON.stringify({
            updatedFields: Object.keys(input),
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
      include: { services: true }
    });

    if (!customer) throw new Error('Pelanggan tidak ditemukan');

    const oldStatus = customer.status;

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

      // If terminated, release ODP port so another customer can use it
      if (newStatus === CustomerStatus.TERMINATED) {
        for (const s of customer.services) {
          if (s.odpPortId) {
            await tx.odpPort.update({
              where: { id: s.odpPortId },
              data: { isUsed: false, customerServiceId: null }
            });
          }
        }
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
            reason
          })
        }
      });

      return updated;
    });
  }
}

