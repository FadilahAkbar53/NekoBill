import { z } from 'zod';
import {
  CustomerStatus,
  ServiceType,
  DeviceOwnership,
  PaymentMethodType,
  BillingCycleMode
} from '../enums.js';

export const staffLoginSchema = z.object({
  tenantCode: z.string().min(2, 'Kode ISP harus diisi'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter')
});

export const customerLoginSchema = z.object({
  tenantCode: z.string().min(2, 'Kode ISP harus diisi'),
  identifier: z.string().min(3, 'ID Pelanggan, No WhatsApp, atau Email harus diisi'),
  password: z.string().min(6, 'Password minimal 6 karakter')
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
  address: z.string().optional()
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
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  description: z.string().optional().nullable()
});

export const odpSchema = z.object({
  odcId: z.string().uuid('ODC harus dipilih'),
  code: z.string().min(2, 'Kode ODP minimal 2 karakter'),
  name: z.string().min(2, 'Nama ODP minimal 2 karakter'),
  totalPorts: z.number().int().min(4).max(64).default(8),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable()
});

export const servicePackageSchema = z.object({
  name: z.string().min(2, 'Nama paket minimal 2 karakter'),
  speedMbps: z.number().positive('Kecepatan harus lebih besar dari 0'),
  monthlyFee: z.number().min(0, 'Biaya bulanan tidak boleh negatif'),
  installationFeeDefault: z.number().min(0, 'Biaya instalasi tidak boleh negatif').default(0),
  serviceType: z.nativeEnum(ServiceType).default(ServiceType.HOME),
  isActive: z.boolean().default(true),
  description: z.string().optional().nullable()
});

export const customerRegisterSchema = z.object({
  // A. Data diri
  fullName: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
  nik: z.string().regex(/^\d{16}$/, 'NIK harus 16 digit').optional().or(z.literal('')),
  email: z.string().email('Format email tidak valid').optional().or(z.literal('')),
  phone: z.string().min(9, 'Nomor WhatsApp minimal 9 digit'),
  altPhone: z.string().optional().or(z.literal('')),
  ktpAddress: z.string().optional().or(z.literal('')),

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
  customMonthlyFee: z.number().optional().nullable(),
  desiredInstallDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),

  // D. Jaringan awal (opsional saat pendaftaran awal)
  odpPortId: z.string().uuid().optional().nullable(),

  // E. Informasi Alat / Perangkat (ONT/Modem, Kabel FO/LAN, SN)
  deviceModel: z.string().optional().nullable(),
  deviceSerialNumber: z.string().optional().nullable(),
  deviceType: z.string().optional().default('ONT/Modem'),
  deviceMac: z.string().optional().nullable(),
  cableDetails: z.string().optional().nullable(),

  // F. Persetujuan
  consentAgreed: z.boolean().refine((val) => val === true, {
    message: 'Persetujuan syarat dan ketentuan wajib dicentang'
  })
});

export const cashierPaymentRecordSchema = z.object({
  customerId: z.string().uuid('Pelanggan harus dipilih'),
  invoiceIds: z.array(z.string().uuid()).min(1, 'Minimal satu invoice harus dipilih'),
  amount: z.number().positive('Nominal pembayaran harus lebih besar dari 0'),
  methodType: z.nativeEnum(PaymentMethodType),
  methodName: z.string().min(2, 'Nama metode pembayaran harus diisi'),
  accountNumber: z.string().optional().nullable(),
  accountHolder: z.string().optional().nullable(),
  paidAt: z.string().default(() => new Date().toISOString()),
  notes: z.string().optional().nullable(),
  proofUrl: z.string().optional().nullable()
});

export const customerPaymentReportSchema = z.object({
  invoiceId: z.string().uuid('Invoice harus dipilih'),
  amount: z.number().positive('Nominal harus lebih dari 0'),
  paymentMethodId: z.string().uuid('Metode pembayaran harus dipilih'),
  proofUrl: z.string().min(5, 'Bukti pembayaran harus diunggah'),
  paidAt: z.string().default(() => new Date().toISOString()),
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
  taxPercentage: z.number().min(0).max(100).default(0)
});

