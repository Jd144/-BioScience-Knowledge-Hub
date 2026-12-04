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
