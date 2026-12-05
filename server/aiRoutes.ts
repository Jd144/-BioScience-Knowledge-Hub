import express, { Response } from 'express';
import { db, AiOperatingMode } from './db.js';
import { AuthenticatedRequest, requireAdminAuth, requireRoles } from './adminRoutes.js';
import { aiEngine } from './ai/aiEngine.js';
import { webResearchEngine } from './ai/webResearchEngine.js';
import { verificationEngine } from './ai/verificationEngine.js';
import { examinationMonitorEngine } from './ai/monitorEngine.js';
import { weeklyDispatchEngine } from './ai/weeklyDispatchEngine.js';
import { schedulerEngine } from './ai/schedulerEngine.js';
import { aiCommandEngine } from './ai/commandEngine.js';
import { deadlineMonitorEngine } from './ai/deadlineMonitorEngine.js';

import { pickAllowedFields, sanitizeSafeHttpUrl } from './security/sanitize.js';

export const aiRouter = express.Router();

// Require admin authentication for all AI routes
aiRouter.use(requireAdminAuth);

/**
 * 1. AI System Overview & Status
 */
aiRouter.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const cfg = store.aiConfig;
  const schedulerStatus = schedulerEngine.getStatus();

  // Basic counters
  const totalResearched = store.aiResearchQueue.length;
  const pendingReview = store.aiResearchQueue.filter((r) => !r.isPublishedToLive && r.verificationStatus !== 'Expired').length;
  const verifiedCount = store.aiResearchQueue.filter((r) => r.verificationStatus === 'Verified Official').length;
  const pendingExamProposals = store.aiExamProposals.filter((p) => p.status === 'pending_review').length;

  res.json({
    config: cfg,
    scheduler: schedulerStatus,
    metrics: {
      totalResearched,
      pendingReview,
      verifiedCount,
      pendingExamProposals,
      monthlyUsageRequests: cfg.monthlyUsageRequests,
      monthlyBudgetINR: 0,
      zeroCostPolicyActive: true,
    },
    activeProvider: cfg.activeProvider,
    operatingMode: cfg.operatingMode,
  });
});

/**
 * 2. Provider Health Check Ping
 */
aiRouter.post('/health-check', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const report = await aiEngine.getHealthReport();
    res.json({
      success: true,
      report,
      testedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to ping AI providers' });
  }
});

/**
 * 3. Update AI Engine Configuration (Modes, Priorities, Settings)
 */
aiRouter.post('/config', requireRoles(['superadmin']), (req: AuthenticatedRequest, res: Response) => {
  const { operatingMode, providerPriorities, providerSettings, autoScheduleEnabled, ollamaBaseUrl } = req.body || {};
  const store = db.getData();
  const validProviders = new Set(['gemini', 'groq', 'openrouter', 'ollama_gemma', 'ollama_qwen']);

  if (operatingMode && ['research_only', 'review_mode', 'controlled_autonomous'].includes(operatingMode)) {
    store.aiConfig.operatingMode = operatingMode as AiOperatingMode;
  }

  if (Array.isArray(providerPriorities)) {
    const filteredPriorities = providerPriorities.filter(
      (p): p is any => typeof p === 'string' && validProviders.has(p)
    );
    if (filteredPriorities.length > 0) {
      store.aiConfig.providerPriorities = Array.from(new Set(filteredPriorities));
    }
  }

  if (providerSettings && typeof providerSettings === 'object' && !Array.isArray(providerSettings)) {
    for (const [key, val] of Object.entries(providerSettings)) {
      if (validProviders.has(key) && (store.aiConfig.providerSettings as any)[key] && val && typeof val === 'object') {
        const cleanSetting = pickAllowedFields<Record<string, any>>(val, ['enabled', 'model', 'priority']);
        (store.aiConfig.providerSettings as any)[key] = {
          ...(store.aiConfig.providerSettings as any)[key],
          ...cleanSetting,
        };
      }
    }
  }

  if (typeof autoScheduleEnabled === 'boolean') {
    store.aiConfig.autoScheduleEnabled = autoScheduleEnabled;
  }

  if (ollamaBaseUrl && typeof ollamaBaseUrl === 'string') {
    const safeUrl = sanitizeSafeHttpUrl(ollamaBaseUrl);
    if (!safeUrl) {
      return res.status(400).json({ error: 'Ollama base URL must be a valid HTTP or HTTPS URL.' });
    }
    store.aiConfig.ollamaBaseUrl = safeUrl.replace(/\/$/, '');
  }

  db.addAuditLog(
    req.adminUser?.email || 'admin',
    req.adminUser?.role || 'superadmin',
    'AI_CONFIG_UPDATED',
    'AI_ENGINE',
    { operatingMode: store.aiConfig.operatingMode, autoScheduleEnabled }
  );

  db.save();
  res.json({ success: true, config: store.aiConfig });
});

/**
 * 4. Run Web Research Cycle
 */
aiRouter.post('/research/run', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  const { category, targetInstitution, targetExam, customQuery, maxResults } = req.body || {};

  try {
    const records = await webResearchEngine.conductResearchCycle({
      category,
      targetInstitution,
      targetExam,
      customQuery,
      maxResults: maxResults ? parseInt(maxResults, 10) : 6,
    });

    res.json({
      success: true,
      recordsFound: records.length,
      records,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Research cycle execution failed' });
  }
});

/**
 * 5. Get Research Queue
 */
aiRouter.get('/research/queue', (req: AuthenticatedRequest, res: Response) => {
  const { status, category, search } = req.query;
  const store = db.getData();
  let items = [...store.aiResearchQueue];

  if (status && typeof status === 'string' && status !== 'all') {
    items = items.filter((i) => i.verificationStatus === status);
  }

  if (category && typeof category === 'string' && category !== 'all') {
    items = items.filter((i) => i.category === category);
  }

  if (search && typeof search === 'string') {
    const s = search.toLowerCase();
    items = items.filter(
      (i) => i.title.toLowerCase().includes(s) || i.institution.toLowerCase().includes(s)
    );
  }

  res.json({
    total: items.length,
    items,
  });
});

/**
 * 6. Verify Record
 */
aiRouter.post('/research/verify/:id', requireRoles(['superadmin', 'editor', 'reviewer']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const record = await verificationEngine.verifyRecord(req.params.id);
    res.json({ success: true, record });
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

/**
 * 7. Approve & Publish Record to Live Site (store.opportunities)
 */
aiRouter.post('/research/publish/:id', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const published = await verificationEngine.publishToLive(
      req.params.id,
      req.adminUser?.email || 'admin'
    );
    res.json({ success: true, opportunity: published });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * 7b. Batch Publish All 'Verified Official' Records
 */
aiRouter.post('/research/publish-all-verified', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const eligible = store.aiResearchQueue.filter(
    (r) => r.verificationStatus === 'Verified Official' && !r.isPublishedToLive
  );

  const publishedItems = [];
  for (const item of eligible) {
    try {
      const pub = await verificationEngine.publishToLive(item.id, req.adminUser?.email || 'admin');
      publishedItems.push(pub);
    } catch (e: any) {
      console.warn(`Failed to auto-publish ${item.id}:`, e.message);
    }
  }

  res.json({
    success: true,
    publishedCount: publishedItems.length,
    opportunities: publishedItems,
  });
});

/**
 * 8. Reject / Delete Research Item
 */
aiRouter.delete('/research/:id', requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const index = store.aiResearchQueue.findIndex((r) => r.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Record not found' });
  }

  const removed = store.aiResearchQueue.splice(index, 1)[0];
  db.addAiActivityLog(
    req.adminUser?.email || 'admin',
    'RESEARCH_RECORD_REJECTED',
    'RESEARCH_QUEUE',
    [removed.originalSourceUrl],
    0,
    'warning',
    { id: removed.id, title: removed.title }
  );

  db.save();
  res.json({ success: true, message: 'Record rejected and removed from queue.' });
});

/**
 * 9. Examination Monitoring Proposals
 */
aiRouter.get('/exams/proposals', (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  res.json(store.aiExamProposals || []);
});

aiRouter.post('/exams/monitor/:code', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  const code = req.params.code as any;
  if (!['GAT-B', 'DBT-JRF', 'GATE-BT', 'IIT-JAM', 'CUET-PG', 'CSIR-NET'].includes(code)) {
    return res.status(400).json({ error: 'Invalid exam code. Must be one of the 6 supported examinations.' });
  }

  try {
    const proposals = await examinationMonitorEngine.monitorExam(code);
    res.json({
      success: true,
      examCode: code,
      proposalsGenerated: proposals.length,
      proposals,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

aiRouter.post('/exams/proposals/:id/approve', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updatedExam = await examinationMonitorEngine.applyProposal(
      req.params.id,
      req.adminUser?.email || 'admin'
    );
    res.json({ success: true, exam: updatedExam });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/exams/proposals/:id/reject', requireRoles(['superadmin', 'editor', 'reviewer']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const proposal = store.aiExamProposals.find((p) => p.id === req.params.id);
  if (!proposal) {
    return res.status(404).json({ error: 'Proposal not found' });
  }

  proposal.status = 'rejected';
  proposal.reviewedBy = req.adminUser?.email || 'admin';
  proposal.reviewedAt = new Date().toISOString();
  db.save();

  res.json({ success: true, message: 'Proposal rejected.' });
});

/**
 * 10. Weekly Opportunity Dispatches
 */
aiRouter.get('/dispatches', (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  res.json(store.aiWeeklyDispatches || []);
});

aiRouter.post('/dispatches/generate', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const draft = await weeklyDispatchEngine.generateWeeklyDispatchDraft();
    res.json({ success: true, draft });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

aiRouter.post('/dispatches/:id/publish', requireRoles(['superadmin', 'editor']), (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const draft = store.aiWeeklyDispatches.find((d) => d.id === req.params.id);
  if (!draft) {
    return res.status(404).json({ error: 'Dispatch draft not found' });
  }

  draft.status = 'published';
  draft.publishedAt = new Date().toISOString();
  draft.updatedAt = new Date().toISOString();

  db.addAuditLog(
    req.adminUser?.email || 'admin',
    req.adminUser?.role || 'editor',
    'WEEKLY_DISPATCH_PUBLISHED',
    'NEWSLETTER',
    { id: draft.id, weekNumber: draft.weekNumber, year: draft.year }
  );

  db.save();
  res.json({ success: true, draft });
});

/**
 * 11. Activity Logs
 */
aiRouter.get('/logs', (req: AuthenticatedRequest, res: Response) => {
  const store = db.getData();
  const { provider, status, search, limit } = req.query;

  let logs = [...store.aiActivityLogs];

  if (provider && typeof provider === 'string' && provider !== 'all') {
    logs = logs.filter((l) => l.providerUsed === provider);
  }

  if (status && typeof status === 'string' && status !== 'all') {
    logs = logs.filter((l) => l.status === status);
  }

  if (search && typeof search === 'string') {
    const s = search.toLowerCase();
    logs = logs.filter((l) => l.action.toLowerCase().includes(s) || l.taskType.toLowerCase().includes(s));
  }

  const max = limit ? Math.min(500, Math.max(1, parseInt(limit as string, 10) || 100)) : 100;
  res.json({
    total: logs.length,
    logs: logs.slice(0, max),
  });
});

/**
 * 12. Manual Task Triggers (Daily Cycle / Expiry Audit)
 */
aiRouter.post('/tasks/run-daily', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await schedulerEngine.runDailyCycle();
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

aiRouter.post('/tasks/run-all-now', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await schedulerEngine.runCatchUpTasksToday({ checkLinks: true, force: true });
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Catch-up execution failed' });
  }
});

aiRouter.post('/tasks/audit-expired', requireRoles(['superadmin', 'editor']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await verificationEngine.auditAndQuarantineSiteContent({
      checkLinks: true,
      actorEmail: req.adminUser?.email || 'admin_audit',
    });
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * 13. Natural-Language AI Prompt Command Console (Add / Update / Delete / Re-verify / Publish)
 */
aiRouter.get('/command/history', (req: AuthenticatedRequest, res: Response) => {
  res.json({ history: aiCommandEngine.getUndoHistory() });
});

aiRouter.post(
  '/command',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    const { prompt, dryRun, operations, summary } = req.body || {};

    try {
      const actorEmail = req.adminUser?.email || 'admin';

      // Case A: Applying a previously previewed plan directly
      if (Array.isArray(operations) && operations.length > 0) {
        const promptLabel = typeof prompt === 'string' && prompt.trim() ? prompt.trim() : 'Confirmed AI plan';
        const summaryLabel = typeof summary === 'string' && summary.trim() ? summary.trim() : 'Applied confirmed operations';
        const execution = await aiCommandEngine.executeOperations(
          operations,
          actorEmail,
          promptLabel,
          summaryLabel
        );
        return res.json({
          success: true,
          dryRun: false,
          plan: {
            summary: summaryLabel,
            operations,
            provider: 'confirmed_plan',
            model: 'admin_confirmed',
          },
          execution,
          undoHistory: aiCommandEngine.getUndoHistory(),
        });
      }

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
        return res.status(400).json({ error: 'Please write a clear prompt describing what data to add, change, remove, or re-verify.' });
      }

      const cleanPrompt = prompt.trim().slice(0, 2000);
      const plan = await aiCommandEngine.parsePrompt(cleanPrompt);

      if (dryRun === true) {
        return res.json({
          success: true,
          dryRun: true,
          plan,
          undoHistory: aiCommandEngine.getUndoHistory(),
        });
      }

      const execution = await aiCommandEngine.executeOperations(
        plan.operations,
        actorEmail,
        cleanPrompt,
        plan.summary
      );

      res.json({
        success: true,
        dryRun: false,
        plan,
        execution,
        undoHistory: aiCommandEngine.getUndoHistory(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'AI Command execution failed.' });
    }
  }
);

aiRouter.post(
  '/command/undo',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const result = aiCommandEngine.undoLastCommand(req.adminUser?.email || 'admin');
    if (!result.restored) {
      return res.status(400).json({ error: 'No recent AI command snapshot available to undo.' });
    }
    res.json({
      success: true,
      ...result,
      undoHistory: aiCommandEngine.getUndoHistory(),
    });
  }
);

/**
 * 14. AI Field-Scoped Deadline Popup Engine (T-1 Day Auto Alerts)
 */
aiRouter.get('/deadlines/preview', (req: AuthenticatedRequest, res: Response) => {
  const windowDaysRaw = Number(req.query.windowDays);
  const windowDays = Number.isFinite(windowDaysRaw) && windowDaysRaw > 0 && windowDaysRaw <= 180 ? windowDaysRaw : 45;
  const scan = deadlineMonitorEngine.scanAllDeadlines(windowDays);
  const store = db.getData();
  const activeAlertPopups = (store.popups || []).filter((p) => p.isAiDeadlineAlert);

  res.json({
    todayIST: scan.todayIST,
    tomorrowIST: scan.tomorrowIST,
    scannedCount: scan.allUpcoming.length,
    withinWindow: scan.withinWindow,
    liveToday: scan.liveToday,
    allUpcoming: scan.allUpcoming,
    scheduledPopups: activeAlertPopups.map((p) => ({
      id: p.id,
      title: p.title,
      fieldCategory: p.fieldCategory,
      targetRoutes: p.targetRoutes,
      excludeHome: p.excludeHome,
      deadlineDate: p.deadlineDate,
      startDateTime: p.startDateTime,
      expiryDateTime: p.expiryDateTime,
      enabled: p.enabled,
    })),
  });
});

aiRouter.post(
  '/deadlines/scan',
  requireRoles(['superadmin', 'editor']),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { windowDays, useAiCopy } = req.body || {};
      const parsedDays =
        typeof windowDays === 'number' && windowDays > 0 && windowDays <= 180 ? windowDays : 45;
      const result = await deadlineMonitorEngine.syncDeadlinePopups({
        windowDays: parsedDays,
        useAiCopy: useAiCopy !== false,
        actorEmail: req.adminUser?.email || 'admin',
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Deadline scan failed.' });
    }
  }
);

aiRouter.post(
  '/deadlines/reset-dismissed',
  requireRoles(['superadmin', 'editor']),
  (req: AuthenticatedRequest, res: Response) => {
    const store = db.getData();
    store.dismissedDeadlinePopupKeys = [];
    db.save();
    res.json({ success: true });
  }
);


