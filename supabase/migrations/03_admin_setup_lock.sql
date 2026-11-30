-- ==============================================================================
-- BioScience Hub — Atomic Initial Admin Setup Lock (Migration 03)
-- Target: Supabase PostgreSQL with Row Level Security (RLS)
-- Purpose: Guarantees one-time atomic Super Admin initialization lock in DB.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.system_setup_state (
  id TEXT PRIMARY KEY DEFAULT 'primary' CHECK (id = 'primary'),
  initial_setup_completed BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by_user_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  setup_method TEXT CHECK (setup_method IN ('initial_wizard', 'env_password', 'manual_seed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed the single authoritative lock row if absent
INSERT INTO public.system_setup_state (id, initial_setup_completed)
VALUES ('primary', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Strict Row Level Security: zero direct read/write access for anon or authenticated roles
ALTER TABLE public.system_setup_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_setup_state FORCE ROW LEVEL SECURITY;

-- Explicitly revoke direct table privileges from public/client roles
REVOKE ALL ON TABLE public.system_setup_state FROM PUBLIC, anon, authenticated;

-- Atomic server-only (service_role / SECURITY DEFINER) setup claim & permanent lock
CREATE OR REPLACE FUNCTION public.claim_initial_admin_setup(
  p_user_id UUID,
  p_setup_method TEXT DEFAULT 'initial_wizard'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claimed BOOLEAN := FALSE;
BEGIN
  -- Serialize concurrent initial setup attempts at row level
  UPDATE public.system_setup_state
  SET
    initial_setup_completed = TRUE,
    locked_at = NOW(),
    locked_by_user_id = p_user_id,
    setup_method = COALESCE(p_setup_method, 'initial_wizard'),
    updated_at = NOW()
  WHERE id = 'primary'
    AND initial_setup_completed = FALSE
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles WHERE role = 'admin'
    );

  IF FOUND THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_user_id, 'admin')
    ON CONFLICT (user_id) DO UPDATE SET role = 'admin';
    v_claimed := TRUE;
  END IF;

  RETURN v_claimed;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_admin_setup(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin_setup(UUID, TEXT) TO service_role;
