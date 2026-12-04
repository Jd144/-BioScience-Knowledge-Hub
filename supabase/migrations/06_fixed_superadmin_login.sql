-- ==============================================================================
-- BioScience Knowledge Hub — Fixed Super Administrator Account (Migration 06)
-- Target: Supabase PostgreSQL
-- Purpose:
--   1. Idempotently configure the single fixed Super Administrator account
--      (`charanjaydeep712@gmail.com`) with a pre-computed bcrypt cost-12 hash.
--   2. Permanently lock initial setup (`admin_system_setup.completed = TRUE`) so
--      the Admin Initial Account Setup wizard is permanently disabled.
--   3. Preserve all other admin users, student profiles, and CMS data intact.
-- ==============================================================================

DO $$
DECLARE
  v_email TEXT := 'charanjaydeep712@gmail.com';
  v_hash  TEXT := '$2b$12$vgX3Nqd7VFDvElGq0q5KLeMx8hi6VIc9H15VYxP.aGAkxLw76l8c2';
BEGIN
  -- Clear foreign-key pointer temporarily if pointing to a stale superadmin ID
  UPDATE public.admin_system_setup
  SET locked_by_user_id = NULL
  WHERE id = 'primary'
    AND locked_by_user_id IS NOT NULL
    AND locked_by_user_id <> 'usr-superadmin-01';

  -- Remove any conflicting stale superadmin or duplicate email rows other than usr-superadmin-01
  DELETE FROM public.admin_users
  WHERE id <> 'usr-superadmin-01'
    AND (LOWER(email) = v_email OR role = 'superadmin');

  -- Upsert the single fixed Super Administrator account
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
    'usr-superadmin-01',
    v_email,
    'Super Administrator',
    'superadmin',
    v_hash,
    FALSE,
    0,
    NULL,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = 'Super Administrator',
    role = 'superadmin',
    password_hash = EXCLUDED.password_hash,
    is_initial_setup_pending = FALSE,
    failed_login_attempts = 0,
    lockout_until = NULL,
    updated_at = NOW();

  -- Permanently lock the initial setup row
  INSERT INTO public.admin_system_setup (
    id,
    completed,
    completed_at,
    locked_by_user_id,
    setup_method,
    updated_at
  )
  VALUES (
    'primary',
    TRUE,
    NOW(),
    'usr-superadmin-01',
    'env_password',
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    completed = TRUE,
    completed_at = COALESCE(public.admin_system_setup.completed_at, NOW()),
    locked_by_user_id = 'usr-superadmin-01',
    setup_method = COALESCE(public.admin_system_setup.setup_method, 'env_password'),
    updated_at = NOW();
END $$;
