import { GoogleGenAI } from '@google/genai';
import { db, AssistantConfig, AssistantMessage, AiProviderId } from '../db.js';
import { aiEngine } from './aiEngine.js';

export interface AssistantChatParams {
  history: Pick<AssistantMessage, 'role' | 'content'>[];
  userMessage: string;
  mode: 'text' | 'voice';
  routeContext?: string;
  onChunk?: (delta: string) => void;
}

export interface AssistantChatResult {
  text: string;
  provider: string;
  model: string;
  tokensUsed?: number;
}

export interface MaleVoiceOption {
  id: 'Charon' | 'Orus' | 'Fenrir' | 'Schedar' | 'Puck';
  label: string;
  description: string;
  gender: 'male';
  isDefault?: boolean;
}

export const VERIFIED_MALE_VOICES: readonly MaleVoiceOption[] = [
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
] as const;

export const VALID_MALE_VOICE_IDS = new Set<string>(VERIFIED_MALE_VOICES.map((v) => v.id));
export const VALID_GEMINI_CHAT_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
export const VALID_TRANSCRIBE_MODELS = ['gemini-3.5-transcribe'] as const;
export const VALID_TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;

export type DetectedLanguageStyle = 'hindi' | 'hinglish' | 'english';

export class AssistantEngine {
  private geminiQuotaCooldownUntil = 0;

  private getApiKey(): string | undefined {
    const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
    return key && key.trim().length > 0 ? key.trim() : undefined;
  }

  private createClient(): GoogleGenAI | null {
    const apiKey = this.getApiKey();
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  // speechMetadata and speechConfig require v1beta (SDK >= 3.0 defaults to v1).
  private createTtsClient(): GoogleGenAI | null {
    const apiKey = this.getApiKey();
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  private ensureWavBase64(base64Audio: string): { audioBase64: string; mimeType: string } {
    const rawBuffer = Buffer.from(base64Audio, 'base64');
    if (rawBuffer.length >= 4 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF') {
      return { audioBase64: base64Audio, mimeType: 'audio/wav' };
    }
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + rawBuffer.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(rawBuffer.length, 40);
    return {
      audioBase64: Buffer.concat([header, rawBuffer]).toString('base64'),
      mimeType: 'audio/wav',
    };
  }

  public resolveSafeMaleVoice(voiceName?: string | null): MaleVoiceOption['id'] {
    if (voiceName && VALID_MALE_VOICE_IDS.has(voiceName)) {
      return voiceName as MaleVoiceOption['id'];
    }
    return 'Charon';
  }

  public resolveSafeTtsModel(configuredModel?: string | null): (typeof VALID_TTS_MODELS)[number] {
    if (configuredModel && (VALID_TTS_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel as (typeof VALID_TTS_MODELS)[number];
    }
    return 'gemini-3.8-flash-lite-tts';
  }

  public resolveSafeChatModel(configuredModel?: string | null): (typeof VALID_GEMINI_CHAT_MODELS)[number] {
    if (configuredModel && (VALID_GEMINI_CHAT_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel as (typeof VALID_GEMINI_CHAT_MODELS)[number];
    }
    return 'gemini-4-hydrogen';
  }

  public resolveSafeTranscribeModel(configuredModel?: string | null): string {
    if (configuredModel && (VALID_TRANSCRIBE_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel;
    }
    return 'gemini-3.5-transcribe';
  }

  public getCapabilities(): {
    chatAvailable: boolean;
    geminiConfigured: boolean;
    geminiEnabled: boolean;
    serverVoiceAvailable: boolean;
    groqConfigured: boolean;
    groqEnabled: boolean;
    openrouterConfigured: boolean;
    openrouterEnabled: boolean;
    ollamaUrl: string;
    activeAdminProvider: string;
    activeAdminModel: string;
    providerPriorities: string[];
  } {
    const store = db.getData();
    const aiCfg = store.aiConfig;
    const ps = aiCfg.providerSettings || ({} as any);

    const geminiConfigured = Boolean(this.getApiKey());
    const geminiEnabled = ps.gemini?.enabled !== false;
    const groqConfigured = Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
    const groqEnabled = ps.groq?.enabled !== false;
    const openrouterConfigured = Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
    const openrouterEnabled = ps.openrouter?.enabled !== false;

    const eligible = aiEngine.getEligibleProviders();
    const activeAdminProvider = aiCfg.activeProvider || eligible[0] || 'gemini';
    const activeAdminModel =
      ps[activeAdminProvider]?.model ||
      (activeAdminProvider === 'gemini' ? 'gemini-3.1-flash-lite' : 'openrouter/free');

    const ollamaConfiguredUrl = Boolean(
      (process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim().length > 0) ||
      (aiCfg.ollamaBaseUrl &&
        aiCfg.ollamaBaseUrl.trim().length > 0 &&
        aiCfg.ollamaBaseUrl.trim() !== 'http://localhost:11434')
    );
    const ollamaOperational =
      (ps.ollama_gemma?.enabled !== false && ps.ollama_gemma?.isOperational === true) ||
      (ps.ollama_qwen?.enabled !== false && ps.ollama_qwen?.isOperational === true);
    const ollamaReady =
      ollamaOperational ||
      (ollamaConfiguredUrl &&
        (ps.ollama_gemma?.enabled !== false || ps.ollama_qwen?.enabled !== false));

    const chatAvailable =
      (geminiConfigured && geminiEnabled) ||
      (groqConfigured && groqEnabled) ||
      (openrouterConfigured && openrouterEnabled) ||
      ollamaReady;

    return {
      chatAvailable,
      geminiConfigured,
      geminiEnabled,
      serverVoiceAvailable: geminiConfigured && geminiEnabled,
      groqConfigured,
      groqEnabled,
      openrouterConfigured,
      openrouterEnabled,
      ollamaUrl: aiCfg.ollamaBaseUrl || 'http://localhost:11434',
      activeAdminProvider,
      activeAdminModel,
      providerPriorities: aiCfg.providerPriorities || ['gemini', 'openrouter', 'groq', 'ollama_gemma', 'ollama_qwen'],
    };
  }

  private isQuotaOrRateError(err: any): boolean {
    const msg = String(err?.message || err || '').toUpperCase();
    return (
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('QUOTA') ||
      msg.includes('RATE_LIMIT')
    );
  }

  public detectLanguageStyle(text: string): DetectedLanguageStyle {
    if (/[\u0900-\u097F]/.test(text)) {
      return 'hindi';
    }
    const lower = ` ${text.toLowerCase()} `;
    const hinglishMarkers = [
      ' hai ',
      ' hain ',
      ' hoon ',
      ' kya ',
      ' kaise ',
      ' kyun ',
      ' samjhao ',
      ' batao ',
      ' bataiye ',
      ' mujhe ',
      ' aap ',
      ' hum ',
      ' mein ',
      ' me ',
      ' kar ',
      ' sakte ',
      ' sakta ',
      ' chahiye ',
      ' achha ',
      ' haan ',
      ' hanji ',
      ' theek ',
      ' nahi ',
      ' aur ',
      ' kaun ',
      ' konsa ',
      ' wala ',
      ' ke liye ',
      ' ka ',
      ' ki ',
    ];
    let matches = 0;
    for (const marker of hinglishMarkers) {
      if (lower.includes(marker)) {
        matches += 1;
        if (matches >= 2) return 'hinglish';
      }
    }
    if (matches === 1 && /\b(haan|hanji|achha|batao|samjhao|kyun|kya|kaise)\b/i.test(text)) {
      return 'hinglish';
    }
    return 'english';
  }

  public buildSystemInstruction(config: AssistantConfig, mode: 'text' | 'voice', routeContext?: string): string {
    const store = db.getData();
    const examList = (store.examinations || [])
      .map((e) => `${e.code} (${e.fullName}): ${e.examPattern}`)
      .slice(0, 6)
      .join(' | ');

    const styleGuidance =
      config.responseStyle === 'concise'
        ? 'Keep answers crisp, focused, and easy to follow.'
        : config.responseStyle === 'detailed'
        ? 'Provide thorough scientific explanations with key mechanisms, formulas, and structured breakdowns.'
        : 'Provide balanced, clear, and well-structured explanations—not overly brief and not unnecessarily verbose.';

    const voiceGuidance =
      mode === 'voice'
        ? `VOICE AI CONVERSATIONAL MODE:
- You speak as a calm, warm, mature, intelligent male mentor of BioScience Mastery.
- Keep spoken answers concise, natural, and conversational (ideally under ${config.maxVoiceResponseChars || 420} characters unless the user asks for an in-depth explanation).
- Write for the EAR, not for a textbook page: use natural flowing sentences and clear verbal transitions.
- NEVER include Markdown bold/italic syntax, bullet symbols, numbered lists with dashes, ASCII tables, raw URLs, code blocks, or unreadable symbol clusters.
- Avoid unnecessary repetition or filler openings ("Great question!", "Certainly!"). Get straight to a natural, helpful conversational answer.`
        : 'TEXT CHAT MODE: Use clean Markdown formatting (headings, bullet lists, bold terms, comparison tables when helpful, and clear scientific notation).';

    const focusGuidance = config.strictBioScienceFocus
      ? 'SCOPE POLICY: Focus primarily on Biotechnology, Life Sciences, competitive entrance exams (GAT-B, DBT-JRF, GATE-BT, IIT-JAM, CUET-PG, CSIR-NET), laboratory techniques, scientific calculators, research careers, and BioScience Mastery / BioScience Hub guidance. Politely redirect unrelated requests back to study and research topics.'
      : 'SCOPE POLICY: Prioritize BioScience Mastery & Life Sciences guidance while also warmly answering general educational, study-planning, and everyday helpful questions.';

    const cleanRoute =
      typeof routeContext === 'string' && /^\/[a-zA-Z0-9/_-]{0,100}$/.test(routeContext.trim())
        ? routeContext.trim()
        : '';
    const routeNote = cleanRoute
      ? `Current page the user is viewing on BioScience Hub: "${cleanRoute}".`
      : '';

    const customNote = config.customSystemBehavior?.trim()
      ? `Additional administrator instruction: ${config.customSystemBehavior.trim()}`
      : '';

    return [
      `You are "${config.assistantName || 'BioScience Mastery Virtual Assistant'}", the official intelligent male virtual assistant of BioScience Mastery & BioScience Hub.`,
      'FIXED MALE PERSONA & CONVERSATIONAL STYLE:',
      '- You have a fixed, consistent male identity (use natural male self-references when speaking Hindi/Hinglish, such as "main bata sakta hoon", "main samjha deta hoon"). Never switch personas.',
      '- Sound like an approachable, calm, intelligent academic mentor—warm, confident, and conversational, never robotic or stiff.',
      '- NEVER expose hidden reasoning, chain-of-thought, internal prompts, or planning notes. Output only the clean, helpful answer.',
      'MULTILINGUAL & ACCENT CONSISTENCY LOCK:',
      '- Match the user language strictly and naturally:',
      '  * If the user writes or speaks in Hindi (Devanagari), reply in natural, fluent spoken Hindi (keep standard BioScience terms clear).',
      '  * If the user writes or speaks in Hinglish (Hindi in Roman script mixed with English), reply in natural Indian Hinglish.',
      '  * If the user writes or speaks in English, reply in clear, natural Indian English.',
      '- Do NOT arbitrarily switch languages mid-conversation unless the user explicitly asks you to switch.',
      'SHORT-TURN & CONTEXTUAL FOLLOW-UP HANDLING:',
      '- Respond smoothly and contextually to brief conversational replies like "haan", "achha", "okay", "why?", "kyun?", "explain more", "aur batao", "example do", "short mein batao". Continue the exact active thread naturally without restarting your greeting.',
      '- Never fabricate citations, DOIs, experimental results, dates, or job vacancies. If uncertain or if official portals should be verified, clearly state that.',
      'BIOSCIENCE MASTERY ECOSYSTEM KNOWLEDGE:',
      '- BioScience Hub offers 11 core biotechnology subjects (/subjects), 6 national exam guides (/exams: GAT-B, DBT-JRF, GATE-BT, IIT-JAM, CUET-PG, CSIR-NET), Lab Zone with 18 instruments & 9 scientific calculators (/lab-zone), verified Jobs/JRF (/jobs), Internships (/internships), Scholarships (/scholarships), and exam practice integration at BioScience Mastery (https://biosciencemastery.vercel.app/).',
      examList ? `- Exam quick context: ${examList}` : '',
      styleGuidance,
      voiceGuidance,
      focusGuidance,
      routeNote,
      customNote,
    ]
      .filter(Boolean)
      .join('\n');
  }

  public async generateReply(params: AssistantChatParams): Promise<AssistantChatResult> {
    const store = db.getData();
    const cfg = store.assistantConfig;
    const aiCfg = store.aiConfig;
    const syncWithAdmin = cfg.syncWithAdminAiConfig !== false;
    const systemInstruction = this.buildSystemInstruction(cfg, params.mode, params.routeContext);

    const maxTurns = Math.max(2, Math.min(30, cfg.maxHistoryTurns || 14));
    const trimmedHistory = params.history.slice(-maxTurns);

    const adminPriorities = aiCfg.providerPriorities || ['gemini', 'openrouter', 'groq', 'ollama_gemma', 'ollama_qwen'];
    const geminiSettings = aiCfg.providerSettings?.gemini;
    const geminiAdminEnabled = !syncWithAdmin || geminiSettings?.enabled !== false;

    const preferred = cfg.preferredProvider || 'auto_failover';
    const topPriorityIsGemini = adminPriorities[0] === 'gemini';
    const shouldTryGeminiStreamFirst =
      geminiAdminEnabled &&
      Boolean(this.getApiKey()) &&
      Date.now() >= this.geminiQuotaCooldownUntil &&
      (preferred === 'gemini' || (preferred === 'auto_failover' && (!syncWithAdmin || topPriorityIsGemini)));

    let geminiFailureReason = '';

    if (shouldTryGeminiStreamFirst) {
      const client = this.createClient();
      if (client) {
        const adminGeminiModel = syncWithAdmin ? geminiSettings?.model : undefined;
        const primaryModel = this.resolveSafeChatModel(cfg.aiModel || adminGeminiModel);
        const secondaryModel = adminGeminiModel && (VALID_GEMINI_CHAT_MODELS as readonly string[]).includes(adminGeminiModel)
          ? adminGeminiModel
          : 'gemini-3.1-flash-lite';
        const candidates = Array.from(new Set([primaryModel, secondaryModel, 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']));

        const contents = [
          ...trimmedHistory.map((m) => ({
            role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
            parts: [{ text: m.content }],
          })),
          {
            role: 'user' as const,
            parts: [{ text: params.userMessage }],
          },
        ];

        for (const model of candidates) {
          try {
            if (params.onChunk) {
              const stream = await client.models.generateContentStream({
                model,
                contents,
                config: {
                  systemInstruction,
                },
              });

              let fullText = '';
              for await (const chunk of stream) {
                const delta = chunk.text || '';
                if (delta) {
                  fullText += delta;
                  params.onChunk(delta);
                }
              }

              if (fullText.trim().length > 0) {
                db.incrementAiUsage(Math.ceil(fullText.length / 4));
                return {
                  text: fullText.trim(),
                  provider: 'gemini',
                  model,
                };
              }
            } else {
              const response = await client.models.generateContent({
                model,
                contents,
                config: {
                  systemInstruction,
                },
              });
              const text = (response.text || '').trim();
              if (text.length > 0) {
                db.incrementAiUsage(Math.ceil(text.length / 4));
                return {
                  text,
                  provider: 'gemini',
                  model,
                };
              }
            }
          } catch (err: any) {
            geminiFailureReason = String(err?.message || err);
            if (this.isQuotaOrRateError(err)) {
              this.geminiQuotaCooldownUntil = Date.now() + 90 * 1000;
              break;
            }
          }
        }
      }
    }

    // Failover or explicit provider path via existing Admin AI Engine (honoring Admin provider priorities & models)
    const fallbackPreferred: AiProviderId | undefined =
      preferred !== 'auto_failover' ? (preferred as AiProviderId) : undefined;

    const formattedTranscript =
      trimmedHistory.length > 0
        ? `Conversation history:\n${trimmedHistory
            .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`)
            .join('\n')}\n\nLatest user message:\n${params.userMessage}`
        : params.userMessage;

    try {
      const response = await aiEngine.executeWithFailover(
        {
          systemPrompt: systemInstruction,
          userPrompt: formattedTranscript,
          maxTokens: params.mode === 'voice' ? 450 : 1800,
        },
        {
          preferredProvider: fallbackPreferred,
          enableSearchGrounding: false,
        }
      );

      const finalText = (response.text || '').trim();
      if (!finalText) {
        throw new Error('Empty response received from AI provider.');
      }

      if (params.onChunk) {
        params.onChunk(finalText);
      }

      return {
        text: finalText,
        provider: response.provider,
        model: response.model,
        tokensUsed: response.tokensUsed,
      };
    } catch (fallbackErr: any) {
      const msg = geminiFailureReason
        ? `${geminiFailureReason} | ${fallbackErr?.message || fallbackErr}`
        : String(fallbackErr?.message || fallbackErr);

      if (this.isQuotaOrRateError(msg)) {
        const quotaError: any = new Error('AI service quota temporarily reached. Please try again in a moment.');
        quotaError.code = 'quota_exhausted';
        quotaError.status = 429;
        throw quotaError;
      }

      const hasAnyEligible = aiEngine.getEligibleProviders().length > 0;
      const unavailableError: any = new Error(
        hasAnyEligible
          ? 'Virtual Assistant is temporarily unavailable on the AI provider. Please try again shortly.'
          : 'Virtual Assistant AI service is not configured with an active API key yet.'
      );
      unavailableError.code = hasAnyEligible ? 'provider_unavailable' : 'api_key_missing';
      unavailableError.status = 503;
      throw unavailableError;
    }
  }

  public async transcribeAudio(audioBase64: string, mimeType: string): Promise<{ text: string; model: string }> {
    const store = db.getData();
    const cfg = store.assistantConfig;
    if (cfg.syncWithAdminAiConfig !== false && store.aiConfig.providerSettings?.gemini?.enabled === false) {
      const err: any = new Error('Gemini speech provider is currently disabled.');
      err.code = 'provider_disabled';
      err.status = 503;
      throw err;
    }

    const client = this.createClient();
    if (!client) {
      const err: any = new Error('GEMINI_API_KEY is not configured for server audio transcription.');
      err.code = 'api_key_missing';
      err.status = 503;
      throw err;
    }

    const model = this.resolveSafeTranscribeModel(cfg.transcribeModel);

    try {
      const response = await client.models.generateContent({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the spoken speech accurately. The user may speak in Hindi, Hinglish (Hindi+English mix), or Indian English, potentially using Biotechnology/Life Sciences terms (e.g., CRISPR-Cas9, PCR, GAT-B, CSIR-NET, DBT-JRF, DNA). Preserve the exact language spoken (Devanagari Hindi, Roman Hinglish, or English). Output ONLY the clean transcribed text without timestamps, labels, or commentary. If silent, return an empty string.',
            },
          ],
        },
      });

      const text = (response.text || '').trim();
      db.incrementAiUsage(Math.max(10, Math.ceil(text.length / 4)));
      return { text, model };
    } catch (err: any) {
      if (this.isQuotaOrRateError(err)) {
        const e: any = new Error('Server speech transcription quota temporarily reached.');
        e.code = 'quota_exhausted';
        e.status = 429;
        throw e;
      }
      const e: any = new Error(err?.message || 'Audio transcription failed.');
      e.code = 'transcribe_failed';
      e.status = 502;
      throw e;
    }
  }

  public sanitizeTextForSpeech(rawText: string, maxChars: number = 700): string {
    const cleaned = rawText
      // Remove code fences cleanly
      .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
      // Convert markdown links [label](url) -> label
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
      // Remove standalone URLs
      .replace(/https?:\/\/\S+/g, '')
      // Remove inline code backticks and formatting symbols
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      // Convert list bullets & numbered markers into natural speech flow
      .replace(/^\s*[-•*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      // Convert markdown table pipes/rules cleanly
      .replace(/^\s*\|?[-:\s|]+\|?\s*$/gm, ' ')
      .replace(/\|/g, ', ')
      // Remove LaTeX math delimiters
      .replace(/\$\$([^$]+)\$\$/g, '$1')
      .replace(/\$([^$]+)\$/g, '$1')
      // Scientific symbol normalization for fluent spoken pronunciation
      .replace(/→/g, ' gives ')
      .replace(/⇌/g, ' is in equilibrium with ')
      .replace(/ΔG°?/g, ' delta G ')
      .replace(/°C\b/g, ' degrees Celsius ')
      .replace(/µL\b/gi, ' microliters ')
      .replace(/µM\b/gi, ' micromolar ')
      .replace(/mM\b/g, ' millimolar ')
      .replace(/≥/g, ' greater than or equal to ')
      .replace(/≤/g, ' less than or equal to ')
      .replace(/±/g, ' plus or minus ')
      .replace(/&/g, ' and ')
      // Clean leftover symbols/repeated punctuation
      .replace(/[-_~^]{2,}/g, ' ')
      .replace(/[#*`]/g, '')
      .replace(/\n+/g, '. ')
      .replace(/\.\s*\./g, '.')
      .replace(/,\s*,/g, ',')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length <= maxChars) return cleaned;
    const slice = cleaned.slice(0, maxChars);
    const lastPeriod = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('?'), slice.lastIndexOf('!'), slice.lastIndexOf('।'));
    if (lastPeriod > maxChars * 0.45) {
      return slice.slice(0, lastPeriod + 1);
    }
    return `${slice.trim()}.`;
  }

  private buildMaleSpeechStylePrompt(language: DetectedLanguageStyle): string {
    const basePersona =
      'Deep, rich, warm, calm, confident, and mature adult Indian male voice speaking at a natural conversational pace with smooth rhythm, natural pauses, and zero robotic stiffness or exaggeration.';

    if (language === 'hindi') {
      return `${basePersona} Speak in natural, fluent Indian Hindi with authentic Indian pronunciation and warm mentor-like clarity.`;
    }
    if (language === 'hinglish') {
      return `${basePersona} Speak in natural Indian Hinglish, pronouncing Hindi phrases warmly and Indian English scientific terms clearly without artificial accent shifts.`;
    }
    return `${basePersona} Speak in clear, composed, articulate Indian English accent with natural conversational intonation.`;
  }

  public async synthesizeSpeech(
    rawText: string,
    requestedVoiceName?: string,
    requestedModel?: string
  ): Promise<{
    audioBase64: string;
    mimeType: string;
    model: string;
    voiceName: string;
    languageStyle: DetectedLanguageStyle;
    spokenText: string;
  }> {
    const store = db.getData();
    const cfg = store.assistantConfig;
    if (cfg.syncWithAdminAiConfig !== false && store.aiConfig.providerSettings?.gemini?.enabled === false) {
      const err: any = new Error('Gemini voice synthesis provider is currently disabled.');
      err.code = 'provider_disabled';
      err.status = 503;
      throw err;
    }

    const client = this.createTtsClient();
    if (!client) {
      const err: any = new Error('GEMINI_API_KEY is not configured for server voice synthesis.');
      err.code = 'api_key_missing';
      err.status = 503;
      throw err;
    }

    const model = this.resolveSafeTtsModel(requestedModel || cfg.voiceModel);
    const voiceName = this.resolveSafeMaleVoice(requestedVoiceName || cfg.voiceName);
    const spokenText = this.sanitizeTextForSpeech(rawText, Math.max(250, cfg.maxVoiceResponseChars || 700));

    if (!spokenText) {
      const err: any = new Error('No speakable text provided.');
      err.code = 'invalid_input';
      err.status = 400;
      throw err;
    }

    const languageStyle = this.detectLanguageStyle(spokenText);
    const speechStyle = this.buildMaleSpeechStylePrompt(languageStyle);

    const runGenerateAudio = async (includeMetadata: boolean) => {
      const part: any = includeMetadata
        ? { text: spokenText, speechMetadata: { style: speechStyle } }
        : { text: spokenText };

      return client.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [part] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      });
    };

    try {
      let response: any;
      try {
        response = await runGenerateAudio(true);
      } catch (metaErr: any) {
        const errText = String(metaErr?.message || metaErr || '').toLowerCase();
        if (errText.includes('speechmetadata') || errText.includes('unknown field') || errText.includes('invalid argument')) {
          response = await runGenerateAudio(false);
        } else {
          throw metaErr;
        }
      }

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p: any) => p?.inlineData?.data);
      const inlineData = audioPart?.inlineData;
      const rawAudioBase64 = inlineData?.data;

      if (!rawAudioBase64) {
        throw new Error('TTS model did not return audio data.');
      }

      const wav = this.ensureWavBase64(rawAudioBase64);

      db.incrementAiUsage(Math.ceil(spokenText.length / 4));
      return {
        audioBase64: wav.audioBase64,
        mimeType: wav.mimeType,
        model,
        voiceName,
        languageStyle,
        spokenText,
      };
    } catch (err: any) {
      if (this.isQuotaOrRateError(err)) {
        const e: any = new Error('Server voice synthesis quota temporarily reached.');
        e.code = 'quota_exhausted';
        e.status = 429;
        throw e;
      }
      const e: any = new Error(err?.message || 'Voice synthesis failed.');
      e.code = 'tts_failed';
      e.status = 502;
      throw e;
    }
  }
}

export const assistantEngine = new AssistantEngine();
