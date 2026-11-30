import { db, WeeklyEditionJob, WeeklyEditionSettings } from '../db.js';
import { weeklyEditionEngine } from './weeklyEditionEngine.js';

export interface IstSnapshot {
  year: number;
  month: number;
  day: number;
  weekday: string; // 'Monday', 'Tuesday', ...
  hour: number;
  minute: number;
  hhmm: string; // '06:15'
  isoDate: string; // 'YYYY-MM-DD'
  formattedIst: string;
}

/**
 * Convert any Date cleanly to Asia/Kolkata calendar & clock values via Intl.DateTimeFormat
 * so behavior never drifts across UTC or host OS timezones.
 */
export function getIstSnapshot(now: Date = new Date()): IstSnapshot {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const weekday = map.weekday || 'Monday';
  let hour = Number(map.hour);
  if (hour === 24) hour = 0;
  const minute = Number(map.minute);

  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    weekday,
    hour,
    minute,
    hhmm,
    isoDate,
    formattedIst: `${weekday}, ${isoDate} ${hhmm} IST`,
  };
}

/**
 * Compute ISO-8601 week key ('YYYY-Www') from an IST calendar date.
 */
export function getIsoWeekKeyForIstDate(now: Date = new Date()): string {
  const ist = getIstSnapshot(now);
  const utcDate = new Date(Date.UTC(ist.year, ist.month - 1, ist.day));
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function parseHhmmToMinutes(hhmm: string, fallbackMinutes: number): number {
  const m = /^(\d{2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return fallbackMinutes;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallbackMinutes;
  return h * 60 + min;
}

export function isWithinPublicationWindowIst(
  settings: Pick<WeeklyEditionSettings, 'scheduleDay' | 'windowStartIst' | 'windowEndIst'>,
  now: Date = new Date()
): boolean {
  const ist = getIstSnapshot(now);
  if (ist.weekday !== settings.scheduleDay) return false;

  const currentMins = ist.hour * 60 + ist.minute;
  const startMins = parseHhmmToMinutes(settings.windowStartIst, 360); // 06:00
  const endMins = parseHhmmToMinutes(settings.windowEndIst, 420); // 07:00
  return currentMins >= startMins && currentMins <= endMins;
}

export function hasPassedPublicationWindowIst(
  settings: Pick<WeeklyEditionSettings, 'scheduleDay' | 'windowEndIst'>,
  now: Date = new Date()
): boolean {
  const ist = getIstSnapshot(now);
  if (ist.weekday !== settings.scheduleDay) return false;
  const currentMins = ist.hour * 60 + ist.minute;
  const endMins = parseHhmmToMinutes(settings.windowEndIst, 420);
  return currentMins > endMins;
}

export function computeNextScheduledRunIst(
  settings: Pick<WeeklyEditionSettings, 'scheduleDay' | 'windowStartIst'>,
  now: Date = new Date()
): { nextRunIso: string; nextRunIstLabel: string; targetWeekKey: string } {
  const startMins = parseHhmmToMinutes(settings.windowStartIst, 360);
  const targetHour = Math.floor(startMins / 60);
  const targetMin = startMins % 60;

  // Step forward in IST days until next matching Tuesday >= now
  for (let offsetDays = 0; offsetDays <= 7; offsetDays++) {
    const candidate = new Date(now.getTime() + offsetDays * 86400000);
    const snap = getIstSnapshot(candidate);
    if (snap.weekday !== settings.scheduleDay) continue;

    // Construct exact IST timestamp (+05:30)
    const hh = String(targetHour).padStart(2, '0');
    const mm = String(targetMin).padStart(2, '0');
    const istIso = `${snap.isoDate}T${hh}:${mm}:00+05:30`;
    const runDate = new Date(istIso);
    if (runDate.getTime() >= now.getTime() - 60000) {
      return {
        nextRunIso: runDate.toISOString(),
        nextRunIstLabel: `${snap.weekday}, ${snap.isoDate} · ${hh}:${mm} IST`,
        targetWeekKey: getIsoWeekKeyForIstDate(runDate),
      };
    }
  }

  const fallback = new Date(now.getTime() + 7 * 86400000);
  const snap = getIstSnapshot(fallback);
  return {
    nextRunIso: fallback.toISOString(),
    nextRunIstLabel: `${settings.scheduleDay}, ${snap.isoDate} · ${settings.windowStartIst} IST`,
    targetWeekKey: getIsoWeekKeyForIstDate(fallback),
  };
}

class WeeklyScheduler {
  private timer: NodeJS.Timeout | null = null;
  private inFlightWeekKey: string | null = null;

  constructor() {
    this.startLoop();
  }

  private startLoop(): void {
    const isServerless = Boolean(
      process.env.VERCEL ||
        process.env.AWS_LAMBDA_FUNCTION_NAME ||
        process.env.LAMBDA_TASK_ROOT ||
        process.env.NODE_ENV === 'test'
    );
    if (isServerless) return;

    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.evaluateAndRunScheduledCycle('scheduled_tuesday_ist').catch((err) => {
        console.warn('[WeeklyScheduler] Scheduled tick error:', err?.message);
      });
    }, 60 * 1000);

    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  public getSchedulerStatus(now: Date = new Date()) {
    const store = db.getData();
    const settings = store.weeklyEditionSettings;
    const ist = getIstSnapshot(now);
    const currentWeekKey = getIsoWeekKeyForIstDate(now);
    const nextRun = computeNextScheduledRunIst(settings, now);

    return {
      runningWeekKey: this.inFlightWeekKey,
      isRunning: Boolean(this.inFlightWeekKey),
      currentIstTime: ist.formattedIst,
      currentWeekKey,
      withinTuesdayWindow: isWithinPublicationWindowIst(settings, now),
      nextRunIso: nextRun.nextRunIso,
      nextRunIstLabel: nextRun.nextRunIstLabel,
      targetWeekKey: nextRun.targetWeekKey,
      autoGenerateEnabled: settings.autoGenerateEnabled,
      autoPublishEnabled: settings.autoPublishEnabled,
      adminReviewRequired: settings.adminReviewRequired,
    };
  }

  /**
   * Evaluate whether the Tuesday 06:00–07:00 IST job should execute now.
   * Safe against duplicate runs via both in-memory lock and stored weeklyEditions check.
   */
  public async evaluateAndRunScheduledCycle(
    triggerType: WeeklyEditionJob['triggerType'] = 'scheduled_tuesday_ist',
    forceRunOutsideWindow: boolean = false,
    now: Date = new Date()
  ): Promise<{ executed: boolean; reason: string; editionId?: string; jobId?: string }> {
    const store = db.getData();
    const settings = store.weeklyEditionSettings;

    if (!forceRunOutsideWindow && !settings.autoGenerateEnabled) {
      return { executed: false, reason: 'Autonomous weekly generation is currently disabled in settings.' };
    }

    const weekKey = getIsoWeekKeyForIstDate(now);
    const withinWindow = isWithinPublicationWindowIst(settings, now);

    // Check if week edition is already finalized
    const existingEdition = store.weeklyEditions.find(
      (e) =>
        e.editionWeekKey === weekKey &&
        ['published', 'archived', 'ready_for_publish'].includes(e.status)
    );
    if (existingEdition) {
      return {
        executed: false,
        reason: `Week ${weekKey} already completed (Issue #${existingEdition.issueNumber}, status: ${existingEdition.status}).`,
        editionId: existingEdition.id,
      };
    }

    // If Tuesday publication window has ended without a verified edition, record honest Delayed notice once
    if (!forceRunOutsideWindow && hasPassedPublicationWindowIst(settings, now)) {
      const existingDelayNote = store.weeklyEditionNotifications.find(
        (n) => n.editionWeekKey === weekKey && n.type === 'delayed'
      );
      if (!existingDelayNote) {
        const failedJobsCount = store.weeklyEditionJobs.filter(
          (j) => j.editionWeekKey === weekKey && j.status === 'failed'
        ).length;
        if (failedJobsCount > 0 || settings.autoGenerateEnabled) {
          weeklyEditionEngine.addNotification({
            type: 'delayed',
            editionWeekKey: weekKey,
            headline: `Edition for ${weekKey} Delayed`,
            message:
              'Automated verification did not finish before the 07:00 IST publication window closed. Edition publication is paused pending verification.',
          });
        }
      }
      return {
        executed: false,
        reason: `Tuesday publication window (${settings.windowStartIst}–${settings.windowEndIst} IST) closed for ${weekKey}; will not publish unverified content.`,
      };
    }

    if (!forceRunOutsideWindow && !withinWindow) {
      return {
        executed: false,
        reason: `Current IST time (${getIstSnapshot(now).formattedIst}) is outside scheduled ${settings.scheduleDay} ${settings.windowStartIst}–${settings.windowEndIst} IST window.`,
      };
    }

    if (this.inFlightWeekKey === weekKey) {
      return { executed: false, reason: `Generation for ${weekKey} is already in progress.` };
    }

    // Enforce bounded retry count per weekKey
    const failedAttempts = store.weeklyEditionJobs.filter(
      (j) => j.editionWeekKey === weekKey && j.status === 'failed'
    ).length;
    const maxRetries = Math.max(1, Math.min(5, Number(settings.maxRetries) || 3));
    if (!forceRunOutsideWindow && failedAttempts >= maxRetries) {
      return {
        executed: false,
        reason: `Maximum retry limit (${maxRetries}) reached for ${weekKey}; requires manual admin intervention.`,
      };
    }

    this.inFlightWeekKey = weekKey;
    try {
      const result = await weeklyEditionEngine.generateWeeklyEdition({
        weekKey,
        triggerType,
        actorEmail: triggerType === 'cron_webhook' ? 'cron_scheduler' : 'autonomous_scheduler',
        allowDuplicateWeek: false,
        scheduledForIst: `${getIstSnapshot(now).isoDate} ${settings.windowStartIst} IST`,
        retryCount: failedAttempts,
      });

      return {
        executed: true,
        reason: `Generated Issue #${result.edition.issueNumber} (${result.edition.status}).`,
        editionId: result.edition.id,
        jobId: result.job.id,
      };
    } catch (err: any) {
      if (failedAttempts + 1 >= maxRetries) {
        weeklyEditionEngine.addNotification({
          type: 'delayed',
          editionWeekKey: weekKey,
          headline: `Edition for ${weekKey} Delayed`,
          message: `Verification pipeline failed after ${maxRetries} attempt(s): ${err?.message || 'Provider unavailable'}.`,
        });
      }
      return {
        executed: false,
        reason: err?.message || 'Weekly generation failed.',
      };
    } finally {
      this.inFlightWeekKey = null;
    }
  }
}

export const weeklyScheduler = new WeeklyScheduler();
