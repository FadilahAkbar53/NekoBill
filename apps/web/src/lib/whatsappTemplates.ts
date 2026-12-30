import { formatRupiah } from './format';

const FALLBACK_ISP_NAME = 'Penyedia Layanan Internet';

export function getPortalLoginUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/login`;
  }
  return '/login';
}

export function sanitizeWaPhone(phone?: string | null): string {
  if (!phone) return '';
  let cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  }
  return cleaned;
}

export function buildWaUrl(phone: string | null | undefined, message: string): string {
  const cleanPhone = sanitizeWaPhone(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function resolveIspName(name?: string | null): string {
  const cleaned = String(name || '').trim();
  return cleaned || FALLBACK_ISP_NAME;
}

function formatPaymentMethodsBlock(
  paymentMethods?: Array<{
    name?: string | null;
    type?: string | null;
    accountNumber?: string | null;
    accountHolder?: string | null;
    isActive?: boolean;
  }>
): string {
  if (!paymentMethods || paymentMethods.length === 0) return '';
  const nonCash = paymentMethods.filter(
    (pm) => pm && pm.isActive !== false && pm.type !== 'CASH'
  );
  if (nonCash.length === 0) return '';
  const lines = nonCash.map((pm) => {
    const holder = pm.accountHolder ? ` a/n ${pm.accountHolder}` : '';
    const acc = pm.accountNumber ? `: ${pm.accountNumber}` : '';
    return `- ${pm.name || pm.type || 'Rekening'}${acc}${holder}`;
  });
  return `Metode Pembayaran:\n${lines.join('\n')}\n\n`;
}

const PORTAL_PAYMENT_STEPS =
  `Tata Cara Pembayaran Mandiri:\n` +
  `1. Lakukan login pada tab *Portal Pelanggan* menggunakan ID Pelanggan / No. WhatsApp / Email dan password Anda.\n` +
  `2. Pilih menu *Bayar & Konfirmasi Pembayaran*.\n` +
  `3. Pilih metode pembayaran dan lakukan transfer sesuai nominal sisa tagihan.\n` +
  `4. Unggah bukti pembayaran lalu klik konfirmasi untuk verifikasi kasir.`;

/**
 * A1: Pengingat Tagihan / Rincian Invoice (seragam untuk Dashboard, Detail Pelanggan, Laporan, Modal Invoice)
 */
export function buildInvoiceReminderMessage(params: {
  ispName?: string | null;
  customerName: string;
  customerNumber?: string | null;
  invoiceNumber?: string | null;
  invoiceNumbers?: string[];
  billingPeriod?: string | null;
  packageName?: string | null;
  totalAmount?: number | null;
  remainingAmount: number;
  dueDateLabel?: string | null;
  statusLabel?: string | null;
  paymentMethods?: Array<{
    name?: string | null;
    type?: string | null;
    accountNumber?: string | null;
    accountHolder?: string | null;
    isActive?: boolean;
  }>;
  portalUrl?: string;
}): string {
  const isp = resolveIspName(params.ispName);
  const idPart = params.customerNumber ? ` (ID: ${params.customerNumber})` : '';
  const detailLines: string[] = [];

  if (params.invoiceNumber) {
    detailLines.push(`No. Invoice   : ${params.invoiceNumber}`);
  } else if (params.invoiceNumbers && params.invoiceNumbers.length > 0) {
    detailLines.push(`No. Invoice   : ${params.invoiceNumbers.join(', ')}`);
  }
  if (params.billingPeriod) {
    detailLines.push(`Periode       : ${params.billingPeriod}`);
  }
  if (params.packageName) {
    detailLines.push(`Paket         : ${params.packageName}`);
  }
  if (params.totalAmount !== undefined && params.totalAmount !== null && params.totalAmount > 0) {
    detailLines.push(`Total Tagihan : ${formatRupiah(params.totalAmount)}`);
  }
  detailLines.push(`Sisa Tagihan  : ${formatRupiah(params.remainingAmount)}`);
  if (params.dueDateLabel) {
    detailLines.push(`Jatuh Tempo   : ${params.dueDateLabel}`);
  }
  if (params.statusLabel) {
    detailLines.push(`Status        : ${params.statusLabel}`);
  }

  const methodsBlock = formatPaymentMethodsBlock(params.paymentMethods);
  const portalUrl = params.portalUrl || getPortalLoginUrl();

  return (
    `Halo Pelanggan ${isp},\n\n` +
    `Yth. Bapak/Ibu *${params.customerName}*${idPart},\n` +
    `Berikut informasi tagihan layanan internet Anda:\n` +
    `---------------------------------------\n` +
    `${detailLines.join('\n')}\n` +
    `---------------------------------------\n` +
    `${methodsBlock}` +
    `${PORTAL_PAYMENT_STEPS}\n\n` +
    `Mohon lakukan pembayaran sebelum tanggal jatuh tempo agar layanan tetap aktif. Abaikan pesan ini apabila pembayaran telah diselesaikan. Terima kasih.\n\n` +
    `${portalUrl}`
  );
}

/**
 * A2/A3/A4/A5: Kuitansi Pembayaran (dinamis sesuai status: Lunas, Sebagian, Bayar Khusus & Lunas, Void)
 */
export function buildReceiptMessage(params: {
  ispName?: string | null;
  customerName: string;
  customerNumber?: string | null;
  receiptNumber: string;
  paidAtLabel: string;
  amount: number;
  methodName: string;
  methodType?: string | null;
  invoiceNumbers?: string[];
  isVoided?: boolean;
  voidReason?: string | null;
  isPartial?: boolean;
  remainingAmount?: number;
  discountAmount?: number;
  specialReason?: string | null;
  portalUrl?: string;
}): string {
  const isp = resolveIspName(params.ispName);
  const idPart = params.customerNumber ? ` (ID: ${params.customerNumber})` : '';
  const invLine =
    params.invoiceNumbers && params.invoiceNumbers.length > 0
      ? params.invoiceNumbers.join(', ')
      : '-';
  const methodLabel = params.methodType
    ? `${params.methodName} (${params.methodType})`
    : params.methodName;
  const portalUrl = params.portalUrl || getPortalLoginUrl();

  // A5: VOID
  if (params.isVoided) {
    return (
      `Halo Pelanggan ${isp},\n\n` +
      `Yth. Bapak/Ibu *${params.customerName}*${idPart},\n` +
      `Kami informasikan bahwa kuitansi pembayaran berikut telah *DIBATALKAN (VOID)*:\n` +
      `---------------------------------------\n` +
      `No. Kuitansi    : ${params.receiptNumber}\n` +
      `Nominal         : ${formatRupiah(params.amount)}\n` +
      `Alokasi Tagihan : ${invLine}\n` +
      `Alasan          : ${params.voidReason || 'Penyesuaian administrasi'}\n` +
      `---------------------------------------\n` +
      `Status tagihan terkait telah disesuaikan kembali pada sistem. Apabila Anda memerlukan informasi lebih lanjut, silakan hubungi layanan pelanggan kami. Terima kasih.\n\n` +
      `${portalUrl}`
    );
  }

  // A3: PARTIAL
  if (params.isPartial && (params.remainingAmount || 0) > 0) {
    const rem = formatRupiah(params.remainingAmount || 0);
    return (
      `Halo Pelanggan ${isp},\n\n` +
      `Yth. Bapak/Ibu *${params.customerName}*${idPart},\n` +
      `Pembayaran sebagian tagihan internet Anda telah kami terima.\n` +
      `---------------------------------------\n` +
      `No. Kuitansi    : ${params.receiptNumber}\n` +
      `Tanggal Bayar   : ${params.paidAtLabel}\n` +
      `Jumlah Dibayar  : ${formatRupiah(params.amount)}\n` +
      `Metode Bayar    : ${methodLabel}\n` +
      `Alokasi Tagihan : ${invLine}\n` +
      `Sisa Tagihan    : ${rem}\n` +
      `Status Tagihan  : Dibayar Sebagian\n` +
      `---------------------------------------\n` +
      `Mohon selesaikan sisa tagihan sebesar *${rem}* sebelum tanggal jatuh tempo. Anda dapat melanjutkan pembayaran melalui Portal Pelanggan:\n` +
      `1. Login pada tab *Portal Pelanggan*.\n` +
      `2. Pilih menu *Bayar & Konfirmasi Pembayaran*.\n` +
      `3. Pilih metode pembayaran, unggah bukti, lalu konfirmasi.\n\n` +
      `Terima kasih.\n\n` +
      `${portalUrl}`
    );
  }

  // A4: SPECIAL FULL (DISCOUNT_FULL)
  if (params.discountAmount && params.discountAmount > 0) {
    return (
      `Halo Pelanggan ${isp},\n\n` +
      `Yth. Bapak/Ibu *${params.customerName}*${idPart},\n` +
      `Pembayaran khusus tagihan internet Anda telah dikonfirmasi dengan status *LUNAS*.\n` +
      `---------------------------------------\n` +
      `No. Kuitansi    : ${params.receiptNumber}\n` +
      `Tanggal Bayar   : ${params.paidAtLabel}\n` +
      `Jumlah Dibayar  : ${formatRupiah(params.amount)}\n` +
      `Potongan Khusus : ${formatRupiah(params.discountAmount)}\n` +
      `Metode Bayar    : ${methodLabel}\n` +
      `Alokasi Tagihan : ${invLine}\n` +
      (params.specialReason ? `Keterangan      : ${params.specialReason}\n` : '') +
      `Status Tagihan  : Lunas\n` +
      `---------------------------------------\n` +
      `Terima kasih atas kepercayaan Anda menggunakan layanan ${isp}.\n` +
      `Layanan internet Anda aktif.\n\n` +
      `${portalUrl}`
    );
  }

  // A2: FULL LUNAS
  return (
    `Halo Pelanggan ${isp},\n\n` +
    `Yth. Bapak/Ibu *${params.customerName}*${idPart},\n` +
    `Pembayaran tagihan internet Anda telah kami terima dengan status *LUNAS*.\n` +
    `---------------------------------------\n` +
    `No. Kuitansi    : ${params.receiptNumber}\n` +
    `Tanggal Bayar   : ${params.paidAtLabel}\n` +
    `Jumlah Dibayar  : ${formatRupiah(params.amount)}\n` +
    `Metode Bayar    : ${methodLabel}\n` +
    `Alokasi Tagihan : ${invLine}\n` +
    `Status Tagihan  : Lunas\n` +
    `---------------------------------------\n` +
    `Terima kasih atas pembayaran dan kepercayaan Anda menggunakan layanan ${isp}.\n` +
    `Layanan internet Anda aktif.\n\n` +
    `${portalUrl}`
  );
}

/**
 * A9: Selamat Datang Pelanggan Baru (termasuk ID & Password Login Portal)
 */
export function buildWelcomeCustomerMessage(params: {
  ispName?: string | null;
  customerName: string;
  customerNumber: string;
  packageName?: string | null;
  statusLabel?: string | null;
  portalPassword: string;
  portalUrl?: string;
}): string {
  const isp = resolveIspName(params.ispName);
  const portalUrl = params.portalUrl || getPortalLoginUrl();
  const lines = [
    `ID Pelanggan    : ${params.customerNumber}`,
    `Password Portal : ${params.portalPassword}`
  ];
  if (params.packageName) lines.push(`Paket           : ${params.packageName}`);
  if (params.statusLabel) lines.push(`Status          : ${params.statusLabel}`);

  return (
    `Halo Pelanggan ${isp},\n\n` +
    `Yth. Bapak/Ibu *${params.customerName}*,\n` +
    `Selamat datang dan terima kasih telah mendaftar layanan internet *${isp}*.\n` +
    `---------------------------------------\n` +
    `${lines.join('\n')}\n` +
    `---------------------------------------\n` +
    `Cara Masuk ke Portal Pelanggan:\n` +
    `1. Buka tautan di bawah ini dan pilih tab *Portal Pelanggan*.\n` +
    `2. Masukkan ID Pelanggan atau nomor WhatsApp terdaftar beserta password di atas.\n` +
    `3. Demi keamanan, Anda dapat mengganti password setelah berhasil login.\n\n` +
    `Terima kasih.\n\n` +
    `${portalUrl}`
  );
}
