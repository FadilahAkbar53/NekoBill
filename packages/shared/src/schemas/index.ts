import { z } from 'zod';
import {
  CustomerStatus,
  ServiceType,
  DeviceOwnership,
  PaymentMethodType,
  BillingCycleMode,
  SaasPlanTier
} from '../enums.js';

export const staffLoginSchema = z.object({
  tenantCode: z.string().optional(),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter')
});

export const customerLoginSchema = z.object({
  tenantCode: z.string().optional(),
  identifier: z.string().min(1, 'ID Pelanggan, Nomor HP, atau Email harus diisi'),
  password: z.string().min(4, 'Password minimal 4 karakter')
});

export const tenantRegisterSchema = z.object({
  name: z.string().min(3, 'Nama ISP minimal 3 karakter'),
  code: z
    .string()
    .min(3, 'Kode ISP minimal 3 karakter')
    .max(20, 'Kode ISP maksimal 20 karakter')
    .regex(/^[a-z0-9-]+$/, 'Kode ISP hanya boleh huruf kecil, angka, dan strip'),
  ownerName: z.string().min(3, 'Nama pemilik minimal 3 karakter'),
  email: z.string().email('Format email tidak valid'),
  phone: z.string().min(9, 'Nomor WhatsApp minimal 9 digit'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  address: z.string().optional(),
  planTier: z.nativeEnum(SaasPlanTier).default(SaasPlanTier.STARTER)
});

export const regionSchema = z.object({
  code: z.string().min(2, 'Kode wilayah minimal 2 karakter'),
  name: z.string().min(3, 'Nama wilayah minimal 3 karakter'),
  description: z.string().optional()
});

export const odcSchema = z.object({
  regionId: z.string().uuid('Wilayah harus dipilih'),
  code: z.string().min(2, 'Kode ODC minimal 2 karakter'),
  name: z.string().min(2, 'Nama ODC minimal 2 karakter'),
  latitude: z.number().min(-90, 'Latitude harus antara -90 dan 90').max(90, 'Latitude harus antara -90 dan 90').optional().nullable(),
  longitude: z.number().min(-180, 'Longitude harus antara -180 dan 180').max(180, 'Longitude harus antara -180 dan 180').optional().nullable(),
  description: z.string().optional().nullable()
});

export const odpSchema = z.object({
  odcId: z.string().uuid('ODC harus dipilih'),
  code: z.string().min(2, 'Kode ODP minimal 2 karakter'),
  name: z.string().min(2, 'Nama ODP minimal 2 karakter'),
  totalPorts: z.number().int().min(4).max(64).default(8),
  latitude: z.number().min(-90, 'Latitude harus antara -90 dan 90').max(90, 'Latitude harus antara -90 dan 90').optional().nullable(),
  longitude: z.number().min(-180, 'Longitude harus antara -180 dan 180').max(180, 'Longitude harus antara -180 dan 180').optional().nullable()
});

const safeHttpOrUploadUrl = z
  .string()
  .refine(
    (v) =>
      v === '' ||
      v.startsWith('https://') ||
      v.startsWith('http://') ||
      v.startsWith('/uploads/'),
    'URL harus diawali https://, http://, atau /uploads/'
  );

const validDateString = z
  .string()
  .refine((v) => !isNaN(Date.parse(v)), 'Format tanggal tidak valid');

export const servicePackageSchema = z.object({
  name: z.string().min(2, 'Nama paket minimal 2 karakter'),
  speedMbps: z.number().positive('Kecepatan harus lebih besar dari 0'),
  monthlyFee: z.number().positive('Biaya bulanan harus lebih dari Rp 0 (tidak ada paket gratis)'),
  installationFeeDefault: z.number().min(0, 'Biaya instalasi tidak boleh negatif').default(0),
  serviceType: z.nativeEnum(ServiceType).default(ServiceType.HOME),
  isActive: z.boolean().default(true),
  description: z.string().optional().nullable(),
  qrisImageUrl: safeHttpOrUploadUrl.optional().nullable(),
  regionIds: z.array(z.string().uuid('ID wilayah tidak valid')).optional().default([])
});

export const customerRegisterSchema = z.object({
  // A. Data diri
  fullName: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
  nik: z.string().regex(/^\d{14,16}$/, 'NIK harus 14–16 digit').optional().or(z.literal('')),
  email: z.string().email('Format email tidak valid').optional().or(z.literal('')),
  phone: z.string().min(9, 'Nomor WhatsApp minimal 9 digit'),
  altPhone: z.string().optional().or(z.literal('')),
  ktpAddress: z.string().optional().or(z.literal('')),
  ktpImageUrl: z.string().max(1000).optional().or(z.literal('')).nullable(),

  // B. Alamat Pemasangan
  installationAddress: z.string().min(5, 'Alamat pemasangan minimal 5 karakter'),
  rtRw: z.string().optional().or(z.literal('')),
  village: z.string().min(2, 'Kelurahan/Desa harus diisi'),
  district: z.string().min(2, 'Kecamatan harus diisi'),
  regency: z.string().min(2, 'Kabupaten/Kota harus diisi'),
  province: z.string().min(2, 'Provinsi harus diisi'),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),

  // C. Layanan & Status Awal
  packageId: z.string().uuid('Paket layanan harus dipilih'),
  serviceType: z.nativeEnum(ServiceType).default(ServiceType.HOME),
  initialStatus: z.nativeEnum(CustomerStatus).default(CustomerStatus.SURVEY_PENDING),
  customMonthlyFee: z
    .number()
    .positive('Tarif khusus bulanan harus lebih dari Rp 0 (tidak ada paket gratis)')
    .optional()
    .nullable(),
  desiredInstallDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),

  // D. Jaringan awal (opsional saat pendaftaran awal)
  odpPortId: z.string().uuid().optional().nullable(),

  // D2. Kredensial PPPoE Secret (opsional)
  pppoeUsername: z
    .string()
    .trim()
    .max(64, 'Username PPPoE maksimal 64 karakter')
    .regex(/^[a-zA-Z0-9._@-]*$/, 'Username PPPoE hanya boleh huruf, angka, titik, garis bawah, strip, atau @')
    .optional()
    .or(z.literal(''))
    .nullable(),
  pppoePassword: z
    .string()
    .max(64, 'Password PPPoE maksimal 64 karakter')
    .optional()
    .or(z.literal(''))
    .nullable(),

  // E. Informasi Alat / Perangkat (ONT/Modem, Kabel FO/LAN, SN)
  deviceModel: z.string().optional().nullable(),
  deviceSerialNumber: z.string().optional().nullable(),
  deviceType: z.string().optional().default('ONT/Modem'),
  deviceMac: z.string().optional().nullable(),
  cableDetails: z.string().optional().nullable(),

  // F. Kredensial Login Portal Pelanggan (Opsional di API lama, wajib 2x di UI)
  portalPassword: z
    .string()
    .min(6, 'Password portal minimal 6 karakter')
    .max(64, 'Password portal maksimal 64 karakter')
    .optional()
    .or(z.literal('')),
  confirmPortalPassword: z.string().optional().or(z.literal('')),

  // G. Persetujuan
  consentAgreed: z.boolean().refine((val) => val === true, {
    message: 'Persetujuan syarat dan ketentuan wajib dicentang'
  })
}).superRefine((data, ctx) => {
  const pwd = data.portalPassword || '';
  const confirm = data.confirmPortalPassword || '';
  if ((pwd || confirm) && pwd !== confirm) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['confirmPortalPassword'],
      message: 'Konfirmasi password tidak cocok dengan password portal'
    });
  }
  const pppoePwd = data.pppoePassword || '';
  if (pppoePwd.length > 0 && pppoePwd.length < 4) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pppoePassword'],
      message: 'Password PPPoE minimal 4 karakter'
    });
  }
});

export const cashierPaymentRecordSchema = z.object({
  customerId: z.string().uuid('Pelanggan harus dipilih'),
  invoiceIds: z.array(z.string().uuid()).min(1, 'Minimal satu invoice harus dipilih'),
  amount: z.number().positive('Nominal pembayaran harus lebih besar dari 0'),
  paymentMethodId: z.string().uuid().optional().nullable(),
  methodType: z.nativeEnum(PaymentMethodType),
  methodName: z.string().min(2, 'Nama metode pembayaran harus diisi'),
  accountNumber: z.string().optional().nullable(),
  accountHolder: z.string().optional().nullable(),
  paidAt: validDateString.default(() => new Date().toISOString()),
  notes: z.string().optional().nullable(),
  proofUrl: safeHttpOrUploadUrl.optional().nullable(),
  settlementMode: z.enum(['PARTIAL', 'DISCOUNT_FULL']).optional().default('PARTIAL')
});

export const customerPaymentReportSchema = z.object({
  invoiceId: z.string().uuid('Invoice harus dipilih'),
  amount: z.number().positive('Nominal harus lebih dari 0'),
  paymentMethodId: z.string().uuid('Metode pembayaran harus dipilih'),
  proofUrl: z
    .string()
    .min(5, 'Bukti pembayaran harus diunggah')
    .refine(
      (v) => v.startsWith('https://') || v.startsWith('http://') || v.startsWith('/uploads/'),
      'URL bukti pembayaran tidak valid'
    ),
  paidAt: validDateString.default(() => new Date().toISOString()),
  notes: z.string().optional().nullable()
});

export const voidPaymentSchema = z.object({
  reason: z.string().min(5, 'Alasan pembatalan (void) minimal 5 karakter')
});

export const verifyPaymentSchema = z.object({
  action: z.enum(['CONFIRM', 'REJECT']),
  rejectionReason: z.string().optional(),
  notes: z.string().optional()
});

export const billingCycleConfigSchema = z.object({
  regionId: z.string().uuid().optional().nullable(),
  mode: z.nativeEnum(BillingCycleMode).default(BillingCycleMode.FIXED_DATE),
  issueDay: z.number().min(1).max(28).default(1),
  dueDaysOffset: z.number().min(1).max(30).default(10),
  gracePeriodDays: z.number().min(0).max(30).default(3),
  enableProrate: z.boolean().default(false),
  penaltyAmount: z.number().min(0).default(0),
  minSubscriptionMonths: z.number().int().min(0).max(60).default(6),
  taxPercentage: z.number().min(0).max(100).default(0),
  autoGenerateEnabled: z.boolean().default(false),
  autoGenerateDay: z.number().min(1).max(28).default(1)
});

export const manualInvoiceSchema = z.object({
  customerId: z.string().uuid('Pelanggan harus dipilih'),
  billingPeriod: z.string().regex(/^\d{4}-\d{2}$/, 'Format billingPeriod harus YYYY-MM'),
  dueDate: z.string().refine((v) => !isNaN(Date.parse(v)), 'Tanggal jatuh tempo tidak valid'),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(2, 'Deskripsi item minimal 2 karakter'),
        amount: z.number().positive('Nominal item harus lebih besar dari 0'),
        itemType: z
          .enum(['PACKAGE', 'INSTALLATION', 'PENALTY', 'DISCOUNT', 'TAX', 'OTHER'])
          .default('OTHER')
      })
    )
    .min(1, 'Minimal satu item tagihan wajib diisi'),
  notes: z.string().optional()
});

export const voidInvoiceSchema = z.object({
  reason: z.string().trim().min(5, 'Alasan pembatalan invoice minimal 5 karakter')
});

export const paymentMethodCreateSchema = z.object({
  name: z.string().trim().min(2, 'Nama metode pembayaran minimal 2 karakter'),
  type: z.nativeEnum(PaymentMethodType),
  provider: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  accountHolder: z.string().optional().nullable(),
  qrImageUrl: safeHttpOrUploadUrl.optional().nullable(),
  instructions: z.string().optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional()
});

export const paymentMethodUpdateSchema = paymentMethodCreateSchema.partial();

