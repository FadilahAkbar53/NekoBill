import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import { GLOBAL_MAX_UPLOAD_BYTES } from '@isp/shared';

function isDatabaseConnectionError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '');
  return (
    code === 'P2024' ||
    code === 'P1001' ||
    code === 'P1002' ||
    code === 'P1017' ||
    msg.includes('too many clients') ||
    msg.includes('too many database connections') ||
    msg.includes("can't reach database server") ||
    msg.includes('connection refused') ||
    msg.includes('connection terminated') ||
    msg.includes('connection timed out') ||
    msg.includes('econnrefused') ||
    msg.includes('etimedout') ||
    msg.includes('server has closed the connection')
  );
}

function isPrismaError(err: any): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientRustPanicError ||
    String(err?.name || '').startsWith('PrismaClient')
  );
}

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error('[Error Handler]', err);

  // Handle Zod Validation Error (duck-typed fallback handles dual pnpm/zod instances safely)
  const isZodError =
    err instanceof ZodError ||
    (err?.name === 'ZodError' && Array.isArray(err?.issues || err?.errors));
  if (isZodError) {
    const issues = Array.isArray(err?.issues) ? err.issues : Array.isArray(err?.errors) ? err.errors : [];
    return res.status(400).json({
      success: false,
      message: 'Validasi input gagal',
      errors: issues.map((e: any) => ({
        field: Array.isArray(e?.path) ? e.path.join('.') : String(e?.path || ''),
        message: String(e?.message || 'Input tidak valid')
      }))
    });
  }

  // Handle Multer File Upload Errors cleanly
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = Math.round(GLOBAL_MAX_UPLOAD_BYTES / (1024 * 1024));
      return res.status(413).json({
        success: false,
        message: `Ukuran file melebihi batas maksimal ${maxMb} MB.`
      });
    }
    return res.status(400).json({
      success: false,
      message: 'Gagal mengunggah berkas. Pastikan format dan ukuran file sesuai ketentuan.'
    });
  }

  // Handle Database Connection / Pool Exhaustion cleanly (never leak raw DB errors)
  if (isDatabaseConnectionError(err)) {
    return res.status(503).json({
      success: false,
      message: 'Layanan sedang sibuk atau koneksi database sedang penuh. Mohon tunggu beberapa saat lalu coba lagi.'
    });
  }

  // Handle Prisma Known Errors
  if (err?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: 'Data sudah terdaftar atau terjadi duplikasi unik',
      fields: err.meta?.target
    });
  }

  if (err?.code === 'P2003') {
    return res.status(400).json({
      success: false,
      message: 'Data referensi tidak valid atau masih digunakan oleh data lain.'
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Data tidak ditemukan'
    });
  }

  if (err?.code === 'P2028') {
    return res.status(504).json({
      success: false,
      message: 'Permintaan membutuhkan waktu terlalu lama. Silakan coba lagi.'
    });
  }

  // Never leak raw Prisma internals, stack traces, file paths, or SQL to clients
  if (isPrismaError(err)) {
    return res.status(500).json({
      success: false,
      message: 'Terjadi gangguan pada layanan database. Silakan coba lagi beberapa saat lagi.'
    });
  }

  // Handle Standard Custom/Http Errors
  const status = err?.statusCode || err?.status || 500;
  const message =
    status >= 500
      ? 'Terjadi kesalahan internal pada server. Silakan coba lagi nanti.'
      : err?.message || 'Permintaan tidak dapat diproses.';

  return res.status(status).json({
    success: false,
    message
  });
}

