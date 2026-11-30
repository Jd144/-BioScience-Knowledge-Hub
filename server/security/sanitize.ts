import fs from 'fs';
import crypto from 'crypto';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeSafeHttpUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function stripDangerousKeys<T extends Record<string, any>>(input: unknown): Partial<T> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    clean[key] = value;
  }
  return clean as Partial<T>;
}

export function pickAllowedFields<T extends Record<string, any>>(
  input: unknown,
  allowedKeys: readonly string[]
): Partial<T> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const allowedSet = new Set(allowedKeys);
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(key) || !allowedSet.has(key)) continue;
    out[key] = value;
  }
  return out as Partial<T>;
}

export function timingSafeSecretCompare(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

const MIME_TO_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'text/csv': ['.csv'],
};

export function isAllowedMimeAndExtension(mimeType: string, ext: string): boolean {
  const allowedExts = MIME_TO_EXTENSIONS[mimeType];
  if (!allowedExts) return false;
  return allowedExts.includes(ext.toLowerCase());
}

export function validateUploadedFileMagicBytes(filePath: string, mimeType: string, ext: string): boolean {
  if (!isAllowedMimeAndExtension(mimeType, ext)) {
    return false;
  }

  let fd: number | null = null;
  try {
    const stat = fs.statSync(filePath);
    if (stat.size === 0) return false;

    const readLen = Math.min(stat.size, 4096);
    const buf = Buffer.alloc(readLen);
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buf, 0, readLen, 0);

    if (mimeType === 'image/jpeg') {
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    }
    if (mimeType === 'image/webp') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mimeType === 'application/pdf') {
      return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    if (mimeType === 'text/plain' || mimeType === 'text/csv') {
      // Disallow NUL bytes (binary executable masquerading as text/csv)
      return !buf.subarray(0, readLen).includes(0x00);
    }
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

export class BoundedSlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly maxKeys: number = 5000
  ) {}

  public check(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const timestamps = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);

    if (timestamps.length >= this.maxRequests) {
      this.hits.set(key, timestamps);
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000));
      return { allowed: false, retryAfterSec };
    }

    if (!this.hits.has(key) && this.hits.size >= this.maxKeys) {
      // Evict oldest entry to prevent unbounded memory growth
      const firstKey = this.hits.keys().next().value;
      if (firstKey !== undefined) {
        this.hits.delete(firstKey);
      }
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);
    return { allowed: true };
  }

  public reset(key: string): void {
    this.hits.delete(key);
  }
}
