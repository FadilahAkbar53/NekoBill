import { prisma } from '../../lib/prisma.js';

async function main() {
  console.log('Testing DB connection...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS saas_plans (
      id VARCHAR(36) PRIMARY KEY,
      code VARCHAR(50) UNIQUE NOT NULL,
      name VARCHAR(100) NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      billing_cycle VARCHAR(50) DEFAULT 'MONTHLY',
      max_customers INTEGER NOT NULL,
      max_staff INTEGER NOT NULL,
      max_routers INTEGER DEFAULT 1,
      description TEXT,
      features JSONB DEFAULT '[]'::jsonb,
      is_popular BOOLEAN DEFAULT false,
      badge_text VARCHAR(50),
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log('Table saas_plans created or verified.');

  // Check if plans exist
  const countRes: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int as count FROM saas_plans;`);
  const count = countRes[0]?.count ?? 0;
  console.log('Current saas_plans count:', count);

  if (count === 0) {
    console.log('Seeding initial SaaS plans...');
    await prisma.$executeRawUnsafe(`
      INSERT INTO saas_plans (id, code, name, price, billing_cycle, max_customers, max_staff, max_routers, description, features, is_popular, badge_text, sort_order)
      VALUES 
      (
        'plan-starter',
        'STARTER',
        'STARTER',
        150000,
        'MONTHLY',
        100,
        2,
        1,
        'Untuk ISP Rintisan',
        '["Maksimal 100 Pelanggan Aktif", "Maksimal 2 Akun Staf / Kasir", "1 Router MikroTik / OLT", "Portal Pelanggan Web", "Billing Otomatis & Faktur PDF"]'::jsonb,
        false,
        null,
        1
      ),
      (
        'plan-business',
        'BUSINESS',
        'BUSINESS',
        450000,
        'MONTHLY',
        500,
        10,
        5,
        'Untuk ISP Berkembang',
        '["Maksimal 500 Pelanggan Aktif", "Maksimal 10 Akun Staf / Teknisi", "Multi Router MikroTik & Pemetaan ODP", "Notifikasi Reminder WhatsApp Tagihan", "Laporan Keuangan Lengkap & Export PDF"]'::jsonb,
        true,
        'PALING POPULER',
        2
      ),
      (
        'plan-pro',
        'PRO',
        'PRO ENTERPRISE',
        1200000,
        'MONTHLY',
        2000,
        30,
        20,
        'Skala Besar',
        '["Maksimal 2.000 Pelanggan Aktif", "Maksimal 30 Akun Staf & Teknisi", "Unlimited ODP Mapping & Fiber Core Trace", "Payment Gateway Terintegrasi Otomatis", "Prioritas Bantuan Support Teknis 24/7"]'::jsonb,
        false,
        '★ PRO ENTERPRISE',
        3
      );
    `);
    console.log('Seeded 3 standard SaaS plans successfully.');
  }

  const plans = await prisma.$queryRawUnsafe(`SELECT * FROM saas_plans ORDER BY sort_order ASC;`);
  console.log('Plans:', plans);
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
