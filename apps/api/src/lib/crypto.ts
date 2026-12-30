import crypto from 'crypto';
import { config } from '../config/index.js';

const ALGORITHM = 'aes-256-cbc';
const KEY = Buffer.from(config.encryptionKey.padEnd(32, '0').slice(0, 32), 'utf-8');

export function encryptSensitive(text: string): string {
  if (!text) return '';
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decryptSensitive(encryptedText: string): string {
  if (!encryptedText) return '';
  try {
    const [ivHex, cipherText] = encryptedText.split(':');
    if (!ivHex || !cipherText) return encryptedText;
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
    let decrypted = decipher.update(cipherText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    return '[Decryption Error]';
  }
}

export function maskNik(nik: string | null | undefined): string {
  if (!nik || nik.length < 14) return '****************';
  // e.g. 3201********1234
  const hiddenCount = Math.max(4, nik.length - 8);
  return `${nik.slice(0, 4)}${'*'.repeat(hiddenCount)}${nik.slice(-4)}`;
}

