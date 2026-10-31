import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database for Sistem Billing ISP FTTH...');

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Demo Tenant
  const tenant = await prisma.tenant.upsert({
    where: { code: 'nekonet' },
    update: {},
    create: {
      name: 'PT Neko Fiber Solusindo (NekoNet)',
      code: 'nekonet',
      subdomain: 'nekonet',
      status: 'ACTIVE',
      planTier: 'BUSINESS',
      phone: '081234567890',
      email: 'admin@nekonet.id',
      address: 'Jl. Raya Fiber Optik No. 88, Bandung',
      invoiceHeader: 'NekoNet Broadband Fiber - Cepat, Stabil, Tanpa Batas',
      invoiceFooter: 'Terima kasih atas kepercayaan Anda menggunakan layanan NekoNet.',
      maxCustomers: 500,
      maxStaff: 10
    }
  });

  console.log(`✅ Tenant: ${tenant.name} (${tenant.code})`);

  // 2. Create Users (Owner, Kasir, Teknisi)
  await prisma.user.upsert({
    where: { email: 'owner@nekonet.id' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'owner@nekonet.id',
      passwordHash,
      fullName: 'Budi Santoso (Owner)',
      phone: '081234567891',
      role: 'OWNER'
    }
  });

  await prisma.user.upsert({
    where: { email: 'kasir@nekonet.id' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'kasir@nekonet.id',
      passwordHash,
      fullName: 'Siti Aminah (Kasir / Admin Billing)',
      phone: '081234567892',
      role: 'STAFF',
      subRole: 'BILLING_ADMIN'
    }
  });

  await prisma.user.upsert({
    where: { email: 'teknisi@nekonet.id' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'teknisi@nekonet.id',
      passwordHash,
      fullName: 'Agus Pratama (Teknisi Jaringan)',
      phone: '081234567893',
      role: 'STAFF',
      subRole: 'TECHNICIAN'
    }
  });

  // 3. Billing Cycle Config
  const existingCycle = await prisma.billingCycleConfig.findFirst({
    where: { tenantId: tenant.id, regionId: null }
  });

  if (!existingCycle) {
    await prisma.billingCycleConfig.create({
      data: {
        tenantId: tenant.id,
        regionId: null,
        mode: 'FIXED_DATE',
        issueDay: 1,
        dueDaysOffset: 10,
        gracePeriodDays: 3,
        enableProrate: false,
        penaltyAmount: 10000,
        taxPercentage: 0
      }
    });
  }

  // 4. Payment Methods
  const existingMethods = await prisma.paymentMethod.count({ where: { tenantId: tenant.id } });
  if (existingMethods === 0) {
    await prisma.paymentMethod.createMany({
      data: [
        {
          tenantId: tenant.id,
          name: 'Transfer Bank BCA',
          type: 'BANK_TRANSFER',
          provider: 'BCA',
          accountNumber: '1234567890',
          accountHolder: 'PT NEKO FIBER SOLUSINDO',
          instructions: 'Cantumkan Nomor Pelanggan atau Nomor Invoice pada berita transfer',
          displayOrder: 1,
          isActive: true
        },
        {
          tenantId: tenant.id,
          name: 'QRIS NekoNet',
          type: 'QRIS_STATIC',
          provider: 'QRIS Nasional',
          instructions: 'Pindai kode QRIS menggunakan mobile banking atau e-wallet (GoPay/OVO/Dana/BCA/dll)',
          displayOrder: 2,
          isActive: true
        },
        {
          tenantId: tenant.id,
          name: 'Bayar Tunai di Kantor',
          type: 'CASH',
          instructions: 'Kunjungi kantor operasional NekoNet pada jam kerja 08:00 - 17:00 WIB',
          displayOrder: 3,
          isActive: true
        }
      ]
    });
  }

  // 5. Service Packages
  const pkg1 = await prisma.servicePackage.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Paket Home 20 Mbps' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Paket Home 20 Mbps',
      speedMbps: 20,
      monthlyFee: 165000,
      installationFeeDefault: 150000,
      serviceType: 'HOME',
      description: 'Cocok untuk 2-4 perangkat, browsing & streaming HD'
    }
  });

  const pkg2 = await prisma.servicePackage.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Paket Fast 50 Mbps' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Paket Fast 50 Mbps',
      speedMbps: 50,
      monthlyFee: 250000,
      installationFeeDefault: 150000,
      serviceType: 'HOME',
      description: 'Cocok untuk streaming 4K, game online, & multi-perangkat'
    }
  });

  await prisma.servicePackage.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Paket Bisnis 100 Mbps' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Paket Bisnis 100 Mbps',
      speedMbps: 100,
      monthlyFee: 500000,
      installationFeeDefault: 250000,
      serviceType: 'BUSINESS',
      description: 'Layanan dedicated dengan garansi SLA 99%'
    }
  });

  // 6. Network: Region, ODC, ODP
  const region1 = await prisma.region.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'BDG-UTARA' } },
    update: {},
    create: {
      tenantId: tenant.id,
      code: 'BDG-UTARA',
      name: 'Bandung Utara (Coblong, Dago)',
      description: 'Area operasional Bandung Utara'
    }
  });

  const odc1 = await prisma.odc.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'ODC-DAGO-01' } },
    update: {},
    create: {
      tenantId: tenant.id,
      regionId: region1.id,
      code: 'ODC-DAGO-01',
      name: 'ODC Simpang Dago',
      latitude: -6.8864,
      longitude: 107.6152
    }
  });

  const odp1 = await prisma.odp.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'ODP-DAGO-01/01' } },
    update: {},
    create: {
      tenantId: tenant.id,
      odcId: odc1.id,
      code: 'ODP-DAGO-01/01',
      name: 'ODP Jl. Kanayakan No. 5',
      totalPorts: 8,
      latitude: -6.887,
      longitude: 107.616
    }
  });

  // Check / Create 8 Ports for ODP
  const existingPorts = await prisma.odpPort.count({ where: { odpId: odp1.id } });
  if (existingPorts === 0) {
    for (let i = 1; i <= 8; i++) {
      await prisma.odpPort.create({
        data: {
          odpId: odp1.id,
          portNumber: i,
          isUsed: i <= 2
        }
      });
    }
  }

  // 7. Customers
  const custPasswordHash = await bcrypt.hash('123456', 10);

  const customer1 = await prisma.customer.upsert({
    where: {
      tenantId_customerNumber: {
        tenantId: tenant.id,
        customerNumber: 'CUST-202610-0001'
      }
    },
    update: {},
    create: {
      tenantId: tenant.id,
      customerNumber: 'CUST-202610-0001',
      fullName: 'Rian Hidayat',
      phone: '081298765432',
      email: 'rian@gmail.com',
      installationAddress: 'Jl. Kanayakan No. 12 RT 02/05',
      village: 'Dago',
      district: 'Coblong',
      regency: 'Kota Bandung',
      province: 'Jawa Barat',
      status: 'ACTIVE',
      passwordHash: custPasswordHash,
      firstLogin: false
    }
  });

  const port1 = await prisma.odpPort.findFirst({
    where: { odpId: odp1.id, portNumber: 1 }
  });

  const existingService = await prisma.customerService.findFirst({
    where: { customerId: customer1.id }
  });

  if (!existingService) {
    await prisma.customerService.create({
      data: {
        tenantId: tenant.id,
        customerId: customer1.id,
        packageId: pkg2.id,
        odpPortId: port1?.id,
        serviceType: 'HOME',
        customMonthlyFee: pkg2.monthlyFee,
        activatedAt: new Date('2026-09-01'),
        status: 'ACTIVE',
        pppoeUsername: 'neko_rian01'
      }
    });
  }

  // Check / Create unpaid invoice for customer1
  const existingInvoice = await prisma.invoice.findFirst({
    where: {
      tenantId: tenant.id,
      customerId: customer1.id,
      billingPeriod: '2026-10'
    }
  });

  if (!existingInvoice) {
    await prisma.invoice.create({
      data: {
        tenantId: tenant.id,
        customerId: customer1.id,
        invoiceNumber: 'INV-202610-0001',
        billingPeriod: '2026-10',
        packageNameSnap: pkg2.name,
        packageFeeSnap: pkg2.monthlyFee,
        subtotal: pkg2.monthlyFee,
        discount: 0,
        penaltyFee: 0,
        taxAmount: 0,
        totalAmount: pkg2.monthlyFee,
        paidAmount: 0,
        remainingAmount: pkg2.monthlyFee,
        status: 'ISSUED',
        issueDate: new Date('2026-10-01'),
        dueDate: new Date('2026-10-10'),
        items: {
          create: [
            {
              description: `Tagihan Internet ${pkg2.name} Periode 2026-10`,
              amount: pkg2.monthlyFee,
              itemType: 'PACKAGE'
            }
          ]
        }
      }
    });
  }

  console.log('🎉 Seeding successfully finished!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
