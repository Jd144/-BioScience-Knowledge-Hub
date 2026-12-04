-- ==============================================================================
-- BioScience Knowledge Hub — Persistent Admin Authentication (Migration 04)
-- Target: Supabase PostgreSQL with Strict Row Level Security (Service-Role Only)
-- Purpose:
--   1. Persist Admin accounts, bcrypt hashes, failed login counts, and lockouts.
--   2. Persist Admin sessions (stored as SHA-256 token hashes).
--   3. Persist 2FA / Password Reset OTP challenges across serverless cold starts.
--   4. Enforce atomic, single-Super-Admin initial setup locking in PostgreSQL.
--   5. Keep student accounts (profiles/user_roles) completely isolated & untouched.
-- ==============================================================================

-- 1. Admin Users Table (Dedicated to Admin Panel — isolated from student profiles)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'editor', 'reviewer', 'viewer')),
  password_hash TEXT NOT NULL,
  is_initial_setup_pending BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INT NOT NULL DEFAULT 0,
  lockout_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_lower_email
  ON public.admin_users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_single_superadmin
  ON public.admin_users (role)
  WHERE role = 'superadmin';

-- 2. Singleton Admin System Setup Lock Table
CREATE TABLE IF NOT EXISTS public.admin_system_setup (
  id TEXT PRIMARY KEY DEFAULT 'primary' CHECK (id = 'primary'),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  locked_by_user_id TEXT REFERENCES public.admin_users(id) ON DELETE RESTRICT,
  setup_method TEXT CHECK (setup_method IN ('initial_wizard', 'env_password', 'legacy_migration')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.admin_system_setup (id, completed)
VALUES ('primary', FALSE)
ON CONFLICT (id) DO NOTHING;

-- 3. Persistent Admin Sessions (stores SHA-256 hash of Bearer token, never raw token)
CREATE TABLE IF NOT EXISTS public.admin_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id
  ON public.admin_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at
  ON public.admin_sessions (expires_at);

-- 4. Persistent Auth Challenges (Step-2 2FA tempToken/OTP & Forgot-Password OTP)
CREATE TABLE IF NOT EXISTS public.admin_auth_challenges (
  id TEXT PRIMARY KEY,
  challenge_type TEXT NOT NULL CHECK (challenge_type IN ('2fa', 'password_reset')),
  user_id TEXT NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  otp_hash TEXT,
  otp_expires_at TIMESTAMPTZ,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_auth_challenges_expires
  ON public.admin_auth_challenges (expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_auth_challenges_type_email
  ON public.admin_auth_challenges (challenge_type, LOWER(email));

-- 5. Persistent Admin Security Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_auth_audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  ip TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_admin_auth_audit_logs_ts
  ON public.admin_auth_audit_logs (timestamp DESC);

-- ==============================================================================
-- Strict Row Level Security: Zero Direct Access for Public, Anon, or Students
-- Only backend server using SUPABASE_SERVICE_ROLE_KEY may access these tables.
-- ==============================================================================
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_users FROM PUBLIC, anon, authenticated;

ALTER TABLE public.admin_system_setup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_system_setup FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_system_setup FROM PUBLIC, anon, authenticated;

ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_sessions FROM PUBLIC, anon, authenticated;

ALTER TABLE public.admin_auth_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_auth_challenges FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_auth_challenges FROM PUBLIC, anon, authenticated;

ALTER TABLE public.admin_auth_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_auth_audit_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_auth_audit_logs FROM PUBLIC, anon, authenticated;

-- ==============================================================================
-- Atomic Server-Only RPCs (Transaction-Safe Lock & Account Lockout)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.claim_admin_initial_setup(
  p_user_id TEXT,
  p_email TEXT,
  p_full_name TEXT,
  p_password_hash TEXT,
  p_setup_method TEXT DEFAULT 'initial_wizard'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_completed BOOLEAN;
  v_has_active_superadmin BOOLEAN;
  v_clean_email TEXT;
BEGIN
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_clean_email = '' OR COALESCE(p_password_hash, '') = '' THEN
    RETURN FALSE;
  END IF;

  -- Acquire row-level lock on singleton setup row to serialize concurrent setup attempts
  SELECT completed
  INTO v_completed
  FROM public.admin_system_setup
  WHERE id = 'primary'
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.admin_system_setup (id, completed)
    VALUES ('primary', FALSE)
    ON CONFLICT (id) DO NOTHING;

    SELECT completed
    INTO v_completed
    FROM public.admin_system_setup
    WHERE id = 'primary'
    FOR UPDATE;
  END IF;

  IF COALESCE(v_completed, FALSE) = TRUE THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE role = 'superadmin'
      AND COALESCE(password_hash, '') <> ''
      AND is_initial_setup_pending = FALSE
  ) INTO v_has_active_superadmin;

  IF v_has_active_superadmin THEN
    UPDATE public.admin_system_setup
    SET completed = TRUE,
        completed_at = COALESCE(completed_at, NOW()),
        setup_method = COALESCE(setup_method, 'legacy_migration'),
        updated_at = NOW()
    WHERE id = 'primary';
    RETURN FALSE;
  END IF;

  -- Upsert primary superadmin atomically
  INSERT INTO public.admin_users (
    id,
    email,
    full_name,
    role,
    password_hash,
    is_initial_setup_pending,
    failed_login_attempts,
    lockout_until,
    created_at,
    updated_at
  )
  VALUES (
    COALESCE(NULLIF(TRIM(p_user_id), ''), 'usr-superadmin-01'),
    v_clean_email,
    COALESCE(NULLIF(TRIM(p_full_name), ''), 'Super Administrator'),
    'superadmin',
    p_password_hash,
    FALSE,
    0,
    NULL,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = 'superadmin',
    password_hash = EXCLUDED.password_hash,
    is_initial_setup_pending = FALSE,
    failed_login_attempts = 0,
    lockout_until = NULL,
    updated_at = NOW();

  UPDATE public.admin_system_setup
  SET completed = TRUE,
      completed_at = NOW(),
      locked_by_user_id = COALESCE(NULLIF(TRIM(p_user_id), ''), 'usr-superadmin-01'),
      setup_method = COALESCE(NULLIF(TRIM(p_setup_method), ''), 'initial_wizard'),
      updated_at = NOW()
  WHERE id = 'primary';

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_admin_initial_setup(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_admin_initial_setup(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.record_admin_failed_login(
  p_user_id TEXT,
  p_max_attempts INT DEFAULT 5,
  p_lockout_minutes INT DEFAULT 15
)
RETURNS TABLE (
  failed_attempts INT,
  locked_until TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempts INT;
  v_lockout TIMESTAMPTZ;
BEGIN
  UPDATE public.admin_users
  SET
    failed_login_attempts = CASE
      WHEN lockout_until IS NOT NULL AND lockout_until <= NOW() THEN 1
      ELSE COALESCE(failed_login_attempts, 0) + 1
    END,
    lockout_until = CASE
      WHEN (
        CASE
          WHEN lockout_until IS NOT NULL AND lockout_until <= NOW() THEN 1
          ELSE COALESCE(failed_login_attempts, 0) + 1
        END
      ) >= GREATEST(1, p_max_attempts)
      THEN NOW() + make_interval(mins => GREATEST(1, p_lockout_minutes))
      ELSE NULL
    END,
    updated_at = NOW()
  WHERE id = p_user_id
  RETURNING admin_users.failed_login_attempts, admin_users.lockout_until
  INTO v_attempts, v_lockout;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY SELECT v_attempts, v_lockout;
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_failed_login(TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_failed_login(TEXT, INT, INT) TO service_role;
