import { db, WebsitePopup } from '../db.js';
import { aiEngine } from './aiEngine.js';
import { BIOTECH_JOBS } from '../../src/data/jobsData.ts';
import { INTERNSHIP_OPPORTUNITIES } from '../../src/data/internshipsData.ts';
import { SCHOLARSHIPS_ADMISSIONS } from '../../src/data/scholarshipsAdmissionsData.ts';
import {
  RESEARCH_PROPOSAL_SCHEMES,
  SCIENTIFIC_EVENTS_WORKSHOPS,
} from '../../src/data/researchCommunityData.ts';
import { COMPETITIVE_EXAMINATIONS } from '../../src/data/examsData.ts';

export type DeadlineFieldCategory =
  | 'Exams'
  | 'Jobs'
  | 'Internships'
  | 'Admissions'
  | 'Scholarships'
  | 'Conferences, Workshops & Awards'
  | 'Research & Grants';

export interface ScannedDeadlineItem {
  sourceEntityKey: string;
  sourceKind: 'opportunity' | 'examination' | 'event' | 'research_scheme' | 'scholarship_admission';
  fieldCategory: DeadlineFieldCategory;
  targetRoutes: string[];
  title: string;
  organization: string;
  deadlineDate: string; // YYYY-MM-DD
  triggerDate: string; // YYYY-MM-DD (T - 1 day)
  daysRemaining: number;
  isLiveToday: boolean; // true when todayIST === triggerDate
  officialUrl: string;
  sectionUrl: string;
  ctaLabel: string;
  badgeColor: string;
}

export interface DeadlineSyncResult {
  todayIST: string;
  tomorrowIST: string;
  scannedCount: number;
  upcomingWithinWindow: ScannedDeadlineItem[];
  liveTodayAlerts: ScannedDeadlineItem[];
  createdOrUpdatedPopups: number;
  prunedExpiredPopups: number;
  aiEnhancedCount: number;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidIsoParts(year: number, month: number, day: number): boolean {
  if (year < 2020 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Robust date parser supporting ISO (YYYY-MM-DD), Indian D/M/YY & DD/MM/YYYY (e.g. 5/11/26),
 * and natural month names (e.g. "5 November 2026" or "Nov 5, 2026").
 */
export function parseDeadlineToIso(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  if (
    lower === 'rolling' ||
    lower.includes('tentative') ||
    lower.includes('awaited') ||
    lower.includes('not notified') ||
    lower.includes('not yet announced')
  ) {
    return null;
  }

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (isValidIsoParts(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // 2. DD/MM/YYYY or D/M/YY or DD-MM-YYYY (Indian date convention: 5/11/26 -> 2026-11-05)
  const dmyMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1], 10);
    const m = parseInt(dmyMatch[2], 10);
    let y = parseInt(dmyMatch[3], 10);
    if (y < 100) y += 2000;
    if (isValidIsoParts(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // 3. "5 November 2026" or "05 Nov, 2026"
  const dMonthY = text.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[,\s]+(20\d{2})\b/i
  );
  if (dMonthY) {
    const d = parseInt(dMonthY[1], 10);
    const m = MONTH_MAP[dMonthY[2].toLowerCase()];
    const y = parseInt(dMonthY[3], 10);
    if (m && isValidIsoParts(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // 4. "November 5, 2026" or "Nov 05 2026"
  const monthDY = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?[,\s]+(20\d{2})\b/i
  );
  if (monthDY) {
    const m = MONTH_MAP[monthDY[1].toLowerCase()];
    const d = parseInt(monthDY[2], 10);
    const y = parseInt(monthDY[3], 10);
    if (m && isValidIsoParts(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  return null;
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffDaysIso(targetIso: string, baseIso: string): number {
  const [ty, tm, td] = targetIso.split('-').map((n) => parseInt(n, 10));
  const [by, bm, bd] = baseIso.split('-').map((n) => parseInt(n, 10));
  const tMs = Date.UTC(ty, tm - 1, td);
  const bMs = Date.UTC(by, bm - 1, bd);
  return Math.round((tMs - bMs) / (24 * 60 * 60 * 1000));
}

export function formatReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

function isSafeLink(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function resolveFieldMapping(oppType: string): {
  fieldCategory: DeadlineFieldCategory;
  targetRoutes: string[];
  sectionUrl: string;
  ctaLabel: string;
  badgeColor: string;
} {
  switch (oppType) {
    case 'job':
      return {
        fieldCategory: 'Jobs',
        targetRoutes: ['/jobs'],
        sectionUrl: '/jobs',
        ctaLabel: 'Apply / View Job',
        badgeColor: '#0284c7',
      };
    case 'internship':
      return {
        fieldCategory: 'Internships',
        targetRoutes: ['/internships'],
        sectionUrl: '/internships',
        ctaLabel: 'View Internship Portal',
        badgeColor: '#0d9488',
      };
    case 'admission':
      return {
        fieldCategory: 'Admissions',
        targetRoutes: ['/admissions'],
        sectionUrl: '/admissions',
        ctaLabel: 'View Admission Circular',
        badgeColor: '#7c3aed',
      };
    case 'scholarship':
    case 'fellowship':
      return {
        fieldCategory: 'Scholarships',
        targetRoutes: ['/scholarships'],
        sectionUrl: '/scholarships',
        ctaLabel: 'View Fellowship Notice',
        badgeColor: '#d97706',
      };
    case 'conference':
    case 'workshop':
    case 'award':
    case 'event':
      return {
        fieldCategory: 'Conferences, Workshops & Awards',
        targetRoutes: ['/events', '/workshops'],
        sectionUrl: oppType === 'workshop' ? '/workshops' : '/events',
        ctaLabel: 'Register / Official Portal',
        badgeColor: '#db2777',
      };
    case 'research':
      return {
        fieldCategory: 'Research & Grants',
        targetRoutes: ['/research-opportunities', '/research-proposals'],
        sectionUrl: '/research-proposals',
        ctaLabel: 'View Grant Guidelines',
        badgeColor: '#2563eb',
      };
    default:
      return {
        fieldCategory: 'Jobs',
        targetRoutes: ['/jobs'],
        sectionUrl: '/jobs',
        ctaLabel: 'Open Notification',
        badgeColor: '#0284c7',
      };
  }
}

function extractExamDeadline(importantDatesText: string, explicitDeadline?: string): string | null {
  if (explicitDeadline) {
    const parsed = parseDeadlineToIso(explicitDeadline);
    if (parsed) return parsed;
  }
  if (!importantDatesText) return null;
  const lower = importantDatesText.toLowerCase();
  if (lower.includes('concluded') || lower.includes('completed') || lower.includes('awaited')) {
    // Only extract if explicit active deadline clause is present after update
    const deadlineClause = importantDatesText.match(/(?:deadline|last date|registration ends|closes on)[:\s-]+([^\.;\n]+)/i);
    if (deadlineClause) {
      return parseDeadlineToIso(deadlineClause[1]);
    }
    return null;
  }
  return parseDeadlineToIso(importantDatesText);
}

export class DeadlineMonitorEngine {
  /**
   * Gather all live and catalog items across Exams, Jobs, Internships, Admissions,
   * Scholarships, Conferences, Hands-on Workshops, Awards, and Research Grants.
   */
  public scanAllDeadlines(windowDays: number = 30): {
    todayIST: string;
    tomorrowIST: string;
    allUpcoming: ScannedDeadlineItem[];
    withinWindow: ScannedDeadlineItem[];
    liveToday: ScannedDeadlineItem[];
  } {
    const store = db.getData();
    const todayIST = getTodayIST();
    const tomorrowIST = addDaysIso(todayIST, 1);

    const seenKeys = new Set<string>();
    const collected: ScannedDeadlineItem[] = [];

    const pushItem = (item: Omit<ScannedDeadlineItem, 'triggerDate' | 'daysRemaining' | 'isLiveToday'>) => {
      if (seenKeys.has(item.sourceEntityKey)) return;
      const daysRemaining = diffDaysIso(item.deadlineDate, todayIST);
      if (daysRemaining < 1) return; // Past or already on deadline day after T-1
      const triggerDate = addDaysIso(item.deadlineDate, -1);
      seenKeys.add(item.sourceEntityKey);
      collected.push({
        ...item,
        triggerDate,
        daysRemaining,
        isLiveToday: triggerDate === todayIST,
      });
    };

    // 1. Live Database Opportunities (Jobs, Internships, Scholarships, Admissions, Conferences, Workshops, Awards, Research)
    for (const opp of store.opportunities || []) {
      if (opp.publicationStatus !== 'published') continue;
      const iso = parseDeadlineToIso(opp.deadline);
      if (!iso) continue;
      const map = resolveFieldMapping(opp.type);
      const safeOfficial = isSafeLink(opp.applicationUrl || opp.officialNotificationUrl)
        ? (opp.applicationUrl || opp.officialNotificationUrl)
        : map.sectionUrl;

      pushItem({
        sourceEntityKey: `opp:${opp.id}`,
        sourceKind: 'opportunity',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: opp.title,
        organization: opp.organization,
        deadlineDate: iso,
        officialUrl: safeOfficial,
        sectionUrl: map.sectionUrl,
        ctaLabel: map.ctaLabel,
        badgeColor: map.badgeColor,
      });
    }

    // 2. Live Examinations Config (6 Competitive Exams)
    for (const exam of store.examinations || []) {
      const iso = extractExamDeadline(exam.importantDatesText, exam.applicationDeadline);
      if (!iso) continue;
      const examRoute = `/exams/${exam.code.toLowerCase()}`;
      const safeOfficial = isSafeLink(exam.officialPortalUrl) ? exam.officialPortalUrl : examRoute;
      pushItem({
        sourceEntityKey: `exam:${exam.code}`,
        sourceKind: 'examination',
        fieldCategory: 'Exams',
        targetRoutes: ['/exams'],
        title: `${exam.code} — ${exam.fullName}`,
        organization: exam.conductingAgency,
        deadlineDate: iso,
        officialUrl: safeOfficial,
        sectionUrl: examRoute,
        ctaLabel: `View ${exam.code} Portal`,
        badgeColor: '#4f46e5',
      });
    }

    // 3. Static Exams Catalog (fallback if any deadline set directly)
    for (const ex of COMPETITIVE_EXAMINATIONS) {
      const key = `exam:${ex.code}`;
      if (seenKeys.has(key)) continue;
      const iso = extractExamDeadline(`${ex.applicationWindow} ${ex.examDate}`);
      if (!iso) continue;
      const examRoute = `/exams/${ex.code.toLowerCase()}`;
      pushItem({
        sourceEntityKey: key,
        sourceKind: 'examination',
        fieldCategory: 'Exams',
        targetRoutes: ['/exams'],
        title: `${ex.code} — ${ex.fullName.en}`,
        organization: ex.conductingBody,
        deadlineDate: iso,
        officialUrl: isSafeLink(ex.officialWebsite) ? ex.officialWebsite : examRoute,
        sectionUrl: examRoute,
        ctaLabel: `View ${ex.code} Portal`,
        badgeColor: '#4f46e5',
      });
    }

    // 4. Static Jobs Catalog
    for (const job of BIOTECH_JOBS) {
      if (job.archivedStatus || job.applicationStatus === 'EXPIRED') continue;
      const iso = parseDeadlineToIso(job.applicationDeadline);
      if (!iso) continue;
      const map = resolveFieldMapping('job');
      pushItem({
        sourceEntityKey: `opp:${job.id}`,
        sourceKind: 'opportunity',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: job.title,
        organization: job.organization,
        deadlineDate: iso,
        officialUrl: isSafeLink(job.officialApplicationUrl || job.officialNotificationUrl)
          ? (job.officialApplicationUrl || job.officialNotificationUrl)
          : '/jobs',
        sectionUrl: `/jobs/${job.slug}`,
        ctaLabel: map.ctaLabel,
        badgeColor: map.badgeColor,
      });
    }

    // 5. Static Internships Catalog
    for (const intern of INTERNSHIP_OPPORTUNITIES) {
      if (intern.archivedStatus || intern.applicationStatus === 'EXPIRED') continue;
      const iso = parseDeadlineToIso(intern.applicationDeadline || intern.deadline);
      if (!iso) continue;
      const map = resolveFieldMapping('internship');
      const internUrl = intern.officialApplicationUrl || intern.officialNotificationUrl || intern.officialLink;
      pushItem({
        sourceEntityKey: `opp:${intern.id}`,
        sourceKind: 'opportunity',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: intern.title,
        organization: intern.institution,
        deadlineDate: iso,
        officialUrl: internUrl && isSafeLink(internUrl) ? internUrl : '/internships',
        sectionUrl: `/internships/${intern.slug}`,
        ctaLabel: map.ctaLabel,
        badgeColor: map.badgeColor,
      });
    }

    // 6. Static Scholarships & Admissions Catalog
    for (const sa of SCHOLARSHIPS_ADMISSIONS) {
      if (sa.archivedStatus || sa.applicationStatus === 'EXPIRED' || sa.applicationStatus === 'CLOSED') continue;
      const iso = parseDeadlineToIso(sa.applicationDeadline || sa.deadline);
      if (!iso) continue;
      const isAdmission = sa.entityType.toLowerCase().includes('admission');
      const map = resolveFieldMapping(isAdmission ? 'admission' : 'scholarship');
      const saUrl = sa.officialApplicationUrl || sa.officialNotificationUrl || sa.officialLink;
      pushItem({
        sourceEntityKey: `sa:${sa.id}`,
        sourceKind: 'scholarship_admission',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: sa.title,
        organization: sa.issuingBody,
        deadlineDate: iso,
        officialUrl: saUrl && isSafeLink(saUrl) ? saUrl : map.sectionUrl,
        sectionUrl: map.sectionUrl,
        ctaLabel: map.ctaLabel,
        badgeColor: map.badgeColor,
      });
    }

    // 7. Static Conferences, Hands-on Workshops & Scientific Awards
    for (const ev of SCIENTIFIC_EVENTS_WORKSHOPS) {
      const iso = parseDeadlineToIso(ev.registrationDeadline);
      if (!iso) continue;
      const isWorkshop = ev.eventType.toLowerCase().includes('workshop');
      const isAward = ev.eventType.toLowerCase().includes('award');
      const oppType = isWorkshop ? 'workshop' : isAward ? 'award' : 'conference';
      const map = resolveFieldMapping(oppType);
      pushItem({
        sourceEntityKey: `event:${ev.id}`,
        sourceKind: 'event',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: ev.title,
        organization: ev.organizer,
        deadlineDate: iso,
        officialUrl: isSafeLink(ev.officialLink) ? ev.officialLink : map.sectionUrl,
        sectionUrl: map.sectionUrl,
        ctaLabel: isAward ? 'View Award Call' : isWorkshop ? 'Workshop Registration' : 'Conference Portal',
        badgeColor: map.badgeColor,
      });
    }

    // 8. Static Research Proposal Grants
    for (const scheme of RESEARCH_PROPOSAL_SCHEMES) {
      if (!scheme.isActive) continue;
      const iso = parseDeadlineToIso(scheme.submissionDeadline);
      if (!iso) continue;
      const map = resolveFieldMapping('research');
      pushItem({
        sourceEntityKey: `research:${scheme.id}`,
        sourceKind: 'research_scheme',
        fieldCategory: map.fieldCategory,
        targetRoutes: map.targetRoutes,
        title: scheme.schemeName,
        organization: scheme.fundingAgency,
        deadlineDate: iso,
        officialUrl: isSafeLink(scheme.officialCallUrl) ? scheme.officialCallUrl : map.sectionUrl,
        sectionUrl: map.sectionUrl,
        ctaLabel: map.ctaLabel,
        badgeColor: map.badgeColor,
      });
    }

    collected.sort((a, b) => a.daysRemaining - b.daysRemaining);
    const withinWindow = collected.filter((i) => i.daysRemaining >= 1 && i.daysRemaining <= windowDays);
    const liveToday = collected.filter((i) => i.isLiveToday);

    return {
      todayIST,
      tomorrowIST,
      allUpcoming: collected,
      withinWindow,
      liveToday,
    };
  }

  /**
   * Generate crisp popup headline & message (uses AI provider when enabled + quick fallback)
   */
  private async generateAlertCopy(
    item: ScannedDeadlineItem,
    useAi: boolean
  ): Promise<{ title: string; message: string; usedAi: boolean }> {
    const formattedDeadline = formatReadableDate(item.deadlineDate);
    const fallbackTitle = `Last Day Tomorrow (${formattedDeadline}) — ${item.fieldCategory} Deadline`;
    const fallbackMessage = `${item.title} (${item.organization}) ka official deadline kal ${formattedDeadline} ko close ho raha hai. Last-minute server issues se bachne ke liye aaj hi apna submission complete karein.`;

    if (!useAi) {
      return { title: fallbackTitle, message: fallbackMessage, usedAi: false };
    }

    try {
      const response = await aiEngine.executeWithFailover({
        systemPrompt:
          'You write concise, urgent deadline reminder popups for BioScience Hub students. Return strict JSON: {"title": string (<=75 chars), "message": string (<=220 chars)}. Mention exact deadline date clearly in clean English/Hinglish without emojis spam or unverified claims.',
        userPrompt: `Category: ${item.fieldCategory}\nTitle: ${item.title}\nOrganization: ${item.organization}\nDeadline Date: ${formattedDeadline} (Tomorrow is last date)\nWrite a clear 1-day-before deadline reminder.`,
        responseMimeType: 'application/json',
        temperature: 0.2,
        maxTokens: 256,
      });

      const cleaned = response.text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.title && parsed?.message) {
        return {
          title: String(parsed.title).trim().slice(0, 120),
          message: String(parsed.message).trim().slice(0, 360),
          usedAi: true,
        };
      }
    } catch {
      // Deterministic zero-fail fallback so deadline reminders never miss even if AI quota is exhausted
    }

    return { title: fallbackTitle, message: fallbackMessage, usedAi: false };
  }

  /**
   * Sync field-scoped T-1 Day deadline popups into store.popups
   * - Schedules popups for items within the next `windowDays` (default 30 days)
   * - Active window on each popup is strictly T-1 day (00:00:00+05:30 to 23:59:59+05:30)
   * - Enforces excludeHome: true and field-specific targetRoutes
   * - Prunes already-expired AI deadline alerts & respects admin deletions
   */
  public async syncDeadlinePopups(options?: {
    windowDays?: number;
    useAiCopy?: boolean;
    actorEmail?: string;
  }): Promise<DeadlineSyncResult> {
    const windowDays = options?.windowDays ?? 30;
    const useAiCopy = options?.useAiCopy ?? true;
    const actorEmail = options?.actorEmail || 'ai_deadline_monitor';

    const scan = this.scanAllDeadlines(windowDays);
    const store = db.getData();
    store.popups = store.popups || [];
    store.dismissedDeadlinePopupKeys = store.dismissedDeadlinePopupKeys || [];
    const dismissedSet = new Set(store.dismissedDeadlinePopupKeys);

    const now = new Date();
    const nowIso = now.toISOString();

    // 1. Prune expired AI deadline popups whose trigger day has already ended
    const beforeCount = store.popups.length;
    store.popups = store.popups.filter((p) => {
      if (!p.isAiDeadlineAlert) return true;
      if (!p.expiryDateTime) return true;
      return new Date(p.expiryDateTime) >= now;
    });
    const prunedExpiredPopups = beforeCount - store.popups.length;

    let createdOrUpdatedPopups = 0;
    let aiEnhancedCount = 0;

    // 2. Create or update scheduled T-1 popups for items within window
    for (const item of scan.withinWindow) {
      const dismissalKey = `${item.sourceEntityKey}::${item.deadlineDate}`;
      if (dismissedSet.has(dismissalKey)) {
        continue;
      }

      const existing = store.popups.find(
        (p) => p.isAiDeadlineAlert && p.sourceEntityKey === item.sourceEntityKey
      );

      const startDateTime = `${item.triggerDate}T00:00:00+05:30`;
      const expiryDateTime = `${item.triggerDate}T23:59:59+05:30`;

      if (existing) {
        // Keep admin customizations if deadline didn't change, just ensure routes & window stay accurate
        const deadlineChanged = existing.deadlineDate !== item.deadlineDate;
        existing.targetRoutes = item.targetRoutes;
        existing.excludeHome = true;
        existing.fieldCategory = item.fieldCategory;
        if (deadlineChanged) {
          const copy = await this.generateAlertCopy(item, useAiCopy && item.daysRemaining <= 7);
          if (copy.usedAi) aiEnhancedCount += 1;
          existing.title = copy.title;
          existing.message = copy.message;
          existing.deadlineDate = item.deadlineDate;
          existing.startDateTime = startDateTime;
          existing.expiryDateTime = expiryDateTime;
          existing.updatedAt = nowIso;
          createdOrUpdatedPopups += 1;
        }
        continue;
      }

      // Only call AI LLM for copy on imminent items (<= 7 days away) to stay ultra fast & quota-friendly
      const copy = await this.generateAlertCopy(item, useAiCopy && item.daysRemaining <= 7);
      if (copy.usedAi) aiEnhancedCount += 1;

      const deterministicId = `pop-ai-dl-${item.sourceEntityKey.replace(/[^a-zA-Z0-9_-]/g, '-')}-${item.deadlineDate}`;
      const buttons = [];
      if (isSafeLink(item.officialUrl)) {
        buttons.push({
          id: `btn-${Date.now()}-1`,
          label: item.ctaLabel,
          url: item.officialUrl,
          color: item.badgeColor,
          style: 'solid' as const,
          openInNewTab: item.officialUrl.startsWith('http'),
          enabled: true,
        });
      }

      const newPopup: WebsitePopup = {
        id: deterministicId,
        title: copy.title,
        message: copy.message,
        bgColor: '#0f172a',
        textColor: '#f8fafc',
        position: 'toast_bottom_right',
        size: 'medium',
        borderRadius: 'rounded-2xl',
        startDateTime,
        expiryDateTime,
        displayDuration: 0,
        frequency: 'once_per_session',
        enabled: true,
        showCancelButton: true,
        cancelButtonText: 'Dismiss',
        buttons,
        targetRoutes: item.targetRoutes,
        excludeHome: true,
        fieldCategory: item.fieldCategory,
        deadlineDate: item.deadlineDate,
        sourceEntityKey: item.sourceEntityKey,
        isAiDeadlineAlert: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      store.popups.unshift(newPopup);
      createdOrUpdatedPopups += 1;
    }

    if (createdOrUpdatedPopups > 0 || prunedExpiredPopups > 0) {
      db.addAiActivityLog(
        actorEmail,
        'AI_DEADLINE_POPUPS_SYNCED',
        'DEADLINE_MONITOR',
        ['Opportunities', 'Examinations', 'Scholarships', 'Admissions', 'Events', 'Workshops'],
        createdOrUpdatedPopups,
        'success',
        {
          todayIST: scan.todayIST,
          liveTodayCount: scan.liveToday.length,
          withinWindowCount: scan.withinWindow.length,
          prunedExpiredPopups,
        }
      );
      db.save();
    }

    return {
      todayIST: scan.todayIST,
      tomorrowIST: scan.tomorrowIST,
      scannedCount: scan.allUpcoming.length,
      upcomingWithinWindow: scan.withinWindow,
      liveTodayAlerts: scan.liveToday,
      createdOrUpdatedPopups,
      prunedExpiredPopups,
      aiEnhancedCount,
    };
  }
}

export const deadlineMonitorEngine = new DeadlineMonitorEngine();
