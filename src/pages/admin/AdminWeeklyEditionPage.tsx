import React, { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import {
  WeeklyEdition,
  WeeklyEditionJob,
  WeeklyEditionNotification,
  WeeklyEditionSection,
  WeeklyEditionSectionKey,
  WeeklyEditionSettings,
} from '../../types/weeklyEdition.ts';

interface OverviewResponse {
  editions: WeeklyEdition[];
  jobs: WeeklyEditionJob[];
  settings: WeeklyEditionSettings;
  notifications: WeeklyEditionNotification[];
  schedulerStatus: {
    runningWeekKey: string | null;
    isRunning: boolean;
    currentIstTime: string;
    currentWeekKey: string;
    withinTuesdayWindow: boolean;
    nextRunIso: string;
    nextRunIstLabel: string;
    targetWeekKey: string;
    autoGenerateEnabled: boolean;
    autoPublishEnabled: boolean;
    adminReviewRequired: boolean;
  };
  providerStatus: {
    eligibleProviders: string[];
    activeAdminProvider: string;
    geminiKeyConfigured: boolean;
    groqKeyConfigured: boolean;
    openrouterKeyConfigured: boolean;
    tavilySearchConfigured: boolean;
    cronSecretConfigured: boolean;
  };
}

const STATUS_BADGE_MAP: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  ready_for_publish: 'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800',
  archived: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  delayed: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  failed: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  researching: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  verifying: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  editorial_review: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

export const AdminWeeklyEditionPage: React.FC = () => {
  const { adminUser } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<'editions' | 'monitor' | 'settings'>('editions');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Operational state
  const [generating, setGenerating] = useState(false);
  const [allowDuplicateWeek, setAllowDuplicateWeek] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingConfig, setTestingConfig] = useState(false);
  const [testReport, setTestReport] = useState<any>(null);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<WeeklyEditionSettings | null>(null);

  // Editor & Preview Modal state
  const [editingEdition, setEditingEdition] = useState<WeeklyEdition | null>(null);
  const [savingEdition, setSavingEdition] = useState(false);
  const [previewEdition, setPreviewEdition] = useState<WeeklyEdition | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WeeklyEdition | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    const res = await safeFetchJson<OverviewResponse>('/api/admin/weekly-edition/overview', {
      cache: 'no-store',
    });
    if (res.ok && res.data) {
      setOverview(res.data);
      setSettingsDraft(res.data.settings);
    } else {
      setStatusBanner({ type: 'err', msg: res.error || 'Failed to load Weekly Edition console.' });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const flashBanner = (type: 'ok' | 'err', msg: string) => {
    setStatusBanner({ type, msg });
    setTimeout(() => setStatusBanner(null), 6000);
  };

  const handleGenerateNow = async () => {
    setGenerating(true);
    const res = await safeFetchJson<{ edition?: WeeklyEdition; error?: string }>(
      '/api/admin/weekly-edition/generate',
      {
        method: 'POST',
        body: JSON.stringify({ allowDuplicateWeek }),
      }
    );
    setGenerating(false);
    if (res.ok && res.data?.edition) {
      flashBanner(
        'ok',
        `Generated Issue #${res.data.edition.issueNumber} (${res.data.edition.status}). Multi-pass verification completed.`
      );
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Failed to generate weekly edition.');
      loadOverview();
    }
  };

  const handleCreateManualDraft = async () => {
    const res = await safeFetchJson<{ edition: WeeklyEdition }>('/api/admin/weekly-edition/editions', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok && res.data?.edition) {
      flashBanner('ok', `Created draft Issue #${res.data.edition.issueNumber}.`);
      await loadOverview();
      setEditingEdition(res.data.edition);
    } else {
      flashBanner('err', res.error || 'Failed to create manual draft.');
    }
  };

  const handleVerifyEdition = async (id: string) => {
    setVerifyingId(id);
    const res = await safeFetchJson<{ overallStatus: string; edition: WeeklyEdition }>(
      `/api/admin/weekly-edition/editions/${encodeURIComponent(id)}/verify`,
      { method: 'POST' }
    );
    setVerifyingId(null);
    if (res.ok && res.data?.edition) {
      flashBanner('ok', `Verification completed (${res.data.overallStatus}).`);
      if (editingEdition?.id === id) setEditingEdition(res.data.edition);
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Verification pass failed.');
    }
  };

  const handlePublishAction = async (id: string, action: 'publish' | 'unpublish' | 'archive') => {
    const res = await safeFetchJson<{ edition: WeeklyEdition }>(
      `/api/admin/weekly-edition/editions/${encodeURIComponent(id)}/${action}`,
      { method: 'POST' }
    );
    if (res.ok && res.data?.edition) {
      flashBanner('ok', `Issue #${res.data.edition.issueNumber} updated to "${res.data.edition.status}".`);
      if (editingEdition?.id === id) setEditingEdition(res.data.edition);
      loadOverview();
    } else {
      flashBanner('err', res.error || `Failed to ${action} edition.`);
    }
  };

  const handleRegenerateSingleSection = async (editionId: string, sectionKey: WeeklyEditionSectionKey) => {
    setRegeneratingSection(`${editionId}:${sectionKey}`);
    const res = await safeFetchJson<{ section: WeeklyEditionSection }>(
      `/api/admin/weekly-edition/editions/${encodeURIComponent(editionId)}/regenerate-section`,
      {
        method: 'POST',
        body: JSON.stringify({ sectionKey }),
      }
    );
    setRegeneratingSection(null);
    if (res.ok && res.data?.section) {
      flashBanner('ok', `Regenerated Section ${res.data.section.sectionNumber}.`);
      if (editingEdition?.id === editionId) {
        setEditingEdition({
          ...editingEdition,
          sections: editingEdition.sections.map((s) =>
            s.sectionKey === sectionKey ? res.data!.section : s
          ),
        });
      }
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Failed to regenerate section.');
    }
  };

  const handleSaveEditedEdition = async () => {
    if (!editingEdition) return;
    setSavingEdition(true);
    const res = await safeFetchJson<{ edition: WeeklyEdition }>(
      `/api/admin/weekly-edition/editions/${encodeURIComponent(editingEdition.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          title: editingEdition.title,
          subtitle: editingEdition.subtitle,
          editorialIntro: editingEdition.editorialIntro,
          researchCategory: editingEdition.researchCategory,
          coverImageUrl: editingEdition.coverImageUrl,
          coverImageCaption: editingEdition.coverImageCaption,
          readingTimeMinutes: editingEdition.readingTimeMinutes,
          topicTags: editingEdition.topicTags,
          sections: editingEdition.sections,
          sources: editingEdition.sources,
        }),
      }
    );
    setSavingEdition(false);
    if (res.ok && res.data?.edition) {
      setEditingEdition(res.data.edition);
      flashBanner('ok', `Saved changes to Issue #${res.data.edition.issueNumber}.`);
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Failed to save edition edits.');
    }
  };

  const handleDeleteEdition = async (ed: WeeklyEdition) => {
    const isLiveOrArchived = ed.status === 'published' || ed.status === 'archived';
    const res = await safeFetchJson(`/api/admin/weekly-edition/editions/${encodeURIComponent(ed.id)}`, {
      method: 'DELETE',
      body: JSON.stringify(isLiveOrArchived ? { confirmDeletePublished: true } : {}),
    });
    setDeleteTarget(null);
    if (res.ok) {
      flashBanner('ok', `Deleted Issue #${ed.issueNumber}.`);
      if (editingEdition?.id === ed.id) setEditingEdition(null);
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Failed to delete edition.');
    }
  };

  const handleRetryJob = async (jobId: string) => {
    const res = await safeFetchJson<{ edition: WeeklyEdition }>(
      `/api/admin/weekly-edition/jobs/${encodeURIComponent(jobId)}/retry`,
      { method: 'POST', body: JSON.stringify({ allowDuplicateWeek: true }) }
    );
    if (res.ok && res.data?.edition) {
      flashBanner('ok', `Retry completed: Issue #${res.data.edition.issueNumber}.`);
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Retry failed.');
      loadOverview();
    }
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    const res = await safeFetchJson<{ settings: WeeklyEditionSettings }>(
      '/api/admin/weekly-edition/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settingsDraft),
      }
    );
    setSavingSettings(false);
    if (res.ok && res.data?.settings) {
      setSettingsDraft(res.data.settings);
      flashBanner('ok', 'Weekly Edition automation settings saved.');
      loadOverview();
    } else {
      flashBanner('err', res.error || 'Failed to save settings (requires superadmin).');
    }
  };

  const handleTestConfiguration = async () => {
    setTestingConfig(true);
    const res = await safeFetchJson('/api/admin/weekly-edition/test-config', { method: 'POST' });
    setTestingConfig(false);
    if (res.ok && res.data) {
      setTestReport(res.data);
      flashBanner(
        res.data.ok ? 'ok' : 'err',
        res.data.ok
          ? `Configuration healthy (${res.data.eligibleProviders.length} provider(s) active).`
          : 'No operational AI provider detected in environment.'
      );
    } else {
      flashBanner('err', res.error || 'Failed to test automation configuration.');
    }
  };

  if (loading && !overview) {
    return (
      <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
        Loading BioScience Weekly Editorial Console...
      </div>
    );
  }

  const sched = overview?.schedulerStatus;
  const prov = overview?.providerStatus;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-teal-700 dark:text-teal-400">
            BioScience Weekly · The Weekly Science Brief
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Autonomous Weekly Edition Console
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Schedule: Every Tuesday 06:00–07:00 IST (Asia/Kolkata) · Reuses configured Admin AI &amp; Research Providers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <input
              type="checkbox"
              checked={allowDuplicateWeek}
              onChange={(e) => setAllowDuplicateWeek(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Allow Extra Draft This Week</span>
          </label>

          <button
            type="button"
            onClick={handleCreateManualDraft}
            className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>Manual Draft</span>
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateNow}
            className="px-4 py-2 text-xs font-bold bg-[#0B192C] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-60 text-white rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {generating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{generating ? 'Researching & Verifying...' : 'Generate AI Weekly Draft'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            statusBanner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{statusBanner.msg}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="ml-4 font-bold">
            ×
          </button>
        </div>
      )}

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Next Scheduled Run</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{sched?.nextRunIstLabel || 'Tuesday · 06:00 IST'}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Auto-Gen: {sched?.autoGenerateEnabled ? 'Enabled' : 'Disabled'} · Auto-Pub: {sched?.autoPublishEnabled ? 'Enabled' : 'Manual/Review'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Editions Stored</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {overview?.editions.length || 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Published: {overview?.editions.filter((e) => e.status === 'published').length || 0} · Ready:{' '}
            {overview?.editions.filter((e) => e.status === 'ready_for_publish').length || 0}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">AI &amp; Search Readiness</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
            {prov?.eligibleProviders.length ? prov.eligibleProviders.join(', ') : 'No Provider Key Active'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Tavily Search: {prov?.tavilySearchConfigured ? 'Configured' : 'Gemini Grounding Fallback'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Current IST Clock</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{sched?.currentIstTime}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Week Key: {sched?.currentWeekKey}</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'editions', label: 'Editions, Sections & Verification', icon: Edit3 },
          { id: 'monitor', label: 'Pipeline & Job Monitor', icon: Activity },
          { id: 'settings', label: 'Automation & Schedule Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#0B192C] text-white dark:bg-teal-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: EDITIONS, SECTIONS & VERIFICATION */}
      {activeTab === 'editions' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {!overview?.editions.length ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <p className="font-semibold text-slate-800 dark:text-slate-200">No Weekly Editions generated yet.</p>
              <p>Click "Generate AI Weekly Draft" to collect real sources and verify a 7-section edition, or start with "Manual Draft".</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.editions.map((ed) => (
                <div key={ed.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        ISSUE #{String(ed.issueNumber).padStart(2, '0')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{ed.editionWeekLabel}</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                          STATUS_BADGE_MAP[ed.status] || STATUS_BADGE_MAP.editorial_review
                        }`}
                      >
                        {ed.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{ed.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{ed.subtitle}</p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                      <span>{ed.sections.length}/7 Sections</span>
                      <span>·</span>
                      <span>
                        {ed.verificationSummary?.accessibleSourcesCount ?? 0}/{ed.sources.length} Sources Verified
                      </span>
                      <span>·</span>
                      <span>{ed.verificationSummary?.passesCompleted?.length || 0} Verification Passes</span>
                      {ed.verificationSummary?.warningCount > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            {ed.verificationSummary.warningCount} Warning(s)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewEdition(ed)}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingEdition(JSON.parse(JSON.stringify(ed)))}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Sections</span>
                    </button>

                    <button
                      type="button"
                      disabled={verifyingId === ed.id}
                      onClick={() => handleVerifyEdition(ed.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-100 inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{verifyingId === ed.id ? 'Verifying...' : 'Verify'}</span>
                    </button>

                    {ed.status !== 'published' ? (
                      <button
                        type="button"
                        onClick={() => handlePublishAction(ed.id, 'publish')}
                        className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Publish</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePublishAction(ed.id, 'unpublish')}
                          className="px-3 py-1.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePublishAction(ed.id, 'archive')}
                          className="px-3 py-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>Archive</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ed)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                      title="Delete Edition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PIPELINE & JOB MONITOR */}
      {activeTab === 'monitor' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Automation Pipeline Execution History</h2>
              <button
                type="button"
                onClick={loadOverview}
                className="text-xs text-teal-700 dark:text-teal-400 font-semibold inline-flex items-center gap-1 hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {!overview?.jobs.length ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">No automated or manual weekly generation jobs recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {overview.jobs.map((job) => (
                  <div key={job.id} className="py-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{job.editionWeekKey}</span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            STATUS_BADGE_MAP[job.status] || STATUS_BADGE_MAP.editorial_review
                          }`}
                        >
                          {job.status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-slate-500">Trigger: {job.triggerType}</span>
                        {job.providerUsed && <span className="text-teal-700 dark:text-teal-400">· {job.providerUsed}</span>}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">
                          Retries: {job.retryCount}/{job.maxRetries}
                        </span>
                        {job.status === 'failed' && (
                          <button
                            type="button"
                            onClick={() => handleRetryJob(job.id)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-rose-600 text-white rounded hover:bg-rose-500 inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {job.errorMessage && (
                      <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded text-rose-800 dark:text-rose-200">
                        {job.errorMessage}
                      </div>
                    )}

                    {job.stepsLog?.length > 0 && (
                      <div className="pl-3 border-l border-slate-200 dark:border-slate-700 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                        {job.stepsLog.map((st, idx) => (
                          <div key={idx}>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{st.step}</span>: {st.detail}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATION & SCHEDULE SETTINGS */}
      {activeTab === 'settings' && settingsDraft && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 text-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Autonomous Tuesday Scheduler &amp; Editorial Rules
            </h2>

            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Enable Autonomous Tuesday Generation</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Runs automatically every Tuesday between {settingsDraft.windowStartIst} and {settingsDraft.windowEndIst} IST.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsDraft.autoGenerateEnabled}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, autoGenerateEnabled: e.target.checked })
                  }
                  className="mt-1"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Enable Autonomous Publishing</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Automatically publishes verified Tuesday editions to /weekly-edition when all checks pass.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsDraft.autoPublishEnabled}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, autoPublishEnabled: e.target.checked })
                  }
                  className="mt-1"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Require Optional Admin Approval Before Publishing</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    When enabled, verified issues pause in "Ready for Publish" until an editor approves.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsDraft.adminReviewRequired}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, adminReviewRequired: e.target.checked })
                  }
                  className="mt-1"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Window Start (IST HH:MM)
                </label>
                <input
                  type="text"
                  value={settingsDraft.windowStartIst}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, windowStartIst: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Window End (IST HH:MM)
                </label>
                <input
                  type="text"
                  value={settingsDraft.windowEndIst}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, windowEndIst: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Max Retries (1–5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={settingsDraft.maxRetries}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, maxRetries: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Research Lookback Window (Days)
                </label>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={settingsDraft.researchWindowDays}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, researchWindowDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Minimum Sources Per Section
                </label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={settingsDraft.minSourcesPerSection}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, minSourcesPerSection: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Admin AI Provider
                </label>
                <select
                  value={settingsDraft.preferredProvider}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, preferredProvider: e.target.value as any })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value="auto_failover">Auto Failover (Existing Admin Config)</option>
                  <option value="gemini">Gemini</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="ollama_gemma">Ollama Gemma</option>
                  <option value="ollama_qwen">Ollama Qwen</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingSettings || adminUser?.role !== 'superadmin'}
                onClick={handleSaveSettings}
                className="px-4 py-2 bg-[#0B192C] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white font-bold rounded-lg inline-flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'Saving...' : 'Save Automation Settings'}</span>
              </button>
              {adminUser?.role !== 'superadmin' && (
                <span className="text-amber-700 dark:text-amber-400">
                  Only superadmin accounts can modify automation schedule settings.
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Environment &amp; Provider Diagnostic
            </h2>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              API credentials and cron webhook secrets are managed strictly on the server environment and inherited from Admin AI Settings.
            </p>

            <div className="space-y-2 divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {[
                { label: 'GEMINI_API_KEY', ok: prov?.geminiKeyConfigured },
                { label: 'GROQ_API_KEY', ok: prov?.groqKeyConfigured },
                { label: 'OPENROUTER_API_KEY', ok: prov?.openrouterKeyConfigured },
                { label: 'TAVILY_API_KEY (Search)', ok: prov?.tavilySearchConfigured },
                { label: 'WEEKLY_CRON_SECRET', ok: prov?.cronSecretConfigured },
              ].map((item) => (
                <div key={item.label} className="py-2 flex items-center justify-between">
                  <span className="font-mono text-slate-800 dark:text-slate-200">{item.label}</span>
                  <span
                    className={`font-semibold ${
                      item.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {item.ok ? 'Configured' : 'Not Set'}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={testingConfig}
              onClick={handleTestConfiguration}
              className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold rounded-lg inline-flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>{testingConfig ? 'Running Live Provider Checks...' : 'Test Automation Configuration'}</span>
            </button>

            {testReport && (
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  IST Time: {testReport.istTime} · Next Run: {testReport.nextScheduledRunIst}
                </div>
                {Array.isArray(testReport.providerHealth) &&
                  testReport.providerHealth.map((h: any) => (
                    <div key={h.provider} className="flex items-center justify-between text-[11px]">
                      <span className="font-mono">{h.provider}</span>
                      <span className={h.operational ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>
                        {h.operational ? `OK (${h.latencyMs}ms)` : h.message}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT SECTIONS & SOURCES MODAL */}
      {editingEdition && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Editing Issue #{editingEdition.issueNumber} ({editingEdition.editionWeekKey})
                </h2>
                <p className="text-[11px] text-slate-500">Edit metadata, sections, verified links, or regenerate individual sections.</p>
              </div>
              <button type="button" onClick={() => setEditingEdition(null)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Edition Headline</label>
                  <input
                    type="text"
                    value={editingEdition.title}
                    onChange={(e) => setEditingEdition({ ...editingEdition, title: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Research Category</label>
                  <input
                    type="text"
                    value={editingEdition.researchCategory}
                    onChange={(e) => setEditingEdition({ ...editingEdition, researchCategory: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">Subtitle Deck</label>
                  <input
                    type="text"
                    value={editingEdition.subtitle}
                    onChange={(e) => setEditingEdition({ ...editingEdition, subtitle: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">Editorial Introduction</label>
                  <textarea
                    rows={3}
                    value={editingEdition.editorialIntro}
                    onChange={(e) => setEditingEdition({ ...editingEdition, editorialIntro: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                  7 Structured Editorial Sections
                </h3>
                {editingEdition.sections.map((sec, idx) => (
                  <div key={sec.id} className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                        {sec.sectionNumber} · {sec.label}
                      </span>
                      <button
                        type="button"
                        disabled={regeneratingSection === `${editingEdition.id}:${sec.sectionKey}`}
                        onClick={() => handleRegenerateSingleSection(editingEdition.id, sec.sectionKey)}
                        className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-100"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            regeneratingSection === `${editingEdition.id}:${sec.sectionKey}` ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Regenerate Section</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) => {
                        const updated = [...editingEdition.sections];
                        updated[idx] = { ...sec, title: e.target.value };
                        setEditingEdition({ ...editingEdition, sections: updated });
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-semibold"
                    />

                    <textarea
                      rows={3}
                      value={sec.bodyMarkdown || sec.summary}
                      onChange={(e) => {
                        const updated = [...editingEdition.sections];
                        updated[idx] = { ...sec, bodyMarkdown: e.target.value, summary: e.target.value.slice(0, 280) };
                        setEditingEdition({ ...editingEdition, sections: updated });
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => handleVerifyEdition(editingEdition.id)}
                className="px-3.5 py-2 text-xs font-semibold border border-indigo-300 dark:border-indigo-700 text-indigo-800 dark:text-indigo-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Re-Run Verification Passes</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEdition(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingEdition}
                  onClick={handleSaveEditedEdition}
                  className="px-4 py-2 text-xs font-bold bg-[#0B192C] dark:bg-teal-600 text-white rounded-lg inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdition ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewEdition && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Preview · Issue #{previewEdition.issueNumber} ({previewEdition.status})
              </div>
              <button type="button" onClick={() => setPreviewEdition(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{previewEdition.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{previewEdition.subtitle}</p>
                <p className="text-xs text-slate-500 mt-2">{previewEdition.editorialIntro}</p>
              </div>
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                {previewEdition.sections.map((s) => (
                  <div key={s.id} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700">
                    <div className="font-mono font-bold text-teal-700 dark:text-teal-400">{s.sectionNumber} · {s.label}</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-0.5">{s.title}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-1 line-clamp-3">{s.bodyMarkdown || s.summary}</div>
                  </div>
                ))}
              </div>
              {previewEdition.sources.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-1">
                  <div className="font-bold">Sources ({previewEdition.sources.length}):</div>
                  {previewEdition.sources.map((src, i) => (
                    <div key={src.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">[{i + 1}] {src.title} ({src.accessibilityStatus})</span>
                      <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 shrink-0">
                        <span>Link</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
              <AlertTriangle className="w-4 h-4" />
              <span>Confirm Edition Deletion</span>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <strong>Issue #{deleteTarget.issueNumber}: {deleteTarget.title}</strong> ({deleteTarget.status})?
              {(deleteTarget.status === 'published' || deleteTarget.status === 'archived') &&
                ' This is a published/archived issue and requires superadmin confirmation.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteEdition(deleteTarget)}
                className="px-4 py-2 font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-lg"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
