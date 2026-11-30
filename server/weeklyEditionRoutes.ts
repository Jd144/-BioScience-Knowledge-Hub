import express, { Request, Response } from 'express';
import {
  db,
  WeeklyEdition,
  WeeklyEditionSection,
  WeeklyEditionSectionKey,
  WeeklyEditionSource,
} from './db.js';
import {
  AuthenticatedRequest,
  requireAdminAuth,
  requireRoles,
} from './adminRoutes.js';
import {
  AI_DISCLOSURE_STATEMENT,
  SECTION_DEFINITIONS,
  weeklyEditionEngine,
} from './ai/weeklyEditionEngine.js';
import {
  computeNextScheduledRunIst,
  getIsoWeekKeyForIstDate,
  getIstSnapshot,
  weeklyScheduler,
} from './ai/weeklyScheduler.js';
import { aiEngine } from './ai/aiEngine.js';
import {
  BoundedSlidingWindowLimiter,
  pickAllowedFields,
  sanitizeSafeHttpUrl,
  stripDangerousKeys,
  timingSafeSecretCompare,
} from './security/sanitize.js';
import { isSafePublicHttpUrlSyntax } from './security/urlGuard.js';

export const weeklyEditionPublicRouter = express.Router();
export const weeklyEditionAdminRouter = express.Router();

const cronLimiter = new BoundedSlidingWindowLimiter(6, 60 * 1000);
const adminGenLimiter = new BoundedSlidingWindowLimiter(6, 5 * 60 * 1000);
const bookmarkLimiter = new BoundedSlidingWindowLimiter(40, 60 * 1000);

const VALID_SECTION_KEYS: WeeklyEditionSectionKey[] = SECTION_DEFINITIONS.map((d) => d.key);
const VALID_PROVIDERS = ['auto_failover', 'gemini', 'groq', 'openrouter', 'ollama_gemma', 'ollama_qwen'] as const;

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function sanitizeEditionUrlOrFallback(urlVal: unknown, fallback: string = ''): string {
  if (typeof urlVal !== 'string' || !urlVal.trim()) return fallback;
  const trimmed = urlVal.trim();
  if (trimmed.startsWith('/')) return trimmed;
  const safe = sanitizeSafeHttpUrl(trimmed);
  return safe && isSafePublicHttpUrlSyntax(safe) ? safe : fallback;
}

/**
 * Resolve authenticated scholar identity for bookmark operations.
 * - Verifies Supabase JWT when Supabase server credentials are configured.
 * - Otherwise uses validated local scholar headers for logged-in students.
 */
async function resolveAuthenticatedScholar(
  req: Request
): Promise<{ userId: string; userEmail: string } | null> {
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnon = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (bearer && supabaseUrl && supabaseAnon && !supabaseUrl.includes('your-project')) {
    try {
      const resp = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${bearer}`,
          apikey: supabaseAnon,
        },
      });
      if (resp.ok) {
        const userJson: any = await resp.json();
        if (userJson?.id && userJson?.email) {
          return {
            userId: String(userJson.id),
            userEmail: String(userJson.email).toLowerCase(),
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  // Fallback for local student session when Supabase Auth is not active
  const scholarId = typeof req.headers['x-scholar-id'] === 'string' ? req.headers['x-scholar-id'].trim() : '';
  const scholarEmail = typeof req.headers['x-scholar-email'] === 'string' ? req.headers['x-scholar-email'].trim().toLowerCase() : '';
  if (
    scholarId &&
    scholarId.length >= 6 &&
    scholarId.length <= 120 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(scholarEmail)
  ) {
    return { userId: scholarId, userEmail: scholarEmail };
  }

  return null;
}

function getVisiblePublishedEditions(): WeeklyEdition[] {
  return (db.getData().weeklyEditions || [])
    .filter((e) => e.status === 'published' || e.status === 'archived')
    .sort((a, b) => (Number(b.issueNumber) || 0) - (Number(a.issueNumber) || 0));
}

function pickLatestPublicNotification() {
  const store = db.getData();
  const notes = store.weeklyEditionNotifications || [];
  // Expose only public-facing published or delayed notices (never expose internal review/failed logs publicly)
  return notes.find((n) => n.type === 'published' || n.type === 'delayed') || null;
}

// =============================================================================
// PUBLIC WEEKLY EDITION ROUTES (/api/weekly-edition/*)
// =============================================================================

weeklyEditionPublicRouter.get('/latest', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const visible = getVisiblePublishedEditions();
  const publishedFirst = visible.find((e) => e.status === 'published') || visible[0] || null;
  const settings = db.getData().weeklyEditionSettings;
  const nextSchedule = computeNextScheduledRunIst(settings);

  res.json({
    edition: publishedFirst,
    notification: pickLatestPublicNotification(),
    archiveCount: visible.length,
    nextScheduledIst: nextSchedule.nextRunIstLabel,
    autoGenerateEnabled: settings.autoGenerateEnabled,
  });
});

weeklyEditionPublicRouter.get('/status-notification', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const visible = getVisiblePublishedEditions();
  const latest = visible.find((e) => e.status === 'published') || visible[0] || null;
  res.json({
    hasLiveEdition: Boolean(latest),
    latestIssueNumber: latest?.issueNumber || null,
    latestTitle: latest?.title || null,
    latestPublishedAt: latest?.publishedAt || null,
    notification: pickLatestPublicNotification(),
  });
});

weeklyEditionPublicRouter.get('/archive', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const visible = getVisiblePublishedEditions();

  const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
  const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const filtered = visible.filter((ed) => {
    const refDate = ed.publishedAt || ed.createdAt;
    if (year) {
      if (!refDate.startsWith(year) && !ed.editionWeekKey.startsWith(year)) return false;
    }
    if (month) {
      const paddedMonth = month.padStart(2, '0');
      const mVal = refDate.slice(5, 7);
      if (mVal !== paddedMonth) return false;
    }
    if (category && category !== 'all') {
      if ((ed.researchCategory || '').toLowerCase() !== category) return false;
    }
    if (topic && topic !== 'all') {
      const matchesTopic = (ed.topicTags || []).some((t) => t.toLowerCase().includes(topic));
      if (!matchesTopic) return false;
    }
    if (q) {
      const haystack = [
        ed.title,
        ed.subtitle,
        ed.editorialIntro,
        ed.researchCategory,
        ...(ed.topicTags || []),
        ...ed.sections.map((s) => `${s.title} ${s.summary}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const availableYears = Array.from(
    new Set(visible.map((e) => (e.publishedAt || e.createdAt).slice(0, 4)).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));

  const availableCategories = Array.from(
    new Set(visible.map((e) => e.researchCategory).filter(Boolean))
  ).sort();

  const availableTopics = Array.from(
    new Set(visible.flatMap((e) => e.topicTags || []).filter(Boolean))
  ).sort();

  res.json({
    total: filtered.length,
    editions: filtered.map((e) => ({
      id: e.id,
      issueNumber: e.issueNumber,
      editionWeekKey: e.editionWeekKey,
      editionWeekLabel: e.editionWeekLabel,
      title: e.title,
      subtitle: e.subtitle,
      editorialIntro: e.editorialIntro,
      coverImageUrl: e.coverImageUrl,
      topicTags: e.topicTags,
      researchCategory: e.researchCategory,
      readingTimeMinutes: e.readingTimeMinutes,
      publishedAt: e.publishedAt,
      status: e.status,
      sourcesCount: e.sources.length,
    })),
    facets: {
      years: availableYears,
      categories: availableCategories,
      topics: availableTopics,
    },
  });
});

weeklyEditionPublicRouter.get('/edition/:issueOrId', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const param = String(req.params.issueOrId || '').trim();
  const visible = getVisiblePublishedEditions();
  const asNum = Number(param);

  const match =
    visible.find((e) => e.id === param) ||
    (!Number.isNaN(asNum) && Number.isInteger(asNum) ? visible.find((e) => e.issueNumber === asNum) : undefined);

  if (!match) {
    return res.status(404).json({ error: 'Weekly edition not found or not published yet.' });
  }

  res.json({ edition: match });
});

// Scholar Bookmark Endpoints (authenticated user scoped)
weeklyEditionPublicRouter.get('/bookmarks', async (req: Request, res: Response) => {
  const scholar = await resolveAuthenticatedScholar(req);
  if (!scholar) {
    return res.status(401).json({ error: 'Sign in required to access saved weekly editions.' });
  }

  const bookmarks = (db.getData().weeklyEditionBookmarks || []).filter(
    (b) => b.userId === scholar.userId || b.userEmail === scholar.userEmail
  );
  res.json({ bookmarks });
});

weeklyEditionPublicRouter.post('/bookmarks', async (req: Request, res: Response) => {
  const rate = bookmarkLimiter.check(`bm:${getClientIp(req)}`);
  if (!rate.allowed) {
    return res.status(429).json({ error: `Rate limit exceeded. Retry in ${rate.retryAfterSec}s.` });
  }

  const scholar = await resolveAuthenticatedScholar(req);
  if (!scholar) {
    return res.status(401).json({ error: 'Sign in required to bookmark weekly editions.' });
  }

  const editionId = typeof req.body?.editionId === 'string' ? req.body.editionId.trim() : '';
  if (!editionId) {
    return res.status(400).json({ error: 'editionId is required.' });
  }

  const edition = getVisiblePublishedEditions().find((e) => e.id === editionId);
  if (!edition) {
    return res.status(404).json({ error: 'Published edition not found.' });
  }

  const store = db.getData();
  const existing = store.weeklyEditionBookmarks.find(
    (b) => b.editionId === edition.id && (b.userId === scholar.userId || b.userEmail === scholar.userEmail)
  );
  if (existing) {
    return res.json({ saved: true, bookmark: existing });
  }

  const bookmark = {
    id: `we-bm-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    userId: scholar.userId,
    userEmail: scholar.userEmail,
    editionId: edition.id,
    issueNumber: edition.issueNumber,
    title: edition.title,
    savedAt: new Date().toISOString(),
  };

  store.weeklyEditionBookmarks.unshift(bookmark);
  db.save();
  res.status(201).json({ saved: true, bookmark });
});

weeklyEditionPublicRouter.delete('/bookmarks/:editionId', async (req: Request, res: Response) => {
  const scholar = await resolveAuthenticatedScholar(req);
  if (!scholar) {
    return res.status(401).json({ error: 'Sign in required to remove weekly edition bookmarks.' });
  }

  const editionId = String(req.params.editionId || '').trim();
  const store = db.getData();
  const before = store.weeklyEditionBookmarks.length;
  store.weeklyEditionBookmarks = store.weeklyEditionBookmarks.filter(
    (b) => !(b.editionId === editionId && (b.userId === scholar.userId || b.userEmail === scholar.userEmail))
  );
  if (store.weeklyEditionBookmarks.length !== before) {
    db.save();
  }
  res.json({ saved: false, removed: store.weeklyEditionBookmarks.length !== before });
});

/**
 * Protected External Cron Webhook Endpoint (Vercel Cron / Cloud Scheduler / GitHub Actions)
 * Requires configured WEEKLY_CRON_SECRET header verification using constant-time comparison.
 */
weeklyEditionPublicRouter.post('/cron/trigger', async (req: Request, res: Response) => {
  const rate = cronLimiter.check(`cron:${getClientIp(req)}`);
  if (!rate.allowed) {
    return res.status(429).json({ error: `Rate limit exceeded. Retry in ${rate.retryAfterSec}s.` });
  }

  const configuredSecret = (process.env.WEEKLY_CRON_SECRET || '').trim();
  if (!configuredSecret) {
    return res.status(503).json({
      error: 'Weekly Edition cron secret is not configured on the server.',
    });
  }

  const authHeader = req.headers.authorization;
  const providedSecret = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : typeof req.headers['x-cron-secret'] === 'string'
    ? req.headers['x-cron-secret'].trim()
    : '';

  if (!timingSafeSecretCompare(providedSecret, configuredSecret)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or missing cron secret.' });
  }

  const result = await weeklyScheduler.evaluateAndRunScheduledCycle(
    'cron_webhook',
    req.body?.forceOutsideWindow === true
  );
  res.json(result);
});

// =============================================================================
// PROTECTED ADMIN WEEKLY EDITION ROUTES (/api/admin/weekly-edition/*)
// =============================================================================

weeklyEditionAdminRouter.use(requireAdminAuth);

weeklyEditionAdminRouter.get(
  '/overview',
  requireRoles(['superadmin', 'editor', 'reviewer', 'viewer']),
  (_req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const eligibleProviders = aiEngine.getEligibleProviders();
    const editions = [...(store.weeklyEditions || [])].sort(
      (a, b) => (Number(b.issueNumber) || 0) - (Number(a.issueNumber) || 0)
    );

    res.json({
      editions,
      jobs: (store.weeklyEditionJobs || []).slice(0, 40),
      settings: store.weeklyEditionSettings,
      notifications: (store.weeklyEditionNotifications || []).slice(0, 20),
      schedulerStatus: weeklyScheduler.getSchedulerStatus(),
      providerStatus: {
        eligibleProviders,
        activeAdminProvider: store.aiConfig?.activeProvider || 'gemini',
        geminiKeyConfigured: Boolean((process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim()),
        groqKeyConfigured: Boolean((process.env.GROQ_API_KEY || '').trim()),
        openrouterKeyConfigured: Boolean((process.env.OPENROUTER_API_KEY || '').trim()),
        tavilySearchConfigured: Boolean((process.env.TAVILY_API_KEY || '').trim()),
        cronSecretConfigured: Boolean((process.env.WEEKLY_CRON_SECRET || '').trim()),
      },
    });
  }
);

weeklyEditionAdminRouter.put(
  '/settings',
  requireRoles(['superadmin']),
  (req: AuthenticatedRequest, res: Response) => {
    const clean = stripDangerousKeys(req.body || {});
    const allowed = pickAllowedFields(clean, [
      'autoGenerateEnabled',
      'autoPublishEnabled',
      'adminReviewRequired',
      'windowStartIst',
      'windowEndIst',
      'maxRetries',
      'researchWindowDays',
      'minSourcesPerSection',
      'preferredProvider',
      'enabledSections',
    ]);

    const store = db.getData();
    const s = store.weeklyEditionSettings;

    if (typeof allowed.autoGenerateEnabled === 'boolean') s.autoGenerateEnabled = allowed.autoGenerateEnabled;
    if (typeof allowed.autoPublishEnabled === 'boolean') s.autoPublishEnabled = allowed.autoPublishEnabled;
    if (typeof allowed.adminReviewRequired === 'boolean') s.adminReviewRequired = allowed.adminReviewRequired;

    const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (typeof allowed.windowStartIst === 'string' && hhmmRegex.test(allowed.windowStartIst.trim())) {
      s.windowStartIst = allowed.windowStartIst.trim();
    }
    if (typeof allowed.windowEndIst === 'string' && hhmmRegex.test(allowed.windowEndIst.trim())) {
      s.windowEndIst = allowed.windowEndIst.trim();
    }

    if (typeof allowed.maxRetries === 'number' && Number.isFinite(allowed.maxRetries)) {
      s.maxRetries = Math.max(1, Math.min(5, Math.round(allowed.maxRetries)));
    }
    if (typeof allowed.researchWindowDays === 'number' && Number.isFinite(allowed.researchWindowDays)) {
      s.researchWindowDays = Math.max(3, Math.min(30, Math.round(allowed.researchWindowDays)));
    }
    if (typeof allowed.minSourcesPerSection === 'number' && Number.isFinite(allowed.minSourcesPerSection)) {
      s.minSourcesPerSection = Math.max(0, Math.min(5, Math.round(allowed.minSourcesPerSection)));
    }

    if (
      typeof allowed.preferredProvider === 'string' &&
      (VALID_PROVIDERS as readonly string[]).includes(allowed.preferredProvider)
    ) {
      s.preferredProvider = allowed.preferredProvider as any;
    }

    if (allowed.enabledSections && typeof allowed.enabledSections === 'object') {
      for (const key of VALID_SECTION_KEYS) {
        if (typeof (allowed.enabledSections as any)[key] === 'boolean') {
          s.enabledSections[key] = (allowed.enabledSections as any)[key];
        }
      }
    }

    s.updatedAt = new Date().toISOString();
    s.updatedBy = req.adminUser!.email;

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_SETTINGS_UPDATED', 'WEEKLY_EDITION', {
      autoGenerateEnabled: s.autoGenerateEnabled,
      autoPublishEnabled: s.autoPublishEnabled,
      adminReviewRequired: s.adminReviewRequired,
      window: `${s.windowStartIst}-${s.windowEndIst} IST`,
    });
    db.save();

    res.json({ success: true, settings: s, schedulerStatus: weeklyScheduler.getSchedulerStatus() });
  }
);

weeklyEditionAdminRouter.post(
  '/test-config',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const settings = store.weeklyEditionSettings;
    const ist = getIstSnapshot();
    const nextRun = computeNextScheduledRunIst(settings);
    const eligibleProviders = aiEngine.getEligibleProviders();
    const health = await aiEngine.getHealthReport();

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_CONFIG_TESTED', 'WEEKLY_EDITION', {
      eligibleProviders,
      istTime: ist.formattedIst,
    });

    res.json({
      ok: eligibleProviders.length > 0 && health.some((h) => h.operational),
      istTime: ist.formattedIst,
      currentWeekKey: getIsoWeekKeyForIstDate(),
      nextScheduledRunIst: nextRun.nextRunIstLabel,
      eligibleProviders,
      providerHealth: health.map((h) => ({
        provider: h.provider,
        configured: h.configured,
        operational: h.operational,
        model: h.model,
        message: h.message,
        latencyMs: h.latencyMs,
      })),
      tavilyConfigured: Boolean((process.env.TAVILY_API_KEY || '').trim()),
      cronSecretConfigured: Boolean((process.env.WEEKLY_CRON_SECRET || '').trim()),
    });
  }
);

weeklyEditionAdminRouter.post(
  '/generate',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const rate = adminGenLimiter.check(`we-gen:${req.adminUser!.id}`);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Generation rate limit reached. Please wait ${rate.retryAfterSec}s before triggering another run.`,
      });
    }

    const weekKey =
      typeof req.body?.weekKey === 'string' && /^\d{4}-W\d{2}$/.test(req.body.weekKey.trim())
        ? req.body.weekKey.trim()
        : getIsoWeekKeyForIstDate();
    const allowDuplicateWeek = req.body?.allowDuplicateWeek === true;

    try {
      const result = await weeklyEditionEngine.generateWeeklyEdition({
        weekKey,
        triggerType: 'manual_admin',
        actorEmail: req.adminUser!.email,
        allowDuplicateWeek,
      });

      db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_MANUAL_GENERATED', 'WEEKLY_EDITION', {
        editionId: result.edition.id,
        issueNumber: result.edition.issueNumber,
        weekKey,
      });

      res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      res.status(err?.message?.includes('already exists') ? 409 : 500).json({
        error: err?.message || 'Unable to generate weekly edition.',
      });
    }
  }
);

weeklyEditionAdminRouter.post(
  '/editions',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const clean = stripDangerousKeys(req.body || {});
    const issueNumber = weeklyEditionEngine.resolveNextIssueNumber();
    const weekKey =
      typeof clean.editionWeekKey === 'string' && /^\d{4}-W\d{2}$/.test(clean.editionWeekKey.trim())
        ? clean.editionWeekKey.trim()
        : getIsoWeekKeyForIstDate();

    const title = typeof clean.title === 'string' && clean.title.trim()
      ? clean.title.trim().slice(0, 180)
      : `BioScience Weekly — Issue #${issueNumber}`;

    const subtitle = typeof clean.subtitle === 'string' && clean.subtitle.trim()
      ? clean.subtitle.trim().slice(0, 280)
      : 'Curated bioscience research highlights, institutional developments, and student fellowships.';

    const editorialIntro = typeof clean.editorialIntro === 'string' && clean.editorialIntro.trim()
      ? clean.editorialIntro.trim().slice(0, 1000)
      : 'Weekly scientific brief prepared for BSc, MSc, PhD researchers, and biotechnology practitioners.';

    const nowIso = new Date().toISOString();
    const editionId = `we-issue-${issueNumber}-${Date.now().toString(36)}`;

    const sections: WeeklyEditionSection[] = SECTION_DEFINITIONS.map((def) => ({
      id: `${editionId}-${def.key}`,
      sectionKey: def.key,
      sectionNumber: def.number,
      label: def.label,
      title: def.defaultTitle,
      subtitle: '',
      summary: 'Draft section pending editorial details.',
      bodyMarkdown: '',
      metadata:
        def.key === '05_student_corner'
          ? {
              opportunitiesFound: false,
              verificationStatement:
                "No sufficiently verified opportunity was confirmed for this week's verification window.",
              opportunities: [],
            }
          : def.key === '07_weekly_challenge'
          ? {
              challengeType: 'Conceptual Question',
              difficulty: 'MSc',
              scientificContext: '',
              questionPrompt: 'Edit this draft to add the weekly scientific challenge prompt.',
              hint: '',
              answer: 'Edit draft to add verified answer.',
              explanation: '',
              learningObjective: '',
            }
          : {},
      sourceIds: [],
      verificationStatus: 'unverified',
      verificationNotes: 'Manual draft section.',
      aiGenerated: false,
      updatedAt: nowIso,
    }));

    const newEdition: WeeklyEdition = {
      id: editionId,
      issueNumber,
      editionWeekKey: weekKey,
      editionWeekLabel:
        typeof clean.editionWeekLabel === 'string' && clean.editionWeekLabel.trim()
          ? clean.editionWeekLabel.trim().slice(0, 80)
          : `${weekKey} Editorial Issue`,
      title,
      subtitle,
      editorialIntro,
      coverImageUrl: sanitizeEditionUrlOrFallback(clean.coverImageUrl, '/images/weekly-cover-editorial.jpg'),
      coverImageCaption: 'BioScience Weekly Cover Illustration',
      topicTags: Array.isArray(clean.topicTags) ? clean.topicTags.slice(0, 6).map(String) : ['Biotechnology'],
      researchCategory:
        typeof clean.researchCategory === 'string' && clean.researchCategory.trim()
          ? clean.researchCategory.trim().slice(0, 80)
          : 'Molecular & Structural Biology',
      readingTimeMinutes: 10,
      status: 'editorial_review',
      aiCuratedLabel: 'Editorial Draft',
      aiDisclosureText: AI_DISCLOSURE_STATEMENT,
      verificationSummary: {
        passesCompleted: [],
        totalSourcesChecked: 0,
        accessibleSourcesCount: 0,
        warningCount: 0,
        warnings: [],
      },
      sections,
      sources: [],
      verificationLogs: [],
      createdBy: req.adminUser!.email,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.getData().weeklyEditions.unshift(newEdition);
    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_DRAFT_CREATED', 'WEEKLY_EDITION', {
      editionId: newEdition.id,
      issueNumber,
    });
    db.save();

    res.status(201).json({ success: true, edition: newEdition });
  }
);

weeklyEditionAdminRouter.put(
  '/editions/:id',
  requireRoles(['superadmin', 'editor', 'reviewer']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }

    const clean = stripDangerousKeys(req.body || {});
    if (typeof clean.title === 'string' && clean.title.trim()) {
      edition.title = clean.title.trim().slice(0, 200);
    }
    if (typeof clean.subtitle === 'string') {
      edition.subtitle = clean.subtitle.trim().slice(0, 320);
    }
    if (typeof clean.editorialIntro === 'string') {
      edition.editorialIntro = clean.editorialIntro.trim().slice(0, 1500);
    }
    if (typeof clean.researchCategory === 'string' && clean.researchCategory.trim()) {
      edition.researchCategory = clean.researchCategory.trim().slice(0, 100);
    }
    if (typeof clean.coverImageUrl === 'string') {
      edition.coverImageUrl = sanitizeEditionUrlOrFallback(clean.coverImageUrl, edition.coverImageUrl);
    }
    if (typeof clean.coverImageCaption === 'string') {
      edition.coverImageCaption = clean.coverImageCaption.trim().slice(0, 200);
    }
    if (typeof clean.readingTimeMinutes === 'number' && Number.isFinite(clean.readingTimeMinutes)) {
      edition.readingTimeMinutes = Math.max(3, Math.min(45, Math.round(clean.readingTimeMinutes)));
    }
    if (Array.isArray(clean.topicTags)) {
      edition.topicTags = clean.topicTags
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 8);
    }

    // Update Sources safely (validate URL syntax strictly)
    if (Array.isArray(clean.sources)) {
      const sanitizedSources: WeeklyEditionSource[] = [];
      for (const s of clean.sources) {
        if (!s || typeof s !== 'object') continue;
        const safeUrl = sanitizeSafeHttpUrl(s.url);
        if (!safeUrl || !isSafePublicHttpUrlSyntax(safeUrl)) continue;
        sanitizedSources.push({
          id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `src-${sanitizedSources.length + 1}`,
          sectionKey: VALID_SECTION_KEYS.includes(s.sectionKey) ? s.sectionKey : 'general',
          title: String(s.title || 'Verified Source').trim().slice(0, 220),
          url: safeUrl,
          domain: new URL(safeUrl).hostname.replace(/^www\./, ''),
          sourceType: s.sourceType || 'institutional_report',
          publisherOrJournal: String(s.publisherOrJournal || 'External Source').trim().slice(0, 140),
          publicationDate: typeof s.publicationDate === 'string' ? s.publicationDate.trim().slice(0, 30) : undefined,
          doi: typeof s.doi === 'string' ? s.doi.trim().slice(0, 120) : undefined,
          accessibilityStatus: s.accessibilityStatus || 'unverified',
          checkedAt: s.checkedAt || new Date().toISOString(),
          isPreprint: Boolean(s.isPreprint),
          isPressRelease: Boolean(s.isPressRelease),
          excerptSummary: typeof s.excerptSummary === 'string' ? s.excerptSummary.slice(0, 800) : '',
        });
      }
      edition.sources = sanitizedSources;
    }

    // Update Sections
    if (Array.isArray(clean.sections)) {
      for (const incoming of clean.sections) {
        if (!incoming || typeof incoming !== 'object') continue;
        const target = edition.sections.find((sec) => sec.sectionKey === incoming.sectionKey);
        if (!target) continue;
        if (typeof incoming.title === 'string' && incoming.title.trim()) {
          target.title = incoming.title.trim().slice(0, 220);
        }
        if (typeof incoming.subtitle === 'string') {
          target.subtitle = incoming.subtitle.trim().slice(0, 300);
        }
        if (typeof incoming.summary === 'string') {
          target.summary = incoming.summary.trim().slice(0, 1000);
        }
        if (typeof incoming.bodyMarkdown === 'string') {
          target.bodyMarkdown = incoming.bodyMarkdown.slice(0, 15000);
        }
        if (incoming.metadata && typeof incoming.metadata === 'object' && !Array.isArray(incoming.metadata)) {
          target.metadata = stripDangerousKeys(incoming.metadata);
        }
        if (Array.isArray(incoming.sourceIds)) {
          target.sourceIds = incoming.sourceIds.filter((id: any) => typeof id === 'string').slice(0, 12);
        }
        target.updatedAt = new Date().toISOString();
      }
    }

    edition.updatedAt = new Date().toISOString();
    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_EDITED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      issueNumber: edition.issueNumber,
    });
    db.save();

    res.json({ success: true, edition });
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/regenerate-section',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const sectionKey = req.body?.sectionKey as WeeklyEditionSectionKey;
    if (!VALID_SECTION_KEYS.includes(sectionKey)) {
      return res.status(400).json({ error: 'Valid sectionKey is required.' });
    }

    try {
      const updated = await weeklyEditionEngine.regenerateSection(
        req.params.id,
        sectionKey,
        req.adminUser!.email
      );
      res.json({ success: true, section: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Section regeneration failed.' });
    }
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/regenerate',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const existing = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Edition not found.' });
    }
    if (existing.status === 'published' || existing.status === 'archived') {
      return res.status(409).json({
        error: 'Cannot overwrite a published or archived edition. Unpublish first or generate a new draft.',
      });
    }

    try {
      const result = await weeklyEditionEngine.generateWeeklyEdition({
        weekKey: existing.editionWeekKey,
        triggerType: 'manual_admin',
        actorEmail: req.adminUser!.email,
        allowDuplicateWeek: true,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Regeneration failed.' });
    }
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/verify',
  requireRoles(['superadmin', 'editor', 'reviewer']),
  async (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }

    // Re-inspect candidate URL accessibility live
    const refreshedSources: WeeklyEditionSource[] = await Promise.all(
      edition.sources.map(async (src) => {
        const inspected = await weeklyEditionEngine.inspectCandidateUrl(
          { title: src.title, url: src.url, snippet: src.excerptSummary || '' },
          'paper'
        );
        return {
          ...src,
          accessibilityStatus: inspected.accessibilityStatus,
          httpStatus: inspected.httpStatus,
          checkedAt: new Date().toISOString(),
          doi: src.doi || inspected.doi,
        };
      })
    );
    edition.sources = refreshedSources;

    const verif = await weeklyEditionEngine.runMultiPassVerification(edition, edition.sources);
    edition.verificationLogs = [...verif.logs, ...(edition.verificationLogs || [])].slice(0, 20);
    edition.verificationSummary = {
      passesCompleted: verif.logs.map((l) => l.passName),
      totalSourcesChecked: edition.sources.length,
      accessibleSourcesCount: edition.sources.filter((s) => s.accessibilityStatus === 'accessible').length,
      warningCount: verif.warnings.length,
      warnings: verif.warnings,
      verifiedAt: new Date().toISOString(),
    };

    if (edition.status !== 'published' && edition.status !== 'archived') {
      edition.status = verif.overallStatus === 'failed' ? 'failed' : 'ready_for_publish';
    }
    edition.updatedAt = new Date().toISOString();

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_VERIFIED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      overallStatus: verif.overallStatus,
      warningCount: verif.warnings.length,
    });
    db.save();

    res.json({ success: true, overallStatus: verif.overallStatus, edition });
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/publish',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }
    if (!edition.sections || edition.sections.length === 0) {
      return res.status(400).json({ error: 'Edition must have at least 1 editorial section before publishing.' });
    }

    edition.status = 'published';
    edition.publishedAt = edition.publishedAt || new Date().toISOString();
    edition.updatedAt = new Date().toISOString();

    weeklyEditionEngine.addNotification({
      type: 'published',
      editionWeekKey: edition.editionWeekKey,
      issueNumber: edition.issueNumber,
      editionId: edition.id,
      headline: `Issue #${edition.issueNumber} Now Live`,
      message: `${edition.title} is now live for ${edition.editionWeekLabel}.`,
    });

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_PUBLISHED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      issueNumber: edition.issueNumber,
    });
    db.save();

    res.json({ success: true, edition });
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/unpublish',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }

    edition.status = 'ready_for_publish';
    edition.updatedAt = new Date().toISOString();
    store.weeklyEditionNotifications = (store.weeklyEditionNotifications || []).filter(
      (n) => !(n.editionId === edition.id && n.type === 'published')
    );

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_UNPUBLISHED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      issueNumber: edition.issueNumber,
    });
    db.save();

    res.json({ success: true, edition });
  }
);

weeklyEditionAdminRouter.post(
  '/editions/:id/archive',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }

    edition.status = 'archived';
    edition.publishedAt = edition.publishedAt || new Date().toISOString();
    edition.updatedAt = new Date().toISOString();

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_ARCHIVED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      issueNumber: edition.issueNumber,
    });
    db.save();

    res.json({ success: true, edition });
  }
);

weeklyEditionAdminRouter.delete(
  '/editions/:id',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const edition = store.weeklyEditions.find((e) => e.id === req.params.id);
    if (!edition) {
      return res.status(404).json({ error: 'Weekly edition not found.' });
    }

    const isLiveOrArchived = edition.status === 'published' || edition.status === 'archived';
    if (isLiveOrArchived) {
      if (req.adminUser!.role !== 'superadmin') {
        return res.status(403).json({
          error: 'Only a superadmin may delete a published or archived weekly edition.',
        });
      }
      if (req.body?.confirmDeletePublished !== true) {
        return res.status(400).json({
          error: 'Deleting a published or archived edition requires explicit { confirmDeletePublished: true } confirmation.',
        });
      }
    }

    store.weeklyEditions = store.weeklyEditions.filter((e) => e.id !== edition.id);
    store.weeklyEditionBookmarks = (store.weeklyEditionBookmarks || []).filter((b) => b.editionId !== edition.id);
    store.weeklyEditionNotifications = (store.weeklyEditionNotifications || []).filter(
      (n) => n.editionId !== edition.id
    );

    db.addAuditLog(req.adminUser!.email, req.adminUser!.role, 'WEEKLY_EDITION_DELETED', 'WEEKLY_EDITION', {
      editionId: edition.id,
      issueNumber: edition.issueNumber,
      wasLiveOrArchived: isLiveOrArchived,
    });
    db.save();

    res.json({ success: true, deletedId: edition.id });
  }
);

weeklyEditionAdminRouter.post(
  '/jobs/:jobId/retry',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    const job = store.weeklyEditionJobs.find((j) => j.id === req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Automation job not found.' });
    }

    try {
      const result = await weeklyEditionEngine.generateWeeklyEdition({
        weekKey: job.editionWeekKey,
        triggerType: 'manual_retry',
        actorEmail: req.adminUser!.email,
        allowDuplicateWeek: req.body?.allowDuplicateWeek === true,
        retryCount: (job.retryCount || 0) + 1,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Retry execution failed.' });
    }
  }
);
