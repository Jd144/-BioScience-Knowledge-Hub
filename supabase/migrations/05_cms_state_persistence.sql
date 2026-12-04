-- ==============================================================================
-- BioScience Knowledge Hub — Persistent CMS & Platform State (Migration 05)
-- Target: Supabase PostgreSQL with Strict Row Level Security (Service-Role Only)
-- Purpose:
--   Persist all Admin Panel & Public Website CMS state (Maintenance Mode,
--   Banners, Popups, Subjects & Topics, Articles, Opportunities, Examinations,
--   SEO Settings, Ecosystem Links, News, Security Policy, Weekly Editions, AI)
--   across Vercel serverless containers and cold starts.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.cms_store_sections (
  section_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_store_sections_updated_at
  ON public.cms_store_sections (updated_at DESC);

ALTER TABLE public.cms_store_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_store_sections FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cms_store_sections FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.cms_store_sections TO service_role;

CREATE OR REPLACE FUNCTION public.upsert_cms_store_section(
  p_section_key TEXT,
  p_payload JSONB
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next_version BIGINT;
BEGIN
  INSERT INTO public.cms_store_sections (section_key, payload, version, updated_at)
  VALUES (p_section_key, COALESCE(p_payload, '{}'::jsonb), 1, NOW())
  ON CONFLICT (section_key) DO UPDATE SET
    payload = EXCLUDED.payload,
    version = public.cms_store_sections.version + 1,
    updated_at = NOW()
  RETURNING version INTO v_next_version;

  RETURN v_next_version;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_cms_store_section(TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_cms_store_section(TEXT, JSONB) TO service_role;
