import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
  Sparkles,
  MessageSquare,
  Mic,
  Send,
  X,
  Minus,
  Trash2,
  Volume2,
  VolumeX,
  Square,
  RotateCcw,
  Copy,
  Check,
  History,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { getSupabase } from '../../services/supabaseClient.ts';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { SafeMarkdownRenderer } from './SafeMarkdownRenderer.tsx';
import { VoiceOrbVisualizer, VoiceState } from './VoiceOrbVisualizer.tsx';

interface AssistantPublicConfig {
  enabled: boolean;
  voiceEnabled: boolean;
  assistantName: string;
  welcomeMessageEn: string;
  welcomeMessageHinglish: string;
  voiceWelcomeHinglish: string;
  allowGuestAccess: boolean;
  voiceGender?: 'male';
  voiceName?: string;
  voiceModel?: string;
  speakingSpeed?: number;
  voiceTtsMode: 'gemini_tts' | 'browser_fallback';
  maxMessageLength: number;
  starterSuggestions: string[];
  status: {
    chatAvailable: boolean;
    voiceAvailable: boolean;
    serverVoiceAvailable: boolean;
    activeProvider?: string;
  };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: 'text' | 'voice';
  provider?: string;
  model?: string;
  timestamp: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  preview: string;
}

const DEFAULT_STARTERS = [
  'CSIR-NET aur GATE-BT mein kya difference hai?',
  'CRISPR-Cas9 ko simple Hinglish mein samjhao.',
  'GAT-B exam ke liye best preparation strategy kya hai?',
  'PCR troubleshooting steps batao.',
  'BioScience Mastery platform kaise use karein?',
  'Explain enzyme kinetics simply.',
];

const FALLBACK_PUBLIC_CONFIG: AssistantPublicConfig = {
  enabled: true,
  voiceEnabled: true,
  assistantName: 'BioScience Mastery Virtual Assistant',
  welcomeMessageEn:
    "Hello! I'm the BioScience Mastery Virtual Assistant. You can ask me anything in Hindi, Hinglish or English. How can I help you today?",
  welcomeMessageHinglish:
    'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Aap mujhse Hindi, Hinglish ya English mein kuch bhi pooch sakte hain. Bataiye, main aapki kya help kar sakta hoon?',
  voiceWelcomeHinglish:
    'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Aap mujhse Hindi, Hinglish ya English mein kuch bhi pooch sakte hain. Bataiye, main aapki kya help kar sakta hoon?',
  allowGuestAccess: true,
  voiceGender: 'male',
  voiceName: 'Charon',
  voiceModel: 'gemini-3.8-flash-lite-tts',
  speakingSpeed: 1.0,
  voiceTtsMode: 'gemini_tts',
  maxMessageLength: 1500,
  starterSuggestions: DEFAULT_STARTERS,
  status: {
    chatAvailable: true,
    voiceAvailable: true,
    serverVoiceAvailable: false,
  },
};

function getOrCreateStorageId(storage: Storage, key: string): string {
  try {
    let val = storage.getItem(key);
    if (!val || val.length < 16) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID() + '-' + Math.random().toString(36).slice(2)
          : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      val = rand;
      storage.setItem(key, val);
    }
    return val;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export const VirtualAssistantWidget: React.FC = () => {
  const { user, supabaseConfigured } = useAuth();
  const location = useLocation();

  const [config, setConfig] = useState<AssistantPublicConfig | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerType, setOwnerType] = useState<'member' | 'guest'>('guest');

  // Panel State
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeMode, setActiveMode] = useState<'text' | 'voice'>('text');
  const [showHistory, setShowHistory] = useState(false);

  // Conversation State
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [savedConversations, setSavedConversations] = useState<ConversationSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Input & Streaming State
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Voice Mode State
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceSessionId, setVoiceSessionId] = useState<string | null>(null);
  const [lastSpokenAnswer, setLastSpokenAnswer] = useState<string>('');
  const [lastUserTranscript, setLastUserTranscript] = useState<string>('');
  const [hasPlayedVoiceWelcome, setHasPlayedVoiceWelcome] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const abortStreamRef = useRef<AbortController | null>(null);
  const speakingPulseTimerRef = useRef<number | null>(null);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const [portalMounted, setPortalMounted] = useState(false);

  useEffect(() => {
    setPortalMounted(true);
    const handleOpenEvent = () => {
      setIsOpen(true);
      setIsMinimized(false);
    };
    window.addEventListener('bsm-open-assistant', handleOpenEvent);
    return () => {
      window.removeEventListener('bsm-open-assistant', handleOpenEvent);
    };
  }, []);

  // Lock background page scroll cleanly on mobile viewports when chat panel is open
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const isMobilePanelOpen = isOpen && !isMinimized && window.innerWidth < 640;
    if (!isMobilePanelOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehaviorY;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehaviorY = 'contain';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehaviorY = prevHtmlOverscroll;
    };
  }, [isOpen, isMinimized]);

  // Dynamic mobile visualViewport dimensions so soft keyboards never cover the input bar
  const [mobileViewportBox, setMobileViewportBox] = useState<{ height: number; top: number } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !isOpen || isMinimized) {
      setMobileViewportBox(null);
      return;
    }

    const updateViewport = () => {
      if (window.innerWidth >= 640) {
        setMobileViewportBox(null);
        return;
      }
      const vv = window.visualViewport;
      if (vv) {
        setMobileViewportBox({
          height: Math.max(260, Math.round(vv.height)),
          top: Math.max(0, Math.round(vv.offsetTop)),
        });
      } else {
        setMobileViewportBox({
          height: window.innerHeight,
          top: 0,
        });
      }
    };

    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateViewport);
    vv?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      vv?.removeEventListener('resize', updateViewport);
      vv?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, [isOpen, isMinimized]);

  // Unlock a shared HTMLAudioElement synchronously inside tap gestures for iOS/Android playback
  const ensureAudioElement = useCallback((): HTMLAudioElement => {
    if (!activeAudioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      activeAudioRef.current = audio;
    }
    return activeAudioRef.current;
  }, []);

  const unlockMobileAudio = useCallback(() => {
    try {
      const audio = ensureAudioElement();
      // Silent 1-frame WAV unlock inside user tap gesture
      if (!audio.src) {
        audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.then(() => {
            audio.pause();
            audio.currentTime = 0;
          }).catch(() => {});
        }
      }
    } catch {
      // non-fatal
    }
  }, [ensureAudioElement]);

  // Load Assistant Config with automatic mobile retry resilience
  const fetchConfig = useCallback(async (attempt: number = 0) => {
    const res = await safeFetchJson<AssistantPublicConfig>('/api/assistant/config', {
      cache: 'no-store',
    });
    if (res.ok && res.data) {
      setConfig(res.data);
      return;
    }
    if (attempt < 2) {
      window.setTimeout(() => {
        fetchConfig(attempt + 1);
      }, 1500 * (attempt + 1));
    } else {
      setConfig((prev) => prev || FALLBACK_PUBLIC_CONFIG);
    }
  }, []);

  useEffect(() => {
    fetchConfig(0);
    const handleOnlineOrVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchConfig(0);
      }
    };
    window.addEventListener('online', handleOnlineOrVisible);
    document.addEventListener('visibilitychange', handleOnlineOrVisible);
    return () => {
      window.removeEventListener('online', handleOnlineOrVisible);
      document.removeEventListener('visibilitychange', handleOnlineOrVisible);
    };
  }, [fetchConfig]);

  // Initialize Signed Owner Session Token whenever user/session changes
  const initSessionToken = useCallback(async () => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const bodyPayload: Record<string, string> = {};

      if (supabaseConfigured) {
        const sb = getSupabase();
        if (sb) {
          const { data } = await sb.auth.getSession();
          const accessToken = data?.session?.access_token;
          if (accessToken) {
            headers.Authorization = `Bearer ${accessToken}`;
          }
        }
      }
      if (user?.id) {
        bodyPayload.userId = user.id;
        bodyPayload.clientSecret = getOrCreateStorageId(window.localStorage, `bsm_assistant_secret_${user.id}`);
      } else {
        bodyPayload.guestId = getOrCreateStorageId(window.sessionStorage, 'bsm_assistant_guest_id');
      }

      const res = await fetch('/api/assistant/session-init', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.ownerToken) {
        setOwnerToken(data.ownerToken);
        setOwnerType(data.ownerType === 'member' ? 'member' : 'guest');
        return data.ownerToken as string;
      }
    } catch {
      // handled cleanly on request
    }
    return null;
  }, [supabaseConfigured, user?.id]);

  useEffect(() => {
    if (config?.enabled) {
      initSessionToken();
    }
  }, [config?.enabled, initSessionToken]);

  // Fetch Member History
  const loadConversations = useCallback(async () => {
    if (!ownerToken || ownerType !== 'member') return;
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/assistant/conversations', {
        headers: { 'X-Assistant-Owner-Token': ownerToken },
      });
      if (res.ok) {
        const data = await res.json();
        setSavedConversations(Array.isArray(data.conversations) ? data.conversations : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, [ownerToken, ownerType]);

  useEffect(() => {
    if (showHistory && ownerType === 'member') {
      loadConversations();
    }
  }, [showHistory, ownerType, loadConversations]);

  // Scroll to bottom cleanly when messages or stream update
  useEffect(() => {
    if (isOpen && !isMinimized && activeMode === 'text') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, streamingContent, isOpen, isMinimized, activeMode]);

  // Stop all active audio playback cleanly
  const stopAudioPlayback = useCallback(() => {
    if (speakingPulseTimerRef.current) {
      window.clearInterval(speakingPulseTimerRef.current);
      speakingPulseTimerRef.current = null;
    }
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
        activeAudioRef.current.pause();
        activeAudioRef.current.removeAttribute('src');
        activeAudioRef.current.load();
      } catch {
        // ignore
      }
    }
    if (audioObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      } catch {
        // ignore
      }
      audioObjectUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setAudioLevel(0);
  }, []);

  // Cleanup active mic & audio meters
  const stopMicCapture = useCallback(() => {
    if (meterFrameRef.current) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPlayback();
      stopMicCapture();
      abortStreamRef.current?.abort();
    };
  }, [stopAudioPlayback, stopMicCapture]);

  // Browser SpeechSynthesis Fallback — Strictly Male Voice Priority & Female Exclusion
  const speakWithBrowserFallback = useCallback(
    (text: string): Promise<void> => {
      return new Promise((resolve) => {
        if (isMutedRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
          resolve();
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const clean = text
            .replace(/```[\s\S]*?```/g, '')
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/[*_`#$|]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 650);
          if (!clean) {
            resolve();
            return;
          }

          const pickMaleVoice = (voices: SpeechSynthesisVoice[], isHindiScript: boolean) => {
            if (!voices.length) return { voice: null as SpeechSynthesisVoice | null, confirmedMale: false };
            const femalePattern =
              /heera|kalpana|swara|lekha|veena|zira|samantha|victoria|karen|neerja|kavya|aditi|raveena|tessa|moira|fiona|female|woman|girl|cortana|susan|linda|hazel|kate|serena|siri/i;
            const malePattern =
              /ravi|prabhat|madhur|hemant|rishi|daniel|george|ryan|arthur|oliver|guy|david|mark|james|alex|aaron|andrew|steven|thomas|male/i;

            const nonFemaleVoices = voices.filter((v) => !femalePattern.test(v.name));
            const targetLangPrefix = isHindiScript ? 'hi' : 'en';

            const preferredRegionalMale =
              nonFemaleVoices.find(
                (v) =>
                  (v.lang.toLowerCase().startsWith(targetLangPrefix) || v.lang.toLowerCase().includes('-in')) &&
                  malePattern.test(v.name)
              ) ||
              nonFemaleVoices.find((v) => v.lang.toLowerCase().includes('-in') && !femalePattern.test(v.name)) ||
              nonFemaleVoices.find((v) => v.lang.toLowerCase().startsWith(targetLangPrefix) && malePattern.test(v.name)) ||
              nonFemaleVoices.find((v) => malePattern.test(v.name)) ||
              nonFemaleVoices.find((v) => v.lang.toLowerCase().startsWith(targetLangPrefix)) ||
              null;

            return {
              voice: preferredRegionalMale,
              confirmedMale: Boolean(preferredRegionalMale && malePattern.test(preferredRegionalMale.name)),
            };
          };

          const executeSpeak = (voices: SpeechSynthesisVoice[]) => {
            if (isMutedRef.current) {
              resolve();
              return;
            }
            const utter = new SpeechSynthesisUtterance(clean);
            const hasDevanagari = /[\u0900-\u097F]/.test(clean);
            utter.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
            const speed = Math.max(0.85, Math.min(1.2, config?.speakingSpeed || 1.0));
            utter.rate = speed;

            const { voice, confirmedMale } = pickMaleVoice(voices, hasDevanagari);
            if (voice) {
              utter.voice = voice;
            }
            // Keep natural deep/calm male pitch (slightly lower if voice gender couldn't be confirmed by name)
            utter.pitch = confirmedMale ? 0.94 : 0.84;

            setVoiceState('speaking');
            speakingPulseTimerRef.current = window.setInterval(() => {
              setAudioLevel(0.25 + Math.random() * 0.55);
            }, 140);

            utter.onend = () => {
              if (speakingPulseTimerRef.current) {
                window.clearInterval(speakingPulseTimerRef.current);
                speakingPulseTimerRef.current = null;
              }
              setAudioLevel(0);
              setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
              resolve();
            };
            utter.onerror = () => {
              if (speakingPulseTimerRef.current) {
                window.clearInterval(speakingPulseTimerRef.current);
                speakingPulseTimerRef.current = null;
              }
              setAudioLevel(0);
              setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
              resolve();
            };

            window.speechSynthesis.speak(utter);
          };

          const existingVoices = window.speechSynthesis.getVoices();
          if (existingVoices.length > 0) {
            executeSpeak(existingVoices);
          } else {
            let spoken = false;
            const onVoicesReady = () => {
              if (spoken) return;
              spoken = true;
              window.speechSynthesis.removeEventListener?.('voiceschanged', onVoicesReady);
              executeSpeak(window.speechSynthesis.getVoices());
            };
            window.speechSynthesis.addEventListener?.('voiceschanged', onVoicesReady);
            window.setTimeout(() => {
              if (!spoken) {
                spoken = true;
                window.speechSynthesis.removeEventListener?.('voiceschanged', onVoicesReady);
                executeSpeak(window.speechSynthesis.getVoices());
              }
            }, 350);
          }
        } catch {
          setVoiceState('idle');
          resolve();
        }
      });
    },
    [config?.speakingSpeed]
  );

  // Speak Text via Server TTS (deep verified male Gemini voice) with graceful male-first browser fallback
  const speakText = useCallback(
    async (text: string) => {
      if (!text.trim() || isMutedRef.current) return;
      stopAudioPlayback();
      setLastSpokenAnswer(text);
      setVoiceState('speaking');

      const useBrowserOnly = config?.voiceTtsMode === 'browser_fallback';
      if (useBrowserOnly || !config?.status.serverVoiceAvailable) {
        await speakWithBrowserFallback(text);
        return;
      }

      try {
        const activeToken = ownerToken || (await initSessionToken());
        if (!activeToken) {
          await speakWithBrowserFallback(text);
          return;
        }

        const res = await fetch('/api/assistant/tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Assistant-Owner-Token': activeToken,
          },
          body: JSON.stringify({ text, voiceName: config?.voiceName }),
        });

        if (!res.ok) {
          await speakWithBrowserFallback(text);
          return;
        }

        const data = await res.json();
        if (!data?.audioBase64 || isMutedRef.current) {
          setVoiceState('idle');
          return;
        }

        const mime = data.mimeType || 'audio/wav';
        const objectUrl = base64ToBlobUrl(data.audioBase64, mime);
        audioObjectUrlRef.current = objectUrl;

        const audio = ensureAudioElement();
        audio.src = objectUrl;
        const targetSpeed =
          typeof data.speakingSpeed === 'number'
            ? data.speakingSpeed
            : typeof config?.speakingSpeed === 'number'
            ? config.speakingSpeed
            : 1.0;
        audio.playbackRate = Math.max(0.85, Math.min(1.2, targetSpeed));
        audio.setAttribute('playsinline', 'true');

        speakingPulseTimerRef.current = window.setInterval(() => {
          setAudioLevel(0.28 + Math.random() * 0.58);
        }, 120);

        await new Promise<void>((resolve) => {
          const cleanup = () => {
            if (speakingPulseTimerRef.current) {
              window.clearInterval(speakingPulseTimerRef.current);
              speakingPulseTimerRef.current = null;
            }
            if (audioObjectUrlRef.current === objectUrl) {
              try {
                URL.revokeObjectURL(objectUrl);
              } catch {
                // ignore
              }
              audioObjectUrlRef.current = null;
            }
            setAudioLevel(0);
            setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
            resolve();
          };
          audio.onended = cleanup;
          audio.onerror = async () => {
            cleanup();
          };
          audio.play().catch(async () => {
            cleanup();
          });
        });
      } catch {
        await speakWithBrowserFallback(text);
      }
    },
    [config, ownerToken, initSessionToken, stopAudioPlayback, speakWithBrowserFallback, ensureAudioElement]
  );

  // Core Chat Request (supports SSE streaming & Voice return text)
  const sendChatMessage = useCallback(
    async (rawText: string, mode: 'text' | 'voice'): Promise<string | null> => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return null;

      setChatError(null);
      setIsSending(true);
      setStreamingContent('');

      let tokenToUse = ownerToken;
      if (!tokenToUse) {
        tokenToUse = await initSessionToken();
      }

      if (!tokenToUse) {
        setIsSending(false);
        setChatError('Unable to initialize assistant session. Please try again.');
        return null;
      }

      const tempUserMsg: ChatMessage = {
        id: `temp-u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        mode,
        timestamp: new Date().toISOString(),
      };

      const historySnapshot = messages.slice(-14).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, tempUserMsg]);

      const controller = new AbortController();
      abortStreamRef.current = controller;

      try {
        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            'X-Assistant-Owner-Token': tokenToUse,
          },
          body: JSON.stringify({
            message: trimmed,
            conversationId,
            history: historySnapshot,
            mode,
            routeContext: location.pathname,
            stream: true,
          }),
          signal: controller.signal,
        });

        const contentType = res.headers.get('content-type') || '';
        if (!res.ok && !contentType.includes('text/event-stream')) {
          const errJson = await res.json().catch(() => ({}));
          if (errJson?.code === 'invalid_session') {
            await initSessionToken();
          }
          throw new Error(errJson?.error || 'Unable to connect. Please try again.');
        }

        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let accumulated = '';
          let finalMessage: ChatMessage | null = null;
          let streamError: string | null = null;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const events = buffer.split('\n\n');
            buffer = events.pop() || '';

            for (const block of events) {
              const lines = block.split('\n');
              let eventType = 'message';
              let dataStr = '';
              for (const line of lines) {
                if (line.startsWith('event:')) eventType = line.slice(6).trim();
                else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
              }
              if (!dataStr) continue;
              try {
                const payload = JSON.parse(dataStr);
                if (eventType === 'chunk' && typeof payload.text === 'string') {
                  accumulated += payload.text;
                  setStreamingContent(accumulated);
                } else if (eventType === 'done') {
                  if (payload.conversationId) setConversationId(payload.conversationId);
                  if (payload.message) finalMessage = payload.message;
                } else if (eventType === 'error') {
                  streamError = payload.error || 'Unable to connect. Please try again.';
                }
              } catch {
                // ignore malformed SSE chunk
              }
            }
          }

          if (streamError) {
            throw new Error(streamError);
          }

          const finalReplyText = finalMessage?.content || accumulated.trim();
          if (finalReplyText) {
            const msgToAdd: ChatMessage = finalMessage || {
              id: `msg-a-${Date.now()}`,
              role: 'assistant',
              content: finalReplyText,
              mode,
              timestamp: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, msgToAdd]);
            setStreamingContent('');
            return finalReplyText;
          }
        } else {
          const data = await res.json();
          if (data.conversationId) setConversationId(data.conversationId);
          if (data.message) {
            setMessages((prev) => [...prev, data.message]);
            return data.message.content as string;
          }
        }

        return null;
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setChatError(err?.message || 'Unable to connect. Please try again.');
        }
        return null;
      } finally {
        setStreamingContent('');
        setIsSending(false);
        abortStreamRef.current = null;
      }
    },
    [isSending, ownerToken, initSessionToken, messages, conversationId, location.pathname]
  );

  const handleTextSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = inputValue.trim();
    if (!val || isSending) return;
    setInputValue('');
    await sendChatMessage(val, 'text');
  };

  // Enter Voice Mode cleanly & play first-time welcome greeting
  const enterVoiceMode = async () => {
    if (!(config || FALLBACK_PUBLIC_CONFIG).voiceEnabled) return;
    unlockMobileAudio();
    setActiveMode('voice');
    setVoiceError(null);
    setVoiceState('idle');

    const token = ownerToken || (await initSessionToken());
    if (token) {
      try {
        const res = await fetch('/api/assistant/voice/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Assistant-Owner-Token': token,
          },
          body: JSON.stringify({ action: 'start', sessionId: voiceSessionId }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sessionId) setVoiceSessionId(data.sessionId);
        } else {
          const errJson = await res.json().catch(() => ({}));
          if (res.status === 429) {
            setVoiceError(errJson?.error || 'Voice assistant is busy. Please try again shortly.');
            setVoiceState('error');
            return;
          }
        }
      } catch {
        // non-blocking
      }
    }

    if (!hasPlayedVoiceWelcome) {
      setHasPlayedVoiceWelcome(true);
      const welcome =
        config?.voiceWelcomeHinglish ||
        FALLBACK_PUBLIC_CONFIG.voiceWelcomeHinglish ||
        'Hello! Main BioScience Mastery ka Virtual Assistant hoon. Aap mujhse Hindi, Hinglish ya English mein kuch bhi pooch sakte hain. Bataiye, main aapki kya help kar sakta hoon?';
      setLastSpokenAnswer(welcome);
      if (!isMutedRef.current) {
        await speakText(welcome);
      }
    }
  };

  const exitVoiceMode = async (markEnded: boolean = false) => {
    stopMicCapture();
    stopAudioPlayback();
    if (voiceSessionId && ownerToken) {
      fetch('/api/assistant/voice/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Assistant-Owner-Token': ownerToken,
        },
        body: JSON.stringify({ action: 'end', sessionId: voiceSessionId }),
      }).catch(() => {});
      setVoiceSessionId(null);
    }
    if (markEnded) {
      setVoiceState('ended');
    } else {
      setActiveMode('text');
      setVoiceState('idle');
    }
  };

  // Process transcribed speech -> LLM -> TTS
  const handleTranscribedPrompt = useCallback(
    async (transcript: string) => {
      const clean = transcript.trim();
      if (!clean) {
        setVoiceState('idle');
        setVoiceError('Could not hear speech clearly. Please tap the orb and speak again.');
        return;
      }

      setVoiceError(null);
      setLastUserTranscript(clean);
      setVoiceState('thinking');

      const reply = await sendChatMessage(clean, 'voice');
      if (!reply) {
        setVoiceState('error');
        setVoiceError((prev) => prev || 'AI service is temporarily unavailable. Please try again shortly.');
        return;
      }

      setLastSpokenAnswer(reply);
      if (isMutedRef.current) {
        setVoiceState('idle');
      } else {
        await speakText(reply);
      }
    },
    [sendChatMessage, speakText]
  );

  // Browser Web Speech Recognition fallback
  const startBrowserSpeechRecognition = useCallback(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceState('error');
      setVoiceError('Voice input is not supported in this browser. Please type your message instead.');
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      setVoiceState('listening');
      setVoiceError(null);

      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        recognitionRef.current = null;
        handleTranscribedPrompt(transcript);
      };
      rec.onerror = (event: any) => {
        recognitionRef.current = null;
        if (event?.error === 'not-allowed') {
          setVoiceError('Microphone access was denied. Please enable microphone permission in your browser.');
        } else {
          setVoiceError('Unable to capture speech. Please try again.');
        }
        setVoiceState('error');
      };
      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
          setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      };

      rec.start();
    } catch {
      setVoiceState('error');
      setVoiceError('Unable to start browser voice recognition.');
    }
  }, [handleTranscribedPrompt]);

  // Start Microphone Recording -> Server Gemini Transcribe (with Web Speech fallback)
  const startListening = useCallback(async () => {
    stopAudioPlayback();
    setVoiceError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      startBrowserSpeechRecognition();
      return;
    }

    // If server Gemini transcription is unconfigured, go directly to browser speech recognition
    if (!(config || FALLBACK_PUBLIC_CONFIG).status.serverVoiceAvailable) {
      startBrowserSpeechRecognition();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : MediaRecorder.isTypeSupported('audio/aac')
            ? 'audio/aac'
            : ''
          : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      // Live Audio Level + Silence Auto-Stop Detector (resuming AudioContext for mobile browsers)
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      let hasDetectedSpeech = false;
      let silenceStartedAt = 0;
      const startedAt = Date.now();

      const tickMeter = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const level = Math.min(1, rms * 4.5);
        setAudioLevel(level);

        const now = Date.now();
        if (rms > 0.025) {
          hasDetectedSpeech = true;
          silenceStartedAt = 0;
        } else if (hasDetectedSpeech) {
          if (!silenceStartedAt) silenceStartedAt = now;
          else if (now - silenceStartedAt > 1700) {
            if (recorder.state === 'recording') recorder.stop();
            return;
          }
        }

        // Max 25s single clip safety
        if (now - startedAt > 25000 && recorder.state === 'recording') {
          recorder.stop();
          return;
        }

        meterFrameRef.current = requestAnimationFrame(tickMeter);
      };

      recorder.onstop = async () => {
        stopMicCapture();
        if (chunks.length === 0) {
          setVoiceState('idle');
          return;
        }

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 600) {
          setVoiceState('idle');
          setVoiceError('No speech detected. Tap the orb and speak clearly.');
          return;
        }

        setVoiceState('thinking');
        try {
          const base64 = await blobToBase64(blob);
          const token = ownerToken || (await initSessionToken());
          if (!token) throw new Error('Session unavailable');

          const res = await fetch('/api/assistant/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Assistant-Owner-Token': token,
            },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: recorder.mimeType || 'audio/webm',
            }),
          });

          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            if (errJson?.code === 'quota_exhausted' || errJson?.code === 'api_key_missing') {
              setVoiceState('idle');
              setVoiceError('Server speech transcription reached limit—switching to browser voice input on next tap.');
              startBrowserSpeechRecognition();
              return;
            }
            throw new Error(errJson?.error || 'Transcription failed');
          }

          const data = await res.json();
          await handleTranscribedPrompt(data.text || '');
        } catch (err: any) {
          setVoiceState('error');
          setVoiceError(err?.message || 'Unable to connect. Please try again.');
        }
      };

      setVoiceState('listening');
      recorder.start(250);
      meterFrameRef.current = requestAnimationFrame(tickMeter);
    } catch (err: any) {
      stopMicCapture();
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setVoiceState('error');
        setVoiceError('Microphone permission denied. Please allow microphone access in browser settings.');
      } else {
        startBrowserSpeechRecognition();
      }
    }
  }, [
    config?.status.serverVoiceAvailable,
    ownerToken,
    initSessionToken,
    stopAudioPlayback,
    stopMicCapture,
    handleTranscribedPrompt,
    startBrowserSpeechRecognition,
  ]);

  const handleOrbClick = () => {
    unlockMobileAudio();
    if (voiceState === 'listening') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      } else if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      return;
    }

    if (voiceState === 'speaking') {
      // Barge-in: interrupt AI speech and start listening right away
      stopAudioPlayback();
      startListening();
      return;
    }

    if (voiceState === 'thinking') {
      return;
    }

    startListening();
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      stopAudioPlayback();
      if (voiceState === 'speaking') setVoiceState('idle');
    }
  };

  const handleClearConversation = () => {
    stopAudioPlayback();
    stopMicCapture();
    abortStreamRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setChatError(null);
    setVoiceError(null);
    setLastSpokenAnswer('');
    setLastUserTranscript('');
  };

  const handleOpenSavedConversation = async (id: string) => {
    if (!ownerToken) return;
    try {
      const res = await fetch(`/api/assistant/conversations/${encodeURIComponent(id)}`, {
        headers: { 'X-Assistant-Owner-Token': ownerToken },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.conversation) {
          setConversationId(data.conversation.id);
          setMessages(data.conversation.messages || []);
          setShowHistory(false);
          setActiveMode('text');
        }
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSavedConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!ownerToken) return;
    try {
      const res = await fetch(`/api/assistant/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'X-Assistant-Owner-Token': ownerToken },
      });
      if (res.ok) {
        setSavedConversations((prev) => prev.filter((c) => c.id !== id));
        if (conversationId === id) {
          setConversationId(null);
          setMessages([]);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  // Keep Virtual Assistant active and accessible unless explicitly disabled by Admin
  if (config && config.enabled === false) {
    return null;
  }

  const activeConfig = config || FALLBACK_PUBLIC_CONFIG;
  const starters = activeConfig.starterSuggestions?.length ? activeConfig.starterSuggestions : DEFAULT_STARTERS;
  const maxLen = activeConfig.maxMessageLength || 1500;
  const isGuestBlocked = !activeConfig.allowGuestAccess && !user;
  const isOnline = activeConfig.status?.chatAvailable !== false;

  // Floating Trigger Button (Closed or Minimized) — Portal rendered directly on document.body with GPU layer & mobile touch guarantees
  if (!isOpen || isMinimized) {
    const launcher = (
      <div
        style={{
          position: 'fixed',
          bottom: '16px',
          right: '16px',
          maxWidth: 'calc(100vw - 24px)',
          zIndex: 2147483000,
          visibility: 'visible',
          opacity: 1,
          pointerEvents: 'auto',
          transform: 'translate3d(0, 0, 0)',
          WebkitTransform: 'translate3d(0, 0, 0)',
        }}
        className="bsm-assistant-launcher flex items-center gap-2 touch-manipulation select-none"
      >
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          style={{
            WebkitTapHighlightColor: 'transparent',
            touchAction: 'manipulation',
            cursor: 'pointer',
          }}
          aria-label={`Open ${activeConfig.assistantName}`}
          className="group relative flex items-center gap-2 sm:gap-2.5 min-h-[44px] pl-2.5 pr-3.5 sm:pl-3.5 sm:pr-4 py-2 sm:py-2.5 rounded-full bg-slate-900 dark:bg-slate-800 text-white border border-teal-500/55 shadow-2xl hover:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950 touch-manipulation select-none"
        >
          <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-inner shrink-0">
            <Sparkles className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
          </span>
          <div className="text-left min-w-0">
            <span className="text-xs font-bold tracking-tight block leading-tight whitespace-nowrap">
              {isMinimized ? 'Resume AI' : 'Virtual Assistant'}
            </span>
            <span className="text-[10px] text-teal-300 font-medium flex items-center gap-1 leading-tight whitespace-nowrap">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isOnline ? 'bg-teal-400' : 'bg-amber-400'
                }`}
              />
              <span>{isOnline ? 'Chat & Voice' : 'Offline'}</span>
            </span>
          </div>
        </button>
      </div>
    );
    return portalMounted && typeof document !== 'undefined' ? createPortal(launcher, document.body) : launcher;
  }

  const panelNode = (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={activeConfig.assistantName}
      style={{
        position: 'fixed',
        zIndex: 2147483001,
        visibility: 'visible',
        opacity: 1,
        pointerEvents: 'auto',
        ...(mobileViewportBox
          ? {
              height: `${mobileViewportBox.height}px`,
              maxHeight: `${mobileViewportBox.height}px`,
              top: `${mobileViewportBox.top}px`,
              left: 0,
              right: 0,
              bottom: 'auto',
            }
          : undefined),
      }}
      className="bsm-assistant-panel fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 w-full h-full sm:w-[415px] md:w-[435px] sm:h-[min(650px,calc(100dvh-2.5rem))] flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden font-sans overscroll-contain"
    >
      {/* Top Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white px-3.5 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shrink-0 shadow-sm border border-teal-400/30">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-[13px] font-bold tracking-tight truncate text-white">
              {activeConfig.assistantName}
            </h2>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>
                {isOnline
                  ? `Online · Male Voice (${activeConfig.voiceName || 'Charon'}) · HI / EN`
                  : 'Service Unavailable'}
              </span>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {ownerType === 'member' && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              title="Saved Conversations"
              aria-label="Toggle saved conversations"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors touch-manipulation ${
                showHistory
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearConversation}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-rose-300 hover:bg-slate-800 transition-colors touch-manipulation"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            title="Minimize"
            aria-label="Minimize assistant"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors touch-manipulation"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeMode === 'voice') exitVoiceMode(false);
              setIsOpen(false);
            }}
            title="Close"
            aria-label="Close assistant"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors touch-manipulation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mode Switch Bar (Text Chat vs Voice AI) */}
      {!isGuestBlocked && (
        <div className="shrink-0 px-3 py-2 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/75 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => {
                if (activeMode === 'voice') exitVoiceMode(false);
                else setActiveMode('text');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all touch-manipulation ${
                activeMode === 'text'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
              <span>Live Chat</span>
            </button>

            {activeConfig.voiceEnabled && (
              <button
                type="button"
                onClick={enterVoiceMode}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all touch-manipulation ${
                  activeMode === 'voice'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Voice AI</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {ownerType === 'member' ? 'History saved' : 'Guest session'}
          </span>
        </div>
      )}

      {/* Main Content Body */}
      {isGuestBlocked ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-cyan-400">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Scholar Sign-In Required</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in to your BioScience Hub account to chat with the Virtual Assistant and save your study conversations.
            </p>
          </div>
          <Link
            to="/login"
            onClick={() => setIsOpen(false)}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
          >
            Sign In to Continue
          </Link>
        </div>
      ) : showHistory ? (
        /* Member Saved Conversations Drawer */
        <div
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2 bg-slate-50/70 dark:bg-slate-950/40"
        >
          <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Your Saved Conversations
            </span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-xs text-teal-700 dark:text-cyan-400 font-semibold flex items-center gap-1 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Chat
            </button>
          </div>

          {loadingHistory ? (
            <div className="py-10 flex items-center justify-center text-xs text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading conversations...
            </div>
          ) : savedConversations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No saved chats yet. Start a conversation and it will be saved securely to your account.
            </div>
          ) : (
            savedConversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => handleOpenSavedConversation(conv.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleOpenSavedConversation(conv.id);
                }}
                className={`p-3 rounded-xl border cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                  conv.id === conversationId
                    ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700'
                    : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-cyan-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {conv.title}
                  </div>
                  {conv.preview && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {conv.preview}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    {conv.messageCount} messages · {new Date(conv.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSavedConversation(conv.id, e)}
                  title="Delete conversation"
                  aria-label="Delete conversation"
                  className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      ) : activeMode === 'voice' ? (
        /* Dedicated Minimal Voice AI Mode */
        <div
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="flex-1 flex flex-col justify-between p-4 overflow-y-auto overscroll-contain bg-gradient-to-b from-slate-50 via-white to-teal-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => exitVoiceMode(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-cyan-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Text Chat
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                isMuted
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              aria-label={isMuted ? 'Unmute assistant voice' : 'Mute assistant voice'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />}
              <span>{isMuted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>

          <VoiceOrbVisualizer
            state={voiceState}
            audioLevel={audioLevel}
            isMuted={isMuted}
            onOrbClick={handleOrbClick}
            disabled={false}
          />

          {/* Live Transcript Display */}
          <div className="space-y-2 my-2">
            {voiceError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}

            {lastUserTranscript && (
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-0.5">
                  You said
                </span>
                <p className="text-slate-800 dark:text-slate-100">{lastUserTranscript}</p>
              </div>
            )}

            {lastSpokenAnswer && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-teal-200/80 dark:border-slate-700 shadow-2xs max-h-40 overflow-y-auto">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-cyan-400 block mb-1">
                  Assistant Response
                </span>
                <SafeMarkdownRenderer content={lastSpokenAnswer} />
              </div>
            )}
          </div>

          {/* Voice Action Controls */}
          <div className="shrink-0 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2 flex-wrap">
            {voiceState === 'listening' && (
              <button
                type="button"
                onClick={handleOrbClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold shadow-sm touch-manipulation"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop & Send
              </button>
            )}

            {voiceState === 'speaking' && (
              <button
                type="button"
                onClick={() => {
                  stopAudioPlayback();
                  setVoiceState('idle');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold touch-manipulation"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop Speaking
              </button>
            )}

            {lastSpokenAnswer && voiceState !== 'speaking' && voiceState !== 'listening' && (
              <button
                type="button"
                onClick={() => {
                  unlockMobileAudio();
                  speakText(lastSpokenAnswer);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-400 text-xs font-semibold transition-colors touch-manipulation"
              >
                <RotateCcw className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
                Replay Answer
              </button>
            )}

            <button
              type="button"
              onClick={() => exitVoiceMode(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 text-xs font-semibold transition-colors touch-manipulation"
            >
              End Voice Session
            </button>
          </div>
        </div>
      ) : (
        /* Live Text Chat Thread */
        <>
          <div
            ref={chatScrollRef}
            style={{ WebkitOverflowScrolling: 'touch' }}
            className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5 space-y-3 bg-slate-50/70 dark:bg-slate-950/40"
          >
            {/* Bilingual Welcome Card & Starter Suggestions when thread is empty */}
            {messages.length === 0 && !streamingContent && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2">
                  <div className="flex items-center gap-2 text-teal-700 dark:text-cyan-400 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Welcome to {activeConfig.assistantName}</span>
                  </div>
                  <p className="text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed">
                    {activeConfig.welcomeMessageHinglish}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-700/70">
                    {activeConfig.welcomeMessageEn}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1 mb-1.5">
                    Try asking:
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {starters.map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isSending}
                        onClick={() => sendChatMessage(prompt, 'text')}
                        className="text-left px-3 py-2.5 min-h-[40px] rounded-xl bg-white dark:bg-slate-800/70 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700/80 hover:border-teal-300 dark:hover:border-cyan-700 text-xs text-slate-700 dark:text-slate-200 font-medium transition-colors disabled:opacity-50 touch-manipulation"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                      isUser
                        ? 'bg-slate-900 dark:bg-teal-700 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : (
                      <SafeMarkdownRenderer content={msg.content} />
                    )}
                  </div>

                  {/* Assistant message micro-actions */}
                  {!isUser && (
                    <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-slate-400 dark:text-slate-500">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 hover:text-teal-700 dark:hover:text-cyan-400 transition-colors"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {activeConfig.voiceEnabled && (
                        <button
                          type="button"
                          onClick={() => {
                            unlockMobileAudio();
                            speakText(msg.content);
                          }}
                          className="inline-flex items-center gap-1 hover:text-teal-700 dark:hover:text-cyan-400 transition-colors touch-manipulation"
                          title="Listen to this response"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Live Streaming / Thinking Bubble */}
            {(isSending || streamingContent) && (
              <div className="flex flex-col items-start">
                <div className="max-w-[88%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white dark:bg-slate-800/95 border border-teal-200 dark:border-cyan-800/60 shadow-2xs">
                  {streamingContent ? (
                    <SafeMarkdownRenderer content={streamingContent} />
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-0.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600 dark:text-cyan-400" />
                      <span>Thinking...</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {chatError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{chatError}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleTextSubmit}
            className="shrink-0 p-2.5 sm:p-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
          >
            {!isOnline && (
              <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300">
                Server AI provider standby — sending a message will test live failover or wait for API key activation.
              </div>
            )}

            <div className="flex items-end gap-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 focus-within:border-teal-500 dark:focus-within:border-cyan-500 transition-colors">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputValue}
                maxLength={maxLen}
                disabled={isSending}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleTextSubmit();
                  }
                }}
                placeholder="Ask in Hindi, Hinglish, or English..."
                className="flex-1 bg-transparent text-base sm:text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none max-h-28 leading-snug py-1"
              />

              {activeConfig.voiceEnabled && (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={enterVoiceMode}
                  title="Switch to Voice AI"
                  aria-label="Start Voice AI"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-teal-700 dark:hover:text-cyan-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors shrink-0 disabled:opacity-40 touch-manipulation"
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                disabled={isSending || !inputValue.trim()}
                aria-label="Send message"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-2 rounded-lg bg-teal-600 hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>

            {inputValue.length > maxLen * 0.8 && (
              <div className="text-right text-[10px] text-slate-400 mt-1">
                {inputValue.length}/{maxLen}
              </div>
            )}
          </form>
        </>
      )}
    </section>
  );

  return portalMounted && typeof document !== 'undefined' ? createPortal(panelNode, document.body) : panelNode;
};
