import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import path from 'path';
import { config } from './config/index.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';
import { loginRateLimiter } from './middlewares/rateLimit.middleware.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { networkRoutes } from './modules/network/network.routes.js';
import { packageRoutes } from './modules/package/package.routes.js';
import { customerRoutes } from './modules/customer/customer.routes.js';
import { billingRoutes } from './modules/billing/billing.routes.js';
import { paymentRoutes } from './modules/payment/payment.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { portalRoutes } from './modules/portal/portal.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { tenantRoutes } from './modules/tenant/tenant.routes.js';
import { staffRoutes } from './modules/staff/staff.routes.js';
import { reportRoutes } from './modules/report/report.routes.js';
import { superAdminRoutes } from './modules/superadmin/superadmin.routes.js';
import { ticketRoutes } from './modules/ticket/ticket.routes.js';
import { AuthController } from './modules/auth/auth.controller.js';

export const app = express();
const authController = new AuthController();

app.set('trust proxy', 1);

// Security and environment-aware CORS
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (config.env !== 'production') {
        return callback(null, true);
      }
      // Allow same-origin / server-to-server / native clients without Origin header
      if (!origin) {
        return callback(null, true);
      }
      if (config.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err: any = new Error(`CORS ditolak: origin '${origin}' tidak terdaftar pada domain resmi`);
      err.statusCode = 403;
      return callback(err);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id']
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Protect sensitive local upload paths (bukti pembayaran, tagihan saas, tiket bantuan)
const SENSITIVE_PATH_PATTERN = /(^|\/)(private|bukti-pembayaran|tagihan-saas|tiket-bantuan)(\/|$)/i;

function safeDecodePath(raw: string): string | null {
  let current = raw;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) return current;
      current = next;
    } catch {
      return null;
    }
  }
  return current;
}

function guardSensitiveUploads(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const decodedPath = safeDecodePath(req.path);
  if (decodedPath === null || decodedPath.includes('\0')) {
    return res.status(400).json({ success: false, message: 'Path berkas tidak valid' });
  }

  const normalizedPosix = path.posix.normalize(decodedPath.replace(/\\/g, '/'));
  if (normalizedPosix.includes('..')) {
    return res.status(403).json({ success: false, message: 'Akses path tidak diizinkan' });
  }

  if (!SENSITIVE_PATH_PATTERN.test(normalizedPosix)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!bearerToken) {
    return res.status(401).json({
      success: false,
      message: 'Akses berkas bukti pembayaran membutuhkan autentikasi token yang valid'
    });
  }

  try {
    const decoded = jwt.verify(bearerToken, config.jwt.accessSecret) as {
      role?: string;
      tenantId?: string | null;
      tokenType?: string;
    };

    // Block customer tokens from accessing SaaS billing proofs
    if (decoded.tokenType === 'customer' && /\/tagihan-saas(\/|$)/i.test(normalizedPosix)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak untuk berkas ini'
      });
    }

    // Require valid staff or customer tokenType
    if (decoded.tokenType !== 'staff' && decoded.tokenType !== 'customer') {
      return res.status(401).json({
        success: false,
        message: 'Token akses berkas tidak valid'
      });
    }

    // Non-SUPER_ADMIN tokens must match a tenant-scoped directory
    if (decoded.role !== 'SUPER_ADMIN' && !decoded.tenantId) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: identitas tenant tidak ditemukan'
      });
    }

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Token akses berkas tidak valid atau telah kedaluwarsa'
    });
  }
}

app.use(
  '/uploads',
  guardSensitiveUploads,
  express.static(path.resolve(config.uploadDir), {
    index: false,
    dotfiles: 'deny'
  })
);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Sistem Billing ISP FTTH API', timestamp: new Date().toISOString() });
});

// API Routes
app.post('/api/admin/login', loginRateLimiter, (req, res, next) =>
  authController.superAdminLogin(req, res, next)
);
app.use('/api/auth', authRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/tenant', tenantRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/superadmin', superAdminRoutes);

// Central error handler
app.use(errorHandler);

