import express, { Request, Response } from 'express';
import { db, OpportunityItem } from './db.js';
import { BoundedSlidingWindowLimiter, stripDangerousKeys } from './security/sanitize.js';

export const publicRouter = express.Router();

const newsletterLimiter = new BoundedSlidingWindowLimiter(8, 10 * 60 * 1000);
const contactLimiter = new BoundedSlidingWindowLimiter(6, 15 * 60 * 1000);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isServerDeadlinePast(deadline: string | undefined, now: Date): boolean {
  if (!deadline) return false;
  const trimmed = deadline.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('rolling') ||
    lower.includes('not notified') ||
    lower.includes('tentative') ||
    lower.includes('awaited') ||
    lower.includes('unverified')
  ) {
    return false;
  }
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (iso) {
    const endOfDay = new Date(`${iso[1]}T23:59:59.999Z`);
    return !Number.isNaN(endOfDay.getTime()) && endOfDay.getTime() < now.getTime();
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  const endOfDay = new Date(parsed);
  endOfDay.setUTCHours(23, 59, 59, 999);
  return endOfDay.getTime() < now.getTime();
}

function normalizePublicSubject(sub: any) {
  const filteredUnits = (sub.units || []).map((unit: any) => ({
    ...unit,
    chapters: (unit.chapters || []).map((ch: any) => ({
      ...ch,
      topics: (ch.topics || []).filter((t: any) => t.isPublished !== false),
    })),
  }));

  const hasCmsUnits = filteredUnits.length > 0;
  const actualTopicsCount = hasCmsUnits
    ? filteredUnits.reduce(
        (uAcc: number, unit: any) =>
          uAcc +
          (unit.chapters || []).reduce(
            (cAcc: number, ch: any) => cAcc + (Array.isArray(ch.topics) ? ch.topics.length : 0),
            0
          ),
        0
      )
    : 12;

  return {
    ...sub,
    units: filteredUnits,
    unitsCount: hasCmsUnits ? filteredUnits.length : 4,
    topicsCount: actualTopicsCount,
  };
}

/**
 * GET /api/public/opportunities
 * Returns verified, published opportunities (jobs, internships, scholarships, research)
 * dynamically merged with live AI research discoveries.
 */
publicRouter.get('/opportunities', (req: Request, res: Response) => {
  const { type } = req.query;
  const store = db.getData();
  const now = new Date();

  let list = (store.opportunities || []).filter((o) => {
    if (o.publicationStatus !== 'published') return false;
    const verificationStatusStr = String(o.verificationStatus || '').trim().toUpperCase();
    const isOfficiallyVerified =
      verificationStatusStr === 'VERIFIED' || verificationStatusStr === 'VERIFIED_OFFICIAL';
    if (!isOfficiallyVerified) return false;
    if (isServerDeadlinePast(o.deadline, now)) return false;
    return true;
  });

  if (type && typeof type === 'string' && type !== 'all') {
    list = list.filter((o) => o.type === type);
  }

  // Format into frontend BiotechJob / Opportunity format
  const mapped = list.map((opp) => {
    const isPast = isServerDeadlinePast(opp.deadline, now);
    const isAiCurated = opp.id.startsWith('opp-ai-');
    const verificationStatusStr = String(opp.verificationStatus || '').trim().toUpperCase();
    const isOfficiallyVerified =
      verificationStatusStr === 'VERIFIED' || verificationStatusStr === 'VERIFIED_OFFICIAL';

    return {
      id: opp.id,
      title: opp.title,
      slug: opp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      organization: opp.organization,
      type: opp.type,
      category: opp.type === 'job' ? 'Government' : opp.type,
      qualification: opp.qualification || opp.eligibility,
      experienceLevel: 'Entry Level / Freshers',
      location: opp.location || 'India',
      eligibility: opp.eligibility,
      salaryOrStipend: opp.stipendOrSalary || 'As per official norms',
      applicationOpeningDate: opp.openingDate,
      applicationDeadline: opp.deadline,
      officialNotificationUrl: opp.officialNotificationUrl,
      officialApplicationUrl: opp.applicationUrl || opp.officialNotificationUrl,
      sourceUrl: opp.sourceUrl || opp.officialNotificationUrl,
      sourceCitation: `${opp.organization} Official Notification Portal`,
      sourcePublicationDate: opp.openingDate,
      lastVerifiedDate: opp.lastVerifiedDate || opp.updatedAt?.substring(0, 10),
      applicationStatus: isPast ? 'EXPIRED' : 'OPEN',
      verificationStatus: isOfficiallyVerified ? 'VERIFIED_OFFICIAL' : 'UNVERIFIED',
      isVerified: isOfficiallyVerified,
      archivedStatus: isPast,
      jobDescription: opp.description,
      isAiResearched: isAiCurated,
      verifiedBy: opp.verifiedBy || 'BioScience Hub Verification Engine',
    };
  });

  res.json({
    total: mapped.length,
    opportunities: mapped,
  });
});

/**
 * GET /api/public/exams
 * Returns official details and live updates for the 6 supported national examinations
 */
publicRouter.get('/exams', (req: Request, res: Response) => {
  const store = db.getData();
  res.json({
    total: store.examinations.length,
    examinations: store.examinations || [],
  });
});

/**
 * GET /api/public/dispatches
 * Returns published Weekly Opportunity Dispatches generated by the AI Engine
 */
publicRouter.get('/dispatches', (req: Request, res: Response) => {
  const store = db.getData();
  const published = (store.aiWeeklyDispatches || []).filter((d) => d.status === 'published');
  res.json({
    total: published.length,
    dispatches: published,
  });
});

/**
 * POST /api/public/newsletter/subscribe
 * Public newsletter subscription
 */
publicRouter.post('/newsletter/subscribe', (req: Request, res: Response) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const rate = newsletterLimiter.check(`newsletter:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many subscription requests. Please try again in ${rate.retryAfterSec}s.`,
    });
  }

  const { email, preferredCategories } = req.body || {};
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }

  const cleanEmail = email.toLowerCase().trim();
  if (cleanEmail.length > 180 || !EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }

  const safeCategories = Array.isArray(preferredCategories)
    ? preferredCategories
        .filter((c): c is string => typeof c === 'string')
        .map((c) => c.trim().slice(0, 50))
        .filter(Boolean)
        .slice(0, 10)
    : undefined;

  const store = db.getData();

  const existing = store.newsletterSubscribers.find((s) => s.email === cleanEmail);
  if (existing) {
    if (existing.status === 'unsubscribed') {
      existing.status = 'active';
      existing.preferredCategories = safeCategories || existing.preferredCategories;
      db.save();
    }
    return res.json({ success: true, message: 'Subscription preferences updated successfully.' });
  }

  const newSub = {
    id: 'sub-' + Date.now(),
    email: cleanEmail,
    subscribedAt: new Date().toISOString(),
    status: 'active' as const,
    preferredCategories: safeCategories && safeCategories.length > 0 ? safeCategories : ['Jobs', 'Exams', 'Internships'],
  };

  store.newsletterSubscribers.push(newSub);
  db.save();

  res.json({
    success: true,
    message: 'Successfully subscribed to BioScience Hub Weekly Dispatch!',
  });
});

/**
 * GET /api/public/subjects
 * Returns all active academic subjects with curriculum overview
 */
publicRouter.get('/subjects', (req: Request, res: Response) => {
  const store = db.getData();
  const active = (store.subjects || [])
    .filter((s) => s.isPublished !== false)
    .map(normalizePublicSubject);
  res.json({
    total: active.length,
    subjects: active,
  });
});

/**
 * GET /api/public/subjects/:slug
 * Returns specific published subject with its published units, chapters, and topics
 */
publicRouter.get('/subjects/:slug', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const store = db.getData();
  const sub = (store.subjects || []).find(
    (s) => s.isPublished !== false && (s.slug === req.params.slug || s.id === req.params.slug)
  );
  if (!sub) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  res.json(normalizePublicSubject(sub));
});

/**
 * GET /api/public/seo
 * Returns live public SEO, branding, social links, and sitewide announcement banner
 */
publicRouter.get('/seo', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const seo = db.getData().seoSettings;
  const social = seo.socialLinks || ({} as any);
  res.json({
    websiteTitle: seo.websiteTitle,
    metaDescription: seo.metaDescription,
    ogTitle: seo.ogTitle,
    ogDescription: seo.ogDescription,
    siteName: seo.siteName || 'BioScience Hub',
    tagline: seo.tagline || 'Indian Biotechnology Knowledge Ecosystem',
    officialEmail: seo.officialEmail || '',
    footerNotice: seo.footerNotice,
    socialLinks: {
      ...social,
      whatsappChannel: social.whatsappChannel || '',
      linkedinPage: social.linkedinPage || social.linkedin || '',
    },
    announcementBanner: seo.announcementBanner || { enabled: false, text: '', linkUrl: '' },
  });
});

/**
 * GET /api/public/ecosystem
 * Returns curated BioScience Mastery integration URLs and active portal flags
 */
publicRouter.get('/ecosystem', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const eco = db.getData().ecosystemSettings;
  const flags = eco.activeFlags || {};
  res.json({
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
  });
});

/**
 * GET /api/public/articles
 * Returns published/approved CMS knowledge articles, optionally filtered by ?subjectSlug= or ?topicSlug=
 */
publicRouter.get('/articles', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const { subjectSlug, topicSlug } = req.query;
  const store = db.getData();

  let list = (store.articles || []).filter((a) => a.status === 'published' || a.status === 'approved');
  if (typeof subjectSlug === 'string' && subjectSlug.trim()) {
    const cleanSub = subjectSlug.trim().toLowerCase();
    list = list.filter((a) => String(a.subjectSlug || '').toLowerCase() === cleanSub);
  }
  if (typeof topicSlug === 'string' && topicSlug.trim()) {
    const cleanTopic = topicSlug.trim().toLowerCase();
    list = list.filter((a) => String(a.topicSlug || '').toLowerCase() === cleanTopic);
  }

  const mapped = list.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    subjectSlug: a.subjectSlug,
    topicSlug: a.topicSlug,
    summary: a.summary,
    content: a.content,
    sourceUrl: a.sourceUrl,
    lastVerifiedDate: a.lastVerifiedDate,
    author: a.author,
    updatedAt: a.updatedAt,
  }));

  res.json({
    total: mapped.length,
    articles: mapped,
  });
});

/**
 * GET /api/public/news
 * Returns published biotech news dispatches sorted newest first
 */
publicRouter.get('/news', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const store = db.getData();
  const list = (store.newsItems || [])
    .filter((n) => (n.status ? n.status === 'published' : n.isPublished !== false) && n.isVerified !== false)
    .map((n) => ({
      ...n,
      sourceName: n.sourceName || n.sourceOutlet || 'BioScience Hub Editorial',
      content: Array.isArray(n.content) ? n.content.join('\n\n') : String(n.content || n.summary || ''),
      status: n.status || 'published',
    }))
    .sort((a, b) => new Date(b.publishedDate || b.updatedAt || 0).getTime() - new Date(a.publishedDate || a.updatedAt || 0).getTime());

  res.json({
    total: list.length,
    news: list,
  });
});

/**
 * GET /api/public/banners/active
 * Dynamically serves active promotional banners for above_footer and dashboard_top placements.
 * Always disables HTTP caching so admin changes take effect immediately without redeployment.
 */
publicRouter.get('/banners/active', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const store = db.getData();
  const banners = store.banners || [];

  const pickActive = (placement: 'above_footer' | 'dashboard_top') => {
    const match =
      banners.find((b) => b.placement === placement && b.enabled && b.isPrimary) ||
      banners.find((b) => b.placement === placement && b.enabled) ||
      null;
    if (!match) return null;

    // Return clean public projection only
    return {
      id: match.id,
      placement: match.placement,
      sizePreset: match.sizePreset,
      customDimensions: match.customDimensions,
      sponsoredLabel: match.sponsoredLabel || 'Sponsored',
      bannerText: match.bannerText || '',
      buttonText: match.buttonText || 'Explore',
      destinationUrl: match.destinationUrl,
      bgColor: match.bgColor || '',
      textColor: match.textColor || '',
      imageUrl: match.imageUrl || '',
    };
  };

  res.json({
    aboveFooter: pickActive('above_footer'),
    dashboardTop: pickActive('dashboard_top'),
  });
});

/**
 * POST /api/public/contact
 * Public inquiry / editorial correction submission persisted to CMS contactSubmissions
 */
publicRouter.post('/contact', (req: Request, res: Response) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const rate = contactLimiter.check(`contact:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many contact submissions. Please wait ${rate.retryAfterSec}s before trying again.`,
    });
  }

  const clean = stripDangerousKeys(req.body || {});
  const name = typeof clean.name === 'string' ? clean.name.trim() : '';
  const email = typeof clean.email === 'string' ? clean.email.trim().toLowerCase() : '';
  const subject = typeof clean.subject === 'string' ? clean.subject.trim() : '';
  const message = typeof clean.message === 'string' ? clean.message.trim() : '';

  if (name.length < 2 || name.length > 120) {
    return res.status(400).json({ error: 'Please provide your full name (2-120 characters).' });
  }
  if (!email || email.length > 180 || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (subject.length < 3 || subject.length > 180) {
    return res.status(400).json({ error: 'Please provide an inquiry subject (3-180 characters).' });
  }
  if (message.length < 10 || message.length > 4000) {
    return res.status(400).json({ error: 'Please enter a descriptive message (10-4000 characters).' });
  }

  const store = db.getData();
  const entry = {
    id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    email,
    subject,
    message,
    submittedAt: new Date().toISOString(),
    status: 'unread' as const,
  };

  store.contactSubmissions.unshift(entry);
  db.save();

  res.json({
    success: true,
    id: entry.id,
    message: 'Your inquiry has been submitted to the BioScience Hub editorial desk.',
  });
});

