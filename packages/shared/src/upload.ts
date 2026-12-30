export type UploadCategoryKey =
  | 'CUSTOMER_PAYMENT_PROOF'
  | 'SAAS_PAYMENT_PROOF'
  | 'TENANT_LOGO'
  | 'PAYMENT_METHOD_QRIS'
  | 'PACKAGE_QRIS'
  | 'TICKET_ATTACHMENT'
  | 'CUSTOMER_KTP';

export interface UploadCategoryRule {
  label: string;
  allowedMimes: readonly string[];
  allowedExtensions: readonly string[];
  maxSizeBytes: number;
  maxSizeLabel: string;
  acceptAttr: string;
  hintText: string;
}

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
const PROOF_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
const PROOF_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'] as const;

const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
const PROOF_ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf';

const MB = 1024 * 1024;

export const UPLOAD_RULES: Record<UploadCategoryKey, UploadCategoryRule> = {
  TENANT_LOGO: {
    label: 'Logo ISP',
    allowedMimes: IMAGE_MIMES,
    allowedExtensions: IMAGE_EXTS,
    maxSizeBytes: 2 * MB,
    maxSizeLabel: '2 MB',
    acceptAttr: IMAGE_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP · Maks. 2 MB'
  },
  PAYMENT_METHOD_QRIS: {
    label: 'Gambar QRIS Metode Pembayaran',
    allowedMimes: IMAGE_MIMES,
    allowedExtensions: IMAGE_EXTS,
    maxSizeBytes: 2 * MB,
    maxSizeLabel: '2 MB',
    acceptAttr: IMAGE_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP · Maks. 2 MB'
  },
  PACKAGE_QRIS: {
    label: 'Gambar QRIS Paket',
    allowedMimes: IMAGE_MIMES,
    allowedExtensions: IMAGE_EXTS,
    maxSizeBytes: 2 * MB,
    maxSizeLabel: '2 MB',
    acceptAttr: IMAGE_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP · Maks. 2 MB'
  },
  CUSTOMER_PAYMENT_PROOF: {
    label: 'Bukti Pembayaran Pelanggan',
    allowedMimes: PROOF_MIMES,
    allowedExtensions: PROOF_EXTS,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    acceptAttr: PROOF_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP, PDF · Maks. 5 MB'
  },
  SAAS_PAYMENT_PROOF: {
    label: 'Bukti Pembayaran SaaS',
    allowedMimes: PROOF_MIMES,
    allowedExtensions: PROOF_EXTS,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    acceptAttr: PROOF_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP, PDF · Maks. 5 MB'
  },
  TICKET_ATTACHMENT: {
    label: 'Lampiran Tiket Bantuan',
    allowedMimes: PROOF_MIMES,
    allowedExtensions: PROOF_EXTS,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    acceptAttr: PROOF_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP, PDF · Maks. 5 MB'
  },
  CUSTOMER_KTP: {
    label: 'Foto KTP Pelanggan',
    allowedMimes: IMAGE_MIMES,
    allowedExtensions: IMAGE_EXTS,
    maxSizeBytes: 3 * MB,
    maxSizeLabel: '3 MB',
    acceptAttr: IMAGE_ACCEPT,
    hintText: 'Format: JPG, PNG, WEBP · Maks. 3 MB'
  }
};

export const GLOBAL_MAX_UPLOAD_BYTES = 5 * MB;

export function normalizeUploadMime(rawMime?: string | null): string {
  const m = String(rawMime || '').trim().toLowerCase();
  if (m === 'image/jpg') return 'image/jpeg';
  return m;
}

export function normalizeUploadCategoryKey(raw?: string | null): UploadCategoryKey | null {
  const upper = String(raw || '').toUpperCase().trim();
  if (upper in UPLOAD_RULES) {
    return upper as UploadCategoryKey;
  }
  return null;
}

export function getFileExtensionLower(filename?: string | null): string {
  const base = String(filename || '').trim();
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
  return base.slice(dotIdx).toLowerCase();
}

export function validateUploadMeta(
  category: UploadCategoryKey,
  file: { name?: string | null; type?: string | null; size: number }
): { ok: true } | { ok: false; statusCode: number; message: string } {
  const rule = UPLOAD_RULES[category];
  const ext = getFileExtensionLower(file.name);
  const mime = normalizeUploadMime(file.type);

  if (!ext) {
    return {
      ok: false,
      statusCode: 400,
      message: `Berkas wajib memiliki ekstensi yang valid (${rule.allowedExtensions.join(', ').toUpperCase()})`
    };
  }

  if (!rule.allowedExtensions.includes(ext)) {
    return {
      ok: false,
      statusCode: 400,
      message: `Format file (${ext}) tidak diizinkan untuk ${rule.label}. ${rule.hintText}`
    };
  }

  if (!rule.allowedMimes.includes(mime)) {
    return {
      ok: false,
      statusCode: 400,
      message: `Tipe file (${mime || 'tidak diketahui'}) tidak diizinkan untuk ${rule.label}. ${rule.hintText}`
    };
  }

  const extMatchesMime =
    (mime === 'image/jpeg' && (ext === '.jpg' || ext === '.jpeg')) ||
    (mime === 'image/png' && ext === '.png') ||
    (mime === 'image/webp' && ext === '.webp') ||
    (mime === 'application/pdf' && ext === '.pdf');

  if (!extMatchesMime) {
    return {
      ok: false,
      statusCode: 400,
      message: `Ekstensi file (${ext}) tidak sesuai dengan tipe MIME (${mime}).`
    };
  }

  if (!file.size || file.size <= 0) {
    return {
      ok: false,
      statusCode: 400,
      message: 'File kosong tidak dapat diunggah.'
    };
  }

  if (file.size > rule.maxSizeBytes) {
    const sizeMb = (file.size / MB).toFixed(2);
    return {
      ok: false,
      statusCode: 413,
      message: `Ukuran file (${sizeMb} MB) melebihi batas maksimal ${rule.maxSizeLabel} untuk ${rule.label}.`
    };
  }

  return { ok: true };
}
