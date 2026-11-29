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

const VALID_GEMINI_CHAT_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
const VALID_TRANSCRIBE_MODELS = ['gemini-3.5-transcribe'] as const;
const VALID_TTS_MODELS = ['gemini-3.8-flash-lite-tts'] as const;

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

  public getCapabilities(): {
    chatAvailable: boolean;
    geminiConfigured: boolean;
    serverVoiceAvailable: boolean;
    groqConfigured: boolean;
    openrouterConfigured: boolean;
  } {
    const geminiConfigured = Boolean(this.getApiKey());
    const groqConfigured = Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
    const openrouterConfigured = Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
    const eligible = aiEngine.getEligibleProviders();
    const chatAvailable = geminiConfigured || groqConfigured || openrouterConfigured || eligible.length > 0;
    return {
      chatAvailable,
      geminiConfigured,
      serverVoiceAvailable: geminiConfigured,
      groqConfigured,
      openrouterConfigured,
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

  private resolveSafeChatModel(configuredModel: string): string {
    if ((VALID_GEMINI_CHAT_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel;
    }
    return 'gemini-4-hydrogen';
  }

  private resolveSafeTranscribeModel(configuredModel: string): string {
    if ((VALID_TRANSCRIBE_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel;
    }
    return 'gemini-3.5-transcribe';
  }

  private resolveSafeTtsModel(configuredModel: string): string {
    if ((VALID_TTS_MODELS as readonly string[]).includes(configuredModel)) {
      return configuredModel;
    }
    return 'gemini-3.8-flash-lite-tts';
  }

  public buildSystemInstruction(config: AssistantConfig, mode: 'text' | 'voice', routeContext?: string): string {
    const store = db.getData();
    const examList = (store.examinations || [])
      .map((e) => `${e.code} (${e.fullName}): ${e.examPattern}`)
      .slice(0, 6)
      .join(' | ');

    const styleGuidance =
      config.responseStyle === 'concise'
        ? 'Keep answers crisp, focused, and easy to scan.'
        : config.responseStyle === 'detailed'
        ? 'Provide thorough scientific explanations with key mechanisms, formulas, and structured breakdowns.'
        : 'Provide balanced, clear, and well-structured explanations—not overly brief and not unnecessarily verbose.';

    const voiceGuidance =
      mode === 'voice'
        ? `VOICE MODE ACTIVE: Keep your reply natural, conversational, and optimized for speech output (roughly under ${config.maxVoiceResponseChars || 420} characters unless the user asks for a deep explanation). Avoid ASCII tables, raw URLs, or heavy Markdown symbols so text-to-speech sounds fluent.`
        : 'TEXT CHAT MODE: Use clean Markdown formatting (headings, bullet lists, bold terms, comparison tables when helpful, and clear scientific notation).';

    const focusGuidance = config.strictBioScienceFocus
      ? 'SCOPE POLICY: Focus primarily on Biotechnology, Life Sciences, competitive entrance exams (GAT-B, DBT-JRF, GATE-BT, IIT-JAM, CUET-PG, CSIR-NET), laboratory techniques, scientific calculators, research careers, and BioScience Mastery / BioScience Hub guidance. Politely redirect unrelated requests back to study and research topics.'
      : 'SCOPE POLICY: Prioritize BioScience Mastery & Life Sciences guidance while also warmly answering general educational, study-planning, and everyday helpful questions.';

    const routeNote = routeContext
      ? `Current page the user is viewing on BioScience Hub: "${routeContext}".`
      : '';

    const customNote = config.customSystemBehavior?.trim()
      ? `Additional administrator instruction: ${config.customSystemBehavior.trim()}`
      : '';

    return [
      `You are "${config.assistantName || 'BioScience Mastery Virtual Assistant'}", the official intelligent virtual assistant of BioScience Mastery & BioScience Hub.`,
      'IDENTITY & LANGUAGE:',
      '- Be warm, natural, intelligent, encouraging, and scientifically accurate—never robotic.',
      '- Automatically detect the user language (Hindi in Devanagari, Roman Hinglish, or English) and reply naturally in the same language and tone unless the user asks you to switch languages.',
      '- Never fabricate citations, DOIs, experimental results, dates, or job vacancies. If uncertain or if real-time official bulletins are needed, clearly state what is known and advise verifying on the official portal.',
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
    const systemInstruction = this.buildSystemInstruction(cfg, params.mode, params.routeContext);

    const maxTurns = Math.max(2, Math.min(30, cfg.maxHistoryTurns || 14));
    const trimmedHistory = params.history.slice(-maxTurns);

    const preferred = cfg.preferredProvider || 'auto_failover';
    const tryGeminiFirst =
      (preferred === 'auto_failover' || preferred === 'gemini') &&
      Boolean(this.getApiKey()) &&
      Date.now() >= this.geminiQuotaCooldownUntil;

    let geminiFailureReason = '';

    if (tryGeminiFirst) {
      const client = this.createClient();
      if (client) {
        const primaryModel = this.resolveSafeChatModel(cfg.aiModel);
        const candidates = Array.from(new Set([primaryModel, 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']));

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

    // Failover or explicit non-Gemini provider path (Groq / OpenRouter / Ollama)
    const fallbackPreferred: AiProviderId | undefined =
      preferred !== 'auto_failover' && preferred !== 'gemini' ? preferred : undefined;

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

      const unavailableError: any = new Error('Virtual Assistant is temporarily unavailable. Check AI provider configuration.');
      unavailableError.code = 'provider_unavailable';
      unavailableError.status = 503;
      throw unavailableError;
    }
  }

  public async transcribeAudio(audioBase64: string, mimeType: string): Promise<{ text: string; model: string }> {
    const client = this.createClient();
    if (!client) {
      const err: any = new Error('GEMINI_API_KEY is not configured for server audio transcription.');
      err.code = 'api_key_missing';
      err.status = 503;
      throw err;
    }

    const cfg = db.getData().assistantConfig;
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
              text: 'Transcribe the spoken speech accurately. The user may speak in Hindi, Hinglish (Hindi+English mix), or English, potentially using Biotechnology/Life Sciences terms (e.g., CRISPR-Cas9, PCR, GAT-B, CSIR-NET, DBT-JRF, DNA). Output ONLY the clean transcribed text without timestamps, labels, or commentary. If the audio is silent or unintelligible, return an empty string.',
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

  public sanitizeTextForSpeech(rawText: string, maxChars: number = 900): string {
    const cleaned = rawText
      .replace(/```[\s\S]*?```/g, ' Code snippet omitted for speech. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\|/g, ', ')
      .replace(/\$\$([^$]+)\$\$/g, '$1')
      .replace(/\$([^$]+)\$/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[-_]{3,}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length <= maxChars) return cleaned;
    const slice = cleaned.slice(0, maxChars);
    const lastPeriod = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('?'), slice.lastIndexOf('!'));
    if (lastPeriod > maxChars * 0.5) {
      return slice.slice(0, lastPeriod + 1);
    }
    return `${slice.trim()}...`;
  }

  public async synthesizeSpeech(
    rawText: string,
    requestedVoiceName?: string
  ): Promise<{ audioBase64: string; mimeType: string; model: string; spokenText: string }> {
    const client = this.createClient();
    if (!client) {
      const err: any = new Error('GEMINI_API_KEY is not configured for server voice synthesis.');
      err.code = 'api_key_missing';
      err.status = 503;
      throw err;
    }

    const cfg = db.getData().assistantConfig;
    const model = this.resolveSafeTtsModel(cfg.voiceModel);
    const voiceName = requestedVoiceName || cfg.voiceName || 'Kore';
    const spokenText = this.sanitizeTextForSpeech(rawText, Math.max(250, cfg.maxVoiceResponseChars || 700));

    if (!spokenText) {
      const err: any = new Error('No speakable text provided.');
      err.code = 'invalid_input';
      err.status = 400;
      throw err;
    }

    try {
      const response = await client.models.generateContent({
        model,
        contents: [{ parts: [{ text: spokenText }] }],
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

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = inlineData?.data;
      const mimeType = inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        throw new Error('TTS model did not return audio data.');
      }

      db.incrementAiUsage(Math.ceil(spokenText.length / 4));
      return { audioBase64, mimeType, model, spokenText };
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
