import { db, TaskCheckpoint } from '../db.js';
import { aiEngine } from './aiEngine.js';
import { webResearchEngine } from './webResearchEngine.js';
import { verificationEngine } from './verificationEngine.js';
import { examinationMonitorEngine } from './monitorEngine.js';
import { weeklyDispatchEngine } from './weeklyDispatchEngine.js';
import { deadlineMonitorEngine, getTodayIST } from './deadlineMonitorEngine.js';
import { weeklyScheduler, getIsoWeekKeyForIstDate, getIstSnapshot } from './weeklyScheduler.js';

export interface CatchUpSummary {
  skipped?: boolean;
  reason?: string;
  dateIST: string;
  aiProvidersConfigured: number;
  auditResult: any;
  deadlinePopupsSynced: number;
  weeklyDispatchCreated: boolean;
  researchedCount: number;
  examMonitorResults: { examCode: string; proposals: number; error?: string }[];
  weeklyEditionResult: any;
}

export class SchedulerEngine {
  private isRunningTask = false;
  private intervalTimer: NodeJS.Timeout | null = null;
  private startupTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startBackgroundTimer();
  }

  public getStatus(): { isRunning: boolean; checkpoints: TaskCheckpoint[] } {
    return {
      isRunning: this.isRunningTask,
      checkpoints: db.getData().aiTaskCheckpoints || [],
    };
  }

  public updateCheckpoint(
    taskType: string,
    step: string,
    status: 'running' | 'paused' | 'completed' | 'failed',
    error?: string,
    extraState?: Record<string, any>
  ): void {
    const store = db.getData();
    let cp = store.aiTaskCheckpoints.find((c) => c.taskType === taskType);
    if (!cp) {
      cp = {
        id: 'cp-' + taskType,
        taskType,
        lastStep: step,
        savedAt: new Date().toISOString(),
        state: extraState ? { ...extraState } : {},
        status,
        error,
      };
      store.aiTaskCheckpoints.unshift(cp);
    } else {
      cp.lastStep = step;
      cp.savedAt = new Date().toISOString();
      cp.status = status;
      cp.error = error;
      if (extraState) {
        cp.state = { ...(cp.state || {}), ...extraState };
      }
    }
    db.save();
  }

  /**
   * Run full daily research & verification cycle
   */
  public async runDailyCycle(): Promise<{
    newOpportunities: number;
    expiredArchived: number;
    examProposals: number;
    deadlinePopupsSynced: number;
  }> {
    if (this.isRunningTask) {
      throw new Error('Another AI background task is already executing. Please wait.');
    }

    this.isRunningTask = true;
    const todayIST = getTodayIST();
    this.updateCheckpoint('daily_cycle', 'STARTED', 'running');

    try {
      // 1. Research jobs and fellowships
      this.updateCheckpoint('daily_cycle', 'RESEARCHING_JOBS', 'running');
      const jobs = await webResearchEngine.conductResearchCycle({ category: 'job', maxResults: 4 });

      // 2. Research internships
      this.updateCheckpoint('daily_cycle', 'RESEARCHING_INTERNSHIPS', 'running');
      const internships = await webResearchEngine.conductResearchCycle({ category: 'internship', maxResults: 3 });

      // 3. Monitor national competitive exams
      this.updateCheckpoint('daily_cycle', 'MONITORING_EXAMS', 'running');
      let totalExamProposals = 0;
      for (const code of ['GAT-B', 'CSIR-NET', 'GATE-BT', 'IIT-JAM', 'DBT-JRF', 'CUET-PG'] as const) {
        try {
          const props = await examinationMonitorEngine.monitorExam(code);
          totalExamProposals += props.length;
        } catch (e) {
          console.warn(`[SchedulerEngine] Exam monitor (${code}) warning:`, e);
        }
      }

      // 4. Audit links, dates & quarantine expired/unverified items to drafts
      this.updateCheckpoint('daily_cycle', 'AUDITING_EXPIRY', 'running');
      const auditResult = await verificationEngine.auditAndQuarantineSiteContent({
        checkLinks: true,
        actorEmail: 'ai_scheduler_daily',
      });

      // 5. Sync T-1 day field-scoped deadline popups across all portals
      this.updateCheckpoint('daily_cycle', 'SYNCING_DEADLINE_POPUPS', 'running');
      const deadlineSync = await deadlineMonitorEngine.syncDeadlinePopups({
        windowDays: 30,
        useAiCopy: true,
        actorEmail: 'ai_scheduler',
      });

      this.updateCheckpoint('daily_cycle', 'COMPLETED', 'completed', undefined, {
        date: todayIST,
        aiProviderConfigured: aiEngine.getEligibleProviders().length > 0,
      });

      return {
        newOpportunities: jobs.length + internships.length,
        expiredArchived: auditResult.quarantinedOpportunities,
        examProposals: totalExamProposals,
        deadlinePopupsSynced: deadlineSync.createdOrUpdatedPopups,
      };
    } catch (err: any) {
      this.updateCheckpoint('daily_cycle', 'FAILED', 'failed', err.message);
      throw err;
    } finally {
      this.isRunningTask = false;
    }
  }

  /**
   * Run all AI, verification, deadline, weekly dispatch, and weekly edition catch-up tasks today.
   * Ensures today's scheduled work executes immediately while preserving Tuesday 06:00-07:00 IST cron boundaries.
   */
  public async runCatchUpTasksToday(options?: { checkLinks?: boolean; force?: boolean }): Promise<CatchUpSummary> {
    const todayIST = getTodayIST();
    const eligibleProviders = aiEngine.getEligibleProviders();
    const hasAi = eligibleProviders.length > 0;

    if (this.isRunningTask) {
      return {
        skipped: true,
        reason: 'Another AI task is already executing.',
        dateIST: todayIST,
        aiProvidersConfigured: eligibleProviders.length,
        auditResult: null,
        deadlinePopupsSynced: 0,
        weeklyDispatchCreated: false,
        researchedCount: 0,
        examMonitorResults: [],
        weeklyEditionResult: null,
      };
    }

    const store = db.getData();
    const existingCp = store.aiTaskCheckpoints.find((c) => c.taskType === 'today_catchup');
    if (
      !options?.force &&
      existingCp &&
      existingCp.status === 'completed' &&
      existingCp.state?.date === todayIST &&
      !(hasAi && existingCp.state?.aiProviderConfigured === false)
    ) {
      return {
        skipped: true,
        reason: `Catch-up already completed for ${todayIST}.`,
        dateIST: todayIST,
        aiProvidersConfigured: eligibleProviders.length,
        auditResult: null,
        deadlinePopupsSynced: 0,
        weeklyDispatchCreated: false,
        researchedCount: 0,
        examMonitorResults: [],
        weeklyEditionResult: null,
      };
    }

    this.isRunningTask = true;
    this.updateCheckpoint('today_catchup', 'STARTED', 'running');

    try {
      // 1. Audit links, dates, deadlines & move expired/unverified/broken items to Admin Drafts
      this.updateCheckpoint('today_catchup', 'AUDITING_SITE_CONTENT', 'running');
      const auditResult = await verificationEngine.auditAndQuarantineSiteContent({
        checkLinks: Boolean(options?.checkLinks),
        actorEmail: 'ai_scheduler_catchup',
      });

      // 2. Sync deadline popups cleanly
      this.updateCheckpoint('today_catchup', 'SYNCING_DEADLINES', 'running');
      const deadlineSync = await deadlineMonitorEngine.syncDeadlinePopups({
        windowDays: 30,
        useAiCopy: hasAi,
        actorEmail: 'ai_scheduler_catchup',
      });

      // 3. Ensure a Weekly Dispatch draft exists for the current week
      this.updateCheckpoint('today_catchup', 'CHECKING_WEEKLY_DISPATCH', 'running');
      const now = new Date();
      const oneJan = new Date(now.getFullYear(), 0, 1);
      const numberOfDays = Math.floor((now.getTime() - oneJan.getTime()) / (24 * 60 * 60 * 1000));
      const weekNumber = Math.ceil((now.getDay() + 1 + numberOfDays) / 7);
      const year = now.getFullYear();

      let weeklyDispatchCreated = false;
      const existingDispatchForWeek = (store.aiWeeklyDispatches || []).some(
        (d) => d.year === year && d.weekNumber === weekNumber
      );
      if (!existingDispatchForWeek) {
        await weeklyDispatchEngine.generateWeeklyDispatchDraft();
        weeklyDispatchCreated = true;
      }

      // 4. AI-assisted web research & exam verification (when providers are active)
      let researchedCount = 0;
      const examMonitorResults: { examCode: string; proposals: number; error?: string }[] = [];
      let weeklyEditionResult: any = null;

      if (hasAi) {
        this.updateCheckpoint('today_catchup', 'RESEARCHING_OPPORTUNITIES', 'running');
        try {
          const jobs = await webResearchEngine.conductResearchCycle({ category: 'job', maxResults: 4 });
          researchedCount += jobs.length;
        } catch (err: any) {
          console.warn('[SchedulerEngine] Catch-up job research warning:', err?.message);
        }

        try {
          const internships = await webResearchEngine.conductResearchCycle({ category: 'internship', maxResults: 3 });
          researchedCount += internships.length;
        } catch (err: any) {
          console.warn('[SchedulerEngine] Catch-up internship research warning:', err?.message);
        }

        this.updateCheckpoint('today_catchup', 'MONITORING_ALL_EXAMS', 'running');
        const exams = ['GAT-B', 'CSIR-NET', 'GATE-BT', 'IIT-JAM', 'DBT-JRF', 'CUET-PG'] as const;
        for (const examCode of exams) {
          try {
            const props = await examinationMonitorEngine.monitorExam(examCode);
            examMonitorResults.push({ examCode, proposals: props.length });
          } catch (err: any) {
            examMonitorResults.push({
              examCode,
              proposals: 0,
              error: err?.message || 'Monitor failed',
            });
          }
        }

        // Catch up current week's Weekly Edition via manual catch-up trigger if missing
        this.updateCheckpoint('today_catchup', 'CHECKING_WEEKLY_EDITION', 'running');
        const currentWeekKey = getIsoWeekKeyForIstDate(new Date());
        const finalizedWeekEdition = (store.weeklyEditions || []).some(
          (e) =>
            e.editionWeekKey === currentWeekKey &&
            ['published', 'archived', 'ready_for_publish'].includes(e.status)
        );
        if (!finalizedWeekEdition) {
          try {
            weeklyEditionResult = await weeklyScheduler.evaluateAndRunScheduledCycle('manual_admin', true);
          } catch (err: any) {
            weeklyEditionResult = { executed: false, reason: err?.message || 'Weekly edition catch-up failed' };
          }
        }
      }

      const statePayload = { date: todayIST, aiProviderConfigured: hasAi };
      this.updateCheckpoint('today_catchup', 'COMPLETED', 'completed', undefined, statePayload);
      this.updateCheckpoint('daily_cycle', 'COMPLETED', 'completed', undefined, statePayload);

      return {
        skipped: false,
        dateIST: todayIST,
        aiProvidersConfigured: eligibleProviders.length,
        auditResult,
        deadlinePopupsSynced: deadlineSync.createdOrUpdatedPopups,
        weeklyDispatchCreated,
        researchedCount,
        examMonitorResults,
        weeklyEditionResult,
      };
    } catch (err: any) {
      this.updateCheckpoint('today_catchup', 'FAILED', 'failed', err?.message || 'Catch-up error');
      throw err;
    } finally {
      this.isRunningTask = false;
    }
  }

  /**
   * Run weekly digest cycle
   */
  public async runWeeklyDigestCycle(): Promise<any> {
    if (this.isRunningTask) {
      throw new Error('Another AI task is executing.');
    }
    this.isRunningTask = true;
    this.updateCheckpoint('weekly_digest', 'STARTED', 'running');

    try {
      const draft = await weeklyDispatchEngine.generateWeeklyDispatchDraft();
      this.updateCheckpoint('weekly_digest', 'COMPLETED', 'completed');
      return draft;
    } catch (err: any) {
      this.updateCheckpoint('weekly_digest', 'FAILED', 'failed', err.message);
      throw err;
    } finally {
      this.isRunningTask = false;
    }
  }

  private startBackgroundTimer(): void {
    if (this.intervalTimer) clearInterval(this.intervalTimer);
    if (this.startupTimer) clearTimeout(this.startupTimer);
    const isServerless = Boolean(
      process.env.VERCEL ||
        process.env.AWS_LAMBDA_FUNCTION_NAME ||
        process.env.LAMBDA_TASK_ROOT ||
        process.env.NODE_ENV === 'test'
    );
    if (isServerless) return;

    // Initial catch-up check shortly after server boot
    this.startupTimer = setTimeout(() => {
      this.runCatchUpTasksToday({ checkLinks: false }).catch((e) =>
        console.warn('[SchedulerEngine] Startup catch-up sync warning:', e?.message)
      );
    }, 3000);
    if (typeof this.startupTimer.unref === 'function') {
      this.startupTimer.unref();
    }

    // Periodic check every 15 minutes to keep deadline popups & daily catch-up current
    this.intervalTimer = setInterval(() => {
      const store = db.getData();

      // Always keep T-1 day deadline popups synchronized and expired alerts pruned
      deadlineMonitorEngine
        .syncDeadlinePopups({ windowDays: 30, useAiCopy: false, actorEmail: 'ai_periodic_sync' })
        .catch((e) => console.warn('[SchedulerEngine] Periodic deadline sync warning:', e?.message));

      if (!store.aiConfig.autoScheduleEnabled) return;

      const now = new Date();
      const istNow = getIstSnapshot(now);
      const dailyCp = store.aiTaskCheckpoints.find((c) => c.taskType === 'daily_cycle');
      const lastRunIstDate =
        (dailyCp?.state?.date as string | undefined) ||
        (dailyCp?.savedAt ? getIstSnapshot(new Date(dailyCp.savedAt)).isoDate : undefined);

      const scheduledUtcHour = store.aiConfig.dailyCheckHourUtc ?? 3;
      if (now.getUTCHours() >= scheduledUtcHour && lastRunIstDate !== istNow.isoDate && !this.isRunningTask) {
        console.log('[SchedulerEngine] Auto-triggering daily catch-up & verification cycle...');
        this.runCatchUpTasksToday({ checkLinks: true }).catch((e) =>
          console.warn('[SchedulerEngine] Scheduled catch-up cycle error:', e?.message)
        );
      }
    }, 15 * 60 * 1000);

    if (this.intervalTimer && typeof this.intervalTimer.unref === 'function') {
      this.intervalTimer.unref();
    }
  }
}

export const schedulerEngine = new SchedulerEngine();
