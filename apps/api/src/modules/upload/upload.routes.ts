import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { requireAnyAuth, requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { uploadRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { storageService, validateFileSignature } from './storage.service.js';
import {
  UserRoleType,
  GLOBAL_MAX_UPLOAD_BYTES,
  UPLOAD_RULES,
  getFileExtensionLower,
  normalizeUploadCategoryKey,
  normalizeUploadMime,
  validateUploadMeta
} from '@isp/shared';

const router = Router();

const GLOBAL_ALLOWED_EXTENSIONS_BY_MIME: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf']
};

const CUSTOMER_ALLOWED_CATEGORIES = new Set(['CUSTOMER_PAYMENT_PROOF', 'TICKET_ATTACHMENT']);
const OWNER_ONLY_CATEGORIES = new Set([
  'SAAS_PAYMENT_PROOF',
  'TENANT_LOGO',
  'PAYMENT_METHOD_QRIS',
  'PACKAGE_QRIS'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: GLOBAL_MAX_UPLOAD_BYTES }, // Global hard cap 5 MB (category cap enforced right after)
  fileFilter: (_req, file, cb) => {
    const mime = normalizeUploadMime(file.mimetype);
    const allowedExts = GLOBAL_ALLOWED_EXTENSIONS_BY_MIME[mime];
    if (!allowedExts) {
      const err: any = new Error('Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF');
      err.statusCode = 400;
      return cb(err);
    }
    const ext = getFileExtensionLower(file.originalname || path.basename(file.originalname || ''));
    if (!ext) {
      const err: any = new Error('Berkas wajib memiliki ekstensi file yang valid (.jpg, .jpeg, .png, .webp, atau .pdf)');
      err.statusCode = 400;
      return cb(err);
    }
    if (!allowedExts.includes(ext)) {
      const err: any = new Error(`Ekstensi file (${ext}) tidak sesuai dengan tipe MIME (${mime})`);
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

async function assertStaffTenantScope(req: Request, targetPathOrPublicId: string) {
  if (req.user?.role === UserRoleType.SUPER_ADMIN) return;
  let decoded = targetPathOrPublicId;
  try {
    decoded = decodeURIComponent(targetPathOrPublicId);
  } catch {
    const err: any = new Error('Path berkas tidak valid');
    err.statusCode = 400;
    throw err;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    const err: any = new Error('Akses ditolak: path berkas tidak valid');
    err.statusCode = 403;
    throw err;
  }
  const tenantRoot = await storageService.resolveTenantRootFolder(req.user?.tenantId || req.tenantId || null);
  const rawStripped = decoded.replace(/^\/+/, '').replace(/^(private|public)\//, '');
  const cleanTarget = path.posix.normalize(rawStripped);
  if (
    !tenantRoot ||
    cleanTarget.startsWith('..') ||
    cleanTarget.includes('/../') ||
    (!cleanTarget.startsWith(`${tenantRoot}/`) && cleanTarget !== tenantRoot)
  ) {
    const err: any = new Error('Akses ditolak: berkas bukan milik tenant Anda');
    err.statusCode = 403;
    throw err;
  }
}

router.get('/status', requireAnyAuth, (_req: Request, res: Response) => {
  return res.json({
    success: true,
    data: storageService.getStatusInfo()
  });
});

// CREATE: Upload image/PDF into structured tree
router.post(
  '/',
  requireAnyAuth,
  uploadRateLimiter,
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Tidak ada file yang diunggah' });
      }

      const rawCategory =
        (typeof req.body?.category === 'string' && req.body.category) ||
        (typeof req.query?.category === 'string' && req.query.category) ||
        '';

      // Strictly reject unknown upload categories (no silent fallback to GENERAL)
      const normalizedCategory = rawCategory.trim()
        ? normalizeUploadCategoryKey(rawCategory)
        : req.customer
        ? 'CUSTOMER_PAYMENT_PROOF'
        : null;

      if (!normalizedCategory) {
        return res.status(400).json({
          success: false,
          message: `Kategori unggahan tidak valid. Gunakan salah satu: ${Object.keys(UPLOAD_RULES).join(', ')}`
        });
      }

      // Enforce per-category allowed MIME, extension, and max file size
      const normalizedMime = normalizeUploadMime(req.file.mimetype);
      const metaCheck = validateUploadMeta(normalizedCategory, {
        name: req.file.originalname,
        type: normalizedMime,
        size: req.file.size
      });
      if (!metaCheck.ok) {
        return res.status(metaCheck.statusCode).json({
          success: false,
          message: metaCheck.message
        });
      }

      if (!validateFileSignature(req.file.buffer, normalizedMime)) {
        return res.status(400).json({
          success: false,
          message: 'Konten berkas tidak valid atau tidak sesuai dengan ekstensi/mimetype yang dikirim'
        });
      }

      const invoiceNumber =
        (typeof req.body?.invoiceNumber === 'string' && req.body.invoiceNumber) ||
        (typeof req.query?.invoiceNumber === 'string' && req.query.invoiceNumber) ||
        undefined;

      const itemName =
        (typeof req.body?.itemName === 'string' && req.body.itemName) ||
        (typeof req.query?.itemName === 'string' && req.query.itemName) ||
        undefined;

      // Strictly bind identity from authenticated JWT
      let actorRole: 'CUSTOMER' | 'STAFF' | 'SUPER_ADMIN' = 'STAFF';
      let tenantId: string | null = req.tenantId || null;
      let customerId: string | null = null;

      if (req.customer) {
        actorRole = 'CUSTOMER';
        tenantId = req.customer.tenantId;
        customerId = req.customer.customerId;
        if (!CUSTOMER_ALLOWED_CATEGORIES.has(normalizedCategory)) {
          return res.status(403).json({
            success: false,
            message: 'Pelanggan hanya diperbolehkan mengunggah bukti pembayaran atau lampiran tiket bantuan'
          });
        }
      } else if (req.user) {
        actorRole = req.user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'STAFF';
        tenantId = req.user.tenantId || req.tenantId || null;
        const isOwnerOrSuper =
          req.user.role === UserRoleType.OWNER || req.user.role === UserRoleType.SUPER_ADMIN;
        if (OWNER_ONLY_CATEGORIES.has(normalizedCategory) && !isOwnerOrSuper) {
          return res.status(403).json({
            success: false,
            message: 'Hanya Owner / Pimpinan ISP yang dapat mengunggah berkas kategori ini'
          });
        }
        if (typeof req.body?.customerId === 'string' && req.body.customerId.trim()) {
          customerId = req.body.customerId.trim();
        }
      }

      const stored = await storageService.uploadBuffer(req.file, {
        category: normalizedCategory,
        tenantId,
        customerId,
        invoiceNumber,
        itemName,
        actorRole
      });

      return res.status(201).json({
        success: true,
        data: stored
      });
    } catch (error) {
      return next(error);
    }
  }
);

// READ: List media assets inside a tenant's structured folder (OWNER / impersonating SUPER_ADMIN)
router.get('/list', requireStaffAuth, enforceTenantContext, requireTenantAccess([]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const requestedFolder = typeof req.query.folder === 'string' ? req.query.folder.trim() : '';
    const limit = req.query.limit ? Number(req.query.limit) : 50;

    let targetFolder = requestedFolder;
    if (!targetFolder) {
      targetFolder = await storageService.resolveTenantRootFolder(req.user?.tenantId || null);
    } else {
      await assertStaffTenantScope(req, targetFolder);
    }

    const result = await storageService.listAssetsByFolder(targetFolder, limit);
    return res.json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
});

// UPDATE: Rename or update metadata/tags of an uploaded asset (OWNER / impersonating SUPER_ADMIN)
router.patch('/metadata', requireStaffAuth, enforceTenantContext, requireTenantAccess([]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { publicId, newPublicId, displayName, tags, resourceType } = req.body || {};
    if (!publicId || typeof publicId !== 'string') {
      return res.status(400).json({ success: false, message: 'publicId wajib diisi' });
    }
    await assertStaffTenantScope(req, publicId);
    if (newPublicId && typeof newPublicId === 'string') {
      await assertStaffTenantScope(req, newPublicId);
    }

    const updated = await storageService.updateAsset({
      publicId,
      newPublicId,
      displayName,
      tags: Array.isArray(tags) ? tags : undefined,
      resourceType
    });

    return res.json({ success: true, data: updated });
  } catch (error) {
    return next(error);
  }
});

// DELETE: Delete media asset by publicId or URL (tenant-scoped, OWNER / impersonating SUPER_ADMIN)
router.delete('/', requireStaffAuth, enforceTenantContext, requireTenantAccess([]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const publicId =
      (typeof req.body?.publicId === 'string' && req.body.publicId) ||
      (typeof req.query?.publicId === 'string' && req.query.publicId) ||
      undefined;
    const url =
      (typeof req.body?.url === 'string' && req.body.url) ||
      (typeof req.query?.url === 'string' && req.query.url) ||
      undefined;
    const resourceType =
      (typeof req.body?.resourceType === 'string' && req.body.resourceType) ||
      (typeof req.query?.resourceType === 'string' && req.query.resourceType) ||
      undefined;

    if (!publicId && !url) {
      return res.status(400).json({ success: false, message: 'publicId atau url wajib disertakan' });
    }

    if (publicId) {
      await assertStaffTenantScope(req, publicId);
    } else if (url) {
      const extracted = url.startsWith('/uploads/')
        ? { publicId: url.replace(/^\/uploads\//, '') }
        : storageService.extractCloudinaryFromUrl(url);
      if (!extracted) {
        return res.status(400).json({ success: false, message: 'URL media tidak valid' });
      }
      await assertStaffTenantScope(req, extracted.publicId);
    }

    const deleted = await storageService.deleteAsset({
      publicId,
      url,
      resourceType: resourceType as any
    });

    return res.json({ success: true, data: deleted });
  } catch (error) {
    return next(error);
  }
});

export const uploadRoutes = router;
