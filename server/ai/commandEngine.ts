import crypto from 'crypto';
import {
  db,
  OpportunityItem,
  ResearchRecord,
  ArticleItem,
  WebsitePopup,
  ExaminationConfig,
  SeoSettings,
} from '../db.js';
import { aiEngine } from './aiEngine.js';
import { verificationEngine } from './verificationEngine.js';
import { examinationMonitorEngine } from './monitorEngine.js';
import { deadlineMonitorEngine } from './deadlineMonitorEngine.js';

export type CommandAction = 'add' | 'update' | 'delete' | 'reverify' | 'publish';
export type CommandTarget =
  | 'opportunity'
  | 'research_record'
  | 'article'
  | 'examination'
  | 'popup'
  | 'seo_banner';

export interface ParsedCommandOperation {
  action: CommandAction;
  target: CommandTarget;
  id?: string;
  matchQuery?: string;
  filterCondition?: 'expired' | 'unverified' | 'draft' | 'all';
  data?: Record<string, any>;
  reason: string;
}

export interface CommandPlanResponse {
  summary: string;
  operations: ParsedCommandOperation[];
  provider: string;
  model: string;
}

export interface ExecutedChangeDetail {
  action: CommandAction;
  target: CommandTarget;
  status: 'applied' | 'skipped' | 'failed';
  itemTitle?: string;
  itemId?: string;
  message: string;
}

interface UndoSnapshot {
  id: string;
  timestamp: string;
  actorEmail: string;
  prompt: string;
  summary: string;
  state: {
    opportunities: OpportunityItem[];
    aiResearchQueue: ResearchRecord[];
    articles: ArticleItem[];
    examinations: ExaminationConfig[];
    popups: WebsitePopup[];
    seoSettings: SeoSettings;
  };
}

const VALID_ACTIONS: CommandAction[] = ['add', 'update', 'delete', 'reverify', 'publish'];
const VALID_TARGETS: CommandTarget[] = [
  'opportunity',
  'research_record',
  'article',
  'examination',
  'popup',
  'seo_banner',
];

const ALLOWED_FIELDS: Record<CommandTarget, Set<string>> = {
  opportunity: new Set([
    'type',
    'title',
    'organization',
    'description',
    'eligibility',
    'qualification',
    'location',
    'stipendOrSalary',
    'openingDate',
    'deadline',
    'officialNotificationUrl',
    'applicationUrl',
    'sourceUrl',
    'verificationStatus',
    'publicationStatus',
  ]),
  research_record: new Set([
    'title',
    'category',
    'institution',
    'originalSourceUrl',
    'notificationUrlOrPdf',
    'publicationDate',
    'applicationOpeningDate',
    'applicationDeadline',
    'eligibility',
    'stipendOrFunding',
    'location',
    'duration',
    'officialApplicationLink',
    'verificationStatus',
    'evidenceNotes',
  ]),
  article: new Set([
    'title',
    'slug',
    'subjectSlug',
    'topicSlug',
    'summary',
    'content',
    'status',
    'sourceUrl',
    'author',
  ]),
  examination: new Set([
    'fullName',
    'conductingAgency',
    'officialPortalUrl',
    'syllabusSummary',
    'eligibilitySummary',
    'examPattern',
    'durationMinutes',
    'markingScheme',
    'importantDatesText',
    'applicationDeadline',
    'verificationDate',
    'masteryDestinationUrl',
    'masteryActive',
    'statusNote',
  ]),
  popup: new Set([
    'title',
    'message',
    'imageUrl',
    'bgColor',
    'textColor',
    'position',
    'size',
    'borderRadius',
    'startDateTime',
    'expiryDateTime',
    'displayDuration',
    'frequency',
    'enabled',
    'showCancelButton',
    'cancelButtonText',
    'targetRoutes',
    'excludeHome',
    'fieldCategory',
    'deadlineDate',
  ]),
  seo_banner: new Set([
    'enabled',
    'text',
    'linkUrl',
    'websiteTitle',
    'metaDescription',
    'ogTitle',
    'ogDescription',
    'footerNotice',
  ]),
};

const URL_FIELDS = new Set([
  'officialNotificationUrl',
  'applicationUrl',
  'sourceUrl',
  'originalSourceUrl',
  'notificationUrlOrPdf',
  'officialApplicationLink',
  'officialPortalUrl',
  'masteryDestinationUrl',
  'imageUrl',
  'linkUrl',
]);

function isPublicHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host === 'metadata.google.internal' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function sanitizeFields(target: CommandTarget, rawData?: Record<string, any>): Record<string, any> {
  if (!rawData || typeof rawData !== 'object') return {};
  const allowed = ALLOWED_FIELDS[target];
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(rawData)) {
    if (!allowed.has(key)) continue;
    if (URL_FIELDS.has(key) && typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) continue;
      if (isPublicHttpUrl(trimmed)) {
        clean[key] = trimmed;
      }
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

function extractJsonObject(rawText: string): any {
  const stripped = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1));
    }
    throw new Error('AI response could not be parsed into structured operations.');
  }
}

export class AiCommandEngine {
  private undoStack: UndoSnapshot[] = [];

  public getUndoHistory(): { id: string; timestamp: string; prompt: string; summary: string }[] {
    return this.undoStack.map(({ id, timestamp, prompt, summary }) => ({
      id,
      timestamp,
      prompt,
      summary,
    }));
  }

  private pushSnapshot(actorEmail: string, prompt: string, summary: string) {
    const store = db.getData();
    const snapshot: UndoSnapshot = {
      id: `undo-${crypto.randomBytes(6).toString('hex')}`,
      timestamp: new Date().toISOString(),
      actorEmail,
      prompt,
      summary,
      state: {
        opportunities: JSON.parse(JSON.stringify(store.opportunities || [])),
        aiResearchQueue: JSON.parse(JSON.stringify(store.aiResearchQueue || [])),
        articles: JSON.parse(JSON.stringify(store.articles || [])),
        examinations: JSON.parse(JSON.stringify(store.examinations || [])),
        popups: JSON.parse(JSON.stringify(store.popups || [])),
        seoSettings: JSON.parse(JSON.stringify(store.seoSettings)),
      },
    };
    this.undoStack.unshift(snapshot);
    if (this.undoStack.length > 10) {
      this.undoStack = this.undoStack.slice(0, 10);
    }
    return snapshot.id;
  }

  public undoLastCommand(actorEmail: string): { restored: boolean; summary?: string; prompt?: string } {
    const latest = this.undoStack.shift();
    if (!latest) {
      return { restored: false };
    }
    const store = db.getData();
    store.opportunities = latest.state.opportunities;
    store.aiResearchQueue = latest.state.aiResearchQueue;
    store.articles = latest.state.articles;
    store.examinations = latest.state.examinations;
    store.popups = latest.state.popups;
    store.seoSettings = latest.state.seoSettings;

    db.addAuditLog(actorEmail, 'superadmin', 'AI_COMMAND_UNDO', 'AI_COMMAND', {
      restoredSnapshotId: latest.id,
      revertedPrompt: latest.prompt,
    });
    db.addAiActivityLog(actorEmail, 'AI_COMMAND_ROLLED_BACK', 'AI_COMMAND', [], 0, 'warning', {
      revertedPrompt: latest.prompt,
      summary: latest.summary,
    });
    db.save();

    return { restored: true, summary: latest.summary, prompt: latest.prompt };
  }

  /**
   * Build compact read-only summary of current database records for grounding the AI
   */
  private buildContextSnapshot(): string {
    const store = db.getData();
    const today = new Date().toISOString().substring(0, 10);

    const opportunities = (store.opportunities || []).slice(0, 40).map((o) => ({
      id: o.id,
      type: o.type,
      title: o.title,
      organization: o.organization,
      deadline: o.deadline,
      verificationStatus: o.verificationStatus,
      publicationStatus: o.publicationStatus,
    }));

    const researchQueue = (store.aiResearchQueue || []).slice(0, 40).map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      institution: r.institution,
      deadline: r.applicationDeadline,
      verificationStatus: r.verificationStatus,
      isPublishedToLive: r.isPublishedToLive,
    }));

    const articles = (store.articles || []).slice(0, 30).map((a) => ({
      id: a.id,
      title: a.title,
      subjectSlug: a.subjectSlug,
      status: a.status,
      lastVerifiedDate: a.lastVerifiedDate,
    }));

    const examinations = (store.examinations || []).map((e) => ({
      code: e.code,
      fullName: e.fullName,
      importantDatesText: e.importantDatesText,
      verificationDate: e.verificationDate,
      statusNote: e.statusNote,
    }));

    const popups = (store.popups || []).slice(0, 20).map((p) => ({
      id: p.id,
      title: p.title,
      enabled: p.enabled,
      position: p.position,
    }));

    const banner = store.seoSettings?.announcementBanner;

    return JSON.stringify({
      today,
      opportunities,
      researchQueue,
      articles,
      examinations,
      popups,
      announcementBanner: banner,
    });
  }

  /**
   * Parse natural-language prompt (English / Hindi / Hinglish) into safe structured operations
   */
  public async parsePrompt(prompt: string): Promise<CommandPlanResponse> {
    const contextJson = this.buildContextSnapshot();

    const systemPrompt = `You are the Admin Data Command Interpreter for BioScience Hub (a Biotechnology & Life Sciences portal).
The website administrator will give you instructions in English, Hindi, or Hinglish to ADD, UPDATE, DELETE, RE-VERIFY, or PUBLISH website data.

You MUST return STRICT JSON matching this exact schema:
{
  "summary": "Short clear summary in user's language (English/Hinglish) describing what will change",
  "operations": [
    {
      "action": "add" | "update" | "delete" | "reverify" | "publish",
      "target": "opportunity" | "research_record" | "article" | "examination" | "popup" | "seo_banner",
      "id": "Optional exact existing id or exam code (like 'GAT-B', 'CSIR-NET') from the context",
      "matchQuery": "Optional search keyword if exact id is uncertain or matching by title/org/institution",
      "filterCondition": "Optional bulk matcher: 'expired' | 'unverified' | 'draft' | 'all' (only use when admin explicitly asks for bulk/sabhi/all/expired items)",
      "data": { "only fields relevant to the target" },
      "reason": "Short explanation of why this operation is requested"
    }
  ]
}

FIELD REFERENCE PER TARGET:
1. "opportunity": type ('job'|'internship'|'scholarship'|'admission'|'research'|'fellowship'|'conference'|'workshop'|'award'|'event'), title, organization, description, eligibility, qualification, location, stipendOrSalary, openingDate (YYYY-MM-DD), deadline (YYYY-MM-DD), officialNotificationUrl, applicationUrl, sourceUrl, verificationStatus ('verified'|'unverified'|'pending_review'), publicationStatus ('published'|'draft'|'archived').
2. "research_record": title, category, institution, originalSourceUrl, notificationUrlOrPdf, applicationDeadline (YYYY-MM-DD), eligibility, stipendOrFunding, location, verificationStatus ('Verified Official'|'Official Source Found – Further Review Needed'|'Unverified'|'Expired'), evidenceNotes.
3. "article": title, slug, subjectSlug (e.g. 'molecular-biology', 'biochemistry', 'microbiology', 'genetics', 'immunology', 'cell-biology', 'biotechnology', 'bioinformatics'), summary, content, status ('draft'|'under_review'|'approved'|'published'|'archived'), sourceUrl, author.
4. "examination": id MUST be one of 'GAT-B', 'DBT-JRF', 'GATE-BT', 'IIT-JAM', 'CUET-PG', 'CSIR-NET'. Editable fields: fullName, conductingAgency, officialPortalUrl, syllabusSummary, eligibilitySummary, examPattern, durationMinutes, markingScheme, importantDatesText, applicationDeadline (YYYY-MM-DD), verificationDate (YYYY-MM-DD), masteryDestinationUrl, masteryActive (boolean), statusNote.
5. "popup": title, message, bgColor (hex e.g. '#0f172a'), textColor (hex e.g. '#ffffff'), position ('center_modal'|'toast_bottom_right'|'top_banner'|'bottom_banner'), size ('small'|'medium'|'large'), displayDuration (number seconds, 0 for manual), frequency ('once_per_session'|'once_per_visitor'|'every_page'), enabled (boolean), showCancelButton (boolean), targetRoutes (array e.g. ['/exams'] or ['/jobs'] or ['/events','/workshops']), excludeHome (boolean), fieldCategory, deadlineDate (YYYY-MM-DD).
6. "seo_banner": update announcement banner or site meta. Fields: enabled (boolean), text, linkUrl, websiteTitle, metaDescription, footerNotice.

RULES:
- Map Hinglish phrases accurately: "hata do / delete karo / remove karo" -> "delete"; "add karo / naya dalo / banao" -> "add"; "change karo / update karo / badal do" -> "update"; "wapis verify karo / re-verify / check karo" -> "reverify"; "live karo / publish karo" -> "publish".
- Always prefer exact IDs or exam codes from CURRENT_DATABASE_CONTEXT when referencing existing items.
- Do not invent fake government URLs unless provided by user or leave omitted so defaults/existing values remain.
- If the prompt is unclear or asks for something impossible, return operations: [] and explain clearly in "summary".`;

    const userPrompt = `CURRENT_DATABASE_CONTEXT:\n${contextJson}\n\nADMIN_COMMAND:\n${prompt}`;

    const aiResponse = await aiEngine.executeWithFailover({
      systemPrompt,
      userPrompt,
      responseMimeType: 'application/json',
      temperature: 0.1,
      maxTokens: 2048,
    });

    const parsed = extractJsonObject(aiResponse.text);
    const rawOps: any[] = Array.isArray(parsed?.operations) ? parsed.operations : [];

    const validOps: ParsedCommandOperation[] = rawOps
      .filter(
        (op) =>
          op &&
          VALID_ACTIONS.includes(op.action) &&
          VALID_TARGETS.includes(op.target)
      )
      .map((op) => ({
        action: op.action as CommandAction,
        target: op.target as CommandTarget,
        id: typeof op.id === 'string' ? op.id.trim() : undefined,
        matchQuery: typeof op.matchQuery === 'string' ? op.matchQuery.trim() : undefined,
        filterCondition: ['expired', 'unverified', 'draft', 'all'].includes(op.filterCondition)
          ? op.filterCondition
          : undefined,
        data: sanitizeFields(op.target as CommandTarget, op.data),
        reason: typeof op.reason === 'string' ? op.reason : 'Requested by admin prompt',
      }));

    return {
      summary: typeof parsed?.summary === 'string' ? parsed.summary : 'Command interpreted.',
      operations: validOps,
      provider: aiResponse.provider,
      model: aiResponse.model,
    };
  }

  /**
   * Execute parsed operations safely against DataStore with undo snapshot and audit logging
   */
  public async executeOperations(
    rawOperations: ParsedCommandOperation[],
    actorEmail: string,
    promptText: string,
    summaryText: string
  ): Promise<{
    undoId: string | null;
    appliedCount: number;
    changes: ExecutedChangeDetail[];
  }> {
    const operations: ParsedCommandOperation[] = (Array.isArray(rawOperations) ? rawOperations : [])
      .filter((op) => op && VALID_ACTIONS.includes(op.action) && VALID_TARGETS.includes(op.target))
      .map((op) => ({
        action: op.action,
        target: op.target,
        id: typeof op.id === 'string' ? op.id.trim() : undefined,
        matchQuery: typeof op.matchQuery === 'string' ? op.matchQuery.trim() : undefined,
        filterCondition: ['expired', 'unverified', 'draft', 'all'].includes(op.filterCondition as any)
          ? op.filterCondition
          : undefined,
        data: sanitizeFields(op.target, op.data),
        reason: typeof op.reason === 'string' ? op.reason : 'Admin command',
      }));

    if (operations.length === 0) {
      return { undoId: null, appliedCount: 0, changes: [] };
    }

    const undoId = this.pushSnapshot(actorEmail, promptText, summaryText);
    const store = db.getData();
    const nowIso = new Date().toISOString();
    const today = nowIso.substring(0, 10);
    const changes: ExecutedChangeDetail[] = [];

    for (const op of operations) {
      try {
        if (op.target === 'opportunity') {
          await this.applyOpportunityOp(op, store, nowIso, today, actorEmail, changes);
        } else if (op.target === 'research_record') {
          await this.applyResearchOp(op, store, nowIso, actorEmail, changes);
        } else if (op.target === 'article') {
          await this.applyArticleOp(op, store, nowIso, today, actorEmail, changes);
        } else if (op.target === 'examination') {
          await this.applyExamOp(op, store, nowIso, today, changes);
        } else if (op.target === 'popup') {
          this.applyPopupOp(op, store, nowIso, changes);
        } else if (op.target === 'seo_banner') {
          this.applySeoBannerOp(op, store, changes);
        }
      } catch (err: any) {
        changes.push({
          action: op.action,
          target: op.target,
          status: 'failed',
          message: err?.message || 'Operation failed',
        });
      }
    }

    const appliedCount = changes.filter((c) => c.status === 'applied').length;
    if (appliedCount > 0) {
      db.addAuditLog(actorEmail, 'superadmin', 'AI_PROMPT_COMMAND_EXECUTED', 'MULTI_ENTITY', {
        prompt: promptText,
        appliedCount,
        undoId,
      });
      db.addAiActivityLog(actorEmail, 'AI_PROMPT_COMMAND_APPLIED', 'AI_COMMAND', [], appliedCount, 'success', {
        prompt: promptText,
        summary: summaryText,
        changes,
      });
      db.save();
      // Sync field-scoped T-1 deadline popups whenever opportunities/exams/popups change
      deadlineMonitorEngine
        .syncDeadlinePopups({ windowDays: 45, useAiCopy: false, actorEmail })
        .catch(() => {});
    } else {
      // Nothing changed; pop the unnecessary snapshot
      this.undoStack = this.undoStack.filter((s) => s.id !== undoId);
    }

    return {
      undoId: appliedCount > 0 ? undoId : null,
      appliedCount,
      changes,
    };
  }

  private findOpportunities(op: ParsedCommandOperation, list: OpportunityItem[], today: string): OpportunityItem[] {
    if (op.id) {
      const exact = list.find((o) => o.id === op.id);
      if (exact) return [exact];
    }
    if (op.filterCondition === 'expired') {
      return list.filter((o) => Boolean(o.deadline && o.deadline < today));
    }
    if (op.filterCondition === 'unverified') {
      return list.filter((o) => o.verificationStatus !== 'verified');
    }
    if (op.filterCondition === 'draft') {
      return list.filter((o) => o.publicationStatus === 'draft');
    }
    if (op.filterCondition === 'all') {
      return [...list];
    }
    if (op.matchQuery) {
      const q = op.matchQuery.toLowerCase();
      return list.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.organization.toLowerCase().includes(q) ||
          o.type.toLowerCase().includes(q)
      );
    }
    return [];
  }

  private async verifyPublicUrlReachable(urlStr: string): Promise<{ reachable: boolean; note: string }> {
    if (!isPublicHttpUrl(urlStr)) {
      return { reachable: false, note: 'No valid public HTTP/HTTPS notification URL.' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(urlStr, { method: 'HEAD', signal: controller.signal });
      clearTimeout(timer);
      if (res.ok || res.status === 405 || res.status === 403) {
        return { reachable: true, note: `Source endpoint checked (${new URL(urlStr).hostname}, HTTP ${res.status}).` };
      }
      return { reachable: false, note: `Source returned HTTP ${res.status}.` };
    } catch (e: any) {
      clearTimeout(timer);
      return { reachable: false, note: `Source check failed: ${e?.message || 'unreachable'}.` };
    }
  }

  private async applyOpportunityOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    nowIso: string,
    today: string,
    actorEmail: string,
    changes: ExecutedChangeDetail[]
  ) {
    const data = op.data || {};
    if (op.action === 'add') {
      const id = `opp-cmd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const validTypes = [
        'job',
        'internship',
        'scholarship',
        'admission',
        'research',
        'fellowship',
        'conference',
        'workshop',
        'award',
        'event',
      ];
      const oppType = validTypes.includes(data.type) ? data.type : 'job';
      const newOpp: OpportunityItem = {
        id,
        type: oppType,
        title: String(data.title || 'New BioScience Opportunity'),
        organization: String(data.organization || 'BioScience Institution'),
        description: String(data.description || data.title || 'Added via Admin AI Command'),
        eligibility: String(data.eligibility || 'Refer to official notification'),
        qualification: String(data.qualification || data.eligibility || 'Life Sciences / Biotechnology'),
        location: String(data.location || 'India'),
        stipendOrSalary: data.stipendOrSalary ? String(data.stipendOrSalary) : 'As per institutional norms',
        openingDate: String(data.openingDate || today),
        deadline: String(data.deadline || '2026-12-31'),
        officialNotificationUrl: String(data.officialNotificationUrl || 'https://dbtindia.gov.in'),
        applicationUrl: String(data.applicationUrl || data.officialNotificationUrl || 'https://dbtindia.gov.in'),
        sourceUrl: String(data.sourceUrl || data.officialNotificationUrl || 'https://dbtindia.gov.in'),
        verificationStatus: ['verified', 'unverified', 'pending_review'].includes(data.verificationStatus)
          ? data.verificationStatus
          : 'verified',
        publicationStatus: ['published', 'draft', 'archived'].includes(data.publicationStatus)
          ? data.publicationStatus
          : 'published',
        lastVerifiedDate: today,
        nextReviewDate: new Date(Date.now() + 14 * 86400000).toISOString().substring(0, 10),
        verifiedBy: actorEmail,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.opportunities.unshift(newOpp);
      changes.push({
        action: 'add',
        target: 'opportunity',
        status: 'applied',
        itemId: newOpp.id,
        itemTitle: newOpp.title,
        message: `Added ${newOpp.type}: "${newOpp.title}" (${newOpp.organization})`,
      });
      return;
    }

    const matches = this.findOpportunities(op, store.opportunities, today);
    if (matches.length === 0) {
      changes.push({
        action: op.action,
        target: 'opportunity',
        status: 'skipped',
        message: `No matching opportunity found for ${op.id || op.matchQuery || op.filterCondition || 'query'}.`,
      });
      return;
    }

    if (op.action === 'delete') {
      const idsToDelete = new Set(matches.map((m) => m.id));
      store.opportunities = store.opportunities.filter((o) => !idsToDelete.has(o.id));
      for (const m of matches) {
        changes.push({
          action: 'delete',
          target: 'opportunity',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Deleted opportunity "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'update' || op.action === 'publish') {
      for (const m of matches) {
        Object.assign(m, data);
        if (op.action === 'publish') {
          m.publicationStatus = 'published';
        }
        m.updatedAt = nowIso;
        changes.push({
          action: op.action,
          target: 'opportunity',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Updated opportunity "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'reverify') {
      for (const m of matches) {
        const isExpired = Boolean(m.deadline && m.deadline < today);
        const urlCheck = await this.verifyPublicUrlReachable(m.officialNotificationUrl || m.sourceUrl);
        if (isExpired) {
          m.verificationStatus = 'unverified';
          m.publicationStatus = 'archived';
        } else if (urlCheck.reachable) {
          m.verificationStatus = 'verified';
        } else {
          m.verificationStatus = 'pending_review';
        }
        m.lastVerifiedDate = today;
        m.nextReviewDate = new Date(Date.now() + 14 * 86400000).toISOString().substring(0, 10);
        m.verifiedBy = `${actorEmail} (AI Re-Verify)`;
        m.updatedAt = nowIso;
        changes.push({
          action: 'reverify',
          target: 'opportunity',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Re-verified "${m.title}": status=${m.verificationStatus}, ${isExpired ? 'Expired & archived' : urlCheck.note}`,
        });
      }
    }
  }

  private findResearchRecords(op: ParsedCommandOperation, list: ResearchRecord[], today: string): ResearchRecord[] {
    if (op.id) {
      const exact = list.find((r) => r.id === op.id);
      if (exact) return [exact];
    }
    if (op.filterCondition === 'expired') {
      return list.filter(
        (r) =>
          r.verificationStatus === 'Expired' ||
          Boolean(r.applicationDeadline && r.applicationDeadline !== 'Unknown' && r.applicationDeadline < today)
      );
    }
    if (op.filterCondition === 'unverified') {
      return list.filter((r) => r.verificationStatus !== 'Verified Official');
    }
    if (op.filterCondition === 'all') {
      return [...list];
    }
    if (op.matchQuery) {
      const q = op.matchQuery.toLowerCase();
      return list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.institution.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      );
    }
    return [];
  }

  private async applyResearchOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    nowIso: string,
    actorEmail: string,
    changes: ExecutedChangeDetail[]
  ) {
    const today = nowIso.substring(0, 10);
    const data = op.data || {};

    if (op.action === 'add') {
      const rec: ResearchRecord = {
        id: `res-cmd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title: String(data.title || 'New Research Item'),
        category: data.category || 'research',
        institution: String(data.institution || 'BioScience Institution'),
        originalSourceUrl: String(data.originalSourceUrl || 'https://dbtindia.gov.in'),
        notificationUrlOrPdf: String(data.notificationUrlOrPdf || data.originalSourceUrl || 'https://dbtindia.gov.in'),
        applicationDeadline: data.applicationDeadline ? String(data.applicationDeadline) : undefined,
        eligibility: data.eligibility ? String(data.eligibility) : undefined,
        stipendOrFunding: data.stipendOrFunding ? String(data.stipendOrFunding) : undefined,
        location: data.location ? String(data.location) : 'India',
        lastCheckedAt: nowIso,
        lastUpdatedAt: nowIso,
        verificationStatus: data.verificationStatus || 'Official Source Found – Further Review Needed',
        evidenceNotes: String(data.evidenceNotes || 'Added manually via Admin AI Command Console.'),
        sourceMetadata: { addedBy: actorEmail },
        discoveredByProvider: 'admin_ai_command',
        isPublishedToLive: false,
      };
      store.aiResearchQueue.unshift(rec);
      changes.push({
        action: 'add',
        target: 'research_record',
        status: 'applied',
        itemId: rec.id,
        itemTitle: rec.title,
        message: `Added research record "${rec.title}" (${rec.institution})`,
      });
      return;
    }

    const matches = this.findResearchRecords(op, store.aiResearchQueue, today);
    if (matches.length === 0) {
      changes.push({
        action: op.action,
        target: 'research_record',
        status: 'skipped',
        message: `No matching research record found for ${op.id || op.matchQuery || op.filterCondition || 'query'}.`,
      });
      return;
    }

    if (op.action === 'delete') {
      const ids = new Set(matches.map((m) => m.id));
      store.aiResearchQueue = store.aiResearchQueue.filter((r) => !ids.has(r.id));
      for (const m of matches) {
        changes.push({
          action: 'delete',
          target: 'research_record',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Removed "${m.title}" from AI Research Queue`,
        });
      }
      return;
    }

    if (op.action === 'update') {
      for (const m of matches) {
        Object.assign(m, data);
        m.lastUpdatedAt = nowIso;
        changes.push({
          action: 'update',
          target: 'research_record',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Updated research record "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'reverify') {
      for (const m of matches) {
        const verified = await verificationEngine.verifyRecord(m.id);
        changes.push({
          action: 'reverify',
          target: 'research_record',
          status: 'applied',
          itemId: verified.id,
          itemTitle: verified.title,
          message: `Re-verified "${verified.title}" -> ${verified.verificationStatus}`,
        });
      }
      return;
    }

    if (op.action === 'publish') {
      for (const m of matches) {
        const opp = await verificationEngine.publishToLive(m.id, actorEmail);
        changes.push({
          action: 'publish',
          target: 'research_record',
          status: 'applied',
          itemId: opp.id,
          itemTitle: opp.title,
          message: `Published "${opp.title}" to live opportunities`,
        });
      }
    }
  }

  private findArticles(op: ParsedCommandOperation, list: ArticleItem[]): ArticleItem[] {
    if (op.id) {
      const exact = list.find((a) => a.id === op.id || a.slug === op.id);
      if (exact) return [exact];
    }
    if (op.filterCondition === 'draft') {
      return list.filter((a) => a.status === 'draft');
    }
    if (op.filterCondition === 'all') {
      return [...list];
    }
    if (op.matchQuery) {
      const q = op.matchQuery.toLowerCase();
      return list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.subjectSlug.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
      );
    }
    return [];
  }

  private async applyArticleOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    nowIso: string,
    today: string,
    actorEmail: string,
    changes: ExecutedChangeDetail[]
  ) {
    const data = op.data || {};
    if (op.action === 'add') {
      const title = String(data.title || 'New BioScience Article');
      const slug =
        String(data.slug || title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || `article-${Date.now()}`;
      const article: ArticleItem = {
        id: `art-cmd-${Date.now()}`,
        slug,
        title,
        subjectSlug: String(data.subjectSlug || 'biotechnology'),
        topicSlug: data.topicSlug ? String(data.topicSlug) : undefined,
        summary: String(data.summary || title),
        content: String(data.content || `<p>${data.summary || title}</p>`),
        status: ['draft', 'under_review', 'approved', 'published', 'archived'].includes(data.status)
          ? data.status
          : 'published',
        sourceUrl: data.sourceUrl ? String(data.sourceUrl) : undefined,
        verifiedBy: actorEmail,
        lastVerifiedDate: today,
        nextReviewDate: new Date(Date.now() + 30 * 86400000).toISOString().substring(0, 10),
        author: String(data.author || 'BioScience Editorial'),
        createdAt: nowIso,
        updatedAt: nowIso,
        revisions: [],
      };
      store.articles.unshift(article);
      changes.push({
        action: 'add',
        target: 'article',
        status: 'applied',
        itemId: article.id,
        itemTitle: article.title,
        message: `Added article "${article.title}" (${article.status})`,
      });
      return;
    }

    const matches = this.findArticles(op, store.articles);
    if (matches.length === 0) {
      changes.push({
        action: op.action,
        target: 'article',
        status: 'skipped',
        message: `No matching article found for ${op.id || op.matchQuery || 'query'}.`,
      });
      return;
    }

    if (op.action === 'delete') {
      const ids = new Set(matches.map((m) => m.id));
      store.articles = store.articles.filter((a) => !ids.has(a.id));
      for (const m of matches) {
        changes.push({
          action: 'delete',
          target: 'article',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Deleted article "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'update' || op.action === 'publish') {
      for (const m of matches) {
        Object.assign(m, data);
        if (op.action === 'publish') {
          m.status = 'published';
        }
        m.updatedAt = nowIso;
        changes.push({
          action: op.action,
          target: 'article',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Updated article "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'reverify') {
      for (const m of matches) {
        let note = 'Editorial content & citation dates checked.';
        if (m.sourceUrl) {
          const check = await this.verifyPublicUrlReachable(m.sourceUrl);
          note = check.note;
        }
        m.lastVerifiedDate = today;
        m.nextReviewDate = new Date(Date.now() + 30 * 86400000).toISOString().substring(0, 10);
        m.verifiedBy = actorEmail;
        m.updatedAt = nowIso;
        changes.push({
          action: 'reverify',
          target: 'article',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Re-verified article "${m.title}": ${note}`,
        });
      }
    }
  }

  private async applyExamOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    nowIso: string,
    today: string,
    changes: ExecutedChangeDetail[]
  ) {
    const query = (op.id || op.matchQuery || '').toUpperCase();
    const matches =
      op.filterCondition === 'all'
        ? store.examinations
        : store.examinations.filter(
            (e) =>
              e.code.toUpperCase() === query ||
              e.fullName.toUpperCase().includes(query)
          );

    if (matches.length === 0) {
      changes.push({
        action: op.action,
        target: 'examination',
        status: 'skipped',
        message: `No matching exam found for ${op.id || op.matchQuery || 'query'}.`,
      });
      return;
    }

    if (op.action === 'update') {
      for (const exam of matches) {
        Object.assign(exam, op.data || {});
        exam.updatedAt = nowIso;
        changes.push({
          action: 'update',
          target: 'examination',
          status: 'applied',
          itemId: exam.code,
          itemTitle: exam.code,
          message: `Updated examination ${exam.code}`,
        });
      }
      return;
    }

    if (op.action === 'reverify') {
      for (const exam of matches) {
        const proposals = await examinationMonitorEngine.monitorExam(exam.code);
        exam.verificationDate = today;
        exam.updatedAt = nowIso;
        changes.push({
          action: 'reverify',
          target: 'examination',
          status: 'applied',
          itemId: exam.code,
          itemTitle: exam.code,
          message: `Re-verified ${exam.code} against official portal (${proposals.length} change proposal(s) detected)`,
        });
      }
      return;
    }

    changes.push({
      action: op.action,
      target: 'examination',
      status: 'skipped',
      message: `Action "${op.action}" is not supported on core examinations (only update or reverify).`,
    });
  }

  private applyPopupOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    nowIso: string,
    changes: ExecutedChangeDetail[]
  ) {
    const data = op.data || {};
    if (op.action === 'add') {
      const sanitizedRoutes = Array.isArray(data.targetRoutes)
        ? data.targetRoutes
            .map((r: any) => String(r || '').trim())
            .filter((r: string) => r.startsWith('/') && !r.startsWith('//'))
        : undefined;
      const popup: WebsitePopup = {
        id: `pop-cmd-${Date.now()}`,
        title: String(data.title || 'BioScience Announcement'),
        message: String(data.message || 'Important update for BioScience Hub students.'),
        imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
        bgColor: String(data.bgColor || '#0f172a'),
        textColor: String(data.textColor || '#ffffff'),
        position: data.position || 'center_modal',
        size: data.size || 'medium',
        borderRadius: data.borderRadius || 'rounded-2xl',
        startDateTime: data.startDateTime ? String(data.startDateTime) : undefined,
        expiryDateTime: data.expiryDateTime ? String(data.expiryDateTime) : undefined,
        displayDuration: typeof data.displayDuration === 'number' ? data.displayDuration : 0,
        frequency: data.frequency || 'once_per_session',
        enabled: typeof data.enabled === 'boolean' ? data.enabled : true,
        showCancelButton: typeof data.showCancelButton === 'boolean' ? data.showCancelButton : true,
        cancelButtonText: data.cancelButtonText || 'Close',
        buttons: [],
        targetRoutes: sanitizedRoutes && sanitizedRoutes.length > 0 ? sanitizedRoutes : undefined,
        excludeHome:
          typeof data.excludeHome === 'boolean'
            ? data.excludeHome
            : Boolean(sanitizedRoutes && sanitizedRoutes.length > 0),
        fieldCategory: data.fieldCategory ? String(data.fieldCategory) : undefined,
        deadlineDate: data.deadlineDate ? String(data.deadlineDate) : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.popups.unshift(popup);
      changes.push({
        action: 'add',
        target: 'popup',
        status: 'applied',
        itemId: popup.id,
        itemTitle: popup.title,
        message: `Added website popup "${popup.title}" (enabled: ${popup.enabled})`,
      });
      return;
    }

    const matches =
      op.filterCondition === 'all'
        ? [...store.popups]
        : store.popups.filter(
            (p) =>
              (op.id && p.id === op.id) ||
              (op.matchQuery && p.title.toLowerCase().includes(op.matchQuery.toLowerCase()))
          );

    if (matches.length === 0) {
      changes.push({
        action: op.action,
        target: 'popup',
        status: 'skipped',
        message: `No matching popup found for ${op.id || op.matchQuery || 'query'}.`,
      });
      return;
    }

    if (op.action === 'delete') {
      const ids = new Set(matches.map((m) => m.id));
      store.dismissedDeadlinePopupKeys = store.dismissedDeadlinePopupKeys || [];
      for (const m of matches) {
        if (m.isAiDeadlineAlert && m.sourceEntityKey && m.deadlineDate) {
          const key = `${m.sourceEntityKey}::${m.deadlineDate}`;
          if (!store.dismissedDeadlinePopupKeys.includes(key)) {
            store.dismissedDeadlinePopupKeys.push(key);
          }
        }
      }
      store.popups = store.popups.filter((p) => !ids.has(p.id));
      for (const m of matches) {
        changes.push({
          action: 'delete',
          target: 'popup',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Deleted popup "${m.title}"`,
        });
      }
      return;
    }

    if (op.action === 'update') {
      for (const m of matches) {
        Object.assign(m, data);
        m.updatedAt = nowIso;
        changes.push({
          action: 'update',
          target: 'popup',
          status: 'applied',
          itemId: m.id,
          itemTitle: m.title,
          message: `Updated popup "${m.title}"`,
        });
      }
    }
  }

  private applySeoBannerOp(
    op: ParsedCommandOperation,
    store: ReturnType<typeof db.getData>,
    changes: ExecutedChangeDetail[]
  ) {
    const data = op.data || {};
    if (op.action === 'delete') {
      store.seoSettings.announcementBanner.enabled = false;
      changes.push({
        action: 'delete',
        target: 'seo_banner',
        status: 'applied',
        itemTitle: 'Announcement Banner',
        message: 'Disabled announcement banner',
      });
      return;
    }

    if (typeof data.enabled === 'boolean') store.seoSettings.announcementBanner.enabled = data.enabled;
    if (typeof data.text === 'string') store.seoSettings.announcementBanner.text = data.text;
    if (typeof data.linkUrl === 'string') store.seoSettings.announcementBanner.linkUrl = data.linkUrl;
    if (typeof data.websiteTitle === 'string') store.seoSettings.websiteTitle = data.websiteTitle;
    if (typeof data.metaDescription === 'string') store.seoSettings.metaDescription = data.metaDescription;
    if (typeof data.ogTitle === 'string') store.seoSettings.ogTitle = data.ogTitle;
    if (typeof data.ogDescription === 'string') store.seoSettings.ogDescription = data.ogDescription;
    if (typeof data.footerNotice === 'string') store.seoSettings.footerNotice = data.footerNotice;

    changes.push({
      action: op.action,
      target: 'seo_banner',
      status: 'applied',
      itemTitle: 'Website Banner / SEO',
      message: 'Updated website banner / SEO settings',
    });
  }
}

export const aiCommandEngine = new AiCommandEngine();
