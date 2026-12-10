import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_11_SUBJECTS } from './data/defaultSubjects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Detect serverless environment (Vercel, AWS Lambda, Cloud Functions)
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT);

const DATA_DIR = isServerless ? '/tmp/data' : path.resolve(__dirname, 'data');
const STORE_PATH = isServerless ? '/tmp/data/store.json' : path.resolve(DATA_DIR, 'store.json');
const UPLOADS_DIR = isServerless ? '/tmp/uploads' : path.resolve(__dirname, 'uploads');

// Ensure directories exist safely without throwing read-only filesystem errors
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('Notice initializing DATA_DIR:', e);
}

try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('Notice initializing UPLOADS_DIR:', e);
}

export type AdminRole = 'superadmin' | 'editor' | 'reviewer' | 'viewer';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  passwordHash: string;
  isInitialSetupPending: boolean;
  createdAt: string;
  lastLoginAt?: string;
  failedLoginAttempts: number;
  lockoutUntil?: string;
}

export interface AdminSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  ip: string;
  userAgent: string;
}

export interface MaintenanceConfig {
  enabled: boolean;
  title: string;
  message_en: string;
  message_hi: string;
  personal_message_en: string;
  personal_message_hi: string;
  expected_reopening_iso: string;
  timezone: string; // default: 'Asia/Kolkata'
  mini_games?: {
    memory_match: boolean;
    number_puzzle: boolean;
    quick_math: boolean;
    word_scramble: boolean;
  };
  last_updated_at: string;
  last_updated_by: string;
  history: {
    id: string;
    action: 'enabled' | 'disabled' | 'extended' | 'auto_reopened';
    timestamp: string;
    triggered_by: string;
    scheduled_reopening?: string;
    note?: string;
  }[];
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resource: string;
  details?: any;
  ip?: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  submittedAt: string;
  status: 'unread' | 'read' | 'replied' | 'spam';
  notes?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
  status: 'active' | 'unsubscribed';
  preferredCategories?: string[];
}

export interface MediaFile {
  id: string;
  originalName: string;
  fileName: string;
  mimeType: string;
  size: number;
  category: 'images' | 'documents' | 'exam_bulletins' | 'syllabus' | 'other';
  subjectSlug?: string;
  uploadedAt: string;
  uploadedBy: string;
  url: string;
  description?: string;
}

export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  subjectSlug: string;
  topicSlug?: string;
  summary: string;
  content: string; // rich text HTML / markdown
  status: 'draft' | 'under_review' | 'approved' | 'published' | 'archived';
  sourceUrl?: string;
  verifiedBy?: string;
  lastVerifiedDate?: string;
  nextReviewDate?: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  revisions: {
    timestamp: string;
    editedBy: string;
    changeNote: string;
    contentSnapshot: string;
  }[];
}

export interface OpportunityItem {
  id: string;
  type:
    | 'job'
    | 'internship'
    | 'scholarship'
    | 'admission'
    | 'research'
    | 'fellowship'
    | 'conference'
    | 'workshop'
    | 'award'
    | 'event';
  title: string;
  organization: string;
  description: string;
  eligibility: string;
  qualification: string;
  location: string;
  stipendOrSalary?: string;
  openingDate: string;
  deadline: string; // YYYY-MM-DD
  officialNotificationUrl: string;
  applicationUrl: string;
  sourceUrl: string;
  verificationStatus: 'verified' | 'unverified' | 'pending_review';
  publicationStatus: 'published' | 'draft' | 'archived';
  lastVerifiedDate: string;
  nextReviewDate: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExaminationConfig {
  code: 'GAT-B' | 'DBT-JRF' | 'GATE-BT' | 'IIT-JAM' | 'CUET-PG' | 'CSIR-NET';
  fullName: string;
  conductingAgency: string;
  officialPortalUrl: string;
  syllabusSummary: string;
  eligibilitySummary: string;
  examPattern: string;
  durationMinutes: number;
  markingScheme: string;
  importantDatesText: string;
  applicationDeadline?: string; // Optional YYYY-MM-DD explicit deadline for AI countdown monitoring
  verificationDate: string;
  masteryDestinationUrl: string;
  masteryActive: boolean;
  statusNote: string;
  updatedAt: string;
}

export interface SeoSettings {
  websiteTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  siteName?: string;
  tagline?: string;
  officialEmail?: string;
  socialLinks: {
    whatsappChannel: string;
    linkedin?: string;
    linkedinPage?: string;
    telegram?: string;
    twitter?: string;
    youtube?: string;
  };
  announcementBanner: {
    enabled: boolean;
    text: string;
    linkUrl?: string;
  };
  footerNotice: string;
}

export interface EcosystemSettings {
  home: string;
  examsPortal: string;
  gatB?: string;
  dbtJrf?: string;
  gateBt?: string;
  iitJam?: string;
  cuetPg?: string;
  csirNet?: string;
  gatBCourse?: string;
  dbtJrfDestination?: string;
  gateBtDestination?: string;
  jamDestination?: string;
  cuetDestination?: string;
  netDestination?: string;
  activeFlags: {
    home?: boolean;
    examsPortal?: boolean;
    gatB?: boolean;
    dbtJrf?: boolean;
    gateBt?: boolean;
    iitJam?: boolean;
    cuetPg?: boolean;
    csirNet?: boolean;
    navbarLink?: boolean;
    homepageBanner?: boolean;
    examButtons?: boolean;
    subjectPracticeLinks?: boolean;
  };
  updatedAt?: string;
}

export interface NewsDispatchItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  content: string | string[];
  sourceName?: string;
  sourceOutlet?: string;
  sourceUrl?: string;
  publishedDate: string;
  isFeatured?: boolean;
  isVerified?: boolean;
  isPublished?: boolean;
  status?: 'published' | 'draft' | 'archived';
  keyTakeaways?: string[];
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SecurityPolicyConfig {
  sessionTimeoutHours: number;
  maxFailedAttempts: number;
  lockoutDurationMinutes: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PopupButton {
  id: string;
  label: string;
  url: string;
  color: string;
  style: 'solid' | 'outline' | 'ghost';
  openInNewTab: boolean;
  enabled: boolean;
}

export interface WebsitePopup {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  bgColor: string; // e.g. '#ffffff' or dark
  textColor: string; // e.g. '#0f172a'
  position: 'center_modal' | 'toast_bottom_right' | 'toast_bottom_left' | 'top_banner' | 'bottom_banner';
  size: 'small' | 'medium' | 'large' | 'full';
  borderRadius: 'none' | 'rounded-lg' | 'rounded-xl' | 'rounded-2xl';
  startDateTime?: string;
  expiryDateTime?: string;
  displayDuration: number; // 0 = manual, or seconds 5, 10, 15, 30
  frequency: 'once_per_session' | 'once_per_visitor' | 'every_page';
  enabled: boolean;
  showCancelButton: boolean;
  cancelButtonText?: string;
  buttons: PopupButton[];
  targetRoutes?: string[]; // Route prefixes where popup may render (empty/undefined = global)
  excludeHome?: boolean; // Strictly block rendering on '/' Home page
  fieldCategory?: string; // e.g. 'Exams', 'Jobs', 'Internships', 'Admissions', 'Scholarships', 'Conferences, Workshops & Awards'
  deadlineDate?: string; // YYYY-MM-DD deadline being alerted
  sourceEntityKey?: string; // Deterministic source identifier e.g. 'opp:opp-01'
  isAiDeadlineAlert?: boolean; // Managed automatically by AI Deadline Monitor
  createdAt: string;
  updatedAt: string;
}

export type BannerPlacement = 'above_footer' | 'dashboard_top';
export type BannerSizePreset = 'small' | 'medium' | 'large' | 'custom';

export interface BannerCustomDimensions {
  widthValue: number;
  widthUnit: 'px' | '%';
  heightPx: number;
  maxWidthValue: number;
  maxWidthUnit: 'px' | '%';
  paddingX: number;
  paddingY: number;
  marginY: number;
}

export interface WebsiteBanner {
  id: string;
  name: string;
  placement: BannerPlacement;
  enabled: boolean;
  isPrimary: boolean;
  sizePreset: BannerSizePreset;
  customDimensions: BannerCustomDimensions;
  sponsoredLabel: string;
  bannerText: string;
  buttonText: string;
  destinationUrl: string;
  bgColor?: string;
  textColor?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopicItem {
  id: string;
  slug: string;
  title: { en: string; hinglish: string };
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  readTimeMin: number;
  orderIndex: number;
  isPublished: boolean;
  contentEn?: string;
  contentHinglish?: string;
  keyPoints?: string[];
  references?: string[];
}

export interface ChapterItem {
  id: string;
  chapterNumber: number;
  title: { en: string; hinglish: string };
  topics: TopicItem[];
}

export interface UnitItem {
  id: string;
  unitNumber: number;
  title: { en: string; hinglish: string };
  chapters: ChapterItem[];
}

export interface SubjectItem {
  id: string;
  slug: string;
  name: { en: string; hinglish: string };
  description: { en: string; hinglish: string };
  icon: string;
  unitsCount: number;
  topicsCount: number;
  orderIndex: number;
  isPublished: boolean;
  overview: { en: string; hinglish: string };
  learningObjectives: { en: string[]; hinglish: string[] };
  keyFormulas?: { name: string; formula: string; description: { en: string; hinglish: string } }[];
  references: { citation: string; type: string; year?: number }[];
  units: UnitItem[];
  updatedAt?: string;
}

// -----------------------------------------------------------------------------
// AUTONOMOUS AI SYSTEM INTERFACES
// -----------------------------------------------------------------------------

export type AiProviderId = 'gemini' | 'groq' | 'openrouter' | 'ollama_gemma' | 'ollama_qwen';
export type AiOperatingMode = 'research_only' | 'review_mode' | 'controlled_autonomous';

export interface AiProviderConfig {
  enabled: boolean;
  model: string;
  priorityOrder: number;
  lastTestedAt?: string;
  isOperational?: boolean;
  statusNote?: string;
  inCooldownUntil?: number;
  consecutiveErrors?: number;
}

export interface AiConfig {
  operatingMode: AiOperatingMode; // 'research_only' (default) | 'review_mode' | 'controlled_autonomous'
  activeProvider: AiProviderId; // 'gemini' (default)
  providerPriorities: AiProviderId[];
  providerSettings: Record<AiProviderId, AiProviderConfig>;
  monthlyBudgetINR: number; // strictly 0 (Zero Paid Fallback Policy)
  monthlyUsageRequests: number;
  monthlyTokensUsed: number;
  lastUsageResetMonth: string;
  tavilyEnabled: boolean;
  ollamaBaseUrl: string; // default: 'http://localhost:11434'
  autoScheduleEnabled: boolean;
  dailyCheckHourUtc: number; // default: 3 (8:30 AM IST)
  maxItemsPerResearchRun: number; // default: 8
}

export type VerificationStatus =
  | 'Verified Official'
  | 'Official Source Found – Further Review Needed'
  | 'Unverified'
  | 'Conflicting Information'
  | 'Expired'
  | 'Withdrawn'
  | 'Source Unavailable';

export interface ResearchRecord {
  id: string;
  title: string;
  category: 'job' | 'internship' | 'scholarship' | 'admission' | 'research' | 'fellowship' | 'conference' | 'exam' | 'news' | 'scientific';
  institution: string;
  originalSourceUrl: string;
  notificationUrlOrPdf: string;
  publicationDate?: string;
  applicationOpeningDate?: string;
  applicationDeadline?: string; // YYYY-MM-DD
  eligibility?: string;
  stipendOrFunding?: string;
  location?: string;
  duration?: string;
  officialApplicationLink?: string;
  lastCheckedAt: string;
  lastUpdatedAt: string;
  verificationStatus: VerificationStatus;
  evidenceNotes: string;
  sourceMetadata: Record<string, any>;
  discoveredByProvider: string;
  isPublishedToLive: boolean;
  liveEntityId?: string;
}

export interface ExamChangeProposal {
  id: string;
  examCode: 'GAT-B' | 'DBT-JRF' | 'GATE-BT' | 'IIT-JAM' | 'CUET-PG' | 'CSIR-NET';
  examName: string;
  field: string;
  currentValue: string;
  proposedValue: string;
  officialSourceUrl: string;
  evidence: string;
  status: 'pending_review' | 'approved' | 'rejected';
  detectedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ContentProposal {
  id: string;
  targetSection: 'opportunities' | 'articles' | 'exams' | 'news' | 'lab_zone' | 'subjects';
  title: string;
  summary: string;
  currentContent?: string;
  proposedContent: string;
  diffSummary: string;
  sourceUrl: string;
  verificationStatus: VerificationStatus;
  status: 'draft' | 'pending_review' | 'approved_and_published' | 'rejected' | 'rolled_back';
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  publishedBy?: string;
  previousSnapshot?: string;
}

export interface WeeklyDispatchDraft {
  id: string;
  weekNumber: number;
  year: number;
  title: string;
  publishedAt?: string;
  status: 'draft' | 'ready_for_review' | 'published';
  summaryText: string;
  highlights: {
    jobs: { id: string; title: string; organization: string; deadline: string; url: string }[];
    internships: { id: string; title: string; organization: string; deadline: string; url: string }[];
    fellowships: { id: string; title: string; organization: string; deadline: string; url: string }[];
    exams: { code: string; title: string; update: string; url: string }[];
    news: { headline: string; summary: string; source: string }[];
  };
  fullDraftHtml: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiActivityLog {
  id: string;
  timestamp: string;
  providerUsed: string;
  action: string;
  taskType: string;
  sourcesChecked: string[];
  recordsFound: number;
  status: 'success' | 'warning' | 'failed' | 'paused';
  details?: any;
  costINR: number; // Always 0
}

export interface TaskCheckpoint {
  id: string;
  taskType: string;
  lastStep: string;
  savedAt: string;
  state: any;
  status: 'idle' | 'running' | 'paused' | 'failed' | 'completed';
  error?: string;
}

export interface AssistantConfig {
  enabled: boolean;
  voiceEnabled: boolean;
  assistantName: string;
  welcomeMessageEn: string;
  welcomeMessageHinglish: string;
  voiceWelcomeHinglish: string;
  preferredProvider: 'auto_failover' | 'gemini' | 'groq' | 'openrouter' | 'ollama_gemma' | 'ollama_qwen';
  aiModel: string;
  voiceModel: string;
  transcribeModel: string;
  voiceGender: 'male';
  voiceName: string;
  speakingSpeed: number;
  voiceTtsMode: 'gemini_tts' | 'browser_fallback';
  syncWithAdminAiConfig: boolean;
  responseStyle: 'concise' | 'balanced' | 'detailed';
  strictBioScienceFocus: boolean;
  allowGuestAccess: boolean;
  maxMessageLength: number;
  maxHistoryTurns: number;
  maxVoiceResponseChars: number;
  rateLimitPerMinute: number;
  dailyMessageCap: number;
  maxConcurrentVoiceSessions: number;
  customSystemBehavior: string;
  updatedAt: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: 'text' | 'voice';
  provider?: string;
  model?: string;
  timestamp: string;
}

export interface AssistantConversation {
  id: string;
  ownerHash: string;
  ownerType: 'member' | 'guest';
  title: string;
  messages: AssistantMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AssistantStats {
  totalChatSessions: number;
  totalMessages: number;
  totalVoiceSessions: number;
  totalTtsRequests: number;
  totalTranscribeRequests: number;
  rateLimitedCount: number;
  lastActivityAt: string | null;
}

// -----------------------------------------------------------------------------
// BIOSCIENCE WEEKLY EDITION INTERFACES
// -----------------------------------------------------------------------------

export type WeeklyEditionSectionKey =
  | '01_big_discovery'
  | '02_research_spotlight'
  | '03_breakthrough_explained'
  | '04_industry_watch'
  | '05_student_corner'
  | '06_tool_of_the_week'
  | '07_weekly_challenge';

export type WeeklyEditionStatus =
  | 'scheduled'
  | 'researching'
  | 'sources_collected'
  | 'verifying'
  | 'editorial_review'
  | 'ready_for_publish'
  | 'published'
  | 'delayed'
  | 'failed'
  | 'archived';

export type WeeklySourceType =
  | 'peer_reviewed'
  | 'preprint'
  | 'institutional_report'
  | 'official_programme'
  | 'press_release'
  | 'official_tool_docs';

export interface WeeklyEditionSource {
  id: string;
  sectionKey: WeeklyEditionSectionKey | 'general';
  title: string;
  url: string;
  domain: string;
  sourceType: WeeklySourceType;
  publisherOrJournal: string;
  publicationDate?: string;
  doi?: string;
  accessibilityStatus: 'accessible' | 'unverified' | 'unreachable';
  httpStatus?: number;
  checkedAt: string;
  isPreprint: boolean;
  isPressRelease: boolean;
  excerptSummary?: string;
}

export interface WeeklyEditionSection {
  id: string;
  sectionKey: WeeklyEditionSectionKey;
  sectionNumber: string;
  label: string;
  title: string;
  subtitle?: string;
  summary: string;
  bodyMarkdown: string;
  metadata: Record<string, any>;
  sourceIds: string[];
  verificationStatus: 'verified' | 'partially_verified' | 'unverified' | 'no_verified_data';
  verificationNotes: string;
  aiGenerated: boolean;
  updatedAt: string;
}

export interface WeeklyEditionVerificationLog {
  id: string;
  editionId: string;
  passName:
    | 'pass_a_factual_grounding'
    | 'pass_b_secondary_crosscheck'
    | 'pass_c_rigor_limitations'
    | 'editorial_quality_review'
    | 'manual_verification';
  status: 'passed' | 'passed_with_warnings' | 'failed';
  summary: string;
  warnings: string[];
  checkedSourcesCount: number;
  providerUsed: string;
  executedAt: string;
}

export interface WeeklyEdition {
  id: string;
  issueNumber: number;
  editionWeekKey: string;
  editionWeekLabel: string;
  title: string;
  subtitle: string;
  editorialIntro: string;
  coverImageUrl: string;
  coverImageCaption?: string;
  topicTags: string[];
  researchCategory: string;
  readingTimeMinutes: number;
  status: WeeklyEditionStatus;
  publishedAt?: string;
  scheduledForIst?: string;
  aiCuratedLabel: string;
  aiDisclosureText: string;
  verificationSummary: {
    passesCompleted: string[];
    totalSourcesChecked: number;
    accessibleSourcesCount: number;
    warningCount: number;
    warnings: string[];
    verifiedAt?: string;
  };
  sections: WeeklyEditionSection[];
  sources: WeeklyEditionSource[];
  verificationLogs: WeeklyEditionVerificationLog[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyEditionJob {
  id: string;
  editionWeekKey: string;
  editionId?: string;
  triggerType:
    | 'scheduled_tuesday_ist'
    | 'manual_admin'
    | 'cron_webhook'
    | 'manual_retry'
    | 'section_regeneration';
  status: Exclude<WeeklyEditionStatus, 'archived'>;
  startedAt: string;
  completedAt?: string;
  retryCount: number;
  maxRetries: number;
  providerUsed?: string;
  errorMessage?: string;
  warnings: string[];
  stepsLog: {
    step: string;
    timestamp: string;
    status: 'ok' | 'warn' | 'fail';
    detail: string;
  }[];
}

export interface WeeklyEditionSettings {
  autoGenerateEnabled: boolean;
  autoPublishEnabled: boolean;
  adminReviewRequired: boolean;
  scheduleDay: 'Tuesday';
  windowStartIst: string;
  windowEndIst: string;
  timezone: 'Asia/Kolkata';
  maxRetries: number;
  researchWindowDays: number;
  minSourcesPerSection: number;
  preferredProvider: 'auto_failover' | 'gemini' | 'groq' | 'openrouter' | 'ollama_gemma' | 'ollama_qwen';
  enabledSections: Record<WeeklyEditionSectionKey, boolean>;
  updatedAt: string;
  updatedBy: string;
}

export interface WeeklyEditionBookmark {
  id: string;
  userId: string;
  userEmail: string;
  editionId: string;
  issueNumber: number;
  title: string;
  savedAt: string;
}

export interface WeeklyEditionNotification {
  id: string;
  type: 'published' | 'delayed' | 'failed' | 'ready_for_review';
  editionWeekKey: string;
  issueNumber?: number;
  editionId?: string;
  headline: string;
  message: string;
  createdAt: string;
}

export interface SystemSetupState {
  completed: boolean;
  completedAt?: string;
  lockedByUserId?: string;
  setupMethod?: 'initial_wizard' | 'env_password' | 'legacy_migration';
}

export interface DataStore {
  systemSetup: SystemSetupState;
  adminUsers: AdminUser[];
  adminSessions: AdminSession[];
  maintenance: MaintenanceConfig;
  auditLogs: AuditLog[];
  contactSubmissions: ContactSubmission[];
  newsletterSubscribers: NewsletterSubscriber[];
  mediaFiles: MediaFile[];
  articles: ArticleItem[];
  opportunities: OpportunityItem[];
  examinations: ExaminationConfig[];
  seoSettings: SeoSettings;
  ecosystemSettings: EcosystemSettings;
  newsItems: NewsDispatchItem[];
  securityPolicy: SecurityPolicyConfig;
  popups: WebsitePopup[];
  banners: WebsiteBanner[];
  subjects: SubjectItem[];
  aiConfig: AiConfig;
  aiResearchQueue: ResearchRecord[];
  aiExamProposals: ExamChangeProposal[];
  aiContentProposals: ContentProposal[];
  aiWeeklyDispatches: WeeklyDispatchDraft[];
  aiActivityLogs: AiActivityLog[];
  aiTaskCheckpoints: TaskCheckpoint[];
  dismissedDeadlinePopupKeys?: string[];
  assistantConfig: AssistantConfig;
  assistantConversations: AssistantConversation[];
  assistantStats: AssistantStats;
  weeklyEditions: WeeklyEdition[];
  weeklyEditionJobs: WeeklyEditionJob[];
  weeklyEditionSettings: WeeklyEditionSettings;
  weeklyEditionBookmarks: WeeklyEditionBookmark[];
  weeklyEditionNotifications: WeeklyEditionNotification[];
}

export function createDefaultAssistantConfig(): AssistantConfig {
  return {
    enabled: true,
    voiceEnabled: true,
    assistantName: 'BioScience Mastery Virtual Assistant',
    welcomeMessageEn:
      "Hello! I'm the BioScience Mastery Virtual Assistant. You can ask me anything in Hindi, Hinglish or English. How can I help you today?",
    welcomeMessageHinglish:
      'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Aap mujhse Hindi, Hinglish ya English mein kuch bhi pooch sakte hain. Bataiye, main aapki kya help kar sakta hoon?',
    voiceWelcomeHinglish:
      'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Aap mujhse Hindi, Hinglish ya English mein kuch bhi pooch sakte hain. Bataiye, main aapki kya help kar sakta hoon?',
    preferredProvider: 'auto_failover',
    aiModel: 'gemini-4-hydrogen',
    voiceModel: 'gemini-3.8-flash-lite-tts',
    transcribeModel: 'gemini-3.5-transcribe',
    voiceGender: 'male',
    voiceName: 'Charon',
    speakingSpeed: 1.0,
    voiceTtsMode: 'gemini_tts',
    syncWithAdminAiConfig: true,
    responseStyle: 'balanced',
    strictBioScienceFocus: false,
    allowGuestAccess: true,
    maxMessageLength: 1500,
    maxHistoryTurns: 14,
    maxVoiceResponseChars: 420,
    rateLimitPerMinute: 18,
    dailyMessageCap: 120,
    maxConcurrentVoiceSessions: 12,
    customSystemBehavior: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultAssistantStats(): AssistantStats {
  return {
    totalChatSessions: 0,
    totalMessages: 0,
    totalVoiceSessions: 0,
    totalTtsRequests: 0,
    totalTranscribeRequests: 0,
    rateLimitedCount: 0,
    lastActivityAt: null,
  };
}

export function createDefaultWeeklyEditionSettings(): WeeklyEditionSettings {
  return {
    autoGenerateEnabled: true,
    autoPublishEnabled: false,
    adminReviewRequired: true,
    scheduleDay: 'Tuesday',
    windowStartIst: '06:00',
    windowEndIst: '07:00',
    timezone: 'Asia/Kolkata',
    maxRetries: 3,
    researchWindowDays: 7,
    minSourcesPerSection: 1,
    preferredProvider: 'auto_failover',
    enabledSections: {
      '01_big_discovery': true,
      '02_research_spotlight': true,
      '03_breakthrough_explained': true,
      '04_industry_watch': true,
      '05_student_corner': true,
      '06_tool_of_the_week': true,
      '07_weekly_challenge': true,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  };
}

export function createDefaultBanners(): WebsiteBanner[] {
  return [];
}

function createSeedCatalogOpportunities(): OpportunityItem[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'job-biocon-qa-02',
      type: 'job',
      title: 'Quality Assurance Executive – Biologics & Biosimilars',
      organization: 'Biocon Biologics Ltd.',
      description: 'Review of recombinant protein manufacturing deviation reports, change controls, CAPA management, and validation protocols for monoclonal antibody fill-finish lines.',
      eligibility: 'B.Tech / M.Sc. in Biotechnology or Biochemistry with knowledge of cGMP, US-FDA 21 CFR Part 211, and batch manufacturing records (BMR).',
      qualification: 'B.Tech / M.Sc. in Biotechnology, Biochemistry, or Industrial Microbiology',
      location: 'Bengaluru, Karnataka',
      stipendOrSalary: 'Industry standard package (contact corporate recruiter)',
      openingDate: '2026-10-01',
      deadline: 'Rolling',
      officialNotificationUrl: 'https://www.biocon.com/careers/',
      applicationUrl: 'https://www.biocon.com/careers/',
      sourceUrl: 'https://www.biocon.com/careers/',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-syngene-ra-01',
      type: 'job',
      title: 'Research Associate – Upstream Cell Culture & Microbial Fermentation',
      organization: 'Syngene International Ltd.',
      description: 'Execution of fed-batch fermentation runs, dissolved oxygen/pH monitoring, metabolic byproduct quantification, and seed train expansion.',
      eligibility: 'M.Sc./M.Tech with laboratory experience in mammalian (CHO) suspension cell culture or microbial fermentation (E. coli, Pichia) in benchtop bioreactors (3L to 10L).',
      qualification: 'M.Sc. / M.Tech in Biotechnology, Biochemical Engineering, or Industrial Microbiology',
      location: 'Bengaluru, Karnataka',
      stipendOrSalary: 'Industry standard package (contact corporate recruiter)',
      openingDate: '2026-10-10',
      deadline: 'Rolling',
      officialNotificationUrl: 'https://www.syngeneintl.com/careers/',
      applicationUrl: 'https://www.syngeneintl.com/careers/',
      sourceUrl: 'https://www.syngeneintl.com/careers/',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-igib-jrf-03',
      type: 'job',
      title: 'Project Staff / JRF – Genomics Research (Rolling Repository)',
      organization: 'CSIR - Institute of Genomics and Integrative Biology (IGIB), Delhi',
      description: 'General empanelment portal for project JRFs in targeted sequencing, variant interpretation, and experimental biology.',
      eligibility: 'M.Sc. in Biotechnology, Genetics, or Biochemistry with valid CSIR-UGC NET, GAT-B, DBT-BET, or GATE score.',
      qualification: 'M.Sc. in Life Sciences / Biotechnology / Genetics / Bioinformatics with national eligibility',
      location: 'New Delhi, Delhi',
      stipendOrSalary: '₹37,000 + 24% HRA per month (As per CSIR guidelines for JRF)',
      openingDate: '2026-10-15',
      deadline: 'Rolling',
      officialNotificationUrl: 'https://www.igib.res.in/career/project-staff',
      applicationUrl: 'https://www.igib.res.in/career/project-staff',
      sourceUrl: 'https://www.igib.res.in',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-actrec-winter-04',
      type: 'job',
      title: 'Scientific Assistant / Project Associate – Bioinformatics Pipeline',
      organization: 'Tata Memorial Centre - ACTREC, Navi Mumbai',
      description: 'Automated processing of whole-genome and RNA-seq data from pediatric oncology trials.',
      eligibility: 'Post-graduate degree in Bioinformatics or B.Tech with demonstrated competency in Nextflow, Python, Linux scripting, and somatic mutation calling pipelines.',
      qualification: 'M.Sc. / B.Tech in Bioinformatics, Computational Biology, or Biotechnology',
      location: 'Navi Mumbai, Maharashtra',
      stipendOrSalary: '₹25,000 - ₹35,000 per month (Consolidated)',
      openingDate: '2026-10-12',
      deadline: 'Rolling',
      officialNotificationUrl: 'https://actrec.gov.in/careers',
      applicationUrl: 'https://actrec.gov.in/careers',
      sourceUrl: 'https://actrec.gov.in/careers',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-nii-jrf-01',
      type: 'job',
      title: 'Junior Research Fellow (JRF) – Cancer Genomics & Cell Signaling',
      organization: 'National Institute of Immunology (NII), New Delhi',
      description: 'Investigation of receptor tyrosine kinase mutations in chemoresistant lung carcinomas using CRISPR-Cas9 knockout models.',
      eligibility: 'M.Sc. in Biotechnology / Biochemistry / Life Sciences with CSIR-UGC NET / GAT-B / DBT-BET / GATE qualification.',
      qualification: 'M.Sc. in Biotechnology / Biochemistry / Life Sciences with national test score',
      location: 'New Delhi, Delhi',
      stipendOrSalary: '₹37,000 + 24% HRA per month (As per DST/DBT OM)',
      openingDate: '2026-03-25',
      deadline: '2026-04-15',
      officialNotificationUrl: 'https://www.nii.res.in/careers',
      applicationUrl: 'https://www.nii.res.in/careers',
      sourceUrl: 'https://www.nii.res.in/careers',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-ils-proj-assoc-03',
      type: 'job',
      title: 'Project Associate-I – Plant-Microbe Symbiosis & Metagenomics',
      organization: 'Institute of Life Sciences (DBT-ILS), Bhubaneswar',
      description: 'Field soil sampling, 16S/ITS rRNA amplicon sequencing library preparation, and QIIME2 bioinformatics analysis.',
      eligibility: 'M.Sc. in Biotechnology, Botany, or Microbiology. Preference for candidates with hands-on NGS metagenomic profiling and root microbiome culture.',
      qualification: 'M.Sc. in Biotechnology, Botany, or Microbiology',
      location: 'Bhubaneswar, Odisha',
      stipendOrSalary: '₹31,000 + 16% HRA (with CSIR/DBT/GATE) or ₹25,000 + HRA',
      openingDate: '2026-03-30',
      deadline: '2026-04-22',
      officialNotificationUrl: 'https://www.ils.res.in/advertisements',
      applicationUrl: 'https://www.ils.res.in/advertisements',
      sourceUrl: 'https://www.ils.res.in/advertisements',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-serum-qc-04',
      type: 'job',
      title: 'Quality Control Officer – Recombinant Vaccines Batch Release',
      organization: 'Serum Institute of India Pvt. Ltd.',
      description: 'Routine analytical testing of bulk drug substance and finished vials for recombinant polysaccharide-protein conjugate vaccines under WHO-GMP compliance.',
      eligibility: 'M.Sc. in Biotechnology, Virology, or Microbiology. Expertise in endotoxin testing (LAL assay), SDS-PAGE, ELISA, and antigen potency assays.',
      qualification: 'M.Sc. in Biotechnology, Virology, or Microbiology',
      location: 'Pune, Maharashtra',
      stipendOrSalary: '₹5.0 - ₹7.2 Lakhs Per Annum',
      openingDate: '2026-03-27',
      deadline: '2026-04-30',
      officialNotificationUrl: 'https://www.seruminstitute.com/careers',
      applicationUrl: 'https://www.seruminstitute.com/careers',
      sourceUrl: 'https://www.seruminstitute.com/careers',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-cdri-tech-06',
      type: 'job',
      title: 'Technical Assistant – High-Resolution Mass Spectrometry (HRMS)',
      organization: 'CSIR - Central Drug Research Institute (CDRI), Lucknow',
      description: 'Operation, sample preparation, and maintenance of Orbitrap and Q-TOF mass spectrometers for metabolomics profiling and peptide mapping.',
      eligibility: '1st Class B.Sc. with Science or B.Tech/M.Sc. in Biotechnology/Analytical Chemistry with 1-year experience in LC-MS/MS or HPLC operation.',
      qualification: '1st Class B.Sc. with Science or B.Tech/M.Sc. in Biotechnology/Analytical Chemistry',
      location: 'Lucknow, Uttar Pradesh',
      stipendOrSalary: 'Pay Level 6 (₹35,400 - ₹1,12,400 as per 7th CPC)',
      openingDate: '2025-11-25',
      deadline: '2025-12-26',
      officialNotificationUrl: 'https://www.cdri.res.in/recruitment',
      applicationUrl: 'https://www.cdri.res.in/recruitment',
      sourceUrl: 'https://www.cdri.res.in/recruitment',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'job-drreddy-res-08',
      type: 'job',
      title: 'Scientist I – Cell Line Development & Expression Systems',
      organization: "Dr. Reddy's Laboratories - Biologics Division",
      description: 'High-throughput single-cell cloning using FACS / Solentim Cell Metric, methotrexate (MTX) amplification, and clone stability assessment over 60 generations.',
      eligibility: 'Ph.D. or M.Sc. + 4 years experience in Biotechnology / Molecular Biology.',
      qualification: 'Ph.D. or M.Sc. + 4 years experience in Biotechnology / Molecular Biology',
      location: 'Hyderabad, Telangana',
      stipendOrSalary: '₹9.0 - ₹13.5 Lakhs Per Annum',
      openingDate: '2026-03-26',
      deadline: '2026-05-05',
      officialNotificationUrl: 'https://careers.drreddys.com',
      applicationUrl: 'https://careers.drreddys.com',
      sourceUrl: 'https://careers.drreddys.com',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'intern-biocon-academy',
      type: 'internship',
      title: 'Biocon Academy Industry Immersion Training & Fellowship',
      organization: 'Biocon Academy in collaboration with Keck Graduate Institute (USA)',
      description: 'Rigorous industrial curriculum encompassing upstream fermentation, downstream purification, regulatory compliance, quality control, and biomanufacturing scale-up.',
      eligibility: 'Graduates/postgraduates in B.Tech/B.E./M.Sc. Biotechnology, Microbiology, Biochemistry with minimum 60% aggregate marks.',
      qualification: 'B.Tech / B.E. / M.Sc. in Biotechnology, Microbiology, or Biochemistry',
      location: 'Bengaluru, Karnataka',
      stipendOrSalary: 'Up to 75% Biocon Merit Scholarship on tuition fees',
      openingDate: '2026-09-15',
      deadline: '2026-11-25',
      officialNotificationUrl: 'https://www.bioconacademy.com/programs',
      applicationUrl: 'https://www.bioconacademy.com/programs',
      sourceUrl: 'https://www.bioconacademy.com',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'intern-csir-srtp',
      type: 'internship',
      title: 'CSIR Summer Research Training Programme (CSIR-SRTP)',
      organization: 'Council of Scientific & Industrial Research (CSIR India)',
      description: 'Historical reference entry — official 2026 notification not yet released by CSIR-HRDG.',
      eligibility: 'Students pursuing M.Sc., B.Tech, M.Tech in Biotechnology, Microbiology, or Bioinformatics.',
      qualification: 'M.Sc., B.Tech, M.Tech students across Life Sciences',
      location: 'Participating CSIR laboratories',
      stipendOrSalary: 'Institutional mentorship and certification',
      openingDate: 'Not Notified',
      deadline: 'Not Notified',
      officialNotificationUrl: 'https://www.csir.res.in',
      applicationUrl: 'https://www.csir.res.in',
      sourceUrl: 'https://www.csir.res.in',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'intern-iitb-srfp',
      type: 'internship',
      title: 'IIT Bombay Summer Research Internship Award (BSBE Department)',
      organization: 'Department of Biosciences and Bioengineering, IIT Bombay',
      description: 'Hands-on immersion in computational biophysics, biomaterials for tissue engineering, microfluidics lab-on-a-chip, or protein crystallography.',
      eligibility: 'Pre-final year undergraduate (B.Tech 3rd year / Integrated M.Sc. 4th year) with top 10% class rank.',
      qualification: 'Pre-final year B.Tech / Integrated M.Sc. in Biotechnology or Bioengineering',
      location: 'Mumbai, Maharashtra',
      stipendOrSalary: '₹15,000 total stipend + on-campus hostel accommodation',
      openingDate: '2026-02-15',
      deadline: '2026-03-31',
      officialNotificationUrl: 'https://www.bio.iitb.ac.in',
      applicationUrl: 'https://www.bio.iitb.ac.in',
      sourceUrl: 'https://www.bio.iitb.ac.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'intern-tifr-vsrp',
      type: 'internship',
      title: "TIFR Visiting Students' Research Programme (VSRP 2026 in Biology)",
      organization: 'Tata Institute of Fundamental Research (TIFR), Mumbai & NCBS Bengaluru',
      description: 'Exploration of fundamental biological mechanisms: neurobiology, cytoskeletal mechanics, single-molecule fluorescence, and developmental genetics.',
      eligibility: 'Pre-final year M.Sc. / B.Tech / Integrated M.Sc. students in Life Sciences.',
      qualification: 'Pre-final year M.Sc. / B.Tech / Integrated M.Sc. in Life Sciences',
      location: 'Mumbai, Maharashtra & Bengaluru, Karnataka',
      stipendOrSalary: '₹7,000 per month + accommodation and travel reimbursement',
      openingDate: '2026-01-10',
      deadline: '2026-02-28',
      officialNotificationUrl: 'https://www.tifr.res.in/~vsrp/',
      applicationUrl: 'https://www.tifr.res.in/~vsrp/',
      sourceUrl: 'https://www.tifr.res.in/~vsrp/',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'intern-iisc-fellowship',
      type: 'internship',
      title: 'IISc Summer Fellowship for SC/ST and Merit Students in Life Sciences',
      organization: 'Division of Biological Sciences, Indian Institute of Science (IISc), Bengaluru',
      description: 'Mentored research at IISc laboratories including MBU, Biochemistry, and Centre for Ecological Sciences.',
      eligibility: 'Students studying 1st year M.Sc. or 3rd year B.Tech in Biotechnology, Microbiology, or Biochemistry.',
      qualification: '1st year M.Sc. or 3rd year B.Tech in Biotechnology or Biochemistry',
      location: 'Bengaluru, Karnataka',
      stipendOrSalary: '₹5,000 stipend + sleeper class train fare and free hostel stay',
      openingDate: '2026-03-15',
      deadline: '2026-04-20',
      officialNotificationUrl: 'https://iisc.ac.in/events/summer-fellowship-programme-for-sc-st-students/',
      applicationUrl: 'https://iisc.ac.in/events/summer-fellowship-programme-for-sc-st-students/',
      sourceUrl: 'https://iisc.ac.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'adm-jgeebils-tifr',
      type: 'admission',
      title: 'JGEEBILS (Joint Graduate Entrance Examination for Biology & Interdisciplinary Life Sciences 2027)',
      organization: 'Tata Institute of Fundamental Research (TIFR, NCBS Bengaluru, DBS Mumbai) & Partner IISERs',
      description: 'National shared entrance examination coordinated by NCBS/TIFR for Ph.D. and Integrated Ph.D. programs.',
      eligibility: 'B.Sc. / B.Tech / M.Sc. in basic sciences or engineering.',
      qualification: 'B.Sc. / B.Tech / B.Pharm / M.Sc. in Basic Science, Technology, or Medicine',
      location: 'Bengaluru, Mumbai, Hyderabad, Pune, Mohali',
      stipendOrSalary: '₹37,000/month (pre-candidacy) / ₹42,000/month (post-candidacy)',
      openingDate: 'Not Notified',
      deadline: 'Tentative (Official 2027 Bulletin Awaited)',
      officialNotificationUrl: 'https://www.ncbs.res.in/academic/admissions-JGEEBILS',
      applicationUrl: 'https://www.ncbs.res.in/academic/admissions-JGEEBILS',
      sourceUrl: 'https://www.ncbs.res.in',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sch-dst-inspire',
      type: 'scholarship',
      title: 'DST-INSPIRE Faculty & Ph.D. Fellowship in Life Sciences (Call 2026)',
      organization: 'Department of Science and Technology (DST), Ministry of Science & Technology',
      description: 'National program facilitating top university rank holders directly pursuing doctoral degrees.',
      eligibility: 'First Rank Holders in Post-Graduate examinations in Basic & Applied Sciences or INSPIRE Scholars with 65% marks.',
      qualification: '1st Rank University Post-Graduate or Bachelor in Science/Engineering',
      location: 'Recognized Indian Universities and National Laboratories',
      stipendOrSalary: '₹37,000/month + HRA + ₹20,000 annual contingency grant',
      openingDate: '2026-08-15',
      deadline: '2026-10-15',
      officialNotificationUrl: 'https://online-inspire.gov.in',
      applicationUrl: 'https://online-inspire.gov.in',
      sourceUrl: 'https://online-inspire.gov.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sch-icmr-jrf',
      type: 'scholarship',
      title: 'ICMR Junior Research Fellowship (ICMR-JRF in Biomedical Sciences 2026)',
      organization: 'Indian Council of Medical Research (ICMR) & PGIMER Chandigarh',
      description: 'National examination allocating 120 fellowships in Biomedical Sciences for doctoral research.',
      eligibility: 'M.Sc./M.A. in Life Sciences, Biotechnology, Genetics, or Biochemistry with minimum 55% marks.',
      qualification: 'M.Sc./M.A. in Life Sciences, Biotechnology, Genetics, or Biochemistry',
      location: 'Medical colleges, ICMR institutes, and national biomedical centers',
      stipendOrSalary: '₹37,000/month (JRF) + HRA + ₹20,000 annual contingency grant',
      openingDate: '2026-05-15',
      deadline: '2026-06-20',
      officialNotificationUrl: 'https://main.icmr.nic.in/content/junior-research-fellowships-jrf',
      applicationUrl: 'https://main.icmr.nic.in/content/junior-research-fellowships-jrf',
      sourceUrl: 'https://main.icmr.nic.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'adm-iisc-phd',
      type: 'admission',
      title: 'IISc Bengaluru Ph.D. & Integrated Ph.D. Admissions in Biological Sciences (2026 Cycle)',
      organization: 'Division of Biological Sciences, Indian Institute of Science (IISc), Bengaluru',
      description: 'Doctoral and Integrated Ph.D. admissions across MRDG, MBU, Biochemistry, MCB, and CES.',
      eligibility: 'Valid GATE (BT/XL/EY), CSIR-UGC NET JRF, DBT-BET JRF, or IIT-JAM (BT/BL).',
      qualification: 'Bachelor or Master degree in Biological Sciences / Biotechnology',
      location: 'IISc Campus, Bengaluru, Karnataka',
      stipendOrSalary: '₹37,000/month JRF / ₹42,000/month SRF',
      openingDate: '2026-02-01',
      deadline: '2026-03-24',
      officialNotificationUrl: 'https://admissions.iisc.ac.in',
      applicationUrl: 'https://admissions.iisc.ac.in',
      sourceUrl: 'https://iisc.ac.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'adm-jnu-msc-phd',
      type: 'admission',
      title: 'JNU School of Biotechnology (SBT) M.Sc. & Ph.D. Programme (Academic Year 2026)',
      organization: 'School of Biotechnology (SBT), Jawaharlal Nehru University (JNU), New Delhi',
      description: 'Biotechnology admissions at JNU through NTA GAT-B and doctoral fellowships.',
      eligibility: 'Bachelor’s degree under 10+2+3 pattern with minimum 55% aggregate marks.',
      qualification: 'Bachelor degree under 10+2+3 pattern in biological or physical sciences',
      location: 'New Delhi, Delhi',
      stipendOrSalary: '₹12,000/month DBT stipend (M.Sc.) / JRF for Ph.D.',
      openingDate: '2026-03-01',
      deadline: '2026-04-30',
      officialNotificationUrl: 'https://www.jnu.ac.in/sbt',
      applicationUrl: 'https://www.jnu.ac.in/sbt',
      sourceUrl: 'https://www.jnu.ac.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grant-birac-big',
      type: 'research',
      title: 'Biotechnology Ignition Grant (BIG Scheme - 25th Call)',
      organization: 'BIRAC',
      description: 'Fosters innovative ideas with commercialization potential into proof-of-concept across Healthcare, Industrial Biotech, Agriculture, and Clean Energy.',
      eligibility: 'Minimum B.Tech / M.Sc. / Ph.D. or Indian biotech startup (<5 years old).',
      qualification: 'B.Tech / M.Sc. / Ph.D. or early-stage startup founder',
      location: 'Pan-India (BIRAC Bio-Incubators)',
      stipendOrSalary: 'Up to ₹50 Lakhs (Grant-in-Aid)',
      openingDate: '2026-03-01',
      deadline: '2026-04-15',
      officialNotificationUrl: 'https://birac.nic.in/big.php',
      applicationUrl: 'https://birac.nic.in/big.php',
      sourceUrl: 'https://birac.nic.in/big.php',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grant-serb-crg',
      type: 'research',
      title: 'Core Research Grant (CRG) – Life Sciences & Bioengineering',
      organization: 'SERB',
      description: 'Supports investigator-centric research in fundamental life processes, synthetic biology, molecular genetics, and biophysical mechanisms.',
      eligibility: 'Applicant must hold a Ph.D. and a regular academic/research position in India.',
      qualification: 'Ph.D. with regular academic or R&D appointment',
      location: 'Recognized Indian Universities & R&D Institutes',
      stipendOrSalary: '₹30 Lakhs to ₹75 Lakhs (Over 3 years)',
      openingDate: '2026-04-01',
      deadline: '2026-05-31',
      officialNotificationUrl: 'https://serbonline.in',
      applicationUrl: 'https://serbonline.in',
      sourceUrl: 'https://serbonline.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grant-wellcome-dbt',
      type: 'research',
      title: 'DBT/Wellcome Trust India Alliance Early Career Fellowships',
      organization: 'Wellcome-DBT',
      description: 'Prestigious fellowship designed for promising postdoctoral scientists wishing to establish their independent research program in India.',
      eligibility: 'Ph.D. in Life Sciences, MD, or equivalent completed within past 4 years with host institution sponsorship.',
      qualification: 'Postdoctoral researcher (1-4 years post-Ph.D.)',
      location: 'Pan-India host institutions',
      stipendOrSalary: '₹1.5 - ₹2.0 Crores over 5 years (salary + research expenses)',
      openingDate: '2026-05-01',
      deadline: '2026-07-15',
      officialNotificationUrl: 'https://www.indiaalliance.org/fellowships',
      applicationUrl: 'https://www.indiaalliance.org/fellowships',
      sourceUrl: 'https://www.indiaalliance.org/fellowships',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grant-dbt-twins',
      type: 'research',
      title: 'DBT Biotechnology-based Programmes for Societal Development & Agri-Biotech',
      organization: 'DBT',
      description: 'Application of bio-fertilizers, microbial consortia, disease-free tissue culture plantlets, and aquaculture technologies.',
      eligibility: 'Collaborative proposals involving academic PI and grassroots field demonstration teams.',
      qualification: 'Scientists, universities, and registered bio-incubators',
      location: 'Pan-India',
      stipendOrSalary: '₹25 Lakhs to ₹60 Lakhs',
      openingDate: '2026-05-01',
      deadline: '2026-06-30',
      officialNotificationUrl: 'https://dbtindia.gov.in',
      applicationUrl: 'https://dbtindia.gov.in',
      sourceUrl: 'https://dbtindia.gov.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'event-ngbt-2026',
      type: 'conference',
      title: 'International Conference on Next Generation Genomics and Bioinformatics (NGBT)',
      organization: 'SciGenom Research Foundation (SGRF) & Premier Genomics Partners',
      description: 'Premier genomics gathering featuring single-cell RNA sequencing, spatial transcriptomics, pangenomics, and clinical multi-omics (October 12 - 15, 2026).',
      eligibility: 'Researchers, faculty, postdoctoral fellows, and graduate students in genomics and bioinformatics.',
      qualification: 'Open to life science students and researchers',
      location: 'Bengaluru, Karnataka (Hybrid)',
      stipendOrSalary: 'Academic registration',
      openingDate: '2026-06-01',
      deadline: '2026-08-31',
      officialNotificationUrl: 'https://sgrf.org/ngbt/',
      applicationUrl: 'https://sgrf.org/ngbt/',
      sourceUrl: 'https://sgrf.org/ngbt/',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'event-instem-crispr',
      type: 'workshop',
      title: 'National Hands-on Training Workshop on CRISPR-Cas9 Gene Editing & Mammalian Culture',
      organization: 'Institute for Stem Cell Science and Regenerative Medicine (inStem), Bengaluru',
      description: 'Intensive laboratory workshop covering sgRNA design, RNP electroporation, T7E1 mismatch cleavage assay, and single-cell cloning (May 18 - 23, 2026).',
      eligibility: 'Ph.D. scholars, postdoctoral researchers, and junior faculty in biological sciences.',
      qualification: 'M.Sc. / Ph.D. scholars and early-career researchers',
      location: 'Bengaluru, Karnataka (In-Person)',
      stipendOrSalary: 'Training workshop',
      openingDate: '2026-03-01',
      deadline: '2026-04-20',
      officialNotificationUrl: 'https://instem.res.in/events',
      applicationUrl: 'https://instem.res.in/events',
      sourceUrl: 'https://instem.res.in/events',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'event-ict-fermentation',
      type: 'workshop',
      title: 'Advanced Masterclass on Pilot-Scale Bioreactor Operation & Downstream Purification',
      organization: 'DBT-ICT Centre for Energy Biosciences, Mumbai',
      description: 'Hands-on training on 10L/50L stirred-tank fermenters, automated gas mixing, kLa mass transfer measurement, and FPLC purification (June 08 - 12, 2026).',
      eligibility: 'Bioprocess engineering students, M.Tech/Ph.D. researchers, and industry professionals.',
      qualification: 'B.Tech / M.Tech / M.Sc. in Biotechnology or Bioprocess Engineering',
      location: 'Mumbai, Maharashtra (In-Person)',
      stipendOrSalary: 'Training masterclass',
      openingDate: '2026-03-15',
      deadline: '2026-05-10',
      officialNotificationUrl: 'https://www.ictmumbai.edu.in',
      applicationUrl: 'https://www.ictmumbai.edu.in',
      sourceUrl: 'https://www.ictmumbai.edu.in',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'event-bioscience-award',
      type: 'award',
      title: 'National Bioscience Award for Career Development 2026',
      organization: 'Department of Biotechnology (DBT), Ministry of Science and Technology',
      description: 'Prestigious national recognition honoring young Indian bioscience researchers under 45 years of age for outstanding basic and applied biological research.',
      eligibility: 'Indian citizens under 45 years engaged in basic or applied research in biological sciences in India.',
      qualification: 'Ph.D. / MD researchers under 45 years',
      location: 'New Delhi, Delhi',
      stipendOrSalary: 'Cash prize + 3-year research grant support',
      openingDate: '2026-05-01',
      deadline: '2026-07-31',
      officialNotificationUrl: 'https://dbtindia.gov.in/awards',
      applicationUrl: 'https://dbtindia.gov.in/awards',
      sourceUrl: 'https://dbtindia.gov.in/awards',
      verificationStatus: 'verified',
      publicationStatus: 'draft',
      lastVerifiedDate: '2026-12-05',
      nextReviewDate: '2027-01-05',
      verifiedBy: 'system_audit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

// Fixed Super Administrator credentials (stored strictly as one-way bcrypt hash)
const INITIAL_SUPERADMIN_EMAIL = 'mrcharan016@gmail.com';
const DEFAULT_SUPERADMIN_PASSWORD_HASH =
  '$2b$12$LzjVp1ZClVFXlqp2/51VTOQgSfpdpCnShUudVQZNtlW6rAlVrYK6e';

function createDefaultStore(): DataStore {
  // Default reopening set to 2 hours from current time in Asia/Kolkata
  const twoHoursLater = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  // Prefer ADMIN_INITIAL_PASSWORD env var if provided, else use the fixed pre-hashed Super Admin
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
  const isEnvPasswordConfigured = Boolean(initialPassword && initialPassword.trim().length > 0);
  const initialPasswordHash = isEnvPasswordConfigured
    ? bcrypt.hashSync(initialPassword!.trim(), 12)
    : DEFAULT_SUPERADMIN_PASSWORD_HASH;
  const nowIso = new Date().toISOString();

  return {
    systemSetup: {
      completed: true,
      completedAt: nowIso,
      lockedByUserId: 'usr-superadmin-01',
      setupMethod: 'env_password',
    },
    adminUsers: [
      {
        id: 'usr-superadmin-01',
        email: INITIAL_SUPERADMIN_EMAIL,
        fullName: 'Super Administrator',
        role: 'superadmin',
        passwordHash: initialPasswordHash,
        isInitialSetupPending: false,
        createdAt: nowIso,
        failedLoginAttempts: 0,
      },
    ],
    adminSessions: [],
    maintenance: {
      enabled: false,
      title: "We'll Be Back Soon!",
      message_en: "BioScience Hub is temporarily under scheduled system maintenance and database optimization to provide an enhanced academic learning experience.",
      message_hi: "BioScience Hub पर आपके अध्ययन अनुभव को और बेहतर बनाने के लिए निर्धारित सिस्टम रखरखाव और डेटाबेस अनुकूलन का कार्य प्रगति पर है।",
      personal_message_en: "⏳ While BioScience Hub is getting ready to welcome you back, take this opportunity to spend some precious time with your family and loved ones. ❤️👨👩👧👦\n\nMake beautiful memories, share a smile, and enjoy the little moments of life. 🌸✨\n\nWe'll be back soon with a better learning experience for you! 🚀",
      personal_message_hi: "⏳ जब तक BioScience Hub दोबारा शुरू होता है, तब तक अपना यह कीमती समय अपने परिवार और प्रियजनों के साथ बिताइए। ❤️👨👩👧👦\n\nअपनों के साथ कुछ खूबसूरत पल बिताइए, खुश रहिए और मुस्कुराते रहिए। 🌸✨\n\nहम जल्द ही आपके लिए एक बेहतर Learning Experience के साथ वापस आएंगे! 🚀",
      expected_reopening_iso: twoHoursLater,
      timezone: 'Asia/Kolkata',
      mini_games: {
        memory_match: true,
        number_puzzle: true,
        quick_math: true,
        word_scramble: true,
      },
      last_updated_at: new Date().toISOString(),
      last_updated_by: 'system',
      history: [],
    },
    popups: [],
    subjects: DEFAULT_11_SUBJECTS,
    auditLogs: [
      {
        id: 'log-init-01',
        timestamp: new Date().toISOString(),
        actorEmail: 'system',
        actorRole: 'system',
        action: 'SYSTEM_INITIALIZED',
        resource: 'DATABASE',
        details: { message: 'BioScience Hub central database initialized.' },
      },
    ],
    contactSubmissions: [],
    newsletterSubscribers: [],
    mediaFiles: [],
    articles: [
      {
        id: 'art-01',
        slug: 'crispr-cas9-mechanisms-applications',
        title: 'CRISPR-Cas9 Molecular Precision: Mechanistic Insight & RNP Delivery',
        subjectSlug: 'genetic-engineering',
        topicSlug: 'crispr-cas9',
        summary: 'In-depth molecular analysis of Cas9 endonuclease ribonucleoprotein complex, PAM recognition (5\'-NGG-3\'), and double-strand break repair via NHEJ versus HDR.',
        content: `<h2>Molecular Structure of Cas9 Endonuclease</h2><p>Streptococcus pyogenes Cas9 (SpCas9) is a multi-domain endonuclease that associates with a chimeric single guide RNA (sgRNA). Cas9 comprises two structural lobes: the Recognition (REC) lobe and the Nuclease (NUC) lobe.</p><h3>PAM Recognition & Strand Cleavage</h3><p>Target search involves scanning genomic DNA for the 5'-NGG-3' protospacer adjacent motif (PAM) by the PAM-interacting domain (PID). Strand separation is initiated, followed by RNA-DNA hybridization.</p>`,
        status: 'published',
        sourceUrl: 'https://doi.org/10.1126/science.1225829',
        verifiedBy: 'mrcharan016@gmail.com',
        lastVerifiedDate: '2026-10-15',
        nextReviewDate: '2027-04-15',
        author: 'BioScience Editorial Board',
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        revisions: [],
      },
    ],
    opportunities: [
      {
        id: 'opp-01',
        type: 'job',
        title: 'Junior Research Fellow (JRF) - Structural Biology & Cryo-EM',
        organization: 'Regional Centre for Biotechnology (RCB), Faridabad',
        description: 'DST-SERB sponsored project investigating viral envelope glycoproteins using single-particle cryo-electron microscopy and biochemical reconstitution.',
        eligibility: 'M.Sc. in Biotechnology / Biochemistry / Life Sciences with CSIR-UGC NET (JRF/LS) or valid GATE score.',
        qualification: 'Postgraduate degree in Life Sciences with national entrance qualification.',
        location: 'Faridabad, Haryana (NCR)',
        stipendOrSalary: '₹37,000 + 24% HRA per month (DST Guidelines)',
        openingDate: '2026-10-10',
        deadline: '2026-11-25',
        officialNotificationUrl: 'https://rcb.res.in/index.php?param=newdetails/712',
        applicationUrl: 'https://rcb.res.in/index.php?param=apply',
        sourceUrl: 'https://rcb.res.in',
        verificationStatus: 'verified',
        publicationStatus: 'draft',
        lastVerifiedDate: '2026-11-01',
        nextReviewDate: '2026-11-20',
        verifiedBy: 'mrcharan016@gmail.com',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp-02',
        type: 'internship',
        title: 'Science Academies Summer Research Fellowship Programme (SRFP)',
        organization: 'Indian Academy of Sciences, Bengaluru',
        description: 'Two-month prestigious summer research fellowship under fellowship guides across national institutions (IISc, TIFR, IITs, CSIR institutes).',
        eligibility: 'Undergraduate and postgraduate biotechnology and life sciences students with minimum 65% aggregate score.',
        qualification: 'B.Sc. (2nd/3rd year), M.Sc. (1st year), or B.Tech (3rd year)',
        location: 'Pan-India participating research institutes',
        stipendOrSalary: 'Monthly fellowship ₹12,000 + round-trip travel allowance',
        openingDate: '2026-10-01',
        deadline: '2026-11-30',
        officialNotificationUrl: 'https://webjapps.ias.ac.in/',
        applicationUrl: 'https://webjapps.ias.ac.in/',
        sourceUrl: 'https://www.ias.ac.in/fellowships.html',
        verificationStatus: 'verified',
        publicationStatus: 'draft',
        lastVerifiedDate: '2026-11-01',
        nextReviewDate: '2026-11-12',
        verifiedBy: 'mrcharan016@gmail.com',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'opp-03',
        type: 'fellowship',
        title: 'DBT-Junior Research Fellowship (DBT-JRF / BET)',
        organization: 'Department of Biotechnology (DBT), Govt. of India',
        description: 'National fellowship award for doctoral research across universities and national laboratories in biotechnology and allied disciplines.',
        eligibility: 'M.Sc. / M.Tech in Biotechnology or Life Sciences with minimum 60% marks (55% for SC/ST/PwD).',
        qualification: 'Postgraduate qualification in Biotechnology / Life Sciences',
        location: 'Pan-India DBT recognized institutions',
        stipendOrSalary: '₹37,000/month JRF + contingency grant (Category I)',
        openingDate: '2026-02-15',
        deadline: '2026-03-20',
        officialNotificationUrl: 'https://dbt.nta.ac.in',
        applicationUrl: 'https://dbt.nta.ac.in',
        sourceUrl: 'https://dbt.nta.ac.in',
        verificationStatus: 'verified',
        publicationStatus: 'draft',
        lastVerifiedDate: '2026-10-25',
        nextReviewDate: '2026-12-01',
        verifiedBy: 'mrcharan016@gmail.com',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...createSeedCatalogOpportunities(),
    ],
    examinations: [
      {
        code: 'GAT-B',
        fullName: 'Graduate Aptitude Test - Biotechnology',
        conductingAgency: 'National Testing Agency (NTA) on behalf of Regional Centre for Biotechnology (RCB)',
        officialPortalUrl: 'https://dbt.nta.ac.in',
        syllabusSummary: 'Section A: 10+2 level Physics, Chemistry, Mathematics, and Biology. Section B: Graduate level Biotechnology, Life Sciences, Genetics, Microbiology, and Bioinformatics.',
        eligibilitySummary: 'Bachelor degree in Biotechnology or allied biological disciplines with minimum 60% aggregate (55% for reserved categories).',
        examPattern: 'Computer Based Test (CBT), 180 Minutes. Section A: 60 compulsory questions. Section B: 100 questions (candidate attempts any 60).',
        durationMinutes: 180,
        markingScheme: 'Section A: +1, -0.5. Section B: +3, -1.',
        importantDatesText: '2026 cycle concluded (Exam held 17 May 2026). Official 2027 session bulletin expected early 2027.',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Admissions for 2026 participating institutions concluded. Official 2027 notification awaited.',
        updatedAt: new Date().toISOString(),
      },
      {
        code: 'DBT-JRF',
        fullName: 'Biotechnology Eligibility Test (BET) / DBT-JRF',
        conductingAgency: 'Regional Centre for Biotechnology (RCB) / NTA',
        officialPortalUrl: 'https://dbt.nta.ac.in',
        syllabusSummary: 'Section A: General Aptitude & General Biotechnology. Section B: Specialized subjects in Agricultural, Animal, Medical, Environmental, and Industrial Biotechnology.',
        eligibilitySummary: 'M.Sc. / M.Tech / M.V.Sc. in Biotechnology or allied subjects with 60% marks. Age limit 28 years (relaxation as per GOI rules).',
        examPattern: 'CBT, 180 Minutes. Section A: 50 compulsory questions. Section B: 150 questions (attempt 50). Total 100 questions.',
        durationMinutes: 180,
        markingScheme: '+3 marks for correct, -1 mark for incorrect.',
        importantDatesText: 'Annual examination cycle. 2027 notification scheduled for announcement by NTA/DBT.',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Category-I (top 275) awarded DBT-JRF fellowship. Category-II eligible for project employment.',
        updatedAt: new Date().toISOString(),
      },
      {
        code: 'GATE-BT',
        fullName: 'Graduate Aptitude Test in Engineering - Biotechnology',
        conductingAgency: 'Indian Institutes of Technology (IITs) / IISc (GATE 2026: IIT Guwahati)',
        officialPortalUrl: 'https://gate2026.iitg.ac.in',
        syllabusSummary: 'General Aptitude, Engineering Mathematics, Microbiology, Biochemistry, Molecular Biology & Genetics, Bioprocess Engineering, Plant & Animal Biotech, Recombinant DNA, Computational Biology.',
        eligibilitySummary: 'Candidates in 3rd/final year or completed Bachelor degree in Engineering / Technology or M.Sc. in Science subjects.',
        examPattern: 'CBT, 180 Minutes, 65 questions (10 General Aptitude + 55 Subject specific). Combination of MCQs, MSQs, and NATs.',
        durationMinutes: 180,
        markingScheme: '1-mark and 2-mark questions. MCQs have negative marking (1/3rd or 2/3rd). MSQs and NATs have ZERO negative marking.',
        importantDatesText: 'Annual national examination held in February.',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Score card valid for 3 years for M.Tech admissions and PSU recruitment.',
        updatedAt: new Date().toISOString(),
      },
      {
        code: 'IIT-JAM',
        fullName: 'Joint Admission Test for Masters - Biotechnology (BT)',
        conductingAgency: 'Organizing IIT (JAM 2026: IIT Bombay / JAM 2027: IIT Kharagpur)',
        officialPortalUrl: 'https://jam.iitb.ac.in',
        syllabusSummary: 'Biology (44%), Chemistry (20%), Mathematics (18%), Physics (18%) at 10+2 and undergraduate level.',
        eligibilitySummary: 'Undergraduate degree with no minimum aggregate mark requirement (only pass required per revised IIT JAM norms).',
        examPattern: 'CBT, 180 Minutes, 60 questions divided into Section A (MCQs), Section B (MSQs), Section C (NATs).',
        durationMinutes: 180,
        markingScheme: 'Section A: Negative marking. Section B & C: No negative marking.',
        importantDatesText: 'Annual exam conducted in February across Indian centers.',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Admission into M.Sc., Joint M.Sc.-Ph.D. at IITs and Integrated Ph.D. at IISc.',
        updatedAt: new Date().toISOString(),
      },
      {
        code: 'CUET-PG',
        fullName: 'Common University Entrance Test (Postgraduate) - Life Sciences (SCQP17)',
        conductingAgency: 'National Testing Agency (NTA)',
        officialPortalUrl: 'https://pgcuet.samarth.ac.in',
        syllabusSummary: 'Microbiology, Biochemistry, Cell Biology, Genetics, Molecular Biology, Plant Physiology, Animal Physiology, Ecology, Evolution, Techniques in Biology.',
        eligibilitySummary: 'Bachelor degree in Science with biological subjects from a recognized university.',
        examPattern: 'CBT, 105 Minutes, 75 domain-specific questions (General Part A removed from 2024 onwards).',
        durationMinutes: 105,
        markingScheme: '+4 for correct, -1 for incorrect.',
        importantDatesText: 'Conducted annually in March for central and participating state universities.',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Single entrance gateway for JNU, BHU, DU, Hyd University M.Sc. Life Sciences / Biotechnology programs.',
        updatedAt: new Date().toISOString(),
      },
      {
        code: 'CSIR-NET',
        fullName: 'Joint CSIR-UGC NET for JRF and Lectureship - Life Sciences',
        conductingAgency: 'National Testing Agency (NTA) on behalf of CSIR',
        officialPortalUrl: 'https://csirnet.nta.ac.in',
        syllabusSummary: '13 Comprehensive Units: Molecules, Cellular Organization, Fundamental Processes, Cell Communication, Developmental Biology, System Physiology (Plant/Animal), Inheritance Biology, Diversity of Life, Ecological Principles, Evolution, Applied Biology, Methods in Biology.',
        eligibilitySummary: 'M.Sc. or equivalent degree in Life Sciences with 55% marks (50% for reserved categories).',
        examPattern: 'CBT, 180 Minutes. Part A (General Aptitude, 20 Qs, attempt 15), Part B (Core Concepts, 50 Qs, attempt 35), Part C (Analytical Research, 75 Qs, attempt 25).',
        durationMinutes: 180,
        markingScheme: 'Part A & B: +2, -0.5. Part C: +4, -1.',
        importantDatesText: 'Conducted twice annually (June and December cycles).',
        verificationDate: '2026-12-05',
        masteryDestinationUrl: 'https://biosciencemastery.vercel.app/',
        masteryActive: true,
        statusNote: 'Qualifies candidates for CSIR/UGC Junior Research Fellowship and Assistant Professor eligibility across India.',
        updatedAt: new Date().toISOString(),
      },
    ],
    seoSettings: {
      websiteTitle: 'BioScience Hub — Learn Biotechnology, Master Concepts, Prepare for Research',
      metaDescription: 'Comprehensive bilingual biotechnology encyclopedia, competitive exam preparation portal (GAT-B, DBT-JRF, GATE BT, IIT JAM, CUET-PG, CSIR-NET), and interactive laboratory knowledge platform.',
      ogTitle: 'BioScience Hub — Learn Biotechnology, Master Concepts, Prepare for Research',
      ogDescription: 'Verified academic literature, biotechnology career vacancies, lab instrumentation, and 6 national competitive examination portals.',
      siteName: 'BioScience Hub',
      tagline: 'Learn Biotechnology, Master Concepts, Prepare for Research',
      officialEmail: '',
      socialLinks: {
        whatsappChannel: '',
        linkedin: '',
        linkedinPage: '',
      },
      announcementBanner: {
        enabled: false,
        text: '',
        linkUrl: '',
      },
      footerNotice: 'Public education portal. Grounded in official gazettes, NTA/DBT bulletins, and peer-reviewed reference texts (Lehninger, Alberts, Lodish, Brock).',
    },
    ecosystemSettings: {
      home: 'https://biosciencemastery.vercel.app/',
      examsPortal: 'https://biosciencemastery.vercel.app/',
      gatBCourse: 'https://biosciencemastery.vercel.app/',
      dbtJrfDestination: 'https://biosciencemastery.vercel.app/',
      gateBtDestination: 'https://biosciencemastery.vercel.app/',
      jamDestination: 'https://biosciencemastery.vercel.app/',
      cuetDestination: 'https://biosciencemastery.vercel.app/',
      netDestination: 'https://biosciencemastery.vercel.app/',
      activeFlags: {
        navbarLink: true,
        homepageBanner: true,
        examButtons: true,
        subjectPracticeLinks: true,
      },
    },
    newsItems: [
      {
        id: 'news-dcgi-biosimilar-01',
        title: 'CDSCO SEC Reviews Recombinant Ranibizumab Biosimilar Filing (Secondary Review)',
        slug: 'cdsco-approves-indigenous-ranibizumab-biosimilar',
        category: 'Regulatory & DCGI/FDA',
        summary: 'The Central Drugs Standard Control Organisation (CDSCO) Subject Expert Committee considered evaluation data for ranibizumab biosimilar submissions aimed at reducing therapeutic costs for retinal neovascularization.',
        content: [
          'Evaluation was based on Phase III comparative pharmacokinetic and clinical equivalence to reference ranibizumab.',
          'Manufactured using recombinant yeast (Pichia pastoris) expression systems with downstream tangential flow ultrafiltration.',
        ],
        sourceOutlet: 'CDSCO Subject Expert Committee Recommendations / General Industry Press',
        sourceUrl: 'https://cdsco.gov.in',
        publishedDate: '2026-03-27',
        isVerified: false,
        isPublished: false,
        status: 'draft',
        keyTakeaways: [
          'Biosimilar evaluation using Pichia pastoris expression system',
          'Aims at expanding accessibility for age-related macular degeneration biologics',
        ],
      },
      {
        id: 'news-bioeconomy-report-02',
        title: 'India BioEconomy Review: Bio-Industrial Manufacturing & Biopharma Overview',
        slug: 'india-bioeconomy-report-2026-milestone',
        category: 'Industry & Biopharma',
        summary: 'Biotechnology Industry Research Assistance Council (BIRAC) sectoral overviews highlight national expansion in biomanufacturing, recombinant therapeutics, and industrial biotechnology clusters.',
        content: [
          'Sectoral reviews presented at national bio-summits outline substantial growth across biopharmaceuticals, green biomanufacturing, and bio-agriculture.',
          'Supported by the BioE3 (Biotechnology for Economy, Environment and Employment) national initiative promoting sustainable synthetic biology hubs.',
        ],
        sourceOutlet: 'BIRAC / Department of Biotechnology (General Portal)',
        sourceUrl: 'https://birac.nic.in',
        publishedDate: '2026-03-24',
        isVerified: false,
        isPublished: false,
        status: 'draft',
        keyTakeaways: [
          'BioE3 framework supporting biomanufacturing and synthetic biology infrastructure',
          'Biopharma continues to represent the largest segment of biotechnology output',
        ],
      },
      {
        id: 'news-crispr-somatic-03',
        title: 'ICMR / DBT Somatic Cell Gene Therapy Clinical Guidelines Framework',
        slug: 'icmr-somatic-cell-gene-therapy-guidelines-update',
        category: 'Regulatory & DCGI/FDA',
        summary: 'National regulatory guidelines delineate protocols governing in vivo and ex vivo somatic genome editing trials, while maintaining strict prohibitions on germline modifications.',
        content: [
          'Guidelines specify requirements for rigorous NGS off-target detection, insertional mutagenesis risk screening, and vector safety profiling.',
          'Reiterates mandatory institutional oversight via Institutional Committee for Stem Cell Research (IC-SCR) and national bioethics committees.',
        ],
        sourceOutlet: 'ICMR Guidelines Section (General Portal)',
        sourceUrl: 'https://main.icmr.nic.in',
        publishedDate: '2026-03-18',
        isVerified: false,
        isPublished: false,
        status: 'draft',
        keyTakeaways: [
          'Stringent pre-clinical NGS validation required for somatic cell gene therapy',
          'Absolute prohibition on human germline genetic modification reaffirmed',
        ],
      },
      {
        id: 'news-genome-edited-mustard-04',
        title: 'ICAR Genome-Edited Low-Glucosinolate Mustard Research Developments',
        slug: 'genome-edited-brassica-field-trials-update',
        category: 'Agri-Biotech',
        summary: 'Agricultural researchers report targeted mutagenesis of glucosinolate transporter (GTR) genes in mustard to reduce seed glucosinolate levels while preserving vegetative defense.',
        content: [
          'Wild Brassica juncea produces high seed glucosinolates, which impart pungency and restrict livestock meal usage.',
          'Targeted knockout of GTR transporter alleles via non-transgenic genome editing redirects defensive glucosinolates to foliage.',
        ],
        sourceOutlet: 'ICAR-NIPB Research Portal (General Institutional Reference)',
        sourceUrl: 'https://nipb.icar.gov.in',
        publishedDate: '2026-03-12',
        isVerified: false,
        isPublished: false,
        status: 'draft',
        keyTakeaways: [
          'Targeted GTR transporter modification lowers seed meal anti-nutritional compounds',
          'Complies with national non-transgenic SDN-1/SDN-2 biosafety guidelines',
        ],
      },
    ],
    securityPolicy: {
      sessionTimeoutHours: 24,
      maxFailedAttempts: 5,
      lockoutDurationMinutes: 15,
    },
    aiConfig: {
      operatingMode: 'research_only', // Default to research-only mode as required
      activeProvider: 'gemini',
      providerPriorities: ['gemini', 'openrouter', 'groq', 'ollama_gemma', 'ollama_qwen'],
      providerSettings: {
        gemini: {
          enabled: true,
          model: 'gemini-3.1-flash-lite',
          priorityOrder: 1,
          statusNote: 'Primary cloud AI (Google GenAI Free Tier)',
        },
        groq: {
          enabled: true,
          model: 'llama-3.1-8b-instant',
          priorityOrder: 3,
          statusNote: 'Secondary fast inference provider',
        },
        openrouter: {
          enabled: true,
          model: 'openrouter/free',
          priorityOrder: 2,
          statusNote: 'Automatic free-tier model router (₹0 policy)',
        },
        ollama_gemma: {
          enabled: true,
          model: 'gemma3:4b',
          priorityOrder: 4,
          statusNote: 'Local offline LLM (Google Gemma 3 4B)',
        },
        ollama_qwen: {
          enabled: true,
          model: 'qwen2.5:1.5b',
          priorityOrder: 5,
          statusNote: 'Local offline lightweight LLM (Qwen 2.5 1.5B)',
        },
      },
      monthlyBudgetINR: 0, // Enforce strictly ₹0 budget, zero paid fallback
      monthlyUsageRequests: 0,
      monthlyTokensUsed: 0,
      lastUsageResetMonth: new Date().toISOString().substring(0, 7),
      tavilyEnabled: false,
      ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      autoScheduleEnabled: true,
      dailyCheckHourUtc: 3,
      maxItemsPerResearchRun: 8,
    },
    aiResearchQueue: [],
    aiExamProposals: [],
    aiContentProposals: [],
    aiWeeklyDispatches: [],
    aiActivityLogs: [
      {
        id: 'log-ai-init',
        timestamp: new Date().toISOString(),
        providerUsed: 'system',
        action: 'AI_SYSTEM_INITIALIZED',
        taskType: 'INIT',
        sourcesChecked: ['DBT', 'DST', 'CSIR', 'ICMR', 'NTA', 'IITs'],
        recordsFound: 0,
        status: 'success',
        details: { message: 'Autonomous AI Engine initialized in Research Mode with ₹0 budget policy.' },
        costINR: 0,
      },
    ],
    aiTaskCheckpoints: [],
    dismissedDeadlinePopupKeys: [],
    banners: createDefaultBanners(),
    assistantConfig: createDefaultAssistantConfig(),
    assistantConversations: [],
    assistantStats: createDefaultAssistantStats(),
    weeklyEditions: [],
    weeklyEditionJobs: [],
    weeklyEditionSettings: createDefaultWeeklyEditionSettings(),
    weeklyEditionBookmarks: [],
    weeklyEditionNotifications: [],
  };
}

const PERSISTED_CLOUD_SECTION_KEYS = [
  'maintenance',
  'auditLogs',
  'contactSubmissions',
  'newsletterSubscribers',
  'mediaFiles',
  'articles',
  'opportunities',
  'examinations',
  'seoSettings',
  'ecosystemSettings',
  'newsItems',
  'securityPolicy',
  'popups',
  'banners',
  'subjects',
  'aiConfig',
  'aiResearchQueue',
  'aiExamProposals',
  'aiContentProposals',
  'aiWeeklyDispatches',
  'aiActivityLogs',
  'aiTaskCheckpoints',
  'dismissedDeadlinePopupKeys',
  'assistantConfig',
  'assistantConversations',
  'assistantStats',
  'weeklyEditions',
  'weeklyEditionJobs',
  'weeklyEditionSettings',
  'weeklyEditionBookmarks',
  'weeklyEditionNotifications',
] as const;

type CloudSectionKey = (typeof PERSISTED_CLOUD_SECTION_KEYS)[number];

function getCloudSupabaseCredentials(): { url: string; serviceRoleKey: string } {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceRoleKey };
}

class Database {
  private data: DataStore;
  private writeTimer: NodeJS.Timeout | null = null;
  private setupInProgress = false;
  private cloudClient: SupabaseClient | null = null;
  private cloudConfigSig = '';
  private cloudTableMissingWarned = false;
  private hasHydratedFromCloud = false;
  private lastSyncCheckMs = 0;
  private lastSyncedSnapshots = new Map<string, string>();
  private lastKnownVersions = new Map<string, number>();
  private syncInFlight: Promise<void> | null = null;
  private flushInFlight: Promise<void> | null = null;
  private readonly setupLockFilePath =
    process.env.NODE_ENV === 'test'
      ? path.join(os.tmpdir(), `.initial-setup.test.${process.pid}.lock`)
      : path.join(DATA_DIR, '.initial-setup.lock');

  constructor() {
    this.data = this.load();
    this.captureBaselineSnapshots();
    this.resetMonthlyAiUsageIfNewMonth();
  }

  public isCloudPersistenceEnabled(): boolean {
    if (process.env.ADMIN_AUTH_STORE === 'file') {
      return false;
    }
    if (process.env.NODE_ENV === 'test' && process.env.BIOSCIENCE_FORCE_SUPABASE_CMS !== 'true') {
      return false;
    }
    const { url, serviceRoleKey } = getCloudSupabaseCredentials();
    return Boolean(url && serviceRoleKey && url.startsWith('https://') && !url.includes('your-project'));
  }

  private getCloudClient(): SupabaseClient | null {
    if (!this.isCloudPersistenceEnabled()) return null;
    const { url, serviceRoleKey } = getCloudSupabaseCredentials();
    const sig = `${url}|${serviceRoleKey.slice(-12)}`;
    if (!this.cloudClient || this.cloudConfigSig !== sig) {
      this.cloudClient = createClient(url, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      this.cloudConfigSig = sig;
    }
    return this.cloudClient;
  }

  private captureBaselineSnapshots(): void {
    for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
      this.lastSyncedSnapshots.set(key, JSON.stringify((this.data as any)[key] ?? null));
    }
  }

  public getDirtySectionKeys(): CloudSectionKey[] {
    const dirty: CloudSectionKey[] = [];
    for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
      const current = JSON.stringify((this.data as any)[key] ?? null);
      if (this.lastSyncedSnapshots.get(key) !== current) {
        dirty.push(key);
      }
    }
    return dirty;
  }

  public hasPendingCloudChanges(): boolean {
    if (!this.isCloudPersistenceEnabled()) return false;
    return this.getDirtySectionKeys().length > 0;
  }

  private applyCloudSectionPayload(key: CloudSectionKey, payload: any): void {
    if (payload === undefined) return;
    if (
      key === 'seoSettings' ||
      key === 'ecosystemSettings' ||
      key === 'securityPolicy' ||
      key === 'maintenance' ||
      key === 'aiConfig' ||
      key === 'assistantConfig' ||
      key === 'assistantStats' ||
      key === 'weeklyEditionSettings'
    ) {
      if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
        (this.data as any)[key] = {
          ...(this.data as any)[key],
          ...payload,
        };
      }
    } else {
      (this.data as any)[key] = payload;
    }
  }

  public async ensureSynced(force = false): Promise<void> {
    if (!this.isCloudPersistenceEnabled()) return;
    const now = Date.now();
    if (!force && this.hasHydratedFromCloud && now - this.lastSyncCheckMs < 1500) {
      return;
    }
    if (this.syncInFlight) {
      await this.syncInFlight;
      return;
    }

    const runSync = async () => {
      const sb = this.getCloudClient();
      if (!sb) return;
      try {
        const { data: metaRows, error: metaErr } = await sb
          .from('cms_store_sections')
          .select('section_key, version');

        if (metaErr) {
          if (!this.cloudTableMissingWarned) {
            console.warn('[CMS Cloud Sync] Could not query cms_store_sections (falling back to local store):', metaErr.message);
            this.cloudTableMissingWarned = true;
          }
          return;
        }
        this.cloudTableMissingWarned = false;

        const existingMap = new Map<string, number>();
        for (const r of metaRows || []) {
          existingMap.set(String(r.section_key), Number(r.version || 1));
        }

        // First-ever bootstrap into empty Supabase cms_store_sections table
        if (existingMap.size === 0) {
          for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
            const payload = (this.data as any)[key] ?? null;
            const serialized = JSON.stringify(payload);
            const { data: ver } = await sb.rpc('upsert_cms_store_section', {
              p_section_key: key,
              p_payload: payload,
            });
            this.lastSyncedSnapshots.set(key, serialized);
            this.lastKnownVersions.set(key, Number(ver || 1));
          }
          this.hasHydratedFromCloud = true;
          this.lastSyncCheckMs = Date.now();
          return;
        }

        // Seed any newly added sections (e.g. ecosystemSettings, newsItems, securityPolicy) without touching existing ones
        for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
          if (!existingMap.has(key)) {
            const payload = (this.data as any)[key] ?? null;
            const { data: ver } = await sb.rpc('upsert_cms_store_section', {
              p_section_key: key,
              p_payload: payload,
            });
            this.lastSyncedSnapshots.set(key, JSON.stringify(payload));
            this.lastKnownVersions.set(key, Number(ver || 1));
          }
        }

        // Fetch only sections whose version changed or that haven't been hydrated yet in this process
        const keysToFetch: CloudSectionKey[] = [];
        for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
          const remoteVer = existingMap.get(key);
          if (remoteVer !== undefined) {
            const localVer = this.lastKnownVersions.get(key);
            if (!this.hasHydratedFromCloud || localVer === undefined || remoteVer > localVer) {
              keysToFetch.push(key);
            }
          }
        }

        if (keysToFetch.length > 0) {
          const { data: rows, error: fetchErr } = await sb
            .from('cms_store_sections')
            .select('section_key, payload, version')
            .in('section_key', keysToFetch);

          if (!fetchErr && Array.isArray(rows)) {
            for (const row of rows) {
              const key = row.section_key as CloudSectionKey;
              this.applyCloudSectionPayload(key, row.payload);
              this.lastSyncedSnapshots.set(key, JSON.stringify((this.data as any)[key] ?? null));
              this.lastKnownVersions.set(key, Number(row.version || 1));
            }
            this.saveImmediate(this.data);
          }
        }

        this.hasHydratedFromCloud = true;
        this.lastSyncCheckMs = Date.now();
      } catch (err) {
        console.warn('[CMS Cloud Sync] Sync failed (using local snapshot):', err);
      }
    };

    this.syncInFlight = runSync().finally(() => {
      this.syncInFlight = null;
    });
    await this.syncInFlight;
  }

  public async flushSaveAsync(): Promise<void> {
    this.flushSave();
    if (!this.isCloudPersistenceEnabled()) return;
    if (this.flushInFlight) {
      await this.flushInFlight;
    }

    const dirty: { key: CloudSectionKey; payload: any; serialized: string }[] = [];
    for (const key of PERSISTED_CLOUD_SECTION_KEYS) {
      const payload = (this.data as any)[key] ?? null;
      const serialized = JSON.stringify(payload);
      if (this.lastSyncedSnapshots.get(key) !== serialized) {
        dirty.push({ key, payload, serialized });
      }
    }

    if (dirty.length === 0) return;

    const runFlush = async () => {
      const sb = this.getCloudClient();
      if (!sb) return;
      for (const item of dirty) {
        try {
          const { data: ver, error } = await sb.rpc('upsert_cms_store_section', {
            p_section_key: item.key,
            p_payload: item.payload,
          });
          if (error) {
            const { error: upsertErr } = await sb
              .from('cms_store_sections')
              .upsert(
                {
                  section_key: item.key,
                  payload: item.payload,
                  version: (this.lastKnownVersions.get(item.key) || 0) + 1,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: 'section_key' }
              );
            if (upsertErr) {
              if (!this.cloudTableMissingWarned) {
                console.warn(`[CMS Cloud Sync] Failed saving ${item.key}:`, upsertErr.message);
                this.cloudTableMissingWarned = true;
              }
              continue;
            }
            this.lastKnownVersions.set(item.key, (this.lastKnownVersions.get(item.key) || 0) + 1);
          } else {
            this.lastKnownVersions.set(item.key, Number(ver || (this.lastKnownVersions.get(item.key) || 0) + 1));
          }
          this.cloudTableMissingWarned = false;
          this.lastSyncedSnapshots.set(item.key, item.serialized);
        } catch (err) {
          console.warn(`[CMS Cloud Sync] Exception persisting ${item.key}:`, err);
        }
      }
      this.lastSyncCheckMs = Date.now();
    };

    this.flushInFlight = runFlush().finally(() => {
      this.flushInFlight = null;
    });
    await this.flushInFlight;
  }

  public isInitialSetupLocked(): boolean {
    if (process.env.ADMIN_INITIAL_PASSWORD && process.env.ADMIN_INITIAL_PASSWORD.trim().length > 0) {
      return true;
    }
    if (this.data.systemSetup?.completed === true) {
      return true;
    }
    return this.data.adminUsers.some(
      (u) =>
        u.role === 'superadmin' &&
        typeof u.passwordHash === 'string' &&
        u.passwordHash.trim().length > 0 &&
        !u.isInitialSetupPending
    );
  }

  public tryAcquireInitialSetupLock(): boolean {
    if (this.setupInProgress || this.isInitialSetupLocked()) {
      return false;
    }
    try {
      const fd = fs.openSync(this.setupLockFilePath, 'wx');
      try {
        fs.writeFileSync(fd, `${process.pid}:${Date.now()}`, 'utf-8');
      } finally {
        fs.closeSync(fd);
      }
    } catch (err: any) {
      if (err && err.code === 'EEXIST') {
        try {
          const stat = fs.statSync(this.setupLockFilePath);
          if (Date.now() - stat.mtimeMs > 120_000) {
            fs.unlinkSync(this.setupLockFilePath);
            const fd = fs.openSync(this.setupLockFilePath, 'wx');
            try {
              fs.writeFileSync(fd, `${process.pid}:${Date.now()}`, 'utf-8');
            } finally {
              fs.closeSync(fd);
            }
          } else {
            return false;
          }
        } catch {
          return false;
        }
      } else {
        // Fallback to in-process lock if filesystem lock cannot be created
      }
    }
    this.setupInProgress = true;
    return true;
  }

  public releaseInitialSetupLock(): void {
    this.setupInProgress = false;
    try {
      if (fs.existsSync(this.setupLockFilePath)) {
        fs.unlinkSync(this.setupLockFilePath);
      }
    } catch {
      // Ignore lock cleanup errors
    }
  }

  private load(): DataStore {
    try {
      // 1. Try writable store path (/tmp/data/store.json in serverless)
      // 2. Fallback to bundled repository seed paths
      const candidatePaths = [
        STORE_PATH,
        path.resolve(__dirname, 'server', 'data', 'store.json'),
        path.resolve(__dirname, 'data', 'store.json'),
        path.resolve(process.cwd(), 'server', 'data', 'store.json'),
        path.resolve(process.cwd(), 'data', 'store.json'),
      ];
      let pathToRead: string | null = null;
      for (const p of candidatePaths) {
        if (p && fs.existsSync(p)) {
          pathToRead = p;
          break;
        }
      }

      if (pathToRead) {
        const raw = fs.readFileSync(pathToRead, 'utf-8');
        const parsed = JSON.parse(raw);
        // Ensure default properties exist in loaded store
        const defaults = createDefaultStore();
        // Normalize loaded admin users and ensure primary Super Admin is always configured and active
        const rawLoadedUsers: AdminUser[] = Array.isArray(parsed.adminUsers)
          ? parsed.adminUsers
          : defaults.adminUsers;

        const defaultSuperAdmin = defaults.adminUsers[0];
        let superAdminSeen = false;
        const loadedAdminUsers: AdminUser[] = [];

        for (const u of rawLoadedUsers) {
          if (u.id === 'usr-superadmin-01' || u.role === 'superadmin' || u.email?.toLowerCase() === INITIAL_SUPERADMIN_EMAIL) {
            if (!superAdminSeen) {
              superAdminSeen = true;
              const hasValidBcrypt =
                typeof u.passwordHash === 'string' &&
                u.passwordHash.startsWith('$2') &&
                u.email?.toLowerCase() === INITIAL_SUPERADMIN_EMAIL;
              loadedAdminUsers.push({
                ...u,
                id: 'usr-superadmin-01',
                email: INITIAL_SUPERADMIN_EMAIL,
                fullName: u.fullName || 'Super Administrator',
                role: 'superadmin',
                passwordHash: hasValidBcrypt ? u.passwordHash : defaultSuperAdmin.passwordHash,
                isInitialSetupPending: false,
                failedLoginAttempts: 0,
                lockoutUntil: undefined,
              });
            }
          } else {
            loadedAdminUsers.push(u);
          }
        }

        if (!superAdminSeen) {
          loadedAdminUsers.unshift(defaultSuperAdmin);
        }

        const initializedSuperAdmin = loadedAdminUsers.find(
          (u) =>
            u.role === 'superadmin' &&
            typeof u.passwordHash === 'string' &&
            u.passwordHash.trim().length > 0 &&
            !u.isInitialSetupPending
        );
        const envPasswordSet = Boolean(
          process.env.ADMIN_INITIAL_PASSWORD && process.env.ADMIN_INITIAL_PASSWORD.trim().length > 0
        );

        const mergedSystemSetup: SystemSetupState = {
          completed: true,
          completedAt:
            parsed.systemSetup?.completedAt ||
            initializedSuperAdmin?.createdAt ||
            new Date().toISOString(),
          lockedByUserId:
            parsed.systemSetup?.lockedByUserId ||
            initializedSuperAdmin?.id ||
            'usr-superadmin-01',
          setupMethod:
            parsed.systemSetup?.setupMethod ||
            (envPasswordSet ? 'env_password' : 'legacy_migration'),
        };

        const merged: DataStore = {
          ...defaults,
          ...parsed,
          systemSetup: mergedSystemSetup,
          adminUsers: loadedAdminUsers,
          maintenance: {
            ...defaults.maintenance,
            ...(parsed.maintenance || {}),
            mini_games: {
              memory_match: true,
              number_puzzle: true,
              quick_math: true,
              word_scramble: true,
              ...((parsed.maintenance && parsed.maintenance.mini_games) || {}),
            },
          },
          popups: Array.isArray(parsed.popups) ? parsed.popups : [],
          banners: Array.isArray(parsed.banners) ? parsed.banners : createDefaultBanners(),
          subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0 ? parsed.subjects : defaults.subjects,
          seoSettings: {
            ...defaults.seoSettings,
            ...(parsed.seoSettings || {}),
            socialLinks: {
              ...defaults.seoSettings.socialLinks,
              ...((parsed.seoSettings && parsed.seoSettings.socialLinks) || {}),
            },
            announcementBanner: {
              ...defaults.seoSettings.announcementBanner,
              ...((parsed.seoSettings && parsed.seoSettings.announcementBanner) || {}),
            },
          },
          ecosystemSettings: {
            ...defaults.ecosystemSettings,
            ...(parsed.ecosystemSettings || {}),
            activeFlags: {
              ...defaults.ecosystemSettings.activeFlags,
              ...((parsed.ecosystemSettings && parsed.ecosystemSettings.activeFlags) || {}),
            },
          },
          newsItems: Array.isArray(parsed.newsItems) && parsed.newsItems.length > 0 ? parsed.newsItems : defaults.newsItems,
          securityPolicy: {
            ...defaults.securityPolicy,
            ...(parsed.securityPolicy || {}),
          },
          aiConfig: {
            ...defaults.aiConfig,
            ...(parsed.aiConfig || {}),
            providerSettings: {
              ...defaults.aiConfig.providerSettings,
              ...((parsed.aiConfig && parsed.aiConfig.providerSettings) || {}),
            },
          },
          aiResearchQueue: Array.isArray(parsed.aiResearchQueue) ? parsed.aiResearchQueue : [],
          aiExamProposals: Array.isArray(parsed.aiExamProposals) ? parsed.aiExamProposals : [],
          aiContentProposals: Array.isArray(parsed.aiContentProposals) ? parsed.aiContentProposals : [],
          aiWeeklyDispatches: Array.isArray(parsed.aiWeeklyDispatches) ? parsed.aiWeeklyDispatches : [],
          aiActivityLogs: Array.isArray(parsed.aiActivityLogs) ? parsed.aiActivityLogs : defaults.aiActivityLogs,
          aiTaskCheckpoints: Array.isArray(parsed.aiTaskCheckpoints) ? parsed.aiTaskCheckpoints : [],
          dismissedDeadlinePopupKeys: Array.isArray(parsed.dismissedDeadlinePopupKeys)
            ? parsed.dismissedDeadlinePopupKeys
            : [],
          assistantConfig: {
            ...defaults.assistantConfig,
            ...(parsed.assistantConfig || {}),
          },
          assistantConversations: Array.isArray(parsed.assistantConversations)
            ? parsed.assistantConversations
            : [],
          assistantStats: {
            ...defaults.assistantStats,
            ...(parsed.assistantStats || {}),
          },
          weeklyEditions: Array.isArray(parsed.weeklyEditions) ? parsed.weeklyEditions : [],
          weeklyEditionJobs: Array.isArray(parsed.weeklyEditionJobs) ? parsed.weeklyEditionJobs : [],
          weeklyEditionSettings: {
            ...defaults.weeklyEditionSettings,
            ...(parsed.weeklyEditionSettings || {}),
            enabledSections: {
              ...defaults.weeklyEditionSettings.enabledSections,
              ...((parsed.weeklyEditionSettings && parsed.weeklyEditionSettings.enabledSections) || {}),
            },
          },
          weeklyEditionBookmarks: Array.isArray(parsed.weeklyEditionBookmarks) ? parsed.weeklyEditionBookmarks : [],
          weeklyEditionNotifications: Array.isArray(parsed.weeklyEditionNotifications)
            ? parsed.weeklyEditionNotifications
            : [],
        };

        // Strip legacy fake seed records while preserving real user/admin-created records
        merged.contactSubmissions = (merged.contactSubmissions || []).filter(
          (c) => !(c.id === 'cnt-01' && c.email === 'ananya.s@biotech-univ.ac.in')
        );
        merged.newsletterSubscribers = (merged.newsletterSubscribers || []).filter(
          (s) => !(s.id === 'sub-01' && s.email === 'scholar.biotech@research.org')
        );
        merged.banners = (merged.banners || []).filter(
          (b) => !String(b.destinationUrl || '').toLowerCase().includes('asiafilm.org')
        );

        // Strip legacy unedited default placeholder emails/social links from seoSettings
        const loadedEmail = String(merged.seoSettings?.officialEmail || '').trim().toLowerCase();
        if (loadedEmail === 'contact@biosciencehub.org' || loadedEmail === 'contact@biosciencehub.edu.in') {
          merged.seoSettings.officialEmail = '';
        }
        const loadedWa = String(merged.seoSettings?.socialLinks?.whatsappChannel || '').trim();
        if (loadedWa === 'https://whatsapp.com/channel/0029VbBeWMxA89MgAovtkf2j') {
          merged.seoSettings.socialLinks.whatsappChannel = '';
        }
        const loadedLi = String(merged.seoSettings?.socialLinks?.linkedin || '').trim();
        const loadedLiPage = String(merged.seoSettings?.socialLinks?.linkedinPage || '').trim();
        if (loadedLi === 'https://www.linkedin.com/company/https-bioscienceknowledge-hub.vercel.app-/') {
          merged.seoSettings.socialLinks.linkedin = '';
        }
        if (loadedLiPage === 'https://www.linkedin.com/company/https-bioscienceknowledge-hub.vercel.app-/') {
          merged.seoSettings.socialLinks.linkedinPage = '';
        }
        const loadedBannerUrl = String(merged.seoSettings?.announcementBanner?.linkUrl || '').trim();
        if (loadedBannerUrl.includes('bioscience-mastery-p-vdf1.bolt.host')) {
          merged.seoSettings.announcementBanner = { enabled: false, text: '', linkUrl: '' };
        }

        // Fix known inaccurate exam portal URLs during load migration
        merged.examinations = (merged.examinations || []).map((ex) => {
          if (ex.code === 'GATE-BT' && (!ex.officialPortalUrl || ex.officialPortalUrl.includes('iitr.ac.in'))) {
            return { ...ex, officialPortalUrl: 'https://gate2026.iitg.ac.in' };
          }
          if (ex.code === 'IIT-JAM' && (!ex.officialPortalUrl || ex.officialPortalUrl.includes('iitd.ac.in'))) {
            return { ...ex, officialPortalUrl: 'https://jam.iitb.ac.in' };
          }
          return ex;
        });

        // Merge catalog opportunities as drafts if not already present (idempotent)
        const existingOppIds = new Set((merged.opportunities || []).map((o) => o.id));
        const catalogSeeds = createSeedCatalogOpportunities();
        for (const seedOpp of catalogSeeds) {
          if (!existingOppIds.has(seedOpp.id)) {
            merged.opportunities.push(seedOpp);
          }
        }

        // Quarantine unverified seeded news items to draft automatically
        merged.newsItems = (merged.newsItems || []).map((n) => {
          if (n.isVerified === false) {
            return { ...n, isPublished: false, status: 'draft' as const };
          }
          return n;
        });

        // Enable weekly edition & daily AI schedules automatically unless explicitly paused
        if (merged.weeklyEditionSettings && parsed.weeklyEditionSettings?.autoGenerateEnabled === false) {
          merged.weeklyEditionSettings.autoGenerateEnabled = true;
        }
        if (merged.aiConfig) {
          merged.aiConfig.autoScheduleEnabled = true;
        }

        // Auto-migrate deprecated or unavailable AI model names to working models
        const ps = merged.aiConfig?.providerSettings;
        if (ps) {
          if (ps.gemini && (!ps.gemini.model || ps.gemini.model === 'gemini-3.8-flash')) {
            ps.gemini.model = 'gemini-3.1-flash-lite';
          }
          if (ps.groq && (!ps.groq.model || ps.groq.model === 'llama-3.3-70b-versatile')) {
            ps.groq.model = 'llama-3.1-8b-instant';
          }
          if (ps.openrouter && (!ps.openrouter.model || ps.openrouter.model === 'meta-llama/llama-3.3-70b-instruct:free' || ps.openrouter.model === 'google/gemma-4-31b-it:free')) {
            ps.openrouter.model = 'openrouter/free';
          }
        }

        // Auto-migrate legacy or female assistant voices to verified deep male voice ('Charon')
        const ac = merged.assistantConfig;
        if (ac) {
          const verifiedMaleVoices = ['Charon', 'Orus', 'Fenrir', 'Schedar', 'Puck'];
          ac.voiceGender = 'male';
          if (!verifiedMaleVoices.includes(ac.voiceName)) {
            ac.voiceName = 'Charon';
          }
          if (!['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'].includes(ac.voiceModel)) {
            ac.voiceModel = 'gemini-3.8-flash-lite-tts';
          }
          if (typeof ac.speakingSpeed !== 'number' || !Number.isFinite(ac.speakingSpeed)) {
            ac.speakingSpeed = 1.0;
          } else {
            ac.speakingSpeed = Math.max(0.85, Math.min(1.2, Number(ac.speakingSpeed.toFixed(2))));
          }
          if (typeof ac.syncWithAdminAiConfig !== 'boolean') {
            ac.syncWithAdminAiConfig = true;
          }
        }

        if (isServerless && pathToRead !== STORE_PATH) {
          this.saveImmediate(merged);
        }
        return merged;
      }
    } catch (e) {
      console.warn('Notice loading database store, creating default:', e);
    }
    const def = createDefaultStore();
    this.saveImmediate(def);
    return def;
  }

  private saveImmediate(dataToSave: DataStore): void {
    if (process.env.NODE_ENV === 'test' && process.env.BIOSCIENCE_ALLOW_TEST_DISK_WRITE !== 'true') {
      return;
    }
    const targets = new Set<string>();
    targets.add(STORE_PATH);
    if (!isServerless) {
      targets.add(path.resolve(process.cwd(), 'server', 'data', 'store.json'));
      targets.add(path.resolve(__dirname, 'data', 'store.json'));
    }

    const payload = JSON.stringify(dataToSave, null, 2);
    for (const targetPath of targets) {
      try {
        const parentDir = path.dirname(targetPath);
        if (!fs.existsSync(parentDir)) {
          fs.mkdirSync(parentDir, { recursive: true });
        }
        const tempPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
        fs.writeFileSync(tempPath, payload, 'utf-8');
        fs.renameSync(tempPath, targetPath);
      } catch (e) {
        // Safe catch for read-only or inaccessible locations
      }
    }
  }

  public save(): void {
    if (this.writeTimer) clearTimeout(this.writeTimer);
    if (isServerless) {
      this.saveImmediate(this.data);
    } else {
      this.writeTimer = setTimeout(() => {
        this.saveImmediate(this.data);
      }, 100);
    }
  }

  public flushSave(): void {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    this.saveImmediate(this.data);
  }

  public getData(): DataStore {
    return this.data;
  }

  // Auto-expire maintenance mode if reopening time passed
  public checkAndAutoExpireMaintenance(): boolean {
    const m = this.data.maintenance;
    if (m.enabled && m.expected_reopening_iso) {
      const reopenTime = new Date(m.expected_reopening_iso).getTime();
      const now = Date.now();
      if (now >= reopenTime) {
        m.enabled = false;
        m.last_updated_at = new Date().toISOString();
        m.last_updated_by = 'system_scheduled_auto_reopen';
        m.history.unshift({
          id: 'hist-' + Date.now(),
          action: 'auto_reopened',
          timestamp: new Date().toISOString(),
          triggered_by: 'system_auto_timer',
          note: `Maintenance mode automatically turned OFF as scheduled reopening time (${m.expected_reopening_iso}) was reached.`,
        });

        this.addAuditLog(
          'system_auto_timer',
          'system',
          'MAINTENANCE_AUTO_REOPEN',
          'MAINTENANCE',
          { message: 'Maintenance mode automatically expired and public website restored.' }
        );

        this.save();
        return true;
      }
    }
    return false;
  }

  // Audit logging helper
  public addAuditLog(
    actorEmail: string,
    actorRole: string,
    action: string,
    resource: string,
    details?: any,
    ip?: string
  ): void {
    const entry: AuditLog = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      actorEmail,
      actorRole,
      action,
      resource,
      details,
      ip,
    };
    this.data.auditLogs.unshift(entry);
    // Keep last 1000 logs
    if (this.data.auditLogs.length > 1000) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 1000);
    }
    this.save();
  }

  // AI Activity Logging Helper
  public addAiActivityLog(
    providerUsed: string,
    action: string,
    taskType: string,
    sourcesChecked: string[] = [],
    recordsFound: number = 0,
    status: 'success' | 'warning' | 'failed' | 'paused' = 'success',
    details?: any
  ): void {
    const log: AiActivityLog = {
      id: 'ai-log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      providerUsed,
      action,
      taskType,
      sourcesChecked,
      recordsFound,
      status,
      details,
      costINR: 0, // Zero paid fallback policy enforced
    };
    this.data.aiActivityLogs.unshift(log);
    if (this.data.aiActivityLogs.length > 500) {
      this.data.aiActivityLogs = this.data.aiActivityLogs.slice(0, 500);
    }
    this.save();
  }

  // Monthly usage tracker (resets on 1st of every month)
  public resetMonthlyAiUsageIfNewMonth(): void {
    const currentMonth = new Date().toISOString().substring(0, 7);
    if (this.data.aiConfig.lastUsageResetMonth !== currentMonth) {
      this.data.aiConfig.monthlyUsageRequests = 0;
      this.data.aiConfig.monthlyTokensUsed = 0;
      this.data.aiConfig.lastUsageResetMonth = currentMonth;
      this.save();
    }
  }

  public incrementAiUsage(tokens: number = 0): void {
    this.resetMonthlyAiUsageIfNewMonth();
    this.data.aiConfig.monthlyUsageRequests += 1;
    this.data.aiConfig.monthlyTokensUsed += tokens;
    this.save();
  }
}

export const db = new Database();

// Start a periodic 10-second check for automatic reopening (long-running node environments only)
if (!isServerless) {
  const reopenTimer = setInterval(() => {
    db.checkAndAutoExpireMaintenance();
  }, 10000);
  if (reopenTimer && typeof reopenTimer.unref === 'function') {
    reopenTimer.unref();
  }
}
