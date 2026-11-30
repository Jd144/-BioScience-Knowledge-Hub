-- ==============================================================================
-- BioScience Weekly Edition — Database Schema Migration
-- Target: Supabase PostgreSQL with Row Level Security (RLS)
-- Version: 2.0.0
-- ==============================================================================

-- 1. Weekly Editions Table
CREATE TABLE IF NOT EXISTS public.weekly_editions (
  id TEXT PRIMARY KEY,
  issue_number INT UNIQUE NOT NULL,
  edition_week_key TEXT NOT NULL,
  edition_week_label TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  editorial_intro TEXT NOT NULL,
  cover_image_url TEXT DEFAULT '',
  cover_image_caption TEXT DEFAULT '',
  topic_tags JSONB DEFAULT '[]'::jsonb,
  research_category TEXT NOT NULL,
  reading_time_minutes INT DEFAULT 12,
  status TEXT NOT NULL DEFAULT 'ready_for_publish' CHECK (
    status IN (
      'scheduled',
      'researching',
      'sources_collected',
      'verifying',
      'editorial_review',
      'ready_for_publish',
      'published',
      'delayed',
      'failed',
      'archived'
    )
  ),
  published_at TIMESTAMPTZ,
  scheduled_for_ist TEXT,
  ai_curated_label TEXT DEFAULT 'AI-Curated · Multi-Stage Verified',
  ai_disclosure_text TEXT NOT NULL,
  verification_summary JSONB DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL DEFAULT 'autonomous_scheduler',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enforce duplicate-week prevention for published or actively scheduled editions
CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_editions_unique_live_week
  ON public.weekly_editions (edition_week_key)
  WHERE status IN ('published', 'archived', 'ready_for_publish');

CREATE INDEX IF NOT EXISTS idx_weekly_editions_status_published
  ON public.weekly_editions (status, published_at DESC);

-- 2. Weekly Edition Sections (7 Structured Editorial Sections per Issue)
CREATE TABLE IF NOT EXISTS public.weekly_edition_sections (
  id TEXT PRIMARY KEY,
  edition_id TEXT NOT NULL REFERENCES public.weekly_editions(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL CHECK (
    section_key IN (
      '01_big_discovery',
      '02_research_spotlight',
      '03_breakthrough_explained',
      '04_industry_watch',
      '05_student_corner',
      '06_tool_of_the_week',
      '07_weekly_challenge'
    )
  ),
  section_number TEXT NOT NULL,
  label TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  summary TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  source_ids JSONB DEFAULT '[]'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    verification_status IN ('verified', 'partially_verified', 'unverified', 'no_verified_data')
  ),
  verification_notes TEXT DEFAULT '',
  ai_generated BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(edition_id, section_key)
);

CREATE INDEX IF NOT EXISTS idx_weekly_sections_edition_id
  ON public.weekly_edition_sections (edition_id);

-- 3. Weekly Edition Sources & Citations
CREATE TABLE IF NOT EXISTS public.weekly_edition_sources (
  id TEXT PRIMARY KEY,
  edition_id TEXT NOT NULL REFERENCES public.weekly_editions(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  domain TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (
    source_type IN (
      'peer_reviewed',
      'preprint',
      'institutional_report',
      'official_programme',
      'press_release',
      'official_tool_docs'
    )
  ),
  publisher_or_journal TEXT NOT NULL,
  publication_date TEXT,
  doi TEXT,
  accessibility_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    accessibility_status IN ('accessible', 'unverified', 'unreachable')
  ),
  http_status INT,
  checked_at TIMESTAMPTZ DEFAULT NOW(),
  is_preprint BOOLEAN DEFAULT FALSE,
  is_press_release BOOLEAN DEFAULT FALSE,
  excerpt_summary TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_weekly_sources_edition_id
  ON public.weekly_edition_sources (edition_id);

-- 4. Weekly Edition Automation Jobs
CREATE TABLE IF NOT EXISTS public.weekly_edition_jobs (
  id TEXT PRIMARY KEY,
  edition_week_key TEXT NOT NULL,
  edition_id TEXT REFERENCES public.weekly_editions(id) ON DELETE SET NULL,
  trigger_type TEXT NOT NULL CHECK (
    trigger_type IN (
      'scheduled_tuesday_ist',
      'manual_admin',
      'cron_webhook',
      'manual_retry',
      'section_regeneration'
    )
  ),
  status TEXT NOT NULL,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  retry_count INT DEFAULT 0,
  max_retries INT DEFAULT 3,
  provider_used TEXT,
  error_message TEXT,
  warnings JSONB DEFAULT '[]'::jsonb,
  steps_log JSONB DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_weekly_jobs_week_key
  ON public.weekly_edition_jobs (edition_week_key, started_at DESC);

-- 5. Multi-Pass Verification Audit Logs
CREATE TABLE IF NOT EXISTS public.weekly_edition_verification_logs (
  id TEXT PRIMARY KEY,
  edition_id TEXT NOT NULL REFERENCES public.weekly_editions(id) ON DELETE CASCADE,
  pass_name TEXT NOT NULL CHECK (
    pass_name IN (
      'pass_a_factual_grounding',
      'pass_b_secondary_crosscheck',
      'pass_c_rigor_limitations',
      'editorial_quality_review',
      'manual_verification'
    )
  ),
  status TEXT NOT NULL CHECK (status IN ('passed', 'passed_with_warnings', 'failed')),
  summary TEXT NOT NULL,
  warnings JSONB DEFAULT '[]'::jsonb,
  checked_sources_count INT DEFAULT 0,
  provider_used TEXT NOT NULL,
  executed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weekly_verif_logs_edition
  ON public.weekly_edition_verification_logs (edition_id, executed_at DESC);

-- 6. Weekly Edition Automation Settings (Single Row Config)
CREATE TABLE IF NOT EXISTS public.weekly_edition_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  auto_generate_enabled BOOLEAN DEFAULT FALSE,
  auto_publish_enabled BOOLEAN DEFAULT FALSE,
  admin_review_required BOOLEAN DEFAULT TRUE,
  schedule_day TEXT DEFAULT 'Tuesday',
  window_start_ist TEXT DEFAULT '06:00',
  window_end_ist TEXT DEFAULT '07:00',
  timezone TEXT DEFAULT 'Asia/Kolkata',
  max_retries INT DEFAULT 3,
  research_window_days INT DEFAULT 7,
  min_sources_per_section INT DEFAULT 1,
  preferred_provider TEXT DEFAULT 'auto_failover',
  enabled_sections JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by TEXT DEFAULT 'system'
);

-- 7. Student Bookmarks for Weekly Editions
CREATE TABLE IF NOT EXISTS public.weekly_edition_bookmarks (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  edition_id TEXT NOT NULL REFERENCES public.weekly_editions(id) ON DELETE CASCADE,
  issue_number INT NOT NULL,
  title TEXT NOT NULL,
  saved_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, edition_id)
);

-- ==============================================================================
-- Row Level Security (RLS) Policies
-- ==============================================================================
ALTER TABLE public.weekly_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_edition_bookmarks ENABLE ROW LEVEL SECURITY;

-- Public Read Only for Published & Archived Editions
CREATE POLICY "Public can read published weekly editions"
  ON public.weekly_editions FOR SELECT
  USING (status IN ('published', 'archived'));

CREATE POLICY "Public can read sections of published weekly editions"
  ON public.weekly_edition_sections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.weekly_editions we
      WHERE we.id = edition_id AND we.status IN ('published', 'archived')
    )
  );

CREATE POLICY "Public can read sources of published weekly editions"
  ON public.weekly_edition_sources FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.weekly_editions we
      WHERE we.id = edition_id AND we.status IN ('published', 'archived')
    )
  );

-- Authenticated Student Bookmarks
CREATE POLICY "Users can manage own weekly edition bookmarks"
  ON public.weekly_edition_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admin / Editor Access Policies (restricted via user_roles)
CREATE POLICY "Admins can manage weekly editions"
  ON public.weekly_editions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'content_editor')
    )
  );

CREATE POLICY "Admins can manage weekly sections"
  ON public.weekly_edition_sections FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'content_editor')
    )
  );

CREATE POLICY "Admins can manage weekly sources"
  ON public.weekly_edition_sources FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'content_editor')
    )
  );

CREATE POLICY "Admins can view weekly jobs"
  ON public.weekly_edition_jobs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'content_editor')
    )
  );

CREATE POLICY "Admins can view weekly verification logs"
  ON public.weekly_edition_verification_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'content_editor')
    )
  );

CREATE POLICY "Admins can manage weekly settings"
  ON public.weekly_edition_settings FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
    )
  );
