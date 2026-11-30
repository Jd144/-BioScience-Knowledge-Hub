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

export interface WeeklyEditionBookmark {
  id: string;
  userId: string;
  userEmail: string;
  editionId: string;
  issueNumber: number;
  title: string;
  savedAt: string;
}

export interface WeeklyEditionArchiveItem {
  id: string;
  issueNumber: number;
  editionWeekKey: string;
  editionWeekLabel: string;
  title: string;
  subtitle: string;
  editorialIntro: string;
  coverImageUrl: string;
  topicTags: string[];
  researchCategory: string;
  readingTimeMinutes: number;
  publishedAt?: string;
  status: WeeklyEditionStatus;
  sourcesCount: number;
}
