import dotenv from 'dotenv';
import path from 'path';

// Load .env from workspace root or current directory
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5175',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/isp_billing_db?schema=public',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'super-secret-jwt-access-key-change-in-production-12345',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'super-secret-jwt-refresh-key-change-in-production-67890',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },
  encryptionKey: process.env.DATA_ENCRYPTION_KEY || '12345678901234567890123456789012',
  uploadDir: process.env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads')
};

