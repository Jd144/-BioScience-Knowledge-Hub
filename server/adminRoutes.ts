import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import {
  db,
  AdminRole,
  AdminUser,
  MediaFile,
  PopupButton,
  WebsiteBanner,
  BannerPlacement,
  BannerSizePreset,
  BannerCustomDimensions,
  NewsDispatchItem,
  EcosystemSettings,
  createDefaultAssistantStats,
} from './db.js';
import { adminAuthStore, sha256Hex } from './adminAuthStore.js';
import { deadlineMonitorEngine } from './ai/deadlineMonitorEngine.js';
import {
  assistantEngine,
  VERIFIED_MALE_VOICES,
  VALID_MALE_VOICE_IDS,
  VALID_TTS_MODELS,
} from './ai/assistantEngine.js';
import {
  BoundedSlidingWindowLimiter,
  isAllowedMimeAndExtension,
  pickAllowedFields,
  sanitizeCsvCell,
  sanitizeSafeHttpUrl,
  stripDangerousKeys,
  timingSafeSecretCompare,
  validateUploadedFileMagicBytes,
} from './security/sanitize.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT);
const UPLOADS_DIR = isServerless ? '/tmp/uploads' : path.resolve(__dirname, 'uploads');

try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {}

export const adminRouter = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_ROLES: AdminRole[] = ['superadmin', 'editor', 'reviewer', 'viewer'];
const ALLOWED_MANAGED_ROLES: AdminRole[] = ['editor', 'reviewer', 'viewer'];

// Multer storage configuration for Media Library
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const baseName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 30) || 'file';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (isAllowedMimeAndExtension(file.mimetype, ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Only JPG, PNG, WEBP, PDF, TXT, and CSV matching their extensions are allowed.'));
    }
  },
});

// Rate limiting maps for admin auth endpoints
interface RateLimitEntry {
  attempts: number;
  blockedUntil?: number;
}
const loginRateLimitMap = new Map<string, RateLimitEntry>();
const otpRequestLimiter = new BoundedSlidingWindowLimiter(5, 10 * 60 * 1000);
const verify2faLimiter = new BoundedSlidingWindowLimiter(10, 10 * 60 * 1000);
const setupLimiter = new BoundedSlidingWindowLimiter(5, 15 * 60 * 1000);

function recordFailedLoginAttempt(ip: string, now: number) {
  if (loginRateLimitMap.size > 5000) {
    const firstKey = loginRateLimitMap.keys().next().value;
    if (firstKey !== undefined) loginRateLimitMap.delete(firstKey);
  }
  const current = loginRateLimitMap.get(ip) || { attempts: 0 };
  current.attempts += 1;
  if (current.attempts >= 5) {
    current.blockedUntil = now + 15 * 60 * 1000;
  }
  loginRateLimitMap.set(ip, current);
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

const ADMIN_SESSION_COOKIE_NAME = 'bsh_admin_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  const origin = String(req.headers.origin || req.headers.referer || '').toLowerCase();
  return origin.startsWith('https://');
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const policyHours = Number(db.getData().securityPolicy?.sessionTimeoutHours ?? 24);
  const clampedHours = Number.isFinite(policyHours) ? Math.min(168, Math.max(1, Math.round(policyHours))) : 24;
  const https = isHttpsRequest(req);
  res.cookie(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    path: '/api',
    maxAge: clampedHours * 60 * 60 * 1000,
  });
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  res.clearCookie(ADMIN_SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    path: '/api',
  });
}

function extractAdminTokenFromRequest(req: Request): { token: string; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return { token: authHeader.substring(7).trim(), fromCookie: false };
  }
  if (typeof req.headers['x-admin-token'] === 'string' && req.headers['x-admin-token'].trim()) {
    return { token: req.headers['x-admin-token'].trim(), fromCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), fromCookie: true };
  }
  return { token: '', fromCookie: false };
}

// Auth Middleware: verifies cryptographically issued server session token (header or HttpOnly cookie)
export interface AuthenticatedRequest extends Request {
  adminUser?: AdminUser;
}

export async function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { token: rawToken, fromCookie } = extractAdminTokenFromRequest(req);

    if (!rawToken || rawToken.length < 32) {
      return res.status(401).json({ error: 'Unauthorized: Authentication token is required' });
    }

    const verified = await adminAuthStore.verifySessionToken(rawToken);
    if (!verified) {
      if (fromCookie) clearAdminSessionCookie(req, res);
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    }
    if ('expired' in verified) {
      if (fromCookie) clearAdminSessionCookie(req, res);
      return res.status(401).json({ error: 'Unauthorized: Session has expired. Please sign in again.' });
    }

    req.adminUser = verified.user;
    next();
  } catch (err) {
    console.error('[Auth] Session verification error:', err);
    return res.status(503).json({ error: 'Authentication service temporarily unavailable.' });
  }
}

// Role-based permission guard
export function requireRoles(allowedRoles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.adminUser || !allowedRoles.includes(req.adminUser.role)) {
      return res.status(403).json({
        error: `Forbidden: This action requires one of the following roles: ${allowedRoles.join(', ')}`,
      });
    }
    next();
  };
}

// -----------------------------------------------------------------------------
// PUBLIC MAINTENANCE ENDPOINT
// -----------------------------------------------------------------------------
adminRouter.get('/public/maintenance-status', (req: Request, res: Response) => {
  // Always trigger auto-reopen evaluation
  db.checkAndAutoExpireMaintenance();
  const m = db.getData().maintenance;

  res.json({
    enabled: m.enabled,
    title: m.title,
    message_en: m.message_en,
    message_hi: m.message_hi,
    personal_message_en: m.personal_message_en,
    personal_message_hi: m.personal_message_hi,
    expected_reopening_iso: m.expected_reopening_iso,
    timezone: m.timezone,
    server_time_iso: new Date().toISOString(),
  });
});

// -----------------------------------------------------------------------------
// 1. ADMIN AUTHENTICATION ENDPOINTS
// -----------------------------------------------------------------------------

function getConfiguredSecretCode(): string {
  return (process.env.ADMIN_SECRET_CODE || '').trim();
}

function verifyConfiguredSecretCode(candidate: string): boolean {
  const configured = getConfiguredSecretCode();
  if (!configured || !candidate) return false;
  return timingSafeSecretCompare(candidate, configured);
}

// Initial Setup Check / Trigger (strictly server-derived, fail-closed, never cached)
adminRouter.get('/auth/setup-status', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    const status = await adminAuthStore.getSetupStatus();
    res.json({
      setupPending: status.setupPending,
      setupLocked: status.setupLocked,
      bootstrapTokenRequired: status.bootstrapTokenRequired,
    });
  } catch {
    res.json({
      setupPending: false,
      setupLocked: true,
      bootstrapTokenRequired: adminAuthStore.isBootstrapTokenConfigured(),
    });
  }
});

// Initial Setup: atomic one-time primary administrator bootstrap (permanently locked after completion)
adminRouter.post('/auth/setup', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rate = setupLimiter.check(`setup:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many setup attempts. Please wait ${rate.retryAfterSec}s before retrying.`,
    });
  }

  try {
    // Hard backend gate: reject immediately whenever system is already initialized or fail-closed locked
    const setupStatus = await adminAuthStore.getSetupStatus();
    if (setupStatus.setupLocked || !setupStatus.setupPending) {
      await adminAuthStore.addAuthAuditLog(
        'unauthenticated',
        'anonymous',
        'ADMIN_SETUP_ATTEMPT_BLOCKED',
        'AUTH',
        { reason: 'Initial setup already permanently locked' },
        ip
      );
      return res.status(403).json({
        error: 'Initial administrator setup is permanently locked. Please sign in with your administrator credentials.',
        setupLocked: true,
      });
    }

    const rawBody = req.body;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    // Reject any attempt to tamper with privilege/setup control fields
    const forbiddenTamperKeys = [
      'role',
      'isAdmin',
      'admin',
      'setupPending',
      'isInitialSetupPending',
      'systemSetup',
      'permissions',
      'id',
      'userId',
    ];
    for (const key of forbiddenTamperKeys) {
      if (Object.prototype.hasOwnProperty.call(rawBody, key)) {
        return res.status(400).json({
          error: 'Privileged control parameters are not permitted in setup requests.',
        });
      }
    }

    // Optional private bootstrap protection when ADMIN_BOOTSTRAP_TOKEN is configured
    const headerBootstrap =
      typeof req.headers['x-bootstrap-token'] === 'string' ? req.headers['x-bootstrap-token'] : undefined;
    const bodyBootstrap =
      typeof (rawBody as any).bootstrapToken === 'string' ? (rawBody as any).bootstrapToken : undefined;
    if (!adminAuthStore.isBootstrapTokenValid(headerBootstrap || bodyBootstrap)) {
      await adminAuthStore.addAuthAuditLog(
        'unauthenticated',
        'anonymous',
        'ADMIN_SETUP_BOOTSTRAP_DENIED',
        'AUTH',
        { reason: 'Invalid or missing ADMIN_BOOTSTRAP_TOKEN' },
        ip
      );
      return res.status(403).json({
        error: 'Valid administrator bootstrap token is required to initialize the system.',
        setupLocked: false,
      });
    }

    const clean = stripDangerousKeys(rawBody);
    const allowed = pickAllowedFields<{
      email?: unknown;
      password?: unknown;
      fullName?: unknown;
    }>(clean, ['email', 'password', 'fullName']);

    const { email, password, fullName } = allowed;

    if (typeof email !== 'string' || !email.trim() || !EMAIL_REGEX.test(email.toLowerCase().trim())) {
      return res.status(400).json({ error: 'A valid administrator email address is required.' });
    }

    if (typeof password !== 'string' || password.trim().length < 8 || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters with high entropy.' });
    }

    const targetEmail = email.toLowerCase().trim();
    const cleanFullName =
      typeof fullName === 'string' && fullName.trim()
        ? fullName.trim().slice(0, 80)
        : 'Super Administrator';

    // Compute strong bcrypt hash before claiming DB lock
    const passwordHash = await bcrypt.hash(password, 12);
    const claimResult = await adminAuthStore.claimInitialSetup({
      userId: 'usr-superadmin-01',
      email: targetEmail,
      fullName: cleanFullName,
      passwordHash,
      setupMethod: 'initial_wizard',
    });

    if (!claimResult.claimed || !claimResult.user) {
      return res.status(claimResult.conflict ? 409 : 403).json({
        error: claimResult.error || 'Initial administrator setup is permanently locked.',
        setupLocked: true,
      });
    }

    const superAdmin = claimResult.user;
    const token = crypto.randomBytes(32).toString('hex');
    await adminAuthStore.createSession({
      rawToken: token,
      userId: superAdmin.id,
      ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    });

    await adminAuthStore.addAuthAuditLog(
      superAdmin.email,
      'superadmin',
      'ADMIN_INITIAL_SETUP_COMPLETED',
      'AUTH',
      { message: 'Initial Super Administrator created and setup permanently locked.' },
      ip
    );

    if (adminAuthStore.getMode() === 'file') {
      db.flushSave();
    }

    setAdminSessionCookie(req, res, token);

    return res.json({
      success: true,
      setupLocked: true,
      message: 'Super Administrator initialized and setup permanently locked.',
      token,
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        fullName: superAdmin.fullName,
        role: superAdmin.role,
      },
    });
  } catch (err) {
    console.error('[Auth] Setup error:', err);
    return res.status(503).json({
      error: 'Administrator setup service temporarily unavailable.',
      setupLocked: true,
    });
  }
});

// Admin Login Step 1: Password Verification with Uniform IP Rate Limiting & Persistent Account Lockout
adminRouter.post('/auth/login', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const now = Date.now();

  const rl = loginRateLimitMap.get(ip);
  if (rl && rl.blockedUntil && rl.blockedUntil > now) {
    const remainingSec = Math.ceil((rl.blockedUntil - now) / 1000);
    return res.status(429).json({
      error: `Too many failed login attempts. IP temporarily locked. Please try again in ${remainingSec} seconds.`,
    });
  }

  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanPassword = password;

  try {
    const user = await adminAuthStore.findUserByEmail(cleanEmail);

    if (!user) {
      recordFailedLoginAttempt(ip, now);
      return res.status(401).json({ error: 'Invalid credentials or unauthorized user account.' });
    }

    // Persistent account-level lockout check (survives serverless cold starts)
    if (user.lockoutUntil) {
      const lockoutEndMs = new Date(user.lockoutUntil).getTime();
      if (lockoutEndMs > now) {
        const remainingSec = Math.ceil((lockoutEndMs - now) / 1000);
        await adminAuthStore.addAuthAuditLog(
          cleanEmail,
          user.role,
          'LOGIN_BLOCKED_ACCOUNT_LOCKED',
          'AUTH',
          { remainingSec },
          ip
        );
        return res.status(429).json({
          error: `Account temporarily locked due to repeated failed login attempts. Please try again in ${remainingSec} seconds.`,
        });
      }
    }

    if (user.isInitialSetupPending && !user.passwordHash && !process.env.ADMIN_INITIAL_PASSWORD) {
      const setupStatus = await adminAuthStore.getSetupStatus();
      const canOfferSetup = !setupStatus.setupLocked && setupStatus.setupPending;
      return res.status(401).json({
        error: 'Administrator password setup has not been completed yet.',
        ...(canOfferSetup ? { setupPending: true } : {}),
      });
    }

    let isMatch = false;
    if (user.passwordHash) {
      isMatch = await bcrypt.compare(cleanPassword, user.passwordHash);
    }

    // Optional environment passcode override for configured superadmin
    const envPass = process.env.ADMIN_INITIAL_PASSWORD;
    if (!isMatch && user.role === 'superadmin' && envPass && envPass.trim().length >= 8) {
      if (timingSafeSecretCompare(cleanPassword, envPass.trim())) {
        isMatch = true;
        const upgradedHash = await bcrypt.hash(cleanPassword, 12);
        await adminAuthStore.updatePassword(user.id, upgradedHash);
      }
    }

    if (!isMatch) {
      recordFailedLoginAttempt(ip, now);
      const failureState = await adminAuthStore.recordFailedPasswordAttempt(user.id);
      await adminAuthStore.addAuthAuditLog(
        cleanEmail,
        user.role,
        failureState.lockoutUntil ? 'ADMIN_ACCOUNT_LOCKED' : 'LOGIN_FAILED',
        'AUTH',
        {
          reason: 'Incorrect password',
          failedAttempts: failureState.failedAttempts,
          lockoutUntil: failureState.lockoutUntil,
        },
        ip
      );
      return res.status(401).json({ error: 'Invalid credentials. Password verification failed.' });
    }

    loginRateLimitMap.delete(ip);

    // Simple direct login: immediately issue cryptographic session token upon valid email + password
    const lastLoginAt = await adminAuthStore.markLoginSuccess(user.id);
    const token = crypto.randomBytes(32).toString('hex');
    await adminAuthStore.createSession({
      rawToken: token,
      userId: user.id,
      ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    });

    await adminAuthStore.addAuthAuditLog(
      user.email,
      user.role,
      'LOGIN_SUCCESSFUL',
      'AUTH',
      { userAgent: String(req.headers['user-agent'] || '').slice(0, 120) },
      ip
    );

    setAdminSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        lastLoginAt,
      },
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(503).json({ error: 'Authentication service temporarily unavailable.' });
  }
});

// Admin Login Step 2a: Dispatch OTP (CSPRNG, rate-limited, persisted OTP hash, no OTP leakage)
adminRouter.post('/auth/send-otp', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rate = otpRequestLimiter.check(`send-otp:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many OTP requests. Please wait ${rate.retryAfterSec}s before trying again.`,
    });
  }

  const { tempToken } = req.body || {};
  if (typeof tempToken !== 'string' || !tempToken) {
    return res.status(400).json({ error: 'Authentication temporary token is required.' });
  }

  try {
    const challenge = await adminAuthStore.get2faChallenge(tempToken);
    if (!challenge || new Date(challenge.expiresAt).getTime() <= Date.now()) {
      return res.status(401).json({ error: 'Authentication session expired. Please enter password again.' });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    await adminAuthStore.set2faOtp(tempToken, otp);

    await adminAuthStore.addAuthAuditLog(
      challenge.email,
      'superadmin',
      'ADMIN_2FA_OTP_SENT',
      'AUTH',
      { email: challenge.email, expiryMinutes: 10 },
      ip
    );

    res.json({
      success: true,
      message: `A 6-digit security OTP has been processed for ${challenge.email}. Use your configured mail delivery or Admin Secret Key.`,
      email: challenge.email,
    });
  } catch (err) {
    console.error('[Auth] send-otp error:', err);
    return res.status(503).json({ error: 'Unable to dispatch OTP right now.' });
  }
});

// Admin Login Step 2b: Verify Admin Secret Code (unchanged 20-digit verification) OR Email OTP
adminRouter.post('/auth/verify-2fa', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rate = verify2faLimiter.check(`verify-2fa:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many verification attempts. Please wait ${rate.retryAfterSec}s before retrying.`,
    });
  }

  const now = Date.now();
  const { tempToken, code } = req.body || {};

  if (typeof tempToken !== 'string' || !tempToken || !code) {
    return res.status(400).json({ error: 'Both authentication token and security code are required.' });
  }

  try {
    const challenge = await adminAuthStore.get2faChallenge(tempToken);
    if (!challenge || new Date(challenge.expiresAt).getTime() <= now) {
      return res.status(401).json({ error: 'Session expired. Please start login from password step.' });
    }

    const cleanedCode = String(code).trim();
    const isSecretCodeMatch = verifyConfiguredSecretCode(cleanedCode);
    const isOtpMatch = Boolean(
      challenge.otpHash &&
        challenge.otpExpiresAt &&
        new Date(challenge.otpExpiresAt).getTime() > now &&
        timingSafeSecretCompare(sha256Hex(cleanedCode), challenge.otpHash)
    );

    if (!isSecretCodeMatch && !isOtpMatch) {
      const nextAttempts = await adminAuthStore.incrementChallengeAttempts(challenge.id, 5);
      if (nextAttempts >= 5) {
        return res.status(429).json({
          error: 'Too many invalid verification attempts. Please log in again.',
        });
      }
      return res.status(401).json({
        error: 'Invalid security code or OTP. Please verify and try again.',
      });
    }

    await adminAuthStore.deleteChallenge(challenge.id);
    loginRateLimitMap.delete(ip);

    const user = await adminAuthStore.findUserById(challenge.userId);
    if (!user) {
      return res.status(401).json({ error: 'Admin account not found.' });
    }

    const lastLoginAt = await adminAuthStore.markLoginSuccess(user.id);
    const token = crypto.randomBytes(32).toString('hex');
    await adminAuthStore.createSession({
      rawToken: token,
      userId: user.id,
      ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    });

    await adminAuthStore.addAuthAuditLog(
      user.email,
      user.role,
      'LOGIN_SUCCESSFUL_WITH_2FA',
      'AUTH',
      {
        verificationType: isSecretCodeMatch ? 'SECRET_CODE_VERIFIED' : 'EMAIL_OTP_VERIFIED',
        userAgent: String(req.headers['user-agent'] || '').slice(0, 120),
      },
      ip
    );

    setAdminSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        lastLoginAt,
      },
    });
  } catch (err) {
    console.error('[Auth] verify-2fa error:', err);
    return res.status(503).json({ error: 'Security code verification temporarily unavailable.' });
  }
});

// Admin Forgot Password - Request 6-digit OTP (non-enumerating, rate-limited, persisted, no OTP disclosure)
adminRouter.post('/auth/forgot-password', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rate = otpRequestLimiter.check(`forgot:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many password reset requests. Please wait ${rate.retryAfterSec}s.`,
    });
  }

  const { email } = req.body || {};
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Administrator email is required.' });
  }

  const cleanEmail = email.toLowerCase().trim();

  try {
    const user = await adminAuthStore.findUserByEmail(cleanEmail);

    if (user) {
      const otp = crypto.randomInt(100000, 1000000).toString();
      await adminAuthStore.upsertPasswordResetChallenge({
        userId: user.id,
        email: cleanEmail,
        rawOtp: otp,
      });

      await adminAuthStore.addAuthAuditLog(
        cleanEmail,
        user.role,
        'PASSWORD_RESET_REQUESTED',
        'AUTH',
        { email: cleanEmail, expiryMinutes: 15 },
        ip
      );
    }

    res.json({
      success: true,
      message: 'If an administrator account matches that email, password recovery instructions have been queued.',
      email: cleanEmail,
    });
  } catch (err) {
    console.error('[Auth] forgot-password error:', err);
    return res.status(503).json({ error: 'Password recovery service temporarily unavailable.' });
  }
});

// Admin Reset Password - Verify OTP or configured Admin Secret Code and revoke existing sessions
adminRouter.post('/auth/reset-password', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rate = verify2faLimiter.check(`reset-pwd:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many password reset attempts. Please wait ${rate.retryAfterSec}s.`,
    });
  }

  const { email, code, newPassword } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || !code || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Email, verification code, and new password are required.' });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanCode = String(code).trim();

  try {
    const user = await adminAuthStore.findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired reset verification code.' });
    }

    const challenge = await adminAuthStore.getPasswordResetChallenge(cleanEmail);
    const now = Date.now();
    const isOtpMatch = Boolean(
      challenge &&
        challenge.otpHash &&
        new Date(challenge.expiresAt).getTime() > now &&
        timingSafeSecretCompare(sha256Hex(cleanCode), challenge.otpHash)
    );
    const isSecretCodeMatch = verifyConfiguredSecretCode(cleanCode);

    if (!isOtpMatch && !isSecretCodeMatch) {
      if (challenge) {
        await adminAuthStore.incrementChallengeAttempts(challenge.id, 5);
      }
      return res.status(401).json({
        error: 'Invalid or expired reset verification code.',
      });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await adminAuthStore.updatePassword(user.id, newHash);
    if (challenge) {
      await adminAuthStore.deleteChallenge(challenge.id);
    }
    loginRateLimitMap.delete(ip);

    await adminAuthStore.addAuthAuditLog(
      cleanEmail,
      user.role,
      'PASSWORD_RESET_SUCCESSFUL',
      'AUTH',
      { method: isSecretCodeMatch ? 'SECRET_CODE' : 'EMAIL_OTP' },
      ip
    );

    res.json({
      success: true,
      message: 'Password reset successful! You can now log in with your new password.',
    });
  } catch (err) {
    console.error('[Auth] reset-password error:', err);
    return res.status(503).json({ error: 'Unable to complete password reset right now.' });
  }
});

// Admin Me
adminRouter.get('/auth/me', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.adminUser!;
  res.json({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    lastLoginAt: user.lastLoginAt,
  });
});

// Admin Logout
adminRouter.post('/auth/logout', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { token } = extractAdminTokenFromRequest(req);
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[ADMIN_SESSION_COOKIE_NAME];

    if (token) {
      await adminAuthStore.revokeSessionToken(token);
    }
    if (cookieToken && cookieToken !== token) {
      await adminAuthStore.revokeSessionToken(cookieToken);
    }
    clearAdminSessionCookie(req, res);

    await adminAuthStore.addAuthAuditLog(
      req.adminUser!.email,
      req.adminUser!.role,
      'LOGOUT',
      'AUTH',
      {},
      getClientIp(req)
    );

    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    console.error('[Auth] logout error:', err);
    clearAdminSessionCookie(req, res);
    res.json({ success: true, message: 'Logged out successfully.' });
  }
});

// Change Password (revokes other active sessions for this user)
adminRouter.post('/auth/change-password', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  try {
    const user = req.adminUser!;
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password verification failed.' });
    }

    const { token: currentToken } = extractAdminTokenFromRequest(req);

    const updatedHash = await bcrypt.hash(newPassword, 12);
    await adminAuthStore.updatePassword(user.id, updatedHash, currentToken || undefined);

    await adminAuthStore.addAuthAuditLog(
      user.email,
      user.role,
      'PASSWORD_CHANGED',
      'AUTH',
      {},
      getClientIp(req)
    );

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('[Auth] change-password error:', err);
    return res.status(503).json({ error: 'Unable to update password right now.' });
  }
});

// Admin Users CRUD (Super Admin only)
adminRouter.get('/auth/users', requireAdminAuth, requireRoles(['superadmin']), async (_req: Request, res: Response) => {
  try {
    const users = await adminAuthStore.listUsers();
    res.json(users);
  } catch (err) {
    console.error('[Auth] list users error:', err);
    res.status(503).json({ error: 'Unable to load administrator accounts.' });
  }
});

adminRouter.post('/auth/users', requireAdminAuth, requireRoles(['superadmin']), async (req: AuthenticatedRequest, res: Response) => {
  const clean = stripDangerousKeys(req.body || {});
  const allowed = pickAllowedFields<{
    email?: unknown;
    fullName?: unknown;
    role?: unknown;
    password?: unknown;
  }>(clean, ['email', 'fullName', 'role', 'password']);

  const { email, fullName, role, password } = allowed;
  if (typeof email !== 'string' || typeof fullName !== 'string' || typeof role !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'All fields (email, fullName, role, password) are required.' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanName = fullName.trim().slice(0, 80);
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Valid administrator email is required.' });
  }
  if (role === 'superadmin') {
    return res.status(403).json({
      error: 'Creating additional Super Administrator accounts is prohibited after system initialization.',
    });
  }
  if (!ALLOWED_MANAGED_ROLES.includes(role as AdminRole)) {
    return res.status(400).json({ error: 'Invalid role. Must be one of: editor, reviewer, viewer.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  try {
    const existing = await adminAuthStore.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'An administrator with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const newUser: AdminUser = {
      id: 'usr-' + Date.now(),
      email: cleanEmail,
      fullName: cleanName || cleanEmail.split('@')[0],
      role: role as AdminRole,
      passwordHash,
      isInitialSetupPending: false,
      createdAt: new Date().toISOString(),
      failedLoginAttempts: 0,
    };

    const created = await adminAuthStore.createUser(newUser);
    await adminAuthStore.addAuthAuditLog(
      req.adminUser!.email,
      req.adminUser!.role,
      'ADMIN_USER_CREATED',
      'USERS',
      { createdUser: cleanEmail, role: created.role }
    );

    res.json({ success: true, user: { id: created.id, email: created.email, fullName: created.fullName, role: created.role } });
  } catch (err) {
    console.error('[Auth] create user error:', err);
    return res.status(503).json({ error: 'Unable to create administrator account.' });
  }
});

adminRouter.delete('/auth/users/:id', requireAdminAuth, requireRoles(['superadmin']), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  try {
    const target = await adminAuthStore.findUserById(id);

    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (target.id === 'usr-superadmin-01' || target.id === req.adminUser!.id) {
      return res.status(400).json({ error: 'The primary Super Administrator or active account cannot be removed.' });
    }

    await adminAuthStore.deleteUser(id);
    await adminAuthStore.addAuthAuditLog(
      req.adminUser!.email,
      req.adminUser!.role,
      'ADMIN_USER_DELETED',
      'USERS',
      { deletedUser: target.email }
    );

    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    console.error('[Auth] delete user error:', err);
    return res.status(503).json({ error: 'Unable to delete administrator account.' });
  }
});

// -----------------------------------------------------------------------------
// 2. MAINTENANCE CONTROL (CRITICAL FEATURE)
// -----------------------------------------------------------------------------
adminRouter.get('/maintenance', requireAdminAuth, (req: Request, res: Response) => {
  db.checkAndAutoExpireMaintenance();
  const m = db.getData().maintenance;
  res.json(m);
});

adminRouter.post('/maintenance', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const cleanBody = stripDangerousKeys(req.body || {});
  const allowedBody = pickAllowedFields<{
    enabled?: unknown;
    title?: unknown;
    message_en?: unknown;
    message_hi?: unknown;
    personal_message_en?: unknown;
    personal_message_hi?: unknown;
    expected_reopening_iso?: unknown;
    timezone?: unknown;
    mini_games?: unknown;
  }>(cleanBody, [
    'enabled',
    'title',
    'message_en',
    'message_hi',
    'personal_message_en',
    'personal_message_hi',
    'expected_reopening_iso',
    'timezone',
    'mini_games',
  ]);

  const {
    enabled,
    title,
    message_en,
    message_hi,
    personal_message_en,
    personal_message_hi,
    expected_reopening_iso,
    timezone,
  } = allowedBody;

  const store = db.getData();
  const m = store.maintenance;
  const wasEnabled = m.enabled;

  if (typeof enabled === 'boolean') m.enabled = enabled;
  if (typeof title === 'string' && title.trim()) m.title = title.trim().slice(0, 200);
  if (typeof message_en === 'string' && message_en.trim()) m.message_en = message_en.trim().slice(0, 2000);
  if (typeof message_hi === 'string' && message_hi.trim()) m.message_hi = message_hi.trim().slice(0, 2000);
  if (typeof personal_message_en === 'string') m.personal_message_en = personal_message_en.slice(0, 2000);
  if (typeof personal_message_hi === 'string') m.personal_message_hi = personal_message_hi.slice(0, 2000);
  if (typeof expected_reopening_iso === 'string' && expected_reopening_iso.trim()) {
    m.expected_reopening_iso = expected_reopening_iso.trim().slice(0, 64);
  }
  if (typeof timezone === 'string' && timezone.trim()) m.timezone = timezone.trim().slice(0, 64);
  if (allowedBody.mini_games && typeof allowedBody.mini_games === 'object') {
    const safeMini = pickAllowedFields<{
      memory_match: boolean;
      number_puzzle: boolean;
      quick_math: boolean;
      word_scramble: boolean;
    }>(allowedBody.mini_games, ['memory_match', 'number_puzzle', 'quick_math', 'word_scramble']);
    const currentMini = m.mini_games || {
      memory_match: true,
      number_puzzle: true,
      quick_math: true,
      word_scramble: true,
    };
    m.mini_games = {
      memory_match: typeof safeMini.memory_match === 'boolean' ? safeMini.memory_match : currentMini.memory_match,
      number_puzzle: typeof safeMini.number_puzzle === 'boolean' ? safeMini.number_puzzle : currentMini.number_puzzle,
      quick_math: typeof safeMini.quick_math === 'boolean' ? safeMini.quick_math : currentMini.quick_math,
      word_scramble: typeof safeMini.word_scramble === 'boolean' ? safeMini.word_scramble : currentMini.word_scramble,
    };
  }

  m.last_updated_at = new Date().toISOString();
  m.last_updated_by = req.adminUser!.email;

  // Record history
  let action: 'enabled' | 'disabled' | 'extended' = m.enabled ? 'enabled' : 'disabled';
  if (wasEnabled && m.enabled && expected_reopening_iso) action = 'extended';

  m.history.unshift({
    id: 'hist-' + Date.now(),
    action,
    timestamp: new Date().toISOString(),
    triggered_by: req.adminUser!.email,
    scheduled_reopening: m.expected_reopening_iso,
    note: m.enabled
      ? `Maintenance Mode activated until ${m.expected_reopening_iso} (${m.timezone}).`
      : 'Maintenance Mode deactivated. Public website access fully restored.',
  });

  db.addAuditLog(
    req.adminUser!.email,
    req.adminUser!.role,
    m.enabled ? 'MAINTENANCE_ENABLED' : 'MAINTENANCE_DISABLED',
    'MAINTENANCE',
    {
      expected_reopening_iso: m.expected_reopening_iso,
      timezone: m.timezone,
    },
    getClientIp(req)
  );

  db.save();

  res.json({
    success: true,
    message: m.enabled
      ? 'Maintenance Mode has been activated.'
      : 'Maintenance Mode has been deactivated. Website is now live for all visitors.',
    maintenance: m,
  });
});

// -----------------------------------------------------------------------------
// 3. DASHBOARD STATS & ALERTS
// -----------------------------------------------------------------------------
adminRouter.get('/dashboard/stats', requireAdminAuth, async (req: Request, res: Response) => {
  db.checkAndAutoExpireMaintenance();
  const store = db.getData();

  const now = new Date();
  const opportunities = store.opportunities;

  // Active / Upcoming / Expired
  const activeOpportunities = opportunities.filter((o) => {
    return o.publicationStatus === 'published' && new Date(o.deadline) >= now;
  }).length;

  const upcomingDeadlines = opportunities.filter((o) => {
    const diffDays = (new Date(o.deadline).getTime() - now.getTime()) / (1000 * 3600 * 24);
    return diffDays >= 0 && diffDays <= 14;
  }).length;

  const expiredOpportunities = opportunities.filter((o) => {
    return new Date(o.deadline) < now;
  }).length;

  const pendingVerification = opportunities.filter((o) => o.verificationStatus === 'pending_review' || o.verificationStatus === 'unverified').length;
  const draftContent = store.articles.filter((a) => a.status === 'draft').length;

  const alerts = [];

  if (store.maintenance.enabled) {
    alerts.push({
      id: 'alt-maint',
      type: 'warning',
      title: 'Maintenance Mode Active',
      message: `Website is currently under maintenance until ${store.maintenance.expected_reopening_iso} (Asia/Kolkata). Public traffic sees the maintenance page.`,
      link: '/admin/maintenance',
    });
  }

  if (expiredOpportunities > 0) {
    alerts.push({
      id: 'alt-expired',
      type: 'info',
      title: `${expiredOpportunities} Expired Opportunities Detected`,
      message: 'These opportunities have passed their official deadlines. Review, update, or archive them.',
      link: '/admin/opportunities',
    });
  }

  if (upcomingDeadlines > 0) {
    alerts.push({
      id: 'alt-deadlines',
      type: 'urgent',
      title: `${upcomingDeadlines} Opportunities Closing Within 14 Days`,
      message: 'Verify that official portal links remain active and valid.',
      link: '/admin/opportunities',
    });
  }

  if (pendingVerification > 0) {
    alerts.push({
      id: 'alt-verify',
      type: 'warning',
      title: `${pendingVerification} Items Awaiting Literature/Notice Verification`,
      message: 'Editorial policy strictly requires official bulletins or DOI verification before publishing.',
      link: '/admin/opportunities',
    });
  }

  const totalSubjects = (store.subjects || []).length;
  const totalTopics = (store.subjects || []).reduce((acc, s) => acc + (s.topicsCount || 0), 0);

  res.json({
    counts: {
      totalSubjects: totalSubjects > 0 ? totalSubjects : 11,
      totalTopics: totalTopics > 0 ? totalTopics : 55,
      totalArticles: store.articles.length,
      totalExaminations: (store.examinations || []).length,
      activeOpportunities,
      upcomingDeadlines,
      expiredOpportunities,
      draftContent,
      contentPendingVerification: pendingVerification,
      contactSubmissions: store.contactSubmissions.length,
      unreadContacts: store.contactSubmissions.filter((c) => c.status === 'unread').length,
      newsletterSubscribers: store.newsletterSubscribers.filter((s) => s.status === 'active').length,
    },
    alerts,
    recentArticles: store.articles.slice(0, 5),
    recentAuditLogs: await adminAuthStore.listMergedAuditLogs(8),
  });
});

// -----------------------------------------------------------------------------
// 4. CMS: ARTICLES CRUD & REVISION HISTORY
// -----------------------------------------------------------------------------
adminRouter.get('/cms/articles', requireAdminAuth, (req: Request, res: Response) => {
  res.json(db.getData().articles);
});

adminRouter.post('/cms/articles', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { title, subjectSlug, topicSlug, summary, content, status, sourceUrl } = req.body || {};
  if (!title || !subjectSlug || !content) {
    return res.status(400).json({ error: 'Title, subject, and content are required.' });
  }

  const cleanSourceUrl = sourceUrl ? sanitizeSafeHttpUrl(sourceUrl) : undefined;
  if (sourceUrl && !cleanSourceUrl) {
    return res.status(400).json({ error: 'Source URL must be a valid HTTP or HTTPS URL.' });
  }

  const slug = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const store = db.getData();

  const newArticle = {
    id: 'art-' + Date.now(),
    slug,
    title: String(title).trim(),
    subjectSlug: String(subjectSlug).trim(),
    topicSlug: topicSlug ? String(topicSlug).trim() : undefined,
    summary: summary ? String(summary) : '',
    content: String(content),
    status: (['draft', 'under_review', 'approved', 'published', 'archived'].includes(status) ? status : 'draft') as 'draft' | 'under_review' | 'approved' | 'published' | 'archived',
    sourceUrl: cleanSourceUrl || undefined,
    verifiedBy: req.adminUser!.email,
    lastVerifiedDate: new Date().toISOString().split('T')[0],
    nextReviewDate: new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString().split('T')[0],
    author: req.adminUser!.fullName,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    revisions: [
      {
        timestamp: new Date().toISOString(),
        editedBy: req.adminUser!.email,
        changeNote: 'Initial article creation',
        contentSnapshot: String(content),
      },
    ],
  };

  store.articles.unshift(newArticle);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ARTICLE_CREATED', 'ARTICLES', { title: newArticle.title, slug });
  db.save();

  res.json({ success: true, article: newArticle });
});

adminRouter.put('/cms/articles/:id', requireAdminAuth, requireRoles(['superadmin', 'editor', 'reviewer']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { title, summary, content, status, sourceUrl, changeNote } = req.body || {};

  const store = db.getData();
  const article = store.articles.find((a) => a.id === id);
  if (!article) return res.status(404).json({ error: 'Article not found' });

  if (sourceUrl !== undefined && sourceUrl !== '') {
    const cleanSource = sanitizeSafeHttpUrl(sourceUrl);
    if (!cleanSource) {
      return res.status(400).json({ error: 'Source URL must be a valid HTTP or HTTPS URL.' });
    }
    article.sourceUrl = cleanSource;
  } else if (sourceUrl === '') {
    article.sourceUrl = undefined;
  }

  if (title) article.title = String(title).trim();
  if (summary !== undefined) article.summary = String(summary);
  if (status && ['draft', 'under_review', 'approved', 'published', 'archived'].includes(status)) {
    article.status = status;
  }

  if (content && content !== article.content) {
    article.revisions.unshift({
      timestamp: new Date().toISOString(),
      editedBy: req.adminUser!.email,
      changeNote: changeNote ? String(changeNote).slice(0, 200) : 'Content revision',
      contentSnapshot: article.content,
    });
    article.content = String(content);
  }

  article.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ARTICLE_UPDATED', 'ARTICLES', { id, title: article.title, status: article.status });
  db.save();

  res.json({ success: true, article });
});

adminRouter.delete('/cms/articles/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  const idx = store.articles.findIndex((a) => a.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Article not found' });

  const title = store.articles[idx].title;
  store.articles.splice(idx, 1);

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ARTICLE_DELETED', 'ARTICLES', { id, title });
  db.save();

  res.json({ success: true, message: 'Article removed' });
});

// -----------------------------------------------------------------------------
// 5. CMS: OPPORTUNITIES MANAGEMENT (JOBS, INTERNSHIPS, FELLOWSHIPS)
// -----------------------------------------------------------------------------
adminRouter.get('/cms/opportunities', requireAdminAuth, (req: Request, res: Response) => {
  const store = db.getData();
  const now = new Date();

  // Return opportunities annotated with calculated dynamic status
  const list = store.opportunities.map((opp) => {
    const isPast = new Date(opp.deadline) < now;
    return {
      ...opp,
      isExpired: isPast,
      computedStatus: isPast ? 'expired' : opp.publicationStatus,
    };
  });

  res.json(list);
});

adminRouter.post('/cms/opportunities', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const {
    type,
    title,
    organization,
    description,
    eligibility,
    qualification,
    location,
    stipendOrSalary,
    openingDate,
    deadline,
    officialNotificationUrl,
    applicationUrl,
    sourceUrl,
    verificationStatus,
    publicationStatus,
  } = req.body || {};

  if (!title || !organization || !deadline || !officialNotificationUrl) {
    return res.status(400).json({ error: 'Title, organization, deadline, and official URL are required.' });
  }

  const safeOfficialUrl = sanitizeSafeHttpUrl(officialNotificationUrl);
  if (!safeOfficialUrl) {
    return res.status(400).json({ error: 'Official notification URL must be a valid HTTP or HTTPS URL.' });
  }
  const safeAppUrl = applicationUrl ? sanitizeSafeHttpUrl(applicationUrl) : safeOfficialUrl;
  const safeSourceUrl = sourceUrl ? sanitizeSafeHttpUrl(sourceUrl) : safeOfficialUrl;
  if (!safeAppUrl || !safeSourceUrl) {
    return res.status(400).json({ error: 'Application and source URLs must use HTTP or HTTPS.' });
  }

  const store = db.getData();
  const newOpp = {
    id: 'opp-' + Date.now(),
    type: type || 'job',
    title: String(title).trim(),
    organization: String(organization).trim(),
    description: description ? String(description) : '',
    eligibility: eligibility ? String(eligibility) : '',
    qualification: qualification ? String(qualification) : '',
    location: location ? String(location) : 'All India',
    stipendOrSalary: stipendOrSalary ? String(stipendOrSalary) : undefined,
    openingDate: openingDate || new Date().toISOString().split('T')[0],
    deadline: String(deadline),
    officialNotificationUrl: safeOfficialUrl,
    applicationUrl: safeAppUrl,
    sourceUrl: safeSourceUrl,
    verificationStatus: ['verified', 'unverified', 'pending_review'].includes(verificationStatus) ? verificationStatus : 'verified',
    publicationStatus: ['published', 'draft', 'archived'].includes(publicationStatus) ? publicationStatus : 'published',
    lastVerifiedDate: new Date().toISOString().split('T')[0],
    nextReviewDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().split('T')[0],
    verifiedBy: req.adminUser!.email,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.opportunities.unshift(newOpp);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'OPPORTUNITY_CREATED', 'OPPORTUNITIES', { title: newOpp.title, organization: newOpp.organization });
  db.save();

  deadlineMonitorEngine.syncDeadlinePopups({ windowDays: 45, useAiCopy: false, actorEmail: req.adminUser!.email }).catch(() => {});

  res.json({ success: true, opportunity: newOpp });
});

adminRouter.put('/cms/opportunities/:id', requireAdminAuth, requireRoles(['superadmin', 'editor', 'reviewer']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  const opp = store.opportunities.find((o) => o.id === id);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found' });

  const allowedOppKeys = [
    'type',
    'title',
    'organization',
    'description',
    'eligibility',
    'qualification',
    'location',
    'stipendOrSalary',
    'openingDate',
    'deadline',
    'officialNotificationUrl',
    'applicationUrl',
    'sourceUrl',
    'verificationStatus',
    'publicationStatus',
  ] as const;

  const updates = pickAllowedFields<Record<string, any>>(req.body, allowedOppKeys);

  for (const urlKey of ['officialNotificationUrl', 'applicationUrl', 'sourceUrl'] as const) {
    if (updates[urlKey] !== undefined) {
      const safeUrl = sanitizeSafeHttpUrl(updates[urlKey]);
      if (!safeUrl) {
        return res.status(400).json({ error: `${urlKey} must be a valid HTTP or HTTPS URL.` });
      }
      updates[urlKey] = safeUrl;
    }
  }

  Object.assign(opp, updates, {
    updatedAt: new Date().toISOString(),
    verifiedBy: req.adminUser!.email,
    lastVerifiedDate: new Date().toISOString().split('T')[0],
  });

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'OPPORTUNITY_UPDATED', 'OPPORTUNITIES', { id, title: opp.title });
  db.save();

  deadlineMonitorEngine.syncDeadlinePopups({ windowDays: 45, useAiCopy: false, actorEmail: req.adminUser!.email }).catch(() => {});

  res.json({ success: true, opportunity: opp });
});

adminRouter.delete('/cms/opportunities/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  const idx = store.opportunities.findIndex((o) => o.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Opportunity not found' });

  const title = store.opportunities[idx].title;
  store.opportunities.splice(idx, 1);
  // Remove any auto-generated AI deadline popup tied to this deleted opportunity
  store.popups = (store.popups || []).filter((p) => p.sourceEntityKey !== `opp:${id}`);

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'OPPORTUNITY_DELETED', 'OPPORTUNITIES', { id, title });
  db.save();

  res.json({ success: true, message: 'Opportunity deleted.' });
});

// -----------------------------------------------------------------------------
// 6. CMS: 6 EXAMINATIONS MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/cms/examinations', requireAdminAuth, (req: Request, res: Response) => {
  res.json(db.getData().examinations);
});

adminRouter.put('/cms/examinations/:code', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { code } = req.params;
  const store = db.getData();
  const exam = store.examinations.find((e) => e.code === code);
  if (!exam) return res.status(404).json({ error: 'Examination not found' });

  const allowed = [
    'fullName',
    'conductingAgency',
    'syllabusSummary',
    'eligibilitySummary',
    'examPattern',
    'durationMinutes',
    'markingScheme',
    'importantDatesText',
    'applicationDeadline',
    'officialPortalUrl',
    'masteryDestinationUrl',
    'masteryActive',
    'statusNote',
  ];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === 'officialPortalUrl' || key === 'masteryDestinationUrl') {
        const rawUrl = String(req.body[key] || '').trim();
        if (rawUrl) {
          const safeUrl = sanitizeSafeHttpUrl(rawUrl);
          if (!safeUrl) {
            return res.status(400).json({ error: `${key} must be a valid HTTP or HTTPS URL.` });
          }
          if (key === 'masteryDestinationUrl') {
            const parsed = new URL(safeUrl);
            for (const qk of Array.from(parsed.searchParams.keys())) {
              if (/(token|auth|session|sso|jwt|secret|password|key)/i.test(qk)) {
                return res.status(400).json({ error: 'Mastery URL cannot contain authentication or token query parameters.' });
              }
            }
          }
          (exam as any)[key] = safeUrl;
        } else {
          (exam as any)[key] = '';
        }
      } else if (key === 'durationMinutes') {
        const num = Number(req.body[key]);
        if (Number.isFinite(num) && num >= 30 && num <= 600) {
          exam.durationMinutes = Math.round(num);
        }
      } else if (key === 'masteryActive') {
        exam.masteryActive = Boolean(req.body[key]);
      } else {
        (exam as any)[key] = String(req.body[key]);
      }
    }
  }

  exam.verificationDate = new Date().toISOString().split('T')[0];
  exam.updatedAt = new Date().toISOString();

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'EXAMINATION_UPDATED', 'EXAMINATIONS', { code });
  db.flushSave();

  deadlineMonitorEngine.syncDeadlinePopups({ windowDays: 45, useAiCopy: false, actorEmail: req.adminUser!.email }).catch(() => {});

  res.json({ success: true, examination: exam });
});

// -----------------------------------------------------------------------------
// 7. MEDIA & RESOURCE LIBRARY (UPLOADS & MANAGEMENT)
// -----------------------------------------------------------------------------
adminRouter.get('/cms/media', requireAdminAuth, (req: Request, res: Response) => {
  res.json(db.getData().mediaFiles);
});

adminRouter.post('/cms/media', requireAdminAuth, requireRoles(['superadmin', 'editor']), upload.single('file'), (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  const ext = path.extname(req.file.originalname).toLowerCase();
  const isValidContent = validateUploadedFileMagicBytes(req.file.path, req.file.mimetype, ext);
  if (!isValidContent) {
    try {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    } catch {}
    return res.status(400).json({
      error: 'Uploaded file failed content signature verification and was rejected.',
    });
  }

  const { category, description, subjectSlug } = req.body || {};
  const store = db.getData();

  const validCategories: MediaFile['category'][] = ['images', 'documents', 'exam_bulletins', 'syllabus', 'other'];
  const resolvedCategory: MediaFile['category'] =
    typeof category === 'string' && validCategories.includes(category as MediaFile['category'])
      ? (category as MediaFile['category'])
      : 'documents';

  const fileItem: MediaFile = {
    id: 'med-' + Date.now(),
    originalName: req.file.originalname,
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    category: resolvedCategory,
    subjectSlug: subjectSlug ? String(subjectSlug).slice(0, 80) : undefined,
    uploadedAt: new Date().toISOString(),
    uploadedBy: req.adminUser!.email,
    url: `/api/admin/media-file/${req.file.filename}`,
    description: description ? String(description).slice(0, 500) : '',
  };

  store.mediaFiles.unshift(fileItem);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'MEDIA_UPLOADED', 'MEDIA', { fileName: fileItem.fileName, size: fileItem.size });
  db.save();

  res.json({ success: true, file: fileItem });
});

adminRouter.delete('/cms/media/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  const idx = store.mediaFiles.findIndex((m) => m.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Media file not found' });

  const item = store.mediaFiles[idx];
  store.mediaFiles.splice(idx, 1);

  try {
    const safeName = path.basename(item.fileName);
    const p = path.resolve(UPLOADS_DIR, safeName);
    if (p.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  } catch (e) {
    console.error('Failed to unlink file:', e);
  }

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'MEDIA_DELETED', 'MEDIA', { fileName: item.fileName });
  db.save();

  res.json({ success: true, message: 'Media file removed.' });
});

// Serve uploaded files safely with strict directory confinement and sandbox headers
adminRouter.get('/media-file/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName === '.' || safeName === '..') {
    return res.status(400).json({ error: 'Invalid filename.' });
  }
  const filePath = path.resolve(UPLOADS_DIR, safeName);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Media file not found.' });
  }

  const ext = path.extname(safeName).toLowerCase();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  if (ext === '.txt' || ext === '.csv') {
    res.setHeader('Content-Disposition', `attachment; filename="${safeName.replace(/"/g, '')}"`);
  }
  res.sendFile(filePath);
});

// -----------------------------------------------------------------------------
// 8. CONTACT & NEWSLETTER MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/contacts', requireAdminAuth, requireRoles(['superadmin', 'editor', 'reviewer']), (req: Request, res: Response) => {
  res.json(db.getData().contactSubmissions);
});

adminRouter.put('/contacts/:id', requireAdminAuth, requireRoles(['superadmin', 'editor', 'reviewer']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { status, notes } = req.body || {};
  const store = db.getData();
  const item = store.contactSubmissions.find((c) => c.id === id);
  if (!item) return res.status(404).json({ error: 'Submission not found' });

  const allowedStatuses = ['unread', 'read', 'replied', 'spam'];
  if (status !== undefined) {
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid contact status value.' });
    }
    item.status = status;
  }
  if (notes !== undefined) item.notes = String(notes).slice(0, 2000);

  db.save();
  res.json({ success: true, item });
});

adminRouter.delete('/contacts/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.contactSubmissions = store.contactSubmissions.filter((c) => c.id !== id);
  db.save();
  res.json({ success: true });
});

adminRouter.get('/newsletter', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: Request, res: Response) => {
  res.json(db.getData().newsletterSubscribers);
});

adminRouter.get('/newsletter/export-csv', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: Request, res: Response) => {
  const subscribers = db.getData().newsletterSubscribers;
  const header = 'ID,Email,SubscribedAt,Status,PreferredCategories\n';
  const rows = subscribers
    .map((s) =>
      [
        sanitizeCsvCell(s.id),
        sanitizeCsvCell(s.email),
        sanitizeCsvCell(s.subscribedAt),
        sanitizeCsvCell(s.status),
        sanitizeCsvCell((s.preferredCategories || []).join(';')),
      ].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'attachment; filename="bioscience_subscribers.csv"');
  res.send(header + rows);
});

// -----------------------------------------------------------------------------
// 9. SEO, BRANDING, ECOSYSTEM LINKS, SECURITY POLICY & NEWS CMS
// -----------------------------------------------------------------------------
adminRouter.get('/seo', requireAdminAuth, (req: Request, res: Response) => {
  res.json(db.getData().seoSettings);
});

adminRouter.post('/seo', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const allowedSeoKeys = [
    'websiteTitle',
    'metaDescription',
    'ogTitle',
    'ogDescription',
    'siteName',
    'tagline',
    'officialEmail',
    'footerNotice',
    'socialLinks',
    'announcementBanner',
  ] as const;
  const safeSeo = pickAllowedFields<Record<string, any>>(req.body, allowedSeoKeys);

  if (safeSeo.announcementBanner && typeof safeSeo.announcementBanner === 'object') {
    const cleanBanner = pickAllowedFields<Record<string, any>>(safeSeo.announcementBanner, ['enabled', 'text', 'linkUrl']);
    if (cleanBanner.linkUrl !== undefined) {
      const rawUrl = String(cleanBanner.linkUrl).trim();
      if (rawUrl && !(rawUrl.startsWith('/') && !rawUrl.startsWith('//'))) {
        const safeHttp = sanitizeSafeHttpUrl(rawUrl);
        if (!safeHttp) {
          return res.status(400).json({ error: 'Announcement banner link must be a relative path or HTTP/HTTPS URL.' });
        }
        cleanBanner.linkUrl = safeHttp;
      } else {
        cleanBanner.linkUrl = rawUrl;
      }
    }
    if (cleanBanner.enabled !== undefined) {
      cleanBanner.enabled = Boolean(cleanBanner.enabled);
    }
    if (cleanBanner.text !== undefined) {
      cleanBanner.text = String(cleanBanner.text).slice(0, 300);
    }
    store.seoSettings.announcementBanner = {
      ...store.seoSettings.announcementBanner,
      ...cleanBanner,
    };
    delete safeSeo.announcementBanner;
  }

  if (safeSeo.socialLinks && typeof safeSeo.socialLinks === 'object') {
    const cleanLinks = pickAllowedFields<Record<string, any>>(safeSeo.socialLinks, [
      'whatsappChannel',
      'linkedinPage',
      'linkedin',
      'telegram',
      'youtube',
      'twitter',
    ]);
    for (const [k, rawVal] of Object.entries(cleanLinks)) {
      const val = String(rawVal || '').trim();
      if (!val) {
        cleanLinks[k] = '';
      } else {
        const safeUrl = sanitizeSafeHttpUrl(val);
        if (!safeUrl) {
          return res.status(400).json({ error: `Social link "${k}" must be a valid HTTP or HTTPS URL.` });
        }
        cleanLinks[k] = safeUrl;
      }
    }
    if (cleanLinks.linkedinPage !== undefined && cleanLinks.linkedin === undefined) {
      cleanLinks.linkedin = cleanLinks.linkedinPage;
    } else if (cleanLinks.linkedin !== undefined && cleanLinks.linkedinPage === undefined) {
      cleanLinks.linkedinPage = cleanLinks.linkedin;
    }
    store.seoSettings.socialLinks = {
      ...store.seoSettings.socialLinks,
      ...cleanLinks,
    };
    delete safeSeo.socialLinks;
  }

  for (const [k, v] of Object.entries(safeSeo)) {
    if (v !== undefined) {
      (store.seoSettings as any)[k] = String(v).trim().slice(0, 600);
    }
  }

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SEO_SETTINGS_UPDATED', 'SEO', stripDangerousKeys(req.body));
  db.flushSave();

  res.json({ success: true, seoSettings: store.seoSettings });
});

function validateMasteryIntegrationUrl(rawUrl: unknown, fieldName: string): string {
  const raw = String(rawUrl || '').trim();
  const safe = sanitizeSafeHttpUrl(raw);
  if (!safe || !safe.startsWith('https://')) {
    throw new Error(`${fieldName} must be a valid HTTPS URL.`);
  }
  const parsed = new URL(safe);
  for (const qk of Array.from(parsed.searchParams.keys())) {
    if (/(token|auth|session|sso|jwt|secret|password|key)/i.test(qk)) {
      throw new Error(`${fieldName} cannot contain authentication or token query parameters.`);
    }
  }
  return safe;
}

function buildNormalizedEcosystemResponse(eco: EcosystemSettings) {
  const flags = eco.activeFlags || {};
  return {
    home: eco.home || 'https://biosciencemastery.vercel.app/',
    examsPortal: eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    gatB: eco.gatB || eco.gatBCourse || 'https://biosciencemastery.vercel.app/',
    dbtJrf: eco.dbtJrf || eco.dbtJrfDestination || eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    gateBt: eco.gateBt || eco.gateBtDestination || eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    iitJam: eco.iitJam || eco.jamDestination || eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    cuetPg: eco.cuetPg || eco.cuetDestination || eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    csirNet: eco.csirNet || eco.netDestination || eco.examsPortal || 'https://biosciencemastery.vercel.app/',
    activeFlags: {
      home: flags.home ?? flags.homepageBanner ?? true,
      examsPortal: flags.examsPortal ?? flags.navbarLink ?? true,
      gatB: flags.gatB ?? flags.examButtons ?? true,
      dbtJrf: flags.dbtJrf ?? flags.examButtons ?? true,
      gateBt: flags.gateBt ?? flags.examButtons ?? true,
      iitJam: flags.iitJam ?? flags.examButtons ?? true,
      cuetPg: flags.cuetPg ?? flags.examButtons ?? true,
      csirNet: flags.csirNet ?? flags.examButtons ?? true,
    },
    updatedAt: eco.updatedAt,
  };
}

adminRouter.get('/ecosystem', requireAdminAuth, (req: Request, res: Response) => {
  res.json(buildNormalizedEcosystemResponse(db.getData().ecosystemSettings));
});

adminRouter.put('/ecosystem', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const urlFields = ['home', 'examsPortal', 'gatB', 'dbtJrf', 'gateBt', 'iitJam', 'cuetPg', 'csirNet'] as const;
  const safeUrls = pickAllowedFields<Record<string, any>>(req.body, urlFields);

  try {
    for (const key of urlFields) {
      if (safeUrls[key] !== undefined) {
        const cleanUrl = validateMasteryIntegrationUrl(safeUrls[key], key);
        (store.ecosystemSettings as any)[key] = cleanUrl;
        if (key === 'gatB') store.ecosystemSettings.gatBCourse = cleanUrl;
        if (key === 'dbtJrf') store.ecosystemSettings.dbtJrfDestination = cleanUrl;
        if (key === 'gateBt') store.ecosystemSettings.gateBtDestination = cleanUrl;
        if (key === 'iitJam') store.ecosystemSettings.jamDestination = cleanUrl;
        if (key === 'cuetPg') store.ecosystemSettings.cuetDestination = cleanUrl;
        if (key === 'csirNet') store.ecosystemSettings.netDestination = cleanUrl;
      }
    }
  } catch (err: any) {
    return res.status(400).json({ error: err?.message || 'Invalid ecosystem URL.' });
  }

  if (req.body?.activeFlags && typeof req.body.activeFlags === 'object') {
    const allowedFlags = ['home', 'examsPortal', 'gatB', 'dbtJrf', 'gateBt', 'iitJam', 'cuetPg', 'csirNet'] as const;
    const rawFlags = pickAllowedFields<Record<string, any>>(req.body.activeFlags, allowedFlags);
    for (const key of allowedFlags) {
      if (rawFlags[key] !== undefined) {
        (store.ecosystemSettings.activeFlags as any)[key] = Boolean(rawFlags[key]);
      }
    }
  }

  store.ecosystemSettings.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ECOSYSTEM_SETTINGS_UPDATED', 'ECOSYSTEM', {
    updatedAt: store.ecosystemSettings.updatedAt,
  });
  db.flushSave();

  res.json({ success: true, ecosystemSettings: buildNormalizedEcosystemResponse(store.ecosystemSettings) });
});

adminRouter.get('/security-policy', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: Request, res: Response) => {
  res.json(db.getData().securityPolicy);
});

adminRouter.put('/security-policy', requireAdminAuth, requireRoles(['superadmin']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const { sessionTimeoutHours, maxFailedAttempts, lockoutDurationMinutes } = req.body || {};

  const allowedHours = [1, 4, 8, 12, 24, 48, 72];
  if (sessionTimeoutHours !== undefined) {
    const parsedHours = Number(sessionTimeoutHours);
    if (!Number.isFinite(parsedHours) || !allowedHours.includes(parsedHours)) {
      return res.status(400).json({ error: 'Session timeout must be one of 1, 4, 8, 12, 24, 48, or 72 hours.' });
    }
    store.securityPolicy.sessionTimeoutHours = parsedHours;
  }

  if (maxFailedAttempts !== undefined) {
    const parsedAttempts = Number(maxFailedAttempts);
    if (!Number.isFinite(parsedAttempts) || parsedAttempts < 3 || parsedAttempts > 10) {
      return res.status(400).json({ error: 'Max failed attempts must be between 3 and 10.' });
    }
    store.securityPolicy.maxFailedAttempts = Math.round(parsedAttempts);
  }

  if (lockoutDurationMinutes !== undefined) {
    const parsedLockout = Number(lockoutDurationMinutes);
    if (!Number.isFinite(parsedLockout) || parsedLockout < 5 || parsedLockout > 120) {
      return res.status(400).json({ error: 'Lockout duration must be between 5 and 120 minutes.' });
    }
    store.securityPolicy.lockoutDurationMinutes = Math.round(parsedLockout);
  }

  store.securityPolicy.updatedAt = new Date().toISOString();
  store.securityPolicy.updatedBy = req.adminUser!.email;

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SECURITY_POLICY_UPDATED', 'SECURITY', store.securityPolicy);
  db.flushSave();

  res.json({ success: true, securityPolicy: store.securityPolicy });
});

const ALLOWED_NEWS_CATEGORIES = ['Biotechnology', 'Genetics', 'Policy', 'Career', 'Announcement'];
const ALLOWED_NEWS_STATUSES: Array<'published' | 'draft' | 'archived'> = ['published', 'draft', 'archived'];

function normalizeNewsItemForResponse(n: NewsDispatchItem) {
  return {
    ...n,
    sourceName: n.sourceName || n.sourceOutlet || 'BioScience Hub Editorial',
    content: Array.isArray(n.content) ? n.content.join('\n\n') : String(n.content || n.summary || ''),
    status: n.status || (n.isPublished === false ? 'draft' : 'published'),
    isFeatured: Boolean(n.isFeatured),
  };
}

adminRouter.get('/cms/news', requireAdminAuth, (req: Request, res: Response) => {
  const list = [...(db.getData().newsItems || [])]
    .map(normalizeNewsItemForResponse)
    .sort((a, b) => new Date(b.publishedDate || b.updatedAt || 0).getTime() - new Date(a.publishedDate || a.updatedAt || 0).getTime());
  res.json(list);
});

adminRouter.post('/cms/news', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { title, summary, content, category, sourceName, sourceUrl, publishedDate, isFeatured, isVerified, status } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim() || !summary || typeof summary !== 'string' || !summary.trim()) {
    return res.status(400).json({ error: 'News headline title and summary are required.' });
  }

  let cleanSourceUrl = '';
  if (typeof sourceUrl === 'string' && sourceUrl.trim()) {
    const safeUrl = sanitizeSafeHttpUrl(sourceUrl.trim());
    if (!safeUrl) {
      return res.status(400).json({ error: 'Source URL must be a valid HTTP or HTTPS URL.' });
    }
    cleanSourceUrl = safeUrl;
  }

  const nowIso = new Date().toISOString();
  const cleanTitle = title.trim().slice(0, 220);
  const slug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString(36).slice(-4);
  const resolvedCategory = ALLOWED_NEWS_CATEGORIES.includes(category) ? category : 'Biotechnology';
  const resolvedStatus = ALLOWED_NEWS_STATUSES.includes(status) ? status : 'published';
  const cleanSourceName = typeof sourceName === 'string' && sourceName.trim() ? sourceName.trim().slice(0, 120) : 'BioScience Hub Editorial';

  const newItem: NewsDispatchItem = {
    id: `news-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    slug,
    title: cleanTitle,
    summary: summary.trim().slice(0, 1200),
    content: typeof content === 'string' && content.trim() ? content.trim().slice(0, 8000) : summary.trim().slice(0, 1200),
    category: resolvedCategory,
    sourceName: cleanSourceName,
    sourceOutlet: cleanSourceName,
    sourceUrl: cleanSourceUrl,
    publishedDate: typeof publishedDate === 'string' && publishedDate.trim() ? publishedDate.trim().slice(0, 32) : nowIso.slice(0, 10),
    isFeatured: Boolean(isFeatured),
    isVerified: isVerified !== false,
    isPublished: resolvedStatus === 'published',
    status: resolvedStatus,
    createdBy: req.adminUser!.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const store = db.getData();
  store.newsItems = store.newsItems || [];
  store.newsItems.unshift(newItem);

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'NEWS_CREATED', 'NEWS', { id: newItem.id, title: newItem.title });
  db.flushSave();

  res.status(201).json({ success: true, item: normalizeNewsItemForResponse(newItem) });
});

adminRouter.put('/cms/news/:id', requireAdminAuth, requireRoles(['superadmin', 'editor', 'reviewer']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.newsItems = store.newsItems || [];
  const item = store.newsItems.find((n) => n.id === id);
  if (!item) {
    return res.status(404).json({ error: 'News item not found.' });
  }

  const { title, summary, content, category, sourceName, sourceUrl, publishedDate, isFeatured, isVerified, status } = req.body || {};
  if (typeof title === 'string' && title.trim()) item.title = title.trim().slice(0, 220);
  if (typeof summary === 'string' && summary.trim()) item.summary = summary.trim().slice(0, 1200);
  if (typeof content === 'string') item.content = content.trim().slice(0, 8000);
  if (ALLOWED_NEWS_CATEGORIES.includes(category)) item.category = category;
  if (typeof sourceName === 'string' && sourceName.trim()) {
    item.sourceName = sourceName.trim().slice(0, 120);
    item.sourceOutlet = item.sourceName;
  }
  if (typeof publishedDate === 'string' && publishedDate.trim()) item.publishedDate = publishedDate.trim().slice(0, 32);
  if (typeof isFeatured === 'boolean') item.isFeatured = isFeatured;
  if (typeof isVerified === 'boolean') item.isVerified = isVerified;
  if (ALLOWED_NEWS_STATUSES.includes(status)) {
    item.status = status;
    item.isPublished = status === 'published';
  }

  if (sourceUrl !== undefined) {
    const raw = String(sourceUrl || '').trim();
    if (!raw) {
      item.sourceUrl = '';
    } else {
      const safeUrl = sanitizeSafeHttpUrl(raw);
      if (!safeUrl) {
        return res.status(400).json({ error: 'Source URL must be a valid HTTP or HTTPS URL.' });
      }
      item.sourceUrl = safeUrl;
    }
  }

  item.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'NEWS_UPDATED', 'NEWS', { id: item.id, status: item.status });
  db.flushSave();

  res.json({ success: true, item: normalizeNewsItemForResponse(item) });
});

adminRouter.delete('/cms/news/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.newsItems = store.newsItems || [];
  const idx = store.newsItems.findIndex((n) => n.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'News item not found.' });
  }

  const [removed] = store.newsItems.splice(idx, 1);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'NEWS_DELETED', 'NEWS', { id, title: removed.title });
  db.flushSave();

  res.json({ success: true, message: 'News dispatch deleted.' });
});

// -----------------------------------------------------------------------------
// 10. AUDIT LOGS
// -----------------------------------------------------------------------------
adminRouter.get('/audit-logs', requireAdminAuth, requireRoles(['superadmin']), async (_req: Request, res: Response) => {
  const logs = await adminAuthStore.listMergedAuditLogs(250);
  res.json(logs);
});

// -----------------------------------------------------------------------------
// 11. WEBSITE POPUP & ANNOUNCEMENT MANAGER
// -----------------------------------------------------------------------------
function sanitizePopupButtons(rawButtons: unknown): PopupButton[] {
  if (!Array.isArray(rawButtons)) return [];
  return rawButtons
    .filter((b): b is Record<string, any> => Boolean(b && typeof b === 'object'))
    .slice(0, 5)
    .map((b, idx) => {
      const rawUrl = String(b.url || '').trim();
      let safeUrl = '/';
      if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) {
        safeUrl = rawUrl.slice(0, 500);
      } else {
        const ext = sanitizeSafeHttpUrl(rawUrl);
        if (ext) safeUrl = ext;
      }
      const allowedStyles: PopupButton['style'][] = ['solid', 'outline', 'ghost'];
      const style: PopupButton['style'] = allowedStyles.includes(b.style) ? b.style : 'solid';
      return {
        id: typeof b.id === 'string' && b.id.trim() ? b.id.trim().slice(0, 50) : `btn-${Date.now()}-${idx}`,
        label: String(b.label || 'Open').trim().slice(0, 80),
        url: safeUrl,
        color: sanitizeHexColor(b.color || b.bgColor) || '#06b6d4',
        style,
        openInNewTab: typeof b.openInNewTab === 'boolean' ? b.openInNewTab : safeUrl.startsWith('http'),
        enabled: b.enabled !== false,
      };
    });
}

adminRouter.get('/popups', requireAdminAuth, (req: Request, res: Response) => {
  const store = db.getData();
  res.json(store.popups || []);
});

adminRouter.post('/popups', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const {
    title,
    message,
    imageUrl,
    bgColor = '#ffffff',
    textColor = '#0f172a',
    position = 'center_modal',
    size = 'medium',
    borderRadius = 'rounded-2xl',
    startDateTime,
    expiryDateTime,
    displayDuration = 0,
    frequency = 'once_per_session',
    enabled = true,
    showCancelButton = true,
    cancelButtonText = 'Dismiss',
    buttons = [],
    targetRoutes,
    excludeHome,
    fieldCategory,
    deadlineDate,
  } = req.body || {};

  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }

  const sanitizedRoutes = Array.isArray(targetRoutes)
    ? targetRoutes
        .map((r: any) => String(r || '').trim())
        .filter((r: string) => r.startsWith('/') && !r.startsWith('//'))
    : undefined;

  const safeImageUrl = sanitizeSafeBannerImageUrl(imageUrl);

  const newPopup = {
    id: `pop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    title: String(title).trim(),
    message: String(message).trim(),
    imageUrl: safeImageUrl || undefined,
    bgColor: sanitizeHexColor(bgColor) || '#ffffff',
    textColor: sanitizeHexColor(textColor) || '#0f172a',
    position,
    size,
    borderRadius,
    startDateTime: startDateTime || undefined,
    expiryDateTime: expiryDateTime || undefined,
    displayDuration: Number(displayDuration) || 0,
    frequency,
    enabled: Boolean(enabled),
    showCancelButton: Boolean(showCancelButton),
    cancelButtonText: String(cancelButtonText || 'Dismiss'),
    buttons: sanitizePopupButtons(buttons),
    targetRoutes: sanitizedRoutes && sanitizedRoutes.length > 0 ? sanitizedRoutes : undefined,
    excludeHome: typeof excludeHome === 'boolean' ? excludeHome : Boolean(sanitizedRoutes && sanitizedRoutes.length > 0),
    fieldCategory: fieldCategory ? String(fieldCategory).trim() : undefined,
    deadlineDate: deadlineDate ? String(deadlineDate).trim() : undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.popups = store.popups || [];
  store.popups.unshift(newPopup);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'POPUP_CREATED', 'POPUP', { popupId: newPopup.id, title: newPopup.title });
  db.save();

  res.status(201).json({ success: true, popup: newPopup });
});

adminRouter.put('/popups/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.popups = store.popups || [];
  const idx = store.popups.findIndex((p) => p.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Popup not found' });
  }

  const existing = store.popups[idx];
  const allowedPopupKeys = [
    'title',
    'message',
    'imageUrl',
    'bgColor',
    'textColor',
    'position',
    'size',
    'borderRadius',
    'startDateTime',
    'expiryDateTime',
    'displayDuration',
    'frequency',
    'enabled',
    'showCancelButton',
    'cancelButtonText',
    'buttons',
    'targetRoutes',
    'excludeHome',
    'fieldCategory',
    'deadlineDate',
  ] as const;
  const body = pickAllowedFields<Record<string, any>>(req.body, allowedPopupKeys);

  const sanitizedRoutes = Array.isArray(body.targetRoutes)
    ? body.targetRoutes
        .map((r: any) => String(r || '').trim())
        .filter((r: string) => r.startsWith('/') && !r.startsWith('//'))
    : existing.targetRoutes;

  const updated = {
    ...existing,
    ...body,
    id: existing.id,
    imageUrl: body.imageUrl !== undefined ? sanitizeSafeBannerImageUrl(body.imageUrl) || undefined : existing.imageUrl,
    bgColor: body.bgColor !== undefined ? sanitizeHexColor(body.bgColor) || existing.bgColor : existing.bgColor,
    textColor: body.textColor !== undefined ? sanitizeHexColor(body.textColor) || existing.textColor : existing.textColor,
    buttons: body.buttons !== undefined ? sanitizePopupButtons(body.buttons) : existing.buttons,
    targetRoutes: sanitizedRoutes && sanitizedRoutes.length > 0 ? sanitizedRoutes : undefined,
    excludeHome: typeof body.excludeHome === 'boolean' ? body.excludeHome : existing.excludeHome,
    updatedAt: new Date().toISOString(),
  };

  store.popups[idx] = updated;
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'POPUP_UPDATED', 'POPUP', { popupId: id, title: updated.title });
  db.save();

  res.json({ success: true, popup: updated });
});

adminRouter.delete('/popups/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.popups = store.popups || [];
  const target = store.popups.find((p) => p.id === id);
  const beforeLen = store.popups.length;
  store.popups = store.popups.filter((p) => p.id !== id);

  if (store.popups.length === beforeLen) {
    return res.status(404).json({ error: 'Popup not found' });
  }

  if (target?.isAiDeadlineAlert && target.sourceEntityKey && target.deadlineDate) {
    store.dismissedDeadlinePopupKeys = store.dismissedDeadlinePopupKeys || [];
    const dismissalKey = `${target.sourceEntityKey}::${target.deadlineDate}`;
    if (!store.dismissedDeadlinePopupKeys.includes(dismissalKey)) {
      store.dismissedDeadlinePopupKeys.push(dismissalKey);
    }
  }

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'POPUP_DELETED', 'POPUP', { popupId: id });
  db.save();

  res.json({ success: true });
});

adminRouter.post('/popups/:id/toggle', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.popups = store.popups || [];
  const popup = store.popups.find((p) => p.id === id);

  if (!popup) {
    return res.status(404).json({ error: 'Popup not found' });
  }

  popup.enabled = !popup.enabled;
  popup.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'POPUP_STATUS_TOGGLED', 'POPUP', { popupId: id, enabled: popup.enabled });
  db.save();

  res.json({ success: true, enabled: popup.enabled });
});

// -----------------------------------------------------------------------------
// 11B. WEBSITE PROMOTIONAL & SPONSORED BANNER MANAGEMENT
// -----------------------------------------------------------------------------
function sanitizeHexColor(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : '';
}

function sanitizeSafeExternalUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeSafeBannerImageUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 500);
  }
  const safeExternal = sanitizeSafeExternalUrl(trimmed);
  return safeExternal || '';
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sanitizeBannerDimensions(raw: any, existing?: BannerCustomDimensions): BannerCustomDimensions {
  const base: BannerCustomDimensions = existing || {
    widthValue: 100,
    widthUnit: '%',
    heightPx: 44,
    maxWidthValue: 1280,
    maxWidthUnit: 'px',
    paddingX: 14,
    paddingY: 6,
    marginY: 0,
  };
  const widthUnit = raw?.widthUnit === 'px' || raw?.widthUnit === '%' ? raw.widthUnit : base.widthUnit;
  const maxWidthUnit = raw?.maxWidthUnit === 'px' || raw?.maxWidthUnit === '%' ? raw.maxWidthUnit : base.maxWidthUnit;
  return {
    widthUnit,
    widthValue: clampNum(raw?.widthValue, widthUnit === '%' ? 20 : 160, widthUnit === '%' ? 100 : 1600, base.widthValue),
    heightPx: clampNum(raw?.heightPx, 28, 320, base.heightPx),
    maxWidthUnit,
    maxWidthValue: clampNum(
      raw?.maxWidthValue,
      maxWidthUnit === '%' ? 20 : 200,
      maxWidthUnit === '%' ? 100 : 1920,
      base.maxWidthValue
    ),
    paddingX: clampNum(raw?.paddingX, 0, 64, base.paddingX),
    paddingY: clampNum(raw?.paddingY, 0, 48, base.paddingY),
    marginY: clampNum(raw?.marginY, 0, 48, base.marginY),
  };
}

function resolveActiveBannerForPlacement(banners: WebsiteBanner[], placement: BannerPlacement): WebsiteBanner | null {
  return (
    banners.find((b) => b.placement === placement && b.enabled && b.isPrimary) ||
    banners.find((b) => b.placement === placement && b.enabled) ||
    null
  );
}

adminRouter.get('/banners', requireAdminAuth, (req: Request, res: Response) => {
  const store = db.getData();
  const banners = store.banners || [];
  res.json({
    banners,
    activeSummary: {
      above_footer: resolveActiveBannerForPlacement(banners, 'above_footer')?.id || null,
      dashboard_top: resolveActiveBannerForPlacement(banners, 'dashboard_top')?.id || null,
    },
  });
});

adminRouter.post('/banners', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  store.banners = store.banners || [];
  const body = req.body || {};

  const placement: BannerPlacement =
    body.placement === 'dashboard_top' ? 'dashboard_top' : body.placement === 'above_footer' ? 'above_footer' : ('' as any);
  if (!placement) {
    return res.status(400).json({ error: 'Valid placement (above_footer or dashboard_top) is required.' });
  }

  const sizePreset: BannerSizePreset = ['small', 'medium', 'large', 'custom'].includes(body.sizePreset)
    ? body.sizePreset
    : 'small';

  const safeUrl = sanitizeSafeExternalUrl(body.destinationUrl);
  if (!safeUrl) {
    return res.status(400).json({ error: 'A valid HTTP/HTTPS destination URL is required.' });
  }

  const buttonText = String(body.buttonText || '').trim().slice(0, 60);
  const bannerText = String(body.bannerText || '').trim().slice(0, 220);
  if (!buttonText && !bannerText) {
    return res.status(400).json({ error: 'Banner text or button text is required.' });
  }

  const makePrimary = body.isPrimary !== undefined ? Boolean(body.isPrimary) : true;
  if (makePrimary) {
    for (const existing of store.banners) {
      if (existing.placement === placement) existing.isPrimary = false;
    }
  }

  const nowIso = new Date().toISOString();
  const newBanner: WebsiteBanner = {
    id: `bnr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: String(body.name || `${placement === 'above_footer' ? 'Footer' : 'Dashboard'} Banner`).trim().slice(0, 80),
    placement,
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
    isPrimary: makePrimary,
    sizePreset,
    customDimensions: sanitizeBannerDimensions(body.customDimensions),
    sponsoredLabel: String(body.sponsoredLabel ?? 'Sponsored').trim().slice(0, 32) || 'Sponsored',
    bannerText,
    buttonText: buttonText || 'Explore',
    destinationUrl: safeUrl,
    bgColor: sanitizeHexColor(body.bgColor),
    textColor: sanitizeHexColor(body.textColor),
    imageUrl: sanitizeSafeBannerImageUrl(body.imageUrl),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.banners.unshift(newBanner);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'BANNER_CREATED', 'BANNER', {
    bannerId: newBanner.id,
    placement: newBanner.placement,
    sizePreset: newBanner.sizePreset,
  });
  db.flushSave();

  res.status(201).json({ success: true, banner: newBanner });
});

adminRouter.put('/banners/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.banners = store.banners || [];
  const idx = store.banners.findIndex((b) => b.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Banner not found.' });
  }

  const existing = store.banners[idx];
  const body = req.body || {};

  const placement: BannerPlacement =
    body.placement === 'above_footer' || body.placement === 'dashboard_top' ? body.placement : existing.placement;

  const sizePreset: BannerSizePreset = ['small', 'medium', 'large', 'custom'].includes(body.sizePreset)
    ? body.sizePreset
    : existing.sizePreset;

  let destinationUrl = existing.destinationUrl;
  if (body.destinationUrl !== undefined) {
    const safeUrl = sanitizeSafeExternalUrl(body.destinationUrl);
    if (!safeUrl) {
      return res.status(400).json({ error: 'Destination URL must be a valid HTTP or HTTPS URL.' });
    }
    destinationUrl = safeUrl;
  }

  const nextIsPrimary = body.isPrimary !== undefined ? Boolean(body.isPrimary) : existing.isPrimary;
  if (nextIsPrimary) {
    for (const item of store.banners) {
      if (item.id !== existing.id && item.placement === placement) {
        item.isPrimary = false;
      }
    }
  }

  const updated: WebsiteBanner = {
    ...existing,
    name: body.name !== undefined ? String(body.name).trim().slice(0, 80) || existing.name : existing.name,
    placement,
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : existing.enabled,
    isPrimary: nextIsPrimary,
    sizePreset,
    customDimensions: body.customDimensions
      ? sanitizeBannerDimensions(body.customDimensions, existing.customDimensions)
      : existing.customDimensions,
    sponsoredLabel:
      body.sponsoredLabel !== undefined
        ? String(body.sponsoredLabel).trim().slice(0, 32) || 'Sponsored'
        : existing.sponsoredLabel,
    bannerText: body.bannerText !== undefined ? String(body.bannerText).trim().slice(0, 220) : existing.bannerText,
    buttonText:
      body.buttonText !== undefined ? String(body.buttonText).trim().slice(0, 60) || 'Explore' : existing.buttonText,
    destinationUrl,
    bgColor: body.bgColor !== undefined ? sanitizeHexColor(body.bgColor) : existing.bgColor,
    textColor: body.textColor !== undefined ? sanitizeHexColor(body.textColor) : existing.textColor,
    imageUrl: body.imageUrl !== undefined ? sanitizeSafeBannerImageUrl(body.imageUrl) : existing.imageUrl,
    updatedAt: new Date().toISOString(),
  };

  store.banners[idx] = updated;
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'BANNER_UPDATED', 'BANNER', {
    bannerId: updated.id,
    placement: updated.placement,
    enabled: updated.enabled,
    sizePreset: updated.sizePreset,
  });
  db.flushSave();

  res.json({ success: true, banner: updated });
});

adminRouter.post('/banners/:id/toggle', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.banners = store.banners || [];
  const banner = store.banners.find((b) => b.id === id);

  if (!banner) {
    return res.status(404).json({ error: 'Banner not found.' });
  }

  banner.enabled = !banner.enabled;
  banner.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'BANNER_TOGGLED', 'BANNER', {
    bannerId: id,
    placement: banner.placement,
    enabled: banner.enabled,
  });
  db.flushSave();

  res.json({ success: true, banner });
});

adminRouter.post('/banners/:id/set-active', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.banners = store.banners || [];
  const banner = store.banners.find((b) => b.id === id);

  if (!banner) {
    return res.status(404).json({ error: 'Banner not found.' });
  }

  for (const item of store.banners) {
    if (item.placement === banner.placement) {
      item.isPrimary = item.id === banner.id;
    }
  }
  banner.enabled = true;
  banner.updatedAt = new Date().toISOString();

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'BANNER_SET_PRIMARY', 'BANNER', {
    bannerId: id,
    placement: banner.placement,
  });
  db.flushSave();

  res.json({ success: true, banner });
});

adminRouter.delete('/banners/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.banners = store.banners || [];
  const idx = store.banners.findIndex((b) => b.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Banner not found.' });
  }

  const [removed] = store.banners.splice(idx, 1);
  if (removed.isPrimary) {
    const nextCandidate = store.banners.find((b) => b.placement === removed.placement && b.enabled);
    if (nextCandidate) {
      nextCandidate.isPrimary = true;
    }
  }

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'BANNER_DELETED', 'BANNER', {
    bannerId: id,
    placement: removed.placement,
    name: removed.name,
  });
  db.flushSave();

  res.json({ success: true });
});

// -----------------------------------------------------------------------------
// 12. ACADEMIC SUBJECTS & SYLLABUS CMS (11 CORE SUBJECTS)
// -----------------------------------------------------------------------------

// Get All Subjects
adminRouter.get('/cms/subjects', requireAdminAuth, (req: Request, res: Response) => {
  const store = db.getData();
  res.json(store.subjects || []);
});

// Create New Subject
adminRouter.post('/cms/subjects', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { name, slug, description, overview, learningObjectives, icon, units, orderIndex, references, keyFormulas } = req.body;

  if (!name?.en || !slug) {
    return res.status(400).json({ error: 'Subject English name and slug are required.' });
  }

  const cleanSlug = String(slug).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-');
  const store = db.getData();
  store.subjects = store.subjects || [];

  if (store.subjects.some((s) => s.slug === cleanSlug)) {
    return res.status(400).json({ error: `A subject with slug "${cleanSlug}" already exists.` });
  }

  const newSubject = {
    id: `sub-${Date.now()}`,
    slug: cleanSlug,
    name: {
      en: String(name.en).trim(),
      hinglish: String(name.hinglish || name.en).trim(),
    },
    description: {
      en: String(description?.en || '').trim(),
      hinglish: String(description?.hinglish || '').trim(),
    },
    icon: icon || 'BookOpen',
    unitsCount: Array.isArray(units) ? units.length : 0,
    topicsCount: Array.isArray(units) ? units.reduce((acc: number, u: any) => acc + (u.chapters?.reduce((cAcc: number, c: any) => cAcc + (c.topics?.length || 0), 0) || 0), 0) : 0,
    orderIndex: Number(orderIndex) || store.subjects.length + 1,
    isPublished: true,
    overview: {
      en: String(overview?.en || '').trim(),
      hinglish: String(overview?.hinglish || '').trim(),
    },
    learningObjectives: {
      en: Array.isArray(learningObjectives?.en) ? learningObjectives.en : [],
      hinglish: Array.isArray(learningObjectives?.hinglish) ? learningObjectives.hinglish : [],
    },
    references: Array.isArray(references) ? references : [],
    keyFormulas: Array.isArray(keyFormulas) ? keyFormulas : [],
    units: Array.isArray(units) ? units : [],
    updatedAt: new Date().toISOString(),
  };

  store.subjects.push(newSubject);
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SUBJECT_CREATED', 'CMS_SUBJECTS', { slug: newSubject.slug, name: newSubject.name.en });
  db.save();

  res.status(201).json({ success: true, subject: newSubject });
});

// Update Subject
adminRouter.put('/cms/subjects/:id', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.subjects = store.subjects || [];
  const subject = store.subjects.find((s) => s.id === id || s.slug === id);

  if (!subject) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  const fields = ['name', 'description', 'icon', 'overview', 'learningObjectives', 'keyFormulas', 'references', 'units', 'orderIndex', 'isPublished'];
  for (const f of fields) {
    if (req.body[f] !== undefined) {
      (subject as any)[f] = req.body[f];
    }
  }

  // Recount units and topics
  if (Array.isArray(subject.units)) {
    subject.unitsCount = subject.units.length;
    subject.topicsCount = subject.units.reduce((acc: number, u: any) => {
      const chTopics = (u.chapters || []).reduce((cAcc: number, c: any) => cAcc + (c.topics?.length || 0), 0);
      return acc + chTopics;
    }, 0);
  }

  subject.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SUBJECT_UPDATED', 'CMS_SUBJECTS', { id: subject.id, slug: subject.slug });
  db.save();

  res.json({ success: true, subject });
});

// Delete Subject
adminRouter.delete('/cms/subjects/:id', requireAdminAuth, requireRoles(['superadmin']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.subjects = store.subjects || [];
  const idx = store.subjects.findIndex((s) => s.id === id || s.slug === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  const removed = store.subjects.splice(idx, 1)[0];
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SUBJECT_DELETED', 'CMS_SUBJECTS', { slug: removed.slug, name: removed.name.en });
  db.save();

  res.json({ success: true, message: `Subject "${removed.name.en}" deleted.` });
});

// Toggle Subject Publish Status
adminRouter.post('/cms/subjects/:id/toggle-publish', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const store = db.getData();
  store.subjects = store.subjects || [];
  const subject = store.subjects.find((s) => s.id === id || s.slug === id);

  if (!subject) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  subject.isPublished = !subject.isPublished;
  subject.updatedAt = new Date().toISOString();
  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'SUBJECT_PUBLISH_TOGGLED', 'CMS_SUBJECTS', { slug: subject.slug, isPublished: subject.isPublished });
  db.save();

  res.json({ success: true, isPublished: subject.isPublished });
});

// Get Flat List of All Topics Across Subjects
adminRouter.get('/cms/topics', requireAdminAuth, (req: Request, res: Response) => {
  const store = db.getData();
  const allTopics: any[] = [];

  for (const sub of (store.subjects || [])) {
    for (const unit of (sub.units || [])) {
      for (const ch of (unit.chapters || [])) {
        for (const top of (ch.topics || [])) {
          allTopics.push({
            ...top,
            subjectId: sub.id,
            subjectSlug: sub.slug,
            subjectName: sub.name.en,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title.en,
            chapterNumber: ch.chapterNumber,
            chapterTitle: ch.title.en,
          });
        }
      }
    }
  }

  res.json(allTopics);
});

// Update Individual Topic Notes / Content
adminRouter.put('/cms/topics/:slug', requireAdminAuth, requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const { slug } = req.params;
  const store = db.getData();
  const safeTopicUpdates = pickAllowedFields<Record<string, any>>(req.body, [
    'title',
    'summary',
    'content',
    'contentEn',
    'contentHinglish',
    'notes',
    'keyConcepts',
    'keyPoints',
    'references',
    'difficulty',
    'estimatedMinutes',
    'readTimeMin',
    'orderIndex',
    'isPublished',
  ]);
  let found = false;
  let updatedTopic: any = null;

  for (const sub of (store.subjects || [])) {
    for (const unit of (sub.units || [])) {
      for (const ch of (unit.chapters || [])) {
        const top = (ch.topics || []).find((t: any) => t.slug === slug || t.id === slug);
        if (top) {
          Object.assign(top, safeTopicUpdates);
          sub.updatedAt = new Date().toISOString();
          found = true;
          updatedTopic = top;
          break;
        }
      }
      if (found) break;
    }
    if (found) break;
  }

  if (!found) {
    return res.status(404).json({ error: 'Topic not found across any curriculum subject' });
  }

  db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'TOPIC_UPDATED', 'CMS_TOPICS', { slug });
  db.flushSave();

  res.json({ success: true, message: `Topic ${slug} updated successfully.`, topic: updatedTopic });
});

// -----------------------------------------------------------------------------
// VIRTUAL ASSISTANT CONFIGURATION & USAGE ANALYTICS (ADMIN)
// -----------------------------------------------------------------------------

adminRouter.get('/assistant', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const capabilities = assistantEngine.getCapabilities();
  const aiCfg = store.aiConfig;

  res.json({
    config: {
      ...store.assistantConfig,
      voiceGender: 'male',
      voiceName: assistantEngine.resolveSafeMaleVoice(store.assistantConfig.voiceName),
      voiceModel: assistantEngine.resolveSafeTtsModel(store.assistantConfig.voiceModel),
      speakingSpeed:
        typeof store.assistantConfig.speakingSpeed === 'number' ? store.assistantConfig.speakingSpeed : 1.0,
      syncWithAdminAiConfig: store.assistantConfig.syncWithAdminAiConfig !== false,
    },
    stats: {
      ...store.assistantStats,
      storedConversationsCount: (store.assistantConversations || []).length,
    },
    capabilities,
    verifiedMaleVoices: VERIFIED_MALE_VOICES,
    adminAiSummary: {
      activeProvider: aiCfg.activeProvider,
      providerPriorities: aiCfg.providerPriorities,
      providers: Object.entries(aiCfg.providerSettings || {}).map(([id, settings]: [string, any]) => ({
        id,
        enabled: settings?.enabled !== false,
        model: settings?.model || '',
        isOperational: settings?.isOperational ?? null,
      })),
    },
  });
});

adminRouter.put(
  '/assistant',
  requireAdminAuth,
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const cfg = store.assistantConfig;
    const body = req.body || {};

    if (typeof body.enabled === 'boolean') cfg.enabled = body.enabled;
    if (typeof body.voiceEnabled === 'boolean') cfg.voiceEnabled = body.voiceEnabled;
    if (typeof body.strictBioScienceFocus === 'boolean') cfg.strictBioScienceFocus = body.strictBioScienceFocus;
    if (typeof body.allowGuestAccess === 'boolean') cfg.allowGuestAccess = body.allowGuestAccess;
    if (typeof body.syncWithAdminAiConfig === 'boolean') cfg.syncWithAdminAiConfig = body.syncWithAdminAiConfig;

    if (typeof body.assistantName === 'string' && body.assistantName.trim()) {
      cfg.assistantName = body.assistantName.trim().slice(0, 80);
    }
    if (typeof body.welcomeMessageEn === 'string' && body.welcomeMessageEn.trim()) {
      cfg.welcomeMessageEn = body.welcomeMessageEn.trim().slice(0, 500);
    }
    if (typeof body.welcomeMessageHinglish === 'string' && body.welcomeMessageHinglish.trim()) {
      cfg.welcomeMessageHinglish = body.welcomeMessageHinglish.trim().slice(0, 500);
    }
    if (typeof body.voiceWelcomeHinglish === 'string' && body.voiceWelcomeHinglish.trim()) {
      cfg.voiceWelcomeHinglish = body.voiceWelcomeHinglish.trim().slice(0, 500);
    }
    if (typeof body.customSystemBehavior === 'string') {
      cfg.customSystemBehavior = body.customSystemBehavior.trim().slice(0, 1000);
    }

    const allowedProviders = ['auto_failover', 'gemini', 'groq', 'openrouter', 'ollama_gemma', 'ollama_qwen'];
    if (typeof body.preferredProvider === 'string' && allowedProviders.includes(body.preferredProvider)) {
      cfg.preferredProvider = body.preferredProvider as any;
    }

    const allowedChatModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    if (typeof body.aiModel === 'string' && allowedChatModels.includes(body.aiModel)) {
      cfg.aiModel = body.aiModel;
    }

    // Lock male voice identity strictly to verified male voices
    cfg.voiceGender = 'male';
    if (typeof body.voiceName === 'string' && VALID_MALE_VOICE_IDS.has(body.voiceName)) {
      cfg.voiceName = body.voiceName;
    } else if (!VALID_MALE_VOICE_IDS.has(cfg.voiceName)) {
      cfg.voiceName = 'Charon';
    }

    if (typeof body.voiceModel === 'string' && (VALID_TTS_MODELS as readonly string[]).includes(body.voiceModel)) {
      cfg.voiceModel = body.voiceModel;
    }

    if (typeof body.speakingSpeed === 'number' && Number.isFinite(body.speakingSpeed)) {
      cfg.speakingSpeed = Math.max(0.85, Math.min(1.2, Number(body.speakingSpeed.toFixed(2))));
    }

    if (body.voiceTtsMode === 'gemini_tts' || body.voiceTtsMode === 'browser_fallback') {
      cfg.voiceTtsMode = body.voiceTtsMode;
    }

    if (body.responseStyle === 'concise' || body.responseStyle === 'balanced' || body.responseStyle === 'detailed') {
      cfg.responseStyle = body.responseStyle;
    }

    if (typeof body.maxMessageLength === 'number' && Number.isFinite(body.maxMessageLength)) {
      cfg.maxMessageLength = Math.max(200, Math.min(4000, Math.round(body.maxMessageLength)));
    }
    if (typeof body.maxHistoryTurns === 'number' && Number.isFinite(body.maxHistoryTurns)) {
      cfg.maxHistoryTurns = Math.max(2, Math.min(30, Math.round(body.maxHistoryTurns)));
    }
    if (typeof body.maxVoiceResponseChars === 'number' && Number.isFinite(body.maxVoiceResponseChars)) {
      cfg.maxVoiceResponseChars = Math.max(180, Math.min(1200, Math.round(body.maxVoiceResponseChars)));
    }
    if (typeof body.rateLimitPerMinute === 'number' && Number.isFinite(body.rateLimitPerMinute)) {
      cfg.rateLimitPerMinute = Math.max(3, Math.min(60, Math.round(body.rateLimitPerMinute)));
    }
    if (typeof body.dailyMessageCap === 'number' && Number.isFinite(body.dailyMessageCap)) {
      cfg.dailyMessageCap = Math.max(10, Math.min(1000, Math.round(body.dailyMessageCap)));
    }
    if (typeof body.maxConcurrentVoiceSessions === 'number' && Number.isFinite(body.maxConcurrentVoiceSessions)) {
      cfg.maxConcurrentVoiceSessions = Math.max(1, Math.min(50, Math.round(body.maxConcurrentVoiceSessions)));
    }

    cfg.updatedAt = new Date().toISOString();
    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ASSISTANT_CONFIG_UPDATED', 'VIRTUAL_ASSISTANT', {
      enabled: cfg.enabled,
      voiceEnabled: cfg.voiceEnabled,
      voiceName: cfg.voiceName,
      voiceModel: cfg.voiceModel,
      speakingSpeed: cfg.speakingSpeed,
      aiModel: cfg.aiModel,
      preferredProvider: cfg.preferredProvider,
      syncWithAdminAiConfig: cfg.syncWithAdminAiConfig,
    });
    db.save();

    res.json({
      success: true,
      config: cfg,
      capabilities: assistantEngine.getCapabilities(),
    });
  }
);

adminRouter.post(
  '/assistant/test-voice',
  requireAdminAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const cfg = store.assistantConfig;
    const { text, voiceName, voiceModel } = req.body || {};

    const sampleText =
      typeof text === 'string' && text.trim().length > 0
        ? text.trim().slice(0, 600)
        : cfg.voiceWelcomeHinglish ||
          'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Bataiye, main aapki kya help kar sakta hoon?';

    const safeVoice = assistantEngine.resolveSafeMaleVoice(
      typeof voiceName === 'string' ? voiceName : cfg.voiceName
    );
    const safeModel = assistantEngine.resolveSafeTtsModel(
      typeof voiceModel === 'string' ? voiceModel : cfg.voiceModel
    );

    try {
      const result = await assistantEngine.synthesizeSpeech(sampleText, safeVoice, safeModel);
      res.json({
        success: true,
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName: result.voiceName,
        voiceGender: 'male',
        model: result.model,
        speakingSpeed: typeof cfg.speakingSpeed === 'number' ? cfg.speakingSpeed : 1.0,
        spokenText: result.spokenText,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({
        success: false,
        code: err?.code || 'tts_failed',
        error: err?.message || 'Male voice preview failed.',
      });
    }
  }
);

adminRouter.post(
  '/assistant/reset-stats',
  requireAdminAuth,
  requireRoles(['superadmin']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    store.assistantStats = createDefaultAssistantStats();
    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'ASSISTANT_STATS_RESET', 'VIRTUAL_ASSISTANT');
    db.save();
    res.json({ success: true, stats: store.assistantStats });
  }
);


