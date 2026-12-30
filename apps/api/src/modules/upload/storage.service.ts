import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { config } from '../../config/index.js';
import { prisma } from '../../lib/prisma.js';
import { httpError } from '../../lib/httpError.js';

export type UploadCategory =
  | 'CUSTOMER_PAYMENT_PROOF'
  | 'SAAS_PAYMENT_PROOF'
  | 'TENANT_LOGO'
  | 'PAYMENT_METHOD_QRIS'
  | 'PACKAGE_QRIS'
  | 'TICKET_ATTACHMENT'
  | 'CUSTOMER_KTP'
  | 'GENERAL';

export interface UploadContextInput {
  category?: string;
  tenantId?: string | null;
  customerId?: string | null;
  invoiceNumber?: string | null;
  itemName?: string | null;
  actorRole?: 'CUSTOMER' | 'STAFF' | 'SUPER_ADMIN';
}

export interface StoredFileResult {
  driver: 'cloudinary' | 'local';
  url: string;
  publicId: string;
  resourceType: 'image' | 'raw' | 'video';
  folderPath: string;
  folderTree: {
    tenant: string | null;
    wilayah: string | null;
    category: string;
    customer: string | null;
  };
  filename: string;
  displayName: string;
  originalName: string;
  size: number;
  mimetype: string;
}

const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf'
};

const SENSITIVE_UPLOAD_CATEGORIES: UploadCategory[] = [
  'CUSTOMER_PAYMENT_PROOF',
  'SAAS_PAYMENT_PROOF',
  'TICKET_ATTACHMENT',
  'CUSTOMER_KTP'
];

export function isSensitiveUploadCategory(category: UploadCategory): boolean {
  return SENSITIVE_UPLOAD_CATEGORIES.includes(category);
}

/**
 * Verifies real binary magic bytes match the claimed mimetype to block spoofed uploads.
 */
export function validateFileSignature(buffer: Buffer, mimetype: string): boolean {
  if (!buffer || buffer.length < 4) return false;
  switch (mimetype) {
    case 'image/jpeg':
    case 'image/jpg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'application/pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    default:
      return false;
  }
}

function slugifySegment(value: string, fallback = 'umum', maxLen = 64): string {
  const cleaned = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, maxLen);

  return cleaned || fallback;
}

function normalizeCategory(raw?: string, isCustomerActor?: boolean): UploadCategory {
  const upper = String(raw || '').toUpperCase().trim();
  const valid: UploadCategory[] = [
    'CUSTOMER_PAYMENT_PROOF',
    'SAAS_PAYMENT_PROOF',
    'TENANT_LOGO',
    'PAYMENT_METHOD_QRIS',
    'PACKAGE_QRIS',
    'TICKET_ATTACHMENT',
    'CUSTOMER_KTP',
    'GENERAL'
  ];
  if (valid.includes(upper as UploadCategory)) {
    return upper as UploadCategory;
  }
  return isCustomerActor ? 'CUSTOMER_PAYMENT_PROOF' : 'GENERAL';
}

export class StorageService {
  private cloudinaryConfigured = false;

  private ensureCloudinaryConfigured() {
    const { cloudName, apiKey, apiSecret } = config.storage.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'Konfigurasi Cloudinary belum lengkap. Pastikan CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET sudah diisi di file .env.'
      );
    }

    if (!this.cloudinaryConfigured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true
      });
      this.cloudinaryConfigured = true;
    }
  }

  isCloudinaryActive(): boolean {
    const { cloudName, apiKey, apiSecret } = config.storage.cloudinary;
    return (
      config.storage.driver === 'cloudinary' ||
      (config.storage.driver !== 'local' && Boolean(cloudName && apiKey && apiSecret))
    );
  }

  getStatusInfo() {
    const { cloudName, apiKey, apiSecret, baseFolder } = config.storage.cloudinary;
    const isConfigured = Boolean(cloudName && apiKey && apiSecret);
    const activeDriver = config.storage.driver === 'cloudinary' ? 'cloudinary' : 'local';
    return {
      driver: activeDriver,
      cloudinaryConfigured: isConfigured,
      cloudName: cloudName || null,
      baseFolder: baseFolder || null,
      treeTemplate: '{tenant}/{wilayah}/bukti-pembayaran/{pelanggan}',
      filenameTemplate: '<namaPelanggan>_<paket>_<tanggal>'
    };
  }

  async resolveTenantRootFolder(tenantId?: string | null): Promise<string> {
    const parts: string[] = [];
    const baseFolder = config.storage.cloudinary.baseFolder
      ? slugifySegment(config.storage.cloudinary.baseFolder, '', 48)
      : '';
    if (baseFolder) parts.push(baseFolder);

    if (tenantId) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { code: true, name: true }
      });
      if (tenant) {
        const codeSlug = slugifySegment(tenant.code, 'tenant', 24);
        const nameSlug = slugifySegment(tenant.name, '', 36);
        parts.push(nameSlug && nameSlug !== codeSlug ? `${codeSlug}_${nameSlug}` : codeSlug);
      }
    }
    return parts.join('/');
  }

  /**
   * Resolves structured folder tree + descriptive metadata strictly on the server:
   * - Customer Payment Proof: {tenant}/{wilayah}/bukti-pembayaran/{pelanggan}
   * - Customer Ticket Attachment: {tenant}/{wilayah}/tiket-bantuan/{pelanggan}
   * - Owner SaaS Payment Proof: {tenant}/tagihan-saas/bukti-pembayaran
   * - Tenant Logo: {tenant}/profil-isp/logo
   * - Payment Method QRIS: {tenant}/metode-pembayaran/qris (or platform-global/metode-pembayaran/qris)
   */
  async resolveStructuredFolder(ctx: UploadContextInput): Promise<{
    segments: string[];
    folderPath: string;
    folderTree: StoredFileResult['folderTree'];
    tags: string[];
    metadata: {
      tenantCode: string;
      tenantName: string;
      customerName?: string;
      customerNumber?: string;
      packageName?: string;
      wilayahName?: string;
    };
  }> {
    const category = normalizeCategory(ctx.category, ctx.actorRole === 'CUSTOMER');
    const segments: string[] = [];
    const tags: string[] = [category.toLowerCase()];

    const baseFolder = config.storage.cloudinary.baseFolder
      ? slugifySegment(config.storage.cloudinary.baseFolder, '', 48)
      : '';
    if (baseFolder) {
      segments.push(baseFolder);
    }

    let tenantSegment: string | null = null;
    let wilayahSegment: string | null = null;
    let categorySegment = 'umum';
    let customerSegment: string | null = null;
    let tenantCode = 'platform-global';
    let tenantName = 'Platform Global';
    let customerName: string | undefined;
    let customerNumber: string | undefined;
    let packageName: string | undefined;
    let wilayahName: string | undefined;

    // 1. Resolve Tenant Segment (SuperAdmin uses "superadmin", Tenants use "{code}_{name}")
    if (ctx.tenantId) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { id: true, code: true, name: true }
      });
      if (tenant) {
        tenantCode = slugifySegment(tenant.code, 'tenant', 24);
        tenantName = tenant.name;
        const nameSlug = slugifySegment(tenant.name, '', 36);
        tenantSegment = nameSlug && nameSlug !== tenantCode ? `${tenantCode}_${nameSlug}` : tenantCode;
        tags.push(`tenant:${tenantCode}`);
      } else {
        tenantSegment = 'tenant-tidak-dikenal';
      }
    } else {
      tenantCode = 'superadmin';
      tenantName = 'Super Admin';
      tenantSegment = 'superadmin';
      tags.push('superadmin');
    }

    segments.push(tenantSegment);

    // 2. Resolve Customer + Wilayah (Region) + Service Package when applicable
    const needsCustomerTree =
      category === 'CUSTOMER_PAYMENT_PROOF' ||
      category === 'TICKET_ATTACHMENT' ||
      (ctx.actorRole === 'CUSTOMER' && Boolean(ctx.customerId));

    if (needsCustomerTree && ctx.customerId && ctx.tenantId) {
      const customer = await prisma.customer.findFirst({
        where: { id: ctx.customerId, tenantId: ctx.tenantId },
        select: {
          id: true,
          customerNumber: true,
          fullName: true,
          services: {
            orderBy: { createdAt: 'desc' },
            select: {
              status: true,
              package: {
                select: { name: true, speedMbps: true }
              },
              odpPort: {
                select: {
                  odp: {
                    select: {
                      odc: {
                        select: {
                          region: {
                            select: { code: true, name: true }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      if (customer) {
        customerName = customer.fullName;
        customerNumber = customer.customerNumber;

        const linkedService =
          customer.services.find((s) => s.odpPort?.odp?.odc?.region) || customer.services[0];
        packageName = linkedService?.package?.name || 'tanpa-paket';
        const region = linkedService?.odpPort?.odp?.odc?.region;

        if (region) {
          wilayahName = region.name;
          const regionNameSlug = slugifySegment(region.name, 'wilayah', 40);
          const regionCodeSlug = slugifySegment(region.code, '', 16);
          wilayahSegment =
            regionCodeSlug && !regionNameSlug.includes(regionCodeSlug)
              ? `${regionNameSlug}_${regionCodeSlug}`
              : regionNameSlug;
          tags.push(`wilayah:${regionCodeSlug || regionNameSlug}`);
        } else {
          wilayahSegment = 'tanpa-wilayah';
          tags.push('wilayah:tanpa-wilayah');
        }

        const custNumSlug = slugifySegment(customer.customerNumber, 'cust', 24);
        const custNameSlug = slugifySegment(customer.fullName, 'pelanggan', 36);
        customerSegment = `${custNumSlug}_${custNameSlug}`;
        tags.push(`pelanggan:${custNumSlug}`);
        tags.push(`paket:${slugifySegment(packageName, 'paket', 28)}`);
      } else {
        wilayahSegment = 'tanpa-wilayah';
        customerSegment = 'pelanggan-umum';
      }

      categorySegment =
        category === 'CUSTOMER_PAYMENT_PROOF'
          ? 'bukti-pembayaran'
          : category === 'TICKET_ATTACHMENT'
          ? 'tiket-bantuan'
          : 'lainnya';

      // Exact tree requested: tenant -> wilayah -> bukti pembayaran -> pelanggan
      segments.push(wilayahSegment, categorySegment, customerSegment);
    } else if (category === 'CUSTOMER_PAYMENT_PROOF') {
      wilayahSegment = 'tanpa-wilayah';
      categorySegment = 'bukti-pembayaran';
      segments.push(wilayahSegment, categorySegment);
    } else if (category === 'SAAS_PAYMENT_PROOF') {
      categorySegment = 'tagihan-saas/bukti-pembayaran';
      segments.push('tagihan-saas', 'bukti-pembayaran');
    } else if (category === 'TENANT_LOGO') {
      categorySegment = 'profil-isp/logo';
      segments.push('profil-isp', 'logo');
    } else if (category === 'CUSTOMER_KTP') {
      categorySegment = 'dokumen-ktp';
      segments.push('dokumen-ktp');
      tags.push('ktp', 'dokumen-sensitif');
    } else if (category === 'PAYMENT_METHOD_QRIS' || category === 'PACKAGE_QRIS') {
      // Exact tree requested:
      // SuperAdmin: nekobill/superadmin/metodePembayaran
      // Owner/Tenant: nekobill/{tenant}/metodePembayaran (sejajar dengan wilayah)
      categorySegment = 'metodePembayaran';
      segments.push('metodePembayaran');
      if (category === 'PACKAGE_QRIS') {
        tags.push('qris-dinamis');
      } else {
        tags.push('qris-statis');
      }
    } else {
      categorySegment = 'umum';
      segments.push('umum');
    }

    return {
      segments,
      folderPath: segments.join('/'),
      folderTree: {
        tenant: tenantSegment,
        wilayah: wilayahSegment,
        category: categorySegment,
        customer: customerSegment
      },
      tags,
      metadata: {
        tenantCode,
        tenantName,
        customerName,
        customerNumber,
        packageName,
        wilayahName
      }
    };
  }

  /**
   * CREATE: Upload buffer to Cloudinary or local structured tree
   * Filename follows `<namaPelanggan>_<paket>_<tanggal>_<jam>` for customer uploads
   */
  async uploadBuffer(
    file: Express.Multer.File,
    ctx: UploadContextInput
  ): Promise<StoredFileResult> {
    const ext = MIME_EXTENSION_MAP[file.mimetype];
    if (!ext) {
      throw httpError('Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.', 400);
    }
    if (!validateFileSignature(file.buffer, file.mimetype)) {
      throw httpError('Isi file tidak cocok dengan tipe file yang diunggah (signature tidak valid).', 400);
    }

    const { segments, folderPath, folderTree, tags, metadata } =
      await this.resolveStructuredFolder(ctx);
    const category = normalizeCategory(ctx.category, ctx.actorRole === 'CUSTOMER');

    // WIB timestamp (YYYY-MM-DD & HHmmss) so filenames reflect Indonesian business date accurately
    const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const dateWib = wibNow.toISOString().slice(0, 10);
    const timeWib = wibNow.toISOString().slice(11, 19).replace(/:/g, '');
    const rand = Math.random().toString(36).substring(2, 6);
    const invoiceTag = ctx.invoiceNumber ? `_${slugifySegment(ctx.invoiceNumber, '', 24)}` : '';

    let publicIdName: string;
    let displayName: string;

    if (
      (category === 'CUSTOMER_PAYMENT_PROOF' || category === 'TICKET_ATTACHMENT') &&
      metadata.customerName
    ) {
      const custSlug = slugifySegment(metadata.customerName, 'pelanggan', 36);
      const pkgSlug = slugifySegment(metadata.packageName || 'tanpa-paket', 'tanpa-paket', 30);
      const prefix = category === 'TICKET_ATTACHMENT' ? 'tiket_' : '';
      // Format: <namaPelanggan>_<paket>_<tanggal>_<waktu>-<unik>
      publicIdName = `${prefix}${custSlug}_${pkgSlug}_${dateWib}_${timeWib}-${rand}`;
      displayName = `${metadata.customerName}_${metadata.packageName || 'Tanpa Paket'}_${dateWib}${invoiceTag ? ` (${ctx.invoiceNumber})` : ''}`;
    } else if (category === 'SAAS_PAYMENT_PROOF') {
      publicIdName = `bukti-saas_${metadata.tenantCode}${invoiceTag}_${dateWib}_${timeWib}-${rand}`;
      displayName = `Bukti SaaS_${metadata.tenantName}_${dateWib}`;
    } else if (category === 'TENANT_LOGO') {
      publicIdName = `logo_${metadata.tenantCode}_${dateWib}_${timeWib}-${rand}`;
      displayName = `Logo_${metadata.tenantName}_${dateWib}`;
    } else if (category === 'CUSTOMER_KTP') {
      // Exact format requested: <nama ISP>_<nama pendaftar>_<tanggal upload>
      const rawApplicantName = (ctx.itemName || metadata.customerName || 'pendaftar').trim();
      const ispSlug = slugifySegment(metadata.tenantName, metadata.tenantCode, 40);
      const applicantSlug = slugifySegment(rawApplicantName, 'pendaftar', 48);
      publicIdName = `${ispSlug}_${applicantSlug}_${dateWib}`;
      displayName = `${metadata.tenantName}_${rawApplicantName}_${dateWib}`;
    } else if (category === 'PAYMENT_METHOD_QRIS') {
      const methodSlug = ctx.itemName ? `_${slugifySegment(ctx.itemName, '', 30)}` : '';
      publicIdName = `qris-statis_${metadata.tenantCode}${methodSlug}_${dateWib}_${timeWib}-${rand}`;
      displayName = `QRIS Statis_${ctx.itemName || metadata.tenantName}_${dateWib}`;
    } else if (category === 'PACKAGE_QRIS') {
      const pkgSlug = ctx.itemName ? `_${slugifySegment(ctx.itemName, '', 32)}` : '';
      publicIdName = `qris-dinamis_${metadata.tenantCode}${pkgSlug}_${dateWib}_${timeWib}-${rand}`;
      displayName = `QRIS Dinamis Paket_${ctx.itemName || metadata.tenantName}_${dateWib}`;
    } else {
      publicIdName = `berkas_${metadata.tenantCode}_${dateWib}_${timeWib}-${rand}`;
      displayName = `${path.parse(file.originalname).name.slice(0, 60)}_${dateWib}`;
    }

    const resourceType: 'image' | 'raw' = file.mimetype === 'application/pdf' ? 'raw' : 'image';

    if (config.storage.driver === 'cloudinary') {
      this.ensureCloudinaryConfigured();

      const uploadResult = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type: resourceType,
            folder: folderPath,
            asset_folder: folderPath,
            public_id: publicIdName,
            display_name: displayName.slice(0, 120),
            overwrite: false,
            tags
          },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error('Gagal mengunggah berkas ke Cloudinary'));
              return;
            }
            resolve(result);
          }
        );
        stream.end(file.buffer);
      });

      const resolvedType =
        uploadResult.resource_type === 'raw' || uploadResult.resource_type === 'video'
          ? uploadResult.resource_type
          : 'image';

      return {
        driver: 'cloudinary',
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        resourceType: resolvedType,
        folderPath,
        folderTree,
        filename: `${publicIdName}${ext}`,
        displayName,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype
      };
    }

    // Local disk fallback: isolate sensitive proofs/tickets/KTP from public assets
    const visibilityScope = isSensitiveUploadCategory(category) ? 'private' : 'public';
    const targetDir = path.resolve(config.uploadDir, visibilityScope, ...segments);
    fs.mkdirSync(targetDir, { recursive: true });

    let savedFilename = `${publicIdName}${ext}`;
    let fullDiskPath = path.join(targetDir, savedFilename);
    // Avoid silently overwriting an existing KTP uploaded on the same day with identical name
    if (category === 'CUSTOMER_KTP' && fs.existsSync(fullDiskPath)) {
      let counter = 2;
      while (fs.existsSync(path.join(targetDir, `${publicIdName}-${counter}${ext}`))) {
        counter++;
      }
      savedFilename = `${publicIdName}-${counter}${ext}`;
      fullDiskPath = path.join(targetDir, savedFilename);
    }
    fs.writeFileSync(fullDiskPath, file.buffer);

    return {
      driver: 'local',
      url: `/uploads/${visibilityScope}/${folderPath}/${savedFilename}`,
      publicId: `${visibilityScope}/${folderPath}/${savedFilename}`,
      resourceType,
      folderPath: `${visibilityScope}/${folderPath}`,
      folderTree,
      filename: savedFilename,
      displayName,
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype
    };
  }

  /**
   * READ: List assets stored under a specific structured folder path
   */
  async listAssetsByFolder(folderPath: string, maxResults = 50) {
    const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');
    if (config.storage.driver === 'cloudinary') {
      this.ensureCloudinaryConfigured();
      try {
        const res = await cloudinary.api.resources_by_asset_folder(cleanFolder, {
          max_results: Math.min(Math.max(maxResults, 1), 100),
          tags: true
        });
        return {
          driver: 'cloudinary' as const,
          folderPath: cleanFolder,
          resources: (res.resources || []).map((r: any) => ({
            publicId: r.public_id,
            assetFolder: r.asset_folder || r.folder || cleanFolder,
            displayName: r.display_name || r.filename || r.public_id,
            format: r.format,
            resourceType: r.resource_type,
            bytes: r.bytes,
            width: r.width,
            height: r.height,
            url: r.secure_url,
            tags: r.tags || [],
            createdAt: r.created_at
          }))
        };
      } catch {
        // Fallback for Legacy Fixed Folder Mode where folder is public_id prefix
        const res = await cloudinary.api.resources({
          type: 'upload',
          prefix: cleanFolder,
          max_results: Math.min(Math.max(maxResults, 1), 100)
        });
        return {
          driver: 'cloudinary' as const,
          folderPath: cleanFolder,
          resources: (res.resources || []).map((r: any) => ({
            publicId: r.public_id,
            assetFolder: r.folder || cleanFolder,
            displayName: r.display_name || r.public_id,
            format: r.format,
            resourceType: r.resource_type,
            bytes: r.bytes,
            width: r.width,
            height: r.height,
            url: r.secure_url,
            tags: r.tags || [],
            createdAt: r.created_at
          }))
        };
      }
    }

    // Local disk listing with strict containment check
    const normalizedUploadRoot = path.resolve(config.uploadDir);
    const targetDir = path.resolve(normalizedUploadRoot, cleanFolder);
    if (
      targetDir !== normalizedUploadRoot &&
      !targetDir.startsWith(normalizedUploadRoot + path.sep)
    ) {
      const err: any = new Error('Path direktori tidak valid');
      err.statusCode = 403;
      throw err;
    }
    if (!fs.existsSync(targetDir)) {
      return { driver: 'local' as const, folderPath: cleanFolder, resources: [] };
    }
    const entries = fs.readdirSync(targetDir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile())
      .slice(0, maxResults)
      .map((e) => {
        const stats = fs.statSync(path.join(targetDir, e.name));
        return {
          publicId: `${cleanFolder}/${e.name}`,
          assetFolder: cleanFolder,
          displayName: e.name,
          format: path.extname(e.name).replace('.', ''),
          resourceType: e.name.endsWith('.pdf') ? 'raw' : 'image',
          bytes: stats.size,
          url: `/uploads/${cleanFolder}/${e.name}`,
          tags: [],
          createdAt: stats.birthtime.toISOString()
        };
      });

    return { driver: 'local' as const, folderPath: cleanFolder, resources: files };
  }

  /**
   * READ: Get single asset detail from Cloudinary or Local
   */
  async getAssetDetails(publicId: string, resourceType: 'image' | 'raw' | 'video' = 'image') {
    if (config.storage.driver === 'cloudinary') {
      this.ensureCloudinaryConfigured();
      const res: any = await cloudinary.api.resource(publicId, { resource_type: resourceType });
      return {
        driver: 'cloudinary' as const,
        publicId: res.public_id,
        assetFolder: res.asset_folder || res.folder || '',
        displayName: res.display_name || res.public_id,
        format: res.format,
        resourceType: res.resource_type,
        bytes: res.bytes,
        width: res.width,
        height: res.height,
        url: res.secure_url,
        tags: res.tags || [],
        createdAt: res.created_at
      };
    }

    const diskPath = path.resolve(config.uploadDir, publicId);
    if (!fs.existsSync(diskPath)) {
      throw httpError('Berkas tidak ditemukan di penyimpanan lokal', 404);
    }
    const stats = fs.statSync(diskPath);
    return {
      driver: 'local' as const,
      publicId,
      assetFolder: path.dirname(publicId),
      displayName: path.basename(publicId),
      format: path.extname(publicId).replace('.', ''),
      resourceType: publicId.endsWith('.pdf') ? 'raw' : 'image',
      bytes: stats.size,
      url: `/uploads/${publicId}`,
      tags: [],
      createdAt: stats.birthtime.toISOString()
    };
  }

  /**
   * UPDATE: Update asset display_name, tags, or rename public_id
   */
  async updateAsset(params: {
    publicId: string;
    newPublicId?: string;
    displayName?: string;
    tags?: string[];
    resourceType?: 'image' | 'raw' | 'video';
  }) {
    const resourceType = params.resourceType || 'image';

    if (config.storage.driver === 'cloudinary') {
      this.ensureCloudinaryConfigured();
      let activePublicId = params.publicId;
      let latestResult: any = null;

      if (params.newPublicId && params.newPublicId !== params.publicId) {
        latestResult = await cloudinary.uploader.rename(params.publicId, params.newPublicId, {
          resource_type: resourceType,
          overwrite: false
        });
        activePublicId = latestResult.public_id;
      }

      if (params.displayName !== undefined || params.tags !== undefined) {
        latestResult = await cloudinary.api.update(activePublicId, {
          resource_type: resourceType,
          ...(params.displayName !== undefined ? { display_name: params.displayName.slice(0, 120) } : {}),
          ...(params.tags !== undefined ? { tags: params.tags } : {})
        });
      }

      if (!latestResult) {
        return this.getAssetDetails(activePublicId, resourceType);
      }

      return {
        driver: 'cloudinary' as const,
        publicId: latestResult.public_id,
        assetFolder: latestResult.asset_folder || latestResult.folder || '',
        displayName: latestResult.display_name || latestResult.public_id,
        url: latestResult.secure_url,
        tags: latestResult.tags || []
      };
    }

    // Local rename support with strict containment check
    const normalizedUploadRoot = path.resolve(config.uploadDir);
    const oldPath = path.resolve(normalizedUploadRoot, params.publicId);
    if (!oldPath.startsWith(normalizedUploadRoot + path.sep)) {
      const err: any = new Error('Path berkas asal tidak valid');
      err.statusCode = 403;
      throw err;
    }
    if (!fs.existsSync(oldPath)) {
      const err: any = new Error('Berkas lokal tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }
    let activePublicId = params.publicId;
    if (params.newPublicId && params.newPublicId !== params.publicId) {
      const newPath = path.resolve(normalizedUploadRoot, params.newPublicId);
      if (!newPath.startsWith(normalizedUploadRoot + path.sep)) {
        const err: any = new Error('Path berkas tujuan tidak valid');
        err.statusCode = 403;
        throw err;
      }
      fs.mkdirSync(path.dirname(newPath), { recursive: true });
      fs.renameSync(oldPath, newPath);
      activePublicId = params.newPublicId;
    }

    return {
      driver: 'local' as const,
      publicId: activePublicId,
      assetFolder: path.dirname(activePublicId),
      displayName: path.basename(activePublicId),
      url: `/uploads/${activePublicId}`,
      tags: params.tags || []
    };
  }

  extractCloudinaryFromUrl(url: string): {
    publicId: string;
    resourceType: 'image' | 'raw' | 'video';
  } | null {
    try {
      const parsed = new URL(url);
      if (!parsed.hostname.includes('cloudinary.com')) return null;
      const match = parsed.pathname.match(/\/(image|raw|video)\/upload\/(?:v\d+\/)?(.+)$/);
      if (!match) return null;
      const resourceType = match[1] as 'image' | 'raw' | 'video';
      let rawId = decodeURIComponent(match[2]);
      if (resourceType !== 'raw') {
        rawId = rawId.replace(/\.[^/.]+$/, '');
      }
      return { publicId: rawId, resourceType };
    } catch {
      return null;
    }
  }

  /**
   * DELETE: Remove asset by publicId or URL from Cloudinary / Local storage
   */
  async deleteAsset(params: {
    publicId?: string;
    url?: string;
    resourceType?: 'image' | 'raw' | 'video';
  }) {
    let targetPublicId = params.publicId || '';
    let resourceType: 'image' | 'raw' | 'video' = params.resourceType || 'image';

    if (!targetPublicId && params.url) {
      if (params.url.startsWith('/uploads/')) {
        targetPublicId = params.url.replace(/^\/uploads\//, '');
      } else {
        const extracted = this.extractCloudinaryFromUrl(params.url);
        if (extracted) {
          targetPublicId = extracted.publicId;
          resourceType = extracted.resourceType;
        }
      }
    }

    if (!targetPublicId) {
      throw httpError('publicId atau url berkas wajib disertakan untuk menghapus media', 400);
    }

    if (config.storage.driver === 'cloudinary' && !params.url?.startsWith('/uploads/')) {
      this.ensureCloudinaryConfigured();
      const destroyRes = await cloudinary.uploader.destroy(targetPublicId, {
        resource_type: resourceType,
        invalidate: true
      });
      return {
        driver: 'cloudinary' as const,
        publicId: targetPublicId,
        result: destroyRes.result || 'ok'
      };
    }

    const normalizedUploadRoot = path.resolve(config.uploadDir);
    const diskPath = path.resolve(normalizedUploadRoot, targetPublicId);
    if (!diskPath.startsWith(normalizedUploadRoot + path.sep)) {
      const err: any = new Error('Path penghapusan tidak valid');
      err.statusCode = 403;
      throw err;
    }
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
    return {
      driver: 'local' as const,
      publicId: targetPublicId,
      result: 'deleted'
    };
  }
}

export const storageService = new StorageService();
