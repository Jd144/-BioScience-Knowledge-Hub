import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AdminRole, AdminUser, AuditLog, db, SystemSetupState } from './db.js';
import { timingSafeSecretCompare } from './security/sanitize.js';

export type AdminAuthBackendMode = 'supabase' | 'file';

export interface PersistentChallenge {
  id: string;
  challengeType: '2fa' | 'password_reset';
  userId: string;
  email: string;
  otpHash?: string;
  otpExpiresAt?: string;
  attempts: number;
  expiresAt: string;
}

export interface AdminSetupStatusResult {
  setupPending: boolean;
  setupLocked: boolean;
  backendMode: AdminAuthBackendMode;
  bootstrapTokenRequired: boolean;
}

const MAX_FAILED_ACCOUNT_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MINUTES = 15;

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getSupabaseAdminConfig(): { url: string; serviceRoleKey: string } {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceRoleKey };
}

export function getAdminAuthBackendMode(): AdminAuthBackendMode {
  if (process.env.ADMIN_AUTH_STORE === 'file') {
    return 'file';
  }
  if (process.env.NODE_ENV === 'test' && process.env.BIOSCIENCE_FORCE_SUPABASE_ADMIN !== 'true') {
    return 'file';
  }
  const { url, serviceRoleKey } = getSupabaseAdminConfig();
  if (
    url &&
    serviceRoleKey &&
    !url.includes('your-project') &&
    url.startsWith('https://')
  ) {
    return 'supabase';
  }
  return 'file';
}

let cachedSupabaseAdmin: SupabaseClient | null = null;
let cachedConfigSig = '';

function getSupabaseAdminClient(): SupabaseClient {
  const { url, serviceRoleKey } = getSupabaseAdminConfig();
  if (!url || !serviceRoleKey) {
    throw new Error('Supabase admin credentials are not configured on server.');
  }
  const sig = `${url}|${sha256Hex(serviceRoleKey)}`;
  if (!cachedSupabaseAdmin || cachedConfigSig !== sig) {
    cachedSupabaseAdmin = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigSig = sig;
  }
  return cachedSupabaseAdmin;
}

function mapSupabaseAdminUser(row: any): AdminUser {
  return {
    id: String(row.id),
    email: String(row.email).toLowerCase(),
    fullName: String(row.full_name || 'Administrator'),
    role: row.role as AdminRole,
    passwordHash: String(row.password_hash || ''),
    isInitialSetupPending: Boolean(row.is_initial_setup_pending),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : undefined,
    failedLoginAttempts: Number(row.failed_login_attempts || 0),
    lockoutUntil: row.lockout_until ? new Date(row.lockout_until).toISOString() : undefined,
  };
}

// Local in-memory challenge maps used exclusively in local file/test mode
interface LocalChallengeRecord {
  id: string;
  challengeType: '2fa' | 'password_reset';
  userId: string;
  email: string;
  otpHash?: string;
  otpExpiresAtMs?: number;
  attempts: number;
  expiresAtMs: number;
}
const localChallengeMap = new Map<string, LocalChallengeRecord>();

function pruneLocalChallenges() {
  const now = Date.now();
  for (const [k, v] of localChallengeMap.entries()) {
    if (v.expiresAtMs <= now) {
      localChallengeMap.delete(k);
    }
  }
}

class AdminAuthStore {
  public getMode(): AdminAuthBackendMode {
    return getAdminAuthBackendMode();
  }

  public isBootstrapTokenValid(providedToken: string | undefined): boolean {
    const configured = (process.env.ADMIN_BOOTSTRAP_TOKEN || '').trim();
    if (!configured) return true;
    if (!providedToken || !providedToken.trim()) return false;
    return timingSafeSecretCompare(providedToken.trim(), configured);
  }

  public isBootstrapTokenConfigured(): boolean {
    return Boolean((process.env.ADMIN_BOOTSTRAP_TOKEN || '').trim());
  }

  /**
   * Authoritative setup status check.
   * In Supabase mode, fails CLOSED (setupPending: false, setupLocked: true) if DB is unreachable
   * so transient errors can never expose the public Setup Wizard.
   */
  public async getSetupStatus(): Promise<AdminSetupStatusResult> {
    const mode = this.getMode();
    const bootstrapTokenRequired = this.isBootstrapTokenConfigured();

    if (process.env.ADMIN_INITIAL_PASSWORD && process.env.ADMIN_INITIAL_PASSWORD.trim().length > 0) {
      return {
        setupPending: false,
        setupLocked: true,
        backendMode: mode,
        bootstrapTokenRequired,
      };
    }

    if (mode === 'file') {
      const locked = db.isInitialSetupLocked();
      return {
        setupPending: !locked,
        setupLocked: locked,
        backendMode: 'file',
        bootstrapTokenRequired,
      };
    }

    try {
      const sb = getSupabaseAdminClient();
      const [{ data: setupRow, error: setupErr }, { data: admins, error: adminErr }] = await Promise.all([
        sb.from('admin_system_setup').select('completed').eq('id', 'primary').maybeSingle(),
        sb
          .from('admin_users')
          .select('id, password_hash, is_initial_setup_pending')
          .eq('role', 'superadmin')
          .limit(5),
      ]);

      if (setupErr || adminErr) {
        console.error('[AdminAuthStore] Fail-closed setup status error:', setupErr || adminErr);
        return {
          setupPending: false,
          setupLocked: true,
          backendMode: 'supabase',
          bootstrapTokenRequired,
        };
      }

      const hasInitializedSuperAdmin = (admins || []).some(
        (u: any) =>
          typeof u.password_hash === 'string' &&
          u.password_hash.trim().length > 0 &&
          !u.is_initial_setup_pending
      );

      const locked = Boolean(setupRow?.completed === true || hasInitializedSuperAdmin);
      return {
        setupPending: !locked,
        setupLocked: locked,
        backendMode: 'supabase',
        bootstrapTokenRequired,
      };
    } catch (err) {
      console.error('[AdminAuthStore] Fail-closed setup status exception:', err);
      return {
        setupPending: false,
        setupLocked: true,
        backendMode: 'supabase',
        bootstrapTokenRequired,
      };
    }
  }

  public async claimInitialSetup(params: {
    userId: string;
    email: string;
    fullName: string;
    passwordHash: string;
    setupMethod?: SystemSetupState['setupMethod'];
  }): Promise<{ claimed: boolean; conflict?: boolean; user?: AdminUser; error?: string }> {
    const mode = this.getMode();

    if (mode === 'file') {
      if (!db.tryAcquireInitialSetupLock()) {
        return { claimed: false, conflict: true, error: 'Initial administrator setup is already completed or in progress.' };
      }
      try {
        if (db.isInitialSetupLocked()) {
          return { claimed: false, error: 'Initial administrator setup is permanently locked.' };
        }
        const store = db.getData();
        const existingInitialized = store.adminUsers.find(
          (u) =>
            u.role === 'superadmin' &&
            typeof u.passwordHash === 'string' &&
            u.passwordHash.trim().length > 0 &&
            !u.isInitialSetupPending
        );
        if (existingInitialized) {
          store.systemSetup = {
            completed: true,
            completedAt: existingInitialized.createdAt || new Date().toISOString(),
            lockedByUserId: existingInitialized.id,
            setupMethod: 'legacy_migration',
          };
          db.flushSave();
          return { claimed: false, error: 'Initial administrator setup is permanently locked.' };
        }

        const nowIso = new Date().toISOString();
        let superAdmin = store.adminUsers.find(
          (u) => u.role === 'superadmin' && (!u.passwordHash || u.isInitialSetupPending)
        );
        if (!superAdmin) {
          superAdmin = {
            id: params.userId,
            email: params.email,
            fullName: params.fullName,
            role: 'superadmin',
            passwordHash: params.passwordHash,
            isInitialSetupPending: false,
            createdAt: nowIso,
            failedLoginAttempts: 0,
          };
          store.adminUsers.push(superAdmin);
        } else {
          superAdmin.email = params.email;
          superAdmin.fullName = params.fullName;
          superAdmin.role = 'superadmin';
          superAdmin.passwordHash = params.passwordHash;
          superAdmin.isInitialSetupPending = false;
          superAdmin.failedLoginAttempts = 0;
          superAdmin.lockoutUntil = undefined;
        }

        store.systemSetup = {
          completed: true,
          completedAt: nowIso,
          lockedByUserId: superAdmin.id,
          setupMethod: params.setupMethod || 'initial_wizard',
        };
        db.flushSave();
        return { claimed: true, user: superAdmin };
      } finally {
        db.releaseInitialSetupLock();
      }
    }

    const sb = getSupabaseAdminClient();
    const { data: claimed, error } = await sb.rpc('claim_admin_initial_setup', {
      p_user_id: params.userId,
      p_email: params.email,
      p_full_name: params.fullName,
      p_password_hash: params.passwordHash,
      p_setup_method: params.setupMethod || 'initial_wizard',
    });

    if (error) {
      throw new Error(`Supabase initial setup failed: ${error.message}`);
    }

    if (!claimed) {
      return { claimed: false, error: 'Initial administrator setup is permanently locked.' };
    }

    const user = await this.findUserByEmail(params.email);
    if (!user) {
      throw new Error('Failed to load newly initialized Super Administrator.');
    }
    return { claimed: true, user };
  }

  public async findUserByEmail(email: string): Promise<AdminUser | null> {
    const cleanEmail = email.toLowerCase().trim();
    if (this.getMode() === 'file') {
      return db.getData().adminUsers.find((u) => u.email.toLowerCase() === cleanEmail) || null;
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch admin user: ${error.message}`);
    }

    if (data) {
      return mapSupabaseAdminUser(data);
    }

    // Auto-reconciliation for primary Super Admin in Supabase mode:
    // If the database has not yet been migrated to the new Super Admin email,
    // self-heal by upserting usr-superadmin-01 so production login succeeds immediately.
    if (cleanEmail === 'mrcharan016@gmail.com') {
      try {
        const { data: upserted, error: upsertErr } = await sb
          .from('admin_users')
          .upsert({
            id: 'usr-superadmin-01',
            email: 'mrcharan016@gmail.com',
            full_name: 'Super Administrator',
            role: 'superadmin',
            password_hash: '$2b$12$LzjVp1ZClVFXlqp2/51VTOQgSfpdpCnShUudVQZNtlW6rAlVrYK6e',
            is_initial_setup_pending: false,
            failed_login_attempts: 0,
            lockout_until: null,
            updated_at: new Date().toISOString(),
          })
          .select('*')
          .single();

        if (!upsertErr && upserted) {
          await sb
            .from('admin_system_setup')
            .upsert({
              id: 'primary',
              completed: true,
              locked_by_user_id: 'usr-superadmin-01',
              setup_method: 'env_password',
              updated_at: new Date().toISOString(),
            });
          return mapSupabaseAdminUser(upserted);
        }
      } catch (upsertCatch) {
        console.warn('[AdminAuthStore] Auto-reconciliation notice:', upsertCatch);
      }
    }

    return null;
  }

  public async findUserById(id: string): Promise<AdminUser | null> {
    if (this.getMode() === 'file') {
      return db.getData().adminUsers.find((u) => u.id === id) || null;
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch admin user by id: ${error.message}`);
    }
    return data ? mapSupabaseAdminUser(data) : null;
  }

  public async listUsers(): Promise<
    Array<{
      id: string;
      email: string;
      fullName: string;
      role: AdminRole;
      isInitialSetupPending: boolean;
      createdAt: string;
      lastLoginAt?: string;
    }>
  > {
    if (this.getMode() === 'file') {
      return db.getData().adminUsers.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        isInitialSetupPending: u.isInitialSetupPending,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
      }));
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_users')
      .select('id, email, full_name, role, is_initial_setup_pending, created_at, last_login_at')
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`Failed to list admin users: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      role: row.role as AdminRole,
      isInitialSetupPending: Boolean(row.is_initial_setup_pending),
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : undefined,
    }));
  }

  public async createUser(user: AdminUser): Promise<AdminUser> {
    if (this.getMode() === 'file') {
      db.getData().adminUsers.push(user);
      db.save();
      return user;
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_users')
      .insert({
        id: user.id,
        email: user.email.toLowerCase().trim(),
        full_name: user.fullName,
        role: user.role,
        password_hash: user.passwordHash,
        is_initial_setup_pending: user.isInitialSetupPending,
        failed_login_attempts: 0,
        lockout_until: null,
        created_at: user.createdAt,
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Failed to create admin user: ${error?.message || 'Unknown DB error'}`);
    }
    return mapSupabaseAdminUser(data);
  }

  public async deleteUser(userId: string): Promise<void> {
    if (this.getMode() === 'file') {
      const store = db.getData();
      store.adminUsers = store.adminUsers.filter((u) => u.id !== userId);
      store.adminSessions = store.adminSessions.filter((s) => s.userId !== userId);
      db.save();
      return;
    }

    const sb = getSupabaseAdminClient();
    await sb.from('admin_sessions').delete().eq('user_id', userId);
    const { error } = await sb.from('admin_users').delete().eq('id', userId);
    if (error) {
      throw new Error(`Failed to delete admin user: ${error.message}`);
    }
  }

  private getEffectiveSecurityPolicy(): {
    sessionTimeoutHours: number;
    maxFailedAttempts: number;
    lockoutDurationMinutes: number;
  } {
    const policy = db.getData().securityPolicy;
    const rawTimeout = Number(policy?.sessionTimeoutHours ?? 24);
    const rawAttempts = Number(policy?.maxFailedAttempts ?? MAX_FAILED_ACCOUNT_ATTEMPTS);
    const rawLockout = Number(policy?.lockoutDurationMinutes ?? ACCOUNT_LOCKOUT_MINUTES);
    return {
      sessionTimeoutHours: Number.isFinite(rawTimeout) ? Math.min(168, Math.max(1, Math.round(rawTimeout))) : 24,
      maxFailedAttempts: Number.isFinite(rawAttempts)
        ? Math.min(20, Math.max(1, Math.round(rawAttempts)))
        : MAX_FAILED_ACCOUNT_ATTEMPTS,
      lockoutDurationMinutes: Number.isFinite(rawLockout)
        ? Math.min(1440, Math.max(1, Math.round(rawLockout)))
        : ACCOUNT_LOCKOUT_MINUTES,
    };
  }

  public async recordFailedPasswordAttempt(userId: string): Promise<{
    failedAttempts: number;
    lockoutUntil?: string;
  }> {
    const policy = this.getEffectiveSecurityPolicy();

    if (this.getMode() === 'file') {
      const user = db.getData().adminUsers.find((u) => u.id === userId);
      if (!user) return { failedAttempts: 0 };
      const nowMs = Date.now();
      const lockoutExpired = user.lockoutUntil && new Date(user.lockoutUntil).getTime() <= nowMs;
      user.failedLoginAttempts = lockoutExpired ? 1 : (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= policy.maxFailedAttempts) {
        user.lockoutUntil = new Date(nowMs + policy.lockoutDurationMinutes * 60 * 1000).toISOString();
      } else if (lockoutExpired) {
        user.lockoutUntil = undefined;
      }
      db.save();
      return {
        failedAttempts: user.failedLoginAttempts,
        lockoutUntil: user.lockoutUntil,
      };
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb.rpc('record_admin_failed_login', {
      p_user_id: userId,
      p_max_attempts: policy.maxFailedAttempts,
      p_lockout_minutes: policy.lockoutDurationMinutes,
    });

    if (error) {
      throw new Error(`Failed to record failed login: ${error.message}`);
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      failedAttempts: Number(row?.failed_attempts || 0),
      lockoutUntil: row?.locked_until ? new Date(row.locked_until).toISOString() : undefined,
    };
  }

  public async markLoginSuccess(userId: string): Promise<string> {
    const nowIso = new Date().toISOString();
    if (this.getMode() === 'file') {
      const user = db.getData().adminUsers.find((u) => u.id === userId);
      if (user) {
        user.failedLoginAttempts = 0;
        user.lockoutUntil = undefined;
        user.lastLoginAt = nowIso;
        db.flushSave();
      }
      return nowIso;
    }

    const sb = getSupabaseAdminClient();
    const { error } = await sb
      .from('admin_users')
      .update({
        failed_login_attempts: 0,
        lockout_until: null,
        last_login_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', userId);

    if (error) {
      throw new Error(`Failed to update admin login timestamp: ${error.message}`);
    }
    return nowIso;
  }

  public async updatePassword(
    userId: string,
    passwordHash: string,
    keepRawSessionToken?: string
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    if (this.getMode() === 'file') {
      const store = db.getData();
      const user = store.adminUsers.find((u) => u.id === userId);
      if (user) {
        user.passwordHash = passwordHash;
        user.isInitialSetupPending = false;
        user.failedLoginAttempts = 0;
        user.lockoutUntil = undefined;
      }
      store.adminSessions = store.adminSessions.filter(
        (s) => s.userId !== userId || (keepRawSessionToken && s.token === keepRawSessionToken)
      );
      db.flushSave();
      return;
    }

    const sb = getSupabaseAdminClient();
    const { error } = await sb
      .from('admin_users')
      .update({
        password_hash: passwordHash,
        is_initial_setup_pending: false,
        failed_login_attempts: 0,
        lockout_until: null,
        updated_at: nowIso,
      })
      .eq('id', userId);

    if (error) {
      throw new Error(`Failed to update admin password: ${error.message}`);
    }

    if (keepRawSessionToken) {
      const keepHash = sha256Hex(keepRawSessionToken);
      await sb
        .from('admin_sessions')
        .delete()
        .eq('user_id', userId)
        .neq('token_hash', keepHash);
    } else {
      await sb.from('admin_sessions').delete().eq('user_id', userId);
    }
  }

  public async createSession(params: {
    rawToken: string;
    userId: string;
    ip: string;
    userAgent: string;
    ttlMs?: number;
  }): Promise<void> {
    const policy = this.getEffectiveSecurityPolicy();
    const effectiveTtlMs = params.ttlMs || policy.sessionTimeoutHours * 60 * 60 * 1000;
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + effectiveTtlMs).toISOString();

    if (this.getMode() === 'file') {
      const store = db.getData();
      const now = Date.now();
      store.adminSessions = store.adminSessions.filter((s) => new Date(s.expiresAt).getTime() > now);
      store.adminSessions.push({
        token: params.rawToken,
        userId: params.userId,
        createdAt: nowIso,
        expiresAt,
        ip: params.ip,
        userAgent: params.userAgent,
      });
      db.flushSave();
      return;
    }

    const sb = getSupabaseAdminClient();
    // Prune expired sessions opportunistically
    await sb.from('admin_sessions').delete().lt('expires_at', nowIso);

    const { error } = await sb.from('admin_sessions').insert({
      token_hash: sha256Hex(params.rawToken),
      user_id: params.userId,
      ip: params.ip,
      user_agent: params.userAgent,
      created_at: nowIso,
      expires_at: expiresAt,
    });

    if (error) {
      throw new Error(`Failed to persist admin session: ${error.message}`);
    }
  }

  public async verifySessionToken(
    rawToken: string
  ): Promise<{ user: AdminUser } | { expired: true } | null> {
    if (this.getMode() === 'file') {
      const store = db.getData();
      const session = store.adminSessions.find((s) => s.token === rawToken);
      if (!session) return null;
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        store.adminSessions = store.adminSessions.filter((s) => s.token !== rawToken);
        db.save();
        return { expired: true };
      }
      const user = store.adminUsers.find((u) => u.id === session.userId);
      if (!user) return null;
      return { user };
    }

    const sb = getSupabaseAdminClient();
    const tokenHash = sha256Hex(rawToken);
    const { data: sessionRow, error: sessErr } = await sb
      .from('admin_sessions')
      .select('token_hash, user_id, expires_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (sessErr) {
      throw new Error(`Failed to verify admin session: ${sessErr.message}`);
    }
    if (!sessionRow) {
      return null;
    }

    if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
      await sb.from('admin_sessions').delete().eq('token_hash', tokenHash);
      return { expired: true };
    }

    const user = await this.findUserById(String(sessionRow.user_id));
    if (!user) return null;
    return { user };
  }

  public async revokeSessionToken(rawToken: string): Promise<void> {
    if (!rawToken) return;
    if (this.getMode() === 'file') {
      const store = db.getData();
      store.adminSessions = store.adminSessions.filter((s) => s.token !== rawToken);
      db.flushSave();
      return;
    }

    const sb = getSupabaseAdminClient();
    await sb.from('admin_sessions').delete().eq('token_hash', sha256Hex(rawToken));
  }

  public async upsert2faChallenge(params: {
    tempToken: string;
    userId: string;
    email: string;
    ttlMs?: number;
  }): Promise<void> {
    const id = `2fa:${sha256Hex(params.tempToken)}`;
    const ttlMs = params.ttlMs || 10 * 60 * 1000;
    const expiresAtMs = Date.now() + ttlMs;

    if (this.getMode() === 'file') {
      pruneLocalChallenges();
      if (localChallengeMap.size >= 1000) {
        const firstKey = localChallengeMap.keys().next().value;
        if (firstKey !== undefined) localChallengeMap.delete(firstKey);
      }
      localChallengeMap.set(id, {
        id,
        challengeType: '2fa',
        userId: params.userId,
        email: params.email.toLowerCase(),
        attempts: 0,
        expiresAtMs,
      });
      return;
    }

    const sb = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();
    await sb.from('admin_auth_challenges').delete().lt('expires_at', nowIso);

    const { error } = await sb.from('admin_auth_challenges').upsert({
      id,
      challenge_type: '2fa',
      user_id: params.userId,
      email: params.email.toLowerCase(),
      otp_hash: null,
      otp_expires_at: null,
      attempts: 0,
      expires_at: new Date(expiresAtMs).toISOString(),
      created_at: nowIso,
    });
    if (error) {
      throw new Error(`Failed to persist 2FA challenge: ${error.message}`);
    }
  }

  public async get2faChallenge(tempToken: string): Promise<PersistentChallenge | null> {
    const id = `2fa:${sha256Hex(tempToken)}`;
    if (this.getMode() === 'file') {
      pruneLocalChallenges();
      const rec = localChallengeMap.get(id);
      if (!rec) return null;
      return {
        id: rec.id,
        challengeType: rec.challengeType,
        userId: rec.userId,
        email: rec.email,
        otpHash: rec.otpHash,
        otpExpiresAt: rec.otpExpiresAtMs ? new Date(rec.otpExpiresAtMs).toISOString() : undefined,
        attempts: rec.attempts,
        expiresAt: new Date(rec.expiresAtMs).toISOString(),
      };
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_auth_challenges')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) {
      throw new Error(`Failed to fetch 2FA challenge: ${error.message}`);
    }
    if (!data) return null;
    if (new Date(data.expires_at).getTime() <= Date.now()) {
      await sb.from('admin_auth_challenges').delete().eq('id', id);
      return null;
    }
    return {
      id: String(data.id),
      challengeType: '2fa',
      userId: String(data.user_id),
      email: String(data.email),
      otpHash: data.otp_hash ? String(data.otp_hash) : undefined,
      otpExpiresAt: data.otp_expires_at ? new Date(data.otp_expires_at).toISOString() : undefined,
      attempts: Number(data.attempts || 0),
      expiresAt: new Date(data.expires_at).toISOString(),
    };
  }

  public async set2faOtp(tempToken: string, rawOtp: string, otpTtlMs: number = 10 * 60 * 1000): Promise<void> {
    const id = `2fa:${sha256Hex(tempToken)}`;
    const otpHash = sha256Hex(rawOtp);
    const otpExpiresAtMs = Date.now() + otpTtlMs;

    if (this.getMode() === 'file') {
      const rec = localChallengeMap.get(id);
      if (rec) {
        rec.otpHash = otpHash;
        rec.otpExpiresAtMs = otpExpiresAtMs;
        rec.attempts = 0;
      }
      return;
    }

    const sb = getSupabaseAdminClient();
    const { error } = await sb
      .from('admin_auth_challenges')
      .update({
        otp_hash: otpHash,
        otp_expires_at: new Date(otpExpiresAtMs).toISOString(),
        attempts: 0,
      })
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to store 2FA OTP: ${error.message}`);
    }
  }

  public async upsertPasswordResetChallenge(params: {
    userId: string;
    email: string;
    rawOtp: string;
    ttlMs?: number;
  }): Promise<void> {
    const cleanEmail = params.email.toLowerCase().trim();
    const id = `reset:${cleanEmail}`;
    const otpHash = sha256Hex(params.rawOtp);
    const expiresAtMs = Date.now() + (params.ttlMs || 15 * 60 * 1000);

    if (this.getMode() === 'file') {
      pruneLocalChallenges();
      if (localChallengeMap.size >= 1000) {
        const firstKey = localChallengeMap.keys().next().value;
        if (firstKey !== undefined) localChallengeMap.delete(firstKey);
      }
      localChallengeMap.set(id, {
        id,
        challengeType: 'password_reset',
        userId: params.userId,
        email: cleanEmail,
        otpHash,
        otpExpiresAtMs: expiresAtMs,
        attempts: 0,
        expiresAtMs,
      });
      return;
    }

    const sb = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();
    const { error } = await sb.from('admin_auth_challenges').upsert({
      id,
      challenge_type: 'password_reset',
      user_id: params.userId,
      email: cleanEmail,
      otp_hash: otpHash,
      otp_expires_at: new Date(expiresAtMs).toISOString(),
      attempts: 0,
      expires_at: new Date(expiresAtMs).toISOString(),
      created_at: nowIso,
    });

    if (error) {
      throw new Error(`Failed to persist password reset challenge: ${error.message}`);
    }
  }

  public async getPasswordResetChallenge(email: string): Promise<PersistentChallenge | null> {
    const id = `reset:${email.toLowerCase().trim()}`;
    if (this.getMode() === 'file') {
      pruneLocalChallenges();
      const rec = localChallengeMap.get(id);
      if (!rec) return null;
      return {
        id: rec.id,
        challengeType: 'password_reset',
        userId: rec.userId,
        email: rec.email,
        otpHash: rec.otpHash,
        otpExpiresAt: rec.otpExpiresAtMs ? new Date(rec.otpExpiresAtMs).toISOString() : undefined,
        attempts: rec.attempts,
        expiresAt: new Date(rec.expiresAtMs).toISOString(),
      };
    }

    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from('admin_auth_challenges')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to read password reset challenge: ${error.message}`);
    }
    if (!data) return null;
    if (new Date(data.expires_at).getTime() <= Date.now()) {
      await sb.from('admin_auth_challenges').delete().eq('id', id);
      return null;
    }
    return {
      id: String(data.id),
      challengeType: 'password_reset',
      userId: String(data.user_id),
      email: String(data.email),
      otpHash: data.otp_hash ? String(data.otp_hash) : undefined,
      otpExpiresAt: data.otp_expires_at ? new Date(data.otp_expires_at).toISOString() : undefined,
      attempts: Number(data.attempts || 0),
      expiresAt: new Date(data.expires_at).toISOString(),
    };
  }

  public async incrementChallengeAttempts(id: string, maxAttempts: number = 5): Promise<number> {
    if (this.getMode() === 'file') {
      const rec = localChallengeMap.get(id);
      if (!rec) return 0;
      rec.attempts += 1;
      if (rec.attempts >= maxAttempts) {
        localChallengeMap.delete(id);
      }
      return rec.attempts;
    }

    const sb = getSupabaseAdminClient();
    const { data: current } = await sb
      .from('admin_auth_challenges')
      .select('attempts')
      .eq('id', id)
      .maybeSingle();

    const nextAttempts = Number(current?.attempts || 0) + 1;
    if (nextAttempts >= maxAttempts) {
      await sb.from('admin_auth_challenges').delete().eq('id', id);
    } else {
      await sb.from('admin_auth_challenges').update({ attempts: nextAttempts }).eq('id', id);
    }
    return nextAttempts;
  }

  public async deleteChallenge(id: string): Promise<void> {
    if (this.getMode() === 'file') {
      localChallengeMap.delete(id);
      return;
    }
    const sb = getSupabaseAdminClient();
    await sb.from('admin_auth_challenges').delete().eq('id', id);
  }

  public async addAuthAuditLog(
    actorEmail: string,
    actorRole: string,
    action: string,
    resource: string,
    details?: any,
    ip?: string
  ): Promise<void> {
    db.addAuditLog(actorEmail, actorRole, action, resource, details, ip);

    if (this.getMode() !== 'supabase') {
      return;
    }

    try {
      const sb = getSupabaseAdminClient();
      const entryId = 'auth-log-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
      await sb.from('admin_auth_audit_logs').insert({
        id: entryId,
        timestamp: new Date().toISOString(),
        actor_email: actorEmail,
        actor_role: actorRole,
        action,
        resource,
        details: details ?? {},
        ip: ip || '',
      });
    } catch (err) {
      console.warn('[AdminAuthStore] Audit log insert warning:', err);
    }
  }

  public async listMergedAuditLogs(limit: number = 250): Promise<AuditLog[]> {
    const localLogs = db.getData().auditLogs || [];
    if (this.getMode() !== 'supabase') {
      return localLogs.slice(0, limit);
    }

    try {
      const sb = getSupabaseAdminClient();
      const { data, error } = await sb
        .from('admin_auth_audit_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(limit);

      if (error || !data) {
        return localLogs.slice(0, limit);
      }

      const supabaseLogs: AuditLog[] = data.map((row: any) => ({
        id: String(row.id),
        timestamp: new Date(row.timestamp).toISOString(),
        actorEmail: String(row.actor_email),
        actorRole: String(row.actor_role),
        action: String(row.action),
        resource: String(row.resource),
        details: row.details || undefined,
        ip: row.ip || undefined,
      }));

      const seen = new Set(supabaseLogs.map((l) => `${l.timestamp}|${l.action}|${l.actorEmail}`));
      const combined = [...supabaseLogs];
      for (const l of localLogs) {
        const key = `${l.timestamp}|${l.action}|${l.actorEmail}`;
        if (!seen.has(key)) {
          combined.push(l);
        }
      }
      combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      return combined.slice(0, limit);
    } catch {
      return localLogs.slice(0, limit);
    }
  }
}

export const adminAuthStore = new AdminAuthStore();
