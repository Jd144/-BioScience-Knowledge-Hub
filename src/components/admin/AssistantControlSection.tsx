import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles,
  Mic,
  Save,
  RefreshCw,
  ShieldCheck,
  MessageSquare,
  Sliders,
  Activity,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  Users,
  Link2,
  Play,
  Square,
  Loader2,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

export interface AssistantAdminConfig {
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

export interface AssistantAdminStats {
  totalChatSessions: number;
  totalMessages: number;
  totalVoiceSessions: number;
  totalTtsRequests: number;
  totalTranscribeRequests: number;
  rateLimitedCount: number;
  storedConversationsCount: number;
  lastActivityAt: string | null;
}

export interface AssistantCapabilities {
  chatAvailable: boolean;
  geminiConfigured: boolean;
  geminiEnabled?: boolean;
  serverVoiceAvailable: boolean;
  groqConfigured: boolean;
  groqEnabled?: boolean;
  openrouterConfigured: boolean;
  openrouterEnabled?: boolean;
  activeAdminProvider?: string;
  activeAdminModel?: string;
  providerPriorities?: string[];
}

export interface VerifiedMaleVoice {
  id: string;
  label: string;
  description: string;
  gender: 'male';
  isDefault?: boolean;
}

export interface AdminAiSummary {
  activeProvider: string;
  providerPriorities: string[];
  providers: {
    id: string;
    enabled: boolean;
    model: string;
    isOperational: boolean | null;
  }[];
}

const DEFAULT_MALE_VOICES: VerifiedMaleVoice[] = [
  {
    id: 'Charon',
    label: 'Charon — Deep, Rich & Mature Male (Default)',
    description: 'Deep, warm, calm, and mature conversational male voice.',
    gender: 'male',
    isDefault: true,
  },
  {
    id: 'Orus',
    label: 'Orus — Warm & Authoritative Male',
    description: 'Measured, steady, and reassuring scholarly male tone.',
    gender: 'male',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Bold & Confident Male',
    description: 'Resonant, clear, and decisive male voice.',
    gender: 'male',
  },
  {
    id: 'Schedar',
    label: 'Schedar — Steady & Clear Male',
    description: 'Balanced, calm, and articulate male voice.',
    gender: 'male',
  },
  {
    id: 'Puck',
    label: 'Puck — Friendly Conversational Male',
    description: 'Approachable and engaging male conversational voice.',
    gender: 'male',
  },
];

interface AssistantControlSectionProps {
  compactHeader?: boolean;
}

export const AssistantControlSection: React.FC<AssistantControlSectionProps> = ({ compactHeader = false }) => {
  const { token, adminUser } = useAdminAuth();
  const [config, setConfig] = useState<AssistantAdminConfig | null>(null);
  const [stats, setStats] = useState<AssistantAdminStats | null>(null);
  const [capabilities, setCapabilities] = useState<AssistantCapabilities | null>(null);
  const [verifiedVoices, setVerifiedVoices] = useState<VerifiedMaleVoice[]>(DEFAULT_MALE_VOICES);
  const [adminAiSummary, setAdminAiSummary] = useState<AdminAiSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      try {
        previewAudioRef.current.pause();
        previewAudioRef.current.removeAttribute('src');
      } catch {
        // ignore
      }
    }
    if (previewUrlRef.current) {
      try {
        URL.revokeObjectURL(previewUrlRef.current);
      } catch {
        // ignore
      }
      previewUrlRef.current = null;
    }
    setIsPreviewPlaying(false);
  }, []);

  useEffect(() => {
    return () => stopPreviewAudio();
  }, [stopPreviewAudio]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await safeFetchJson<{
      config: AssistantAdminConfig;
      stats: AssistantAdminStats;
      capabilities: AssistantCapabilities;
      verifiedMaleVoices?: VerifiedMaleVoice[];
      adminAiSummary?: AdminAiSummary;
    }>('/api/admin/assistant', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: 'no-store',
    });

    if (res.ok && res.data) {
      setConfig(res.data.config);
      setStats(res.data.stats);
      setCapabilities(res.data.capabilities);
      if (Array.isArray(res.data.verifiedMaleVoices) && res.data.verifiedMaleVoices.length > 0) {
        setVerifiedVoices(res.data.verifiedMaleVoices);
      }
      if (res.data.adminAiSummary) {
        setAdminAiSummary(res.data.adminAiSummary);
      }
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to load Virtual Assistant settings.' });
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setFeedback(null);

    const res = await safeFetchJson<{
      success: boolean;
      config: AssistantAdminConfig;
      capabilities: AssistantCapabilities;
      error?: string;
    }>('/api/admin/assistant', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(config),
    });

    if (res.ok && res.data) {
      setConfig(res.data.config);
      setCapabilities(res.data.capabilities);
      setFeedback({
        type: 'success',
        text: `Assistant configuration saved live (Male Voice: ${res.data.config.voiceName}, Speed: ${res.data.config.speakingSpeed}x).`,
      });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to save configuration.' });
    }
    setSaving(false);
  };

  const handlePreviewVoice = async () => {
    if (!config) return;
    if (isPreviewPlaying) {
      stopPreviewAudio();
      return;
    }

    setTestingVoice(true);
    setFeedback(null);
    stopPreviewAudio();

    try {
      const res = await fetch('/api/admin/assistant/test-voice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          voiceName: config.voiceName,
          voiceModel: config.voiceModel,
          text: config.voiceWelcomeHinglish,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.audioBase64) {
        throw new Error(data?.error || 'Could not synthesize preview audio.');
      }

      const binary = window.atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;

      const audio = new Audio(url);
      audio.playbackRate = Math.max(0.85, Math.min(1.2, config.speakingSpeed || 1.0));
      previewAudioRef.current = audio;

      audio.onended = () => stopPreviewAudio();
      audio.onerror = () => stopPreviewAudio();

      setIsPreviewPlaying(true);
      await audio.play();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Male voice preview failed.' });
      stopPreviewAudio();
    } finally {
      setTestingVoice(false);
    }
  };

  const handleResetStats = async () => {
    const res = await safeFetchJson<{ success: boolean; stats: AssistantAdminStats }>(
      '/api/admin/assistant/reset-stats',
      {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }
    );
    if (res.ok && res.data) {
      setStats((prev) => ({
        ...res.data!.stats,
        storedConversationsCount: prev?.storedConversationsCount || 0,
      }));
      setFeedback({ type: 'success', text: 'Usage statistics counters reset.' });
    }
  };

  if (loading || !config) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
        <RefreshCw className="w-4 h-4 animate-spin text-cyan-600" />
        <span>Loading Virtual Assistant & Male Voice Configuration...</span>
      </div>
    );
  }

  const selectedVoiceInfo = verifiedVoices.find((v) => v.id === config.voiceName) || verifiedVoices[0];

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      {!compactHeader ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                AI Live Chat & Male Voice Virtual Assistant
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Synchronized with your Admin AI Control Center configuration, fixed warm male voice, multilingual accent lock, and safety guardrails.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Status
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
              <span>BioScience Mastery Virtual Assistant (Chat + Male Voice AI)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Directly reuses your Admin AI API keys, active provider chain, and ₹0 cost guardrails configured above.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Linked Admin AI Engine Readiness & Live Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Link2 className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
              <span>Linked Admin AI Engine & Credentials</span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[10px] font-bold text-teal-700 dark:text-cyan-300">
              Single Shared AI Config
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Gemini Primary</div>
              <div
                className={`font-bold mt-0.5 ${
                  capabilities?.geminiConfigured && capabilities?.geminiEnabled !== false
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {capabilities?.geminiConfigured
                  ? capabilities?.geminiEnabled === false
                    ? 'Disabled in Admin AI'
                    : 'Connected'
                  : 'Unconfigured'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Server Male Voice (TTS/STT)</div>
              <div
                className={`font-bold mt-0.5 ${
                  capabilities?.serverVoiceAvailable
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {capabilities?.serverVoiceAvailable ? 'Operational (Male Voice)' : 'Browser Male Fallback'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Groq Failover</div>
              <div
                className={`font-bold mt-0.5 ${
                  capabilities?.groqConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                }`}
              >
                {capabilities?.groqConfigured ? 'Ready' : 'Not Configured'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">OpenRouter Failover</div>
              <div
                className={`font-bold mt-0.5 ${
                  capabilities?.openrouterConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                }`}
              >
                {capabilities?.openrouterConfigured ? 'Ready' : 'Not Configured'}
              </div>
            </div>
          </div>

          {adminAiSummary && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <span>
                Active AI Engine Provider:{' '}
                <strong className="text-slate-900 dark:text-white font-mono">
                  {adminAiSummary.activeProvider.toUpperCase()}
                </strong>
              </span>
              <span className="font-mono text-[10px] truncate">
                Priority: {adminAiSummary.providerPriorities.join(' → ')}
              </span>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Activity className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
              <span>Assistant Usage Analytics</span>
            </div>
            {adminUser?.role === 'superadmin' && (
              <button
                type="button"
                onClick={handleResetStats}
                className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Counters
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Chat Sessions</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{stats?.totalChatSessions ?? 0}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Total Messages</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{stats?.totalMessages ?? 0}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Voice Sessions</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{stats?.totalVoiceSessions ?? 0}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Male TTS Calls</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{stats?.totalTtsRequests ?? 0}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Saved Threads</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {stats?.storedConversationsCount ?? 0}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Rate Limited</div>
              <div className="text-base font-bold text-amber-600 dark:text-amber-400">{stats?.rateLimitedCount ?? 0}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="space-y-5">
        {/* Section 1: Availability & Existing Admin AI Sync */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Sliders className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
            <span>Availability, Voice Toggle & Admin AI Sync</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="pr-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
                  Live Chat Widget
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Show Assistant across website</div>
              </div>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="pr-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
                  Male Voice AI Mode
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Interactive speech input & output</div>
              </div>
              <input
                type="checkbox"
                checked={config.voiceEnabled}
                onChange={(e) => setConfig({ ...config, voiceEnabled: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="pr-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
                  Sync With Admin AI Engine
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Follow AI Control Center priority</div>
              </div>
              <input
                type="checkbox"
                checked={config.syncWithAdminAiConfig}
                onChange={(e) => setConfig({ ...config, syncWithAdminAiConfig: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="pr-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
                  Allow Guest Visitors
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Allow unauthenticated sessions</div>
              </div>
              <input
                type="checkbox"
                checked={config.allowGuestAccess}
                onChange={(e) => setConfig({ ...config, allowGuestAccess: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:col-span-2 lg:col-span-2">
              <div className="pr-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Strict BioScience Scope</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Keep assistant conversations focused primarily on Biotechnology, Life Sciences & National Exams
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.strictBioScienceFocus}
                onChange={(e) => setConfig({ ...config, strictBioScienceFocus: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
            </label>
          </div>
        </div>

        {/* Section 2: Fixed Male Voice Identity & Speech Controls */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Volume2 className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
                <span>Male Voice Identity & Multilingual Accent Delivery</span>
                <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-teal-900/60 text-white dark:text-teal-200 text-[10px] font-bold">
                  MALE LOCKED
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Consistent deep, calm male vocal identity across Indian English, Hindi, and Hinglish without random voice switching.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePreviewVoice}
              disabled={testingVoice || !capabilities?.serverVoiceAvailable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold transition-colors self-start shrink-0"
            >
              {testingVoice ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isPreviewPlaying ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>
                {testingVoice
                  ? 'Synthesizing...'
                  : isPreviewPlaying
                  ? 'Stop Preview'
                  : `Preview ${config.voiceName}`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Verified Male Voice Persona
              </label>
              <select
                value={config.voiceName}
                onChange={(e) => setConfig({ ...config, voiceName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                {verifiedVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>
              {selectedVoiceInfo && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{selectedVoiceInfo.description}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gemini Voice Model
              </label>
              <select
                value={config.voiceModel}
                onChange={(e) => setConfig({ ...config, voiceModel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="gemini-3.8-flash-lite-tts">gemini-3.8-flash-lite-tts (Fast Natural Male)</option>
                <option value="gemini-3.8-flash-tts">gemini-3.8-flash-tts (High Fidelity Studio)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Voice Output Mode
              </label>
              <select
                value={config.voiceTtsMode}
                onChange={(e) => setConfig({ ...config, voiceTtsMode: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="gemini_tts">Gemini Neural Male Voice</option>
                <option value="browser_fallback">Browser Male SpeechSynthesis Only</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Speaking Speed ({config.speakingSpeed.toFixed(2)}x)
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {config.speakingSpeed < 0.95
                    ? 'Calm & Measured'
                    : config.speakingSpeed > 1.05
                    ? 'Brisk Conversational'
                    : 'Natural Conversational'}
                </span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.05}
                value={config.speakingSpeed}
                onChange={(e) => setConfig({ ...config, speakingSpeed: Number(e.target.value) })}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                <span>0.85x (Slower)</span>
                <span>1.00x (Default)</span>
                <span>1.20x (Faster)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Provider Strategy
              </label>
              <select
                value={config.preferredProvider}
                onChange={(e) => setConfig({ ...config, preferredProvider: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="auto_failover">Auto Failover (Admin AI Order)</option>
                <option value="gemini">Gemini Primary</option>
                <option value="groq">Groq Fast Inference</option>
                <option value="openrouter">OpenRouter Free Router</option>
                <option value="ollama_gemma">Ollama Gemma (Local)</option>
                <option value="ollama_qwen">Ollama Qwen (Local)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gemini Chat Model
              </label>
              <select
                value={config.aiModel}
                onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Recommended)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (High Throughput)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Identity, Multilingual Welcome Messages & Usage Guardrails */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Assistant Identity, Greetings & Usage Limits
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assistant Display Name
              </label>
              <input
                type="text"
                value={config.assistantName}
                onChange={(e) => setConfig({ ...config, assistantName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Response Style
              </label>
              <select
                value={config.responseStyle}
                onChange={(e) => setConfig({ ...config, responseStyle: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="concise">Concise</option>
                <option value="balanced">Balanced (Recommended)</option>
                <option value="detailed">Detailed Academic</option>
              </select>
            </div>

            <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Welcome Message (Hinglish)
                </label>
                <textarea
                  rows={2}
                  value={config.welcomeMessageHinglish}
                  onChange={(e) => setConfig({ ...config, welcomeMessageHinglish: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Welcome Message (English)
                </label>
                <textarea
                  rows={2}
                  value={config.welcomeMessageEn}
                  onChange={(e) => setConfig({ ...config, welcomeMessageEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First-Time Voice Mode Spoken Greeting
              </label>
              <textarea
                rows={2}
                value={config.voiceWelcomeHinglish}
                onChange={(e) => setConfig({ ...config, voiceWelcomeHinglish: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Additional Behavior Guidance (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="e.g., Mention upcoming GAT-B / CSIR-NET resources when students ask for practice..."
                value={config.customSystemBehavior}
                onChange={(e) => setConfig({ ...config, customSystemBehavior: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Max Voice Reply Length (chars)
              </label>
              <input
                type="number"
                min={180}
                max={1200}
                value={config.maxVoiceResponseChars}
                onChange={(e) => setConfig({ ...config, maxVoiceResponseChars: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Max Rate / Minute (per user)
              </label>
              <input
                type="number"
                min={3}
                max={60}
                value={config.rateLimitPerMinute}
                onChange={(e) => setConfig({ ...config, rateLimitPerMinute: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Daily Message Cap (per session)
              </label>
              <input
                type="number"
                min={10}
                max={1000}
                value={config.dailyMessageCap}
                onChange={(e) => setConfig({ ...config, dailyMessageCap: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Max Concurrent Voice Sessions
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={config.maxConcurrentVoiceSessions}
                onChange={(e) => setConfig({ ...config, maxConcurrentVoiceSessions: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Max Message Length (chars)
              </label>
              <input
                type="number"
                min={200}
                max={4000}
                value={config.maxMessageLength}
                onChange={(e) => setConfig({ ...config, maxMessageLength: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Configuration...' : 'Save Assistant & Voice Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
