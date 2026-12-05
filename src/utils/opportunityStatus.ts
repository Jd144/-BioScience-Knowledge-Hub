export type ResolvedOpportunityStatus = 'OPEN' | 'UPCOMING' | 'EXPIRED' | 'UNVERIFIED';

const NON_EXPIRING_KEYWORDS = [
  'rolling',
  'not notified',
  'tentative',
  'awaited',
  'unverified',
  'discontinued',
  'varies',
  'year-round',
  'continuous',
  'open throughout',
];

/**
 * Determines whether a deadline string represents a calendar date strictly in the past.
 * Dates formatted as YYYY-MM-DD remain valid through 23:59:59.999 UTC on that day.
 */
export function isDeadlineExpired(deadlineStr?: string | null, now: Date = new Date()): boolean {
  if (!deadlineStr) return false;
  const trimmed = deadlineStr.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (NON_EXPIRING_KEYWORDS.some((kw) => lower.includes(kw))) {
    return false;
  }

  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoMatch) {
    const endOfDay = new Date(`${isoMatch[1]}T23:59:59.999Z`);
    return !Number.isNaN(endOfDay.getTime()) && endOfDay.getTime() < now.getTime();
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const endOfDay = new Date(parsed);
    endOfDay.setUTCHours(23, 59, 59, 999);
    return endOfDay.getTime() < now.getTime();
  }

  return false;
}

/**
 * Returns true ONLY when the listing carries an authentic official verification flag.
 * Corporate rolling listings or unconfirmed notices always return false.
 */
export function isOpportunityVerified(item: {
  verificationStatus?: string | null;
  isVerified?: boolean | null;
}): boolean {
  const status = String(item.verificationStatus || '').trim().toUpperCase();
  if (status === 'UNVERIFIED' || status === 'UNDER_REVIEW') {
    return false;
  }
  if (status === 'VERIFIED_OFFICIAL' || status === 'VERIFIED') {
    return true;
  }
  return item.isVerified === true;
}

/**
 * Resolves the authoritative live status of a job, internship, scholarship, admission, or grant.
 * Past calendar deadlines automatically transition to 'EXPIRED'.
 */
export function resolveOpportunityStatus(
  item: {
    applicationDeadline?: string | null;
    deadline?: string | null;
    applicationStatus?: string | null;
    status?: string | null;
    archivedStatus?: boolean | null;
    verificationStatus?: string | null;
    isVerified?: boolean | null;
  },
  now: Date = new Date()
): ResolvedOpportunityStatus {
  const rawDeadline = item.applicationDeadline || item.deadline || '';
  if (isDeadlineExpired(rawDeadline, now)) {
    return 'EXPIRED';
  }

  const rawStatus = String(item.applicationStatus || item.status || '').trim().toUpperCase();
  if (rawStatus === 'EXPIRED' || rawStatus === 'CLOSED' || item.archivedStatus === true) {
    return 'EXPIRED';
  }

  if (rawStatus === 'UNVERIFIED') {
    return 'UNVERIFIED';
  }

  if (rawStatus === 'UPCOMING') {
    return 'UPCOMING';
  }

  if (rawStatus === 'OPEN') {
    return 'OPEN';
  }

  return isOpportunityVerified(item) ? 'OPEN' : 'UNVERIFIED';
}

/**
 * Formats singular vs plural noun counts cleanly (e.g., "1 Program", "2 Programs").
 */
export function formatPlural(count: number, singular: string, plural?: string): string {
  const resolvedPlural = plural || `${singular}s`;
  return `${count} ${count === 1 ? singular : resolvedPlural}`;
}

/**
 * Deduplicates internship listings by canonical program identity so database seed rows
 * (e.g. opp-02) and curated catalog entries (e.g. intern-iasc-srfp) never produce duplicate cards.
 */
export function dedupeInternships<
  T extends { id?: string; slug?: string; title?: string; institution?: string; organization?: string }
>(items: T[]): T[] {
  const canonicalKeyFor = (item: T): string => {
    const titleLower = String(item.title || '').toLowerCase();
    const slugLower = String(item.slug || '').toLowerCase();
    if (
      titleLower.includes('srfp') ||
      titleLower.includes('summer research fellowship programme') ||
      slugLower.includes('srfp') ||
      slugLower.includes('summer-research-fellowship')
    ) {
      return 'canonical:iasc-srfp';
    }
    return `id:${item.id || slugLower || titleLower}`;
  };

  const scoreRichness = (item: T): number => {
    let score = 0;
    if (String(item.id || '').startsWith('intern-')) score += 10;
    if (String(item.title || '').includes('2027')) score += 5;
    if (String(item.institution || '').length > 20) score += 2;
    return score;
  };

  const byKey = new Map<string, T>();
  for (const item of items) {
    const key = canonicalKeyFor(item);
    const existing = byKey.get(key);
    if (!existing || scoreRichness(item) > scoreRichness(existing)) {
      byKey.set(key, item);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Extracts a concise degree/qualification badge (e.g. "M.Sc. / B.Tech") for opportunity cards.
 */
export function extractEligibilityTag(qualification?: string | null, eligibility?: string | null): string {
  const text = `${qualification || ''} ${eligibility || ''}`.toLowerCase();
  const degrees: string[] = [];
  if (text.includes('ph.d') || text.includes('phd')) degrees.push('Ph.D.');
  if (text.includes('m.tech')) degrees.push('M.Tech');
  if (text.includes('m.sc')) degrees.push('M.Sc.');
  if (text.includes('b.tech') || text.includes('b.e.')) degrees.push('B.Tech');
  if (text.includes('b.sc')) degrees.push('B.Sc.');

  if (degrees.length > 0) {
    const base = degrees.slice(0, 3).join(' / ');
    if (text.includes('net') || text.includes('gate') || text.includes('gat-b') || text.includes('dbt-bet')) {
      return degrees.length <= 2 ? `${base} + NET/GATE` : base;
    }
    return base;
  }
  return (qualification || 'Life Sciences Graduate').split(',')[0].slice(0, 36);
}

/**
 * Shortens long salary/stipend descriptions into a clean mini-tag string.
 */
export function formatCompensationTag(raw?: string | null): string {
  if (!raw) return 'As per norms';
  const cleaned = raw.replace(/\s*\([^)]*\)/g, '').trim();
  if (cleaned.toLowerCase().includes('industry standard')) {
    return 'Industry Standard Package';
  }
  if (cleaned.length <= 36) return cleaned;
  return `${cleaned.slice(0, 34).trim()}…`;
}

/**
 * Builds a concise 1-line "How to Apply" summary placed directly above external links.
 */
export function getHowToApplySummary(
  opts: {
    resolvedStatus: ResolvedOpportunityStatus;
    isVerifiedOfficial: boolean;
    deadline?: string | null;
    kind?: 'job' | 'internship' | 'scholarship' | 'grant';
  },
  language: 'en' | 'hinglish' = 'en'
): string {
  const { resolvedStatus, isVerifiedOfficial, deadline, kind = 'job' } = opts;
  const isRolling = String(deadline || '').toLowerCase().includes('rolling');

  if (resolvedStatus === 'EXPIRED') {
    return language === 'hinglish'
      ? 'Ye application cycle close ho chuka hai — agle cycle ki taiyari ke liye eligibility aur circular reference dekhein.'
      : 'Application cycle concluded — review eligibility criteria and archive portal for next-cycle preparation.';
  }

  if (!isVerifiedOfficial || isRolling) {
    return language === 'hinglish'
      ? 'Employer ke official careers portal par jaakar relevant role filter karein aur apna CV/documents online submit karein.'
      : 'Open the official careers portal, filter for the active role code, and submit your CV and academic transcripts online.';
  }

  if (kind === 'internship') {
    return language === 'hinglish'
      ? 'Official portal par online form bharein, marksheets aur research statement/recommendation letter upload karein.'
      : 'Register on the official fellowship portal, upload academic marksheets and research write-up, and submit before the deadline.';
  }

  if (kind === 'scholarship' || kind === 'grant') {
    return language === 'hinglish'
      ? 'Official agency portal par guidelines padhein aur required scorecards/proposals deadline se pehle upload karein.'
      : 'Download the official circular, verify qualification documents or proposal templates, and submit online before the closing date.';
  }

  return language === 'hinglish'
    ? 'Official recruitment portal par jaakar application form bharein aur NET/GATE scorecard ke saath deadline se pehle submit karein.'
    : 'Visit the official recruitment portal, attach degree and NET/GATE certificates, and submit online before the closing date.';
}
