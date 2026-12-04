import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

interface LegacyAdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'superadmin' | 'editor' | 'reviewer' | 'viewer';
  passwordHash: string;
  isInitialSetupPending?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
  failedLoginAttempts?: number;
  lockoutUntil?: string;
}

interface LegacyStoreShape {
  adminUsers?: LegacyAdminUser[];
  systemSetup?: {
    completed?: boolean;
    completedAt?: string;
    lockedByUserId?: string;
    setupMethod?: 'initial_wizard' | 'env_password' | 'legacy_migration';
  };
}

function maskEmail(email: string): string {
  const parts = String(email || '').trim().toLowerCase().split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function sqlLiteral(val: string | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function parseArgs(argv: string[]) {
  const flags = new Set(argv.slice(2));
  return {
    dryRun: flags.has('--dry-run'),
    emitSql: flags.has('--emit-sql'),
    skipBackup: flags.has('--no-backup'),
  };
}

async function main() {
  const args = parseArgs(process.argv);
  const storePath = path.resolve(process.cwd(), 'server/data/store.json');

  if (!fs.existsSync(storePath)) {
    console.error(`❌ Store file not found at: ${storePath}`);
    process.exit(1);
  }

  const rawContent = fs.readFileSync(storePath, 'utf-8');
  const parsed = JSON.parse(rawContent) as LegacyStoreShape;
  const legacyUsers = Array.isArray(parsed.adminUsers) ? parsed.adminUsers : [];

  const validUsers = legacyUsers.filter(
    (u) =>
      u &&
      typeof u.id === 'string' &&
      typeof u.email === 'string' &&
      typeof u.passwordHash === 'string' &&
      u.passwordHash.startsWith('$2')
  );

  console.log('=== BioScience Knowledge Hub — Admin Auth Migration ===');
  console.log(`Source store        : server/data/store.json`);
  console.log(`Mode                : ${args.dryRun ? 'DRY RUN (no changes written)' : 'LIVE MIGRATION'}`);
  console.log(`Admin users found   : ${legacyUsers.length} total, ${validUsers.length} with valid bcrypt hashes`);
  console.log(
    `Legacy setup state  : completed=${Boolean(parsed.systemSetup?.completed)} (${parsed.systemSetup?.setupMethod || 'unspecified'})`
  );

  if (validUsers.length === 0) {
    console.error('❌ No admin users with valid bcrypt hashes found in store.json. Aborting safely.');
    process.exit(1);
  }

  for (const user of validUsers) {
    console.log(
      `  • [${user.role}] id=${user.id} email=${maskEmail(user.email)} pending=${Boolean(user.isInitialSetupPending)}`
    );
  }

  if (args.emitSql) {
    const outDir = path.resolve(process.cwd(), 'scripts');
    const outFile = path.join(outDir, 'migrate_admin_records.local.sql');
    const statements: string[] = [
      '-- Idempotent Admin Auth Migration SQL (generated locally; gitignored; contains password hashes — handle securely)',
      'BEGIN;',
    ];

    for (const u of validUsers) {
      const cleanEmail = u.email.trim().toLowerCase();
      statements.push(
        `INSERT INTO public.admin_users (id, email, full_name, role, password_hash, is_initial_setup_pending, failed_login_attempts, lockout_until, last_login_at, created_at, updated_at)\n` +
          `VALUES (${sqlLiteral(u.id)}, ${sqlLiteral(cleanEmail)}, ${sqlLiteral(u.fullName || 'Administrator')}, ${sqlLiteral(u.role)}, ${sqlLiteral(u.passwordHash)}, ${Boolean(u.isInitialSetupPending)}, ${Number(u.failedLoginAttempts || 0)}, ${u.lockoutUntil ? sqlLiteral(u.lockoutUntil) : 'NULL'}, ${u.lastLoginAt ? sqlLiteral(u.lastLoginAt) : 'NULL'}, ${sqlLiteral(u.createdAt || new Date().toISOString())}, NOW())\n` +
          `ON CONFLICT (id) DO NOTHING;`
      );
    }

    const activeSuperAdmin = validUsers.find(
      (u) => u.role === 'superadmin' && !u.isInitialSetupPending
    );
    if (activeSuperAdmin && (parsed.systemSetup?.completed || !activeSuperAdmin.isInitialSetupPending)) {
      statements.push(
        `INSERT INTO public.admin_system_setup (id, completed, completed_at, locked_by_user_id, setup_method, updated_at)\n` +
          `VALUES ('primary', TRUE, ${sqlLiteral(parsed.systemSetup?.completedAt || new Date().toISOString())}, ${sqlLiteral(activeSuperAdmin.id)}, 'legacy_migration', NOW())\n` +
          `ON CONFLICT (id) DO UPDATE SET\n` +
          `  completed = TRUE,\n` +
          `  completed_at = COALESCE(public.admin_system_setup.completed_at, EXCLUDED.completed_at),\n` +
          `  locked_by_user_id = COALESCE(public.admin_system_setup.locked_by_user_id, EXCLUDED.locked_by_user_id),\n` +
          `  setup_method = COALESCE(public.admin_system_setup.setup_method, 'legacy_migration'),\n` +
          `  updated_at = NOW();`
      );
    }
    statements.push('COMMIT;\n');
    fs.writeFileSync(outFile, statements.join('\n\n'), { encoding: 'utf-8', mode: 0o600 });
    try {
      fs.chmodSync(outFile, 0o600);
    } catch {
      // Ignore chmod failures on filesystems without POSIX permissions
    }
    console.log(`✅ Emitted idempotent local SQL file: scripts/migrate_admin_records.local.sql (0600, gitignored)`);
  }

  if (args.dryRun) {
    console.log('✅ Dry run complete. No backups or Supabase writes were performed.');
    return;
  }

  // Create timestamped local backup before touching anything
  if (!args.skipBackup) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.resolve(process.cwd(), `server/data/store.backup.${timestamp}.json`);
    fs.writeFileSync(backupPath, rawContent, { encoding: 'utf-8', mode: 0o600 });
    try {
      fs.chmodSync(backupPath, 0o600);
    } catch {
      // Ignore chmod failures on filesystems without POSIX permissions
    }
    console.log(`✅ Local backup created: server/data/${path.basename(backupPath)}`);
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '❌ Missing SUPABASE_URL (or VITE_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY in server environment.'
    );
    console.error(
      '   Set those variables in your shell or .env (never VITE_SUPABASE_SERVICE_ROLE_KEY) and re-run.'
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  // Fetch existing admin users cleanly to guarantee idempotency and prevent duplicates
  const { data: existingRows, error: fetchErr } = await supabase
    .from('admin_users')
    .select('id, email, role, password_hash, is_initial_setup_pending');

  if (fetchErr) {
    console.error('❌ Failed to query public.admin_users (did you apply supabase/migrations/04_admin_auth_persistence.sql?):', fetchErr.message);
    process.exit(1);
  }

  const existingList = existingRows || [];
  const existingById = new Map(existingList.map((r: any) => [String(r.id), r]));
  const existingByEmail = new Map(existingList.map((r: any) => [String(r.email).toLowerCase(), r]));
  const existingSuperadmin = existingList.find((r: any) => r.role === 'superadmin');

  let insertedCount = 0;
  let skippedCount = 0;
  let activeSuperadminId: string | null = existingSuperadmin ? String(existingSuperadmin.id) : null;

  for (const user of validUsers) {
    const cleanEmail = user.email.trim().toLowerCase();
    const byId = existingById.get(user.id);
    const byEmail = existingByEmail.get(cleanEmail);

    if (byId || byEmail) {
      console.log(`⏭️  [SKIP] ${user.id} (${maskEmail(cleanEmail)}) already exists in Supabase.`);
      skippedCount += 1;
      continue;
    }

    if (user.role === 'superadmin' && existingSuperadmin) {
      console.log(
        `⏭️  [SKIP] Super Admin ${user.id} (${maskEmail(cleanEmail)}) skipped because superadmin ${existingSuperadmin.id} already exists.`
      );
      skippedCount += 1;
      continue;
    }

    const { error: insertErr } = await supabase.from('admin_users').insert({
      id: user.id,
      email: cleanEmail,
      full_name: user.fullName || 'Administrator',
      role: user.role,
      password_hash: user.passwordHash,
      is_initial_setup_pending: Boolean(user.isInitialSetupPending),
      failed_login_attempts: Number(user.failedLoginAttempts || 0),
      lockout_until: user.lockoutUntil || null,
      last_login_at: user.lastLoginAt || null,
      created_at: user.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    if (insertErr) {
      console.error(`❌ Failed to insert ${user.id} (${maskEmail(cleanEmail)}):`, insertErr.message);
      process.exit(1);
    }

    console.log(`✅ [INSERTED] ${user.id} (${maskEmail(cleanEmail)}) role=${user.role}`);
    insertedCount += 1;
    if (user.role === 'superadmin' && !user.isInitialSetupPending) {
      activeSuperadminId = user.id;
    }
  }

  // Ensure singleton admin_system_setup lock row is completed if superadmin is configured
  const localActiveSuperadmin = validUsers.find(
    (u) => u.role === 'superadmin' && !u.isInitialSetupPending && Boolean(u.passwordHash)
  );
  const resolvedSuperadminId = activeSuperadminId || localActiveSuperadmin?.id || null;
  const shouldLockSetup = Boolean(parsed.systemSetup?.completed || resolvedSuperadminId);

  if (shouldLockSetup && resolvedSuperadminId) {
    const { data: existingSetup, error: setupReadErr } = await supabase
      .from('admin_system_setup')
      .select('id, completed, completed_at, locked_by_user_id, setup_method')
      .eq('id', 'primary')
      .maybeSingle();

    if (setupReadErr) {
      console.error('❌ Failed to inspect public.admin_system_setup:', setupReadErr.message);
      process.exit(1);
    }

    if (existingSetup?.completed && existingSetup?.locked_by_user_id) {
      console.log(`🔒 [LOCKED] public.admin_system_setup already locked (method=${existingSetup.setup_method || 'existing'}).`);
    } else {
      const { error: setupUpsertErr } = await supabase
        .from('admin_system_setup')
        .upsert(
          {
            id: 'primary',
            completed: true,
            completed_at: existingSetup?.completed_at || parsed.systemSetup?.completedAt || new Date().toISOString(),
            locked_by_user_id: existingSetup?.locked_by_user_id || resolvedSuperadminId,
            setup_method: existingSetup?.setup_method || 'legacy_migration',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

      if (setupUpsertErr) {
        console.error('❌ Failed to lock public.admin_system_setup:', setupUpsertErr.message);
        process.exit(1);
      }
      console.log('🔒 [LOCKED] public.admin_system_setup marked completed (legacy_migration).');
    }
  }

  if (insertedCount > 0) {
    await supabase.from('admin_auth_audit_logs').insert({
      id: `aud-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: new Date().toISOString(),
      actor_email: 'migration-script@system',
      actor_role: 'system',
      action: 'ADMIN_AUTH_MIGRATED_TO_SUPABASE',
      resource: 'AUTH',
      details: {
        insertedCount,
        skippedCount,
        setupLocked: shouldLockSetup,
      },
      ip: 'cli-migration',
    });
  }

  console.log('=== Migration Summary ===');
  console.log(`Inserted : ${insertedCount}`);
  console.log(`Skipped  : ${skippedCount}`);
  console.log(`Setup    : ${shouldLockSetup ? 'LOCKED (completed=true)' : 'PENDING'}`);
}

main().catch((err) => {
  console.error('❌ Migration failed unexpectedly:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
