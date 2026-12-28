import dotenv from 'dotenv';
import path from 'path';

// Load .env from workspace root or current directory
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export const DEFAULT_DEV_SECRETS = {
  jwtAccess: 'super-secret-jwt-access-key-change-in-production-12345',
  jwtRefresh: 'super-secret-jwt-refresh-key-change-in-production-67890',
  encryptionKey: '12345678901234567890123456789012'
} as const;

const rawClientUrl = process.env.CLIENT_URL || 'http://localhost:5175';
const rawAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...rawClientUrl.split(',').map((s) => s.trim()).filter(Boolean),
    ...rawAllowedOrigins
  ])
);

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: rawClientUrl,
  allowedOrigins,
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/isp_billing_db?schema=public',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || DEFAULT_DEV_SECRETS.jwtAccess,
    refreshSecret: process.env.JWT_REFRESH_SECRET || DEFAULT_DEV_SECRETS.jwtRefresh,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },
  encryptionKey: process.env.DATA_ENCRYPTION_KEY || DEFAULT_DEV_SECRETS.encryptionKey,
  uploadDir: process.env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads'),
  storage: {
    driver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      apiKey: process.env.CLOUDINARY_API_KEY || '',
      apiSecret: process.env.CLOUDINARY_API_SECRET || '',
      baseFolder: process.env.CLOUDINARY_BASE_FOLDER || ''
    }
  }
};

/**
 * Prevents booting in production with default/placeholder security secrets or empty CORS allowlist.
 */
export function assertProductionSecurityConfig() {
  if (config.env !== 'production') return;

  const envAccess = process.env.JWT_ACCESS_SECRET?.trim();
  const envRefresh = process.env.JWT_REFRESH_SECRET?.trim();
  const envEnc = process.env.DATA_ENCRYPTION_KEY?.trim();

  if (!envAccess || envAccess === DEFAULT_DEV_SECRETS.jwtAccess || envAccess.length < 16) {
    throw new Error(
      '[SECURITY FATAL] JWT_ACCESS_SECRET wajib diset dengan secret kuat (>= 16 karakter, bukan default dev) saat NODE_ENV=production!'
    );
  }
  if (!envRefresh || envRefresh === DEFAULT_DEV_SECRETS.jwtRefresh || envRefresh.length < 16) {
    throw new Error(
      '[SECURITY FATAL] JWT_REFRESH_SECRET wajib diset dengan secret kuat (>= 16 karakter, bukan default dev) saat NODE_ENV=production!'
    );
  }
  if (!envEnc || envEnc === DEFAULT_DEV_SECRETS.encryptionKey || envEnc.length < 32) {
    throw new Error(
      '[SECURITY FATAL] DATA_ENCRYPTION_KEY wajib diset minimal 32 karakter (bukan default dev) saat NODE_ENV=production!'
    );
  }
  if (config.allowedOrigins.length === 0) {
    throw new Error(
      '[SECURITY FATAL] CLIENT_URL atau ALLOWED_ORIGINS wajib diset saat NODE_ENV=production!'
    );
  }
}

