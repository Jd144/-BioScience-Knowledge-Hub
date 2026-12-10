import { GoogleGenAI } from '@google/genai';
import { AiModelRequest, AiModelResponse, ProviderHealthStatus } from '../types.js';

export class GeminiProvider {
  private client: GoogleGenAI | null = null;
  private lastApiKey: string | undefined = undefined;
  private readonly defaultModel = 'gemini-3.1-flash-lite';
  private readonly fallbackModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
  private searchGroundingCooldownUntil = 0;

  constructor() {
    this.initClient();
  }

  private getApiKey(): string | undefined {
    const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
    return key && key.trim().length > 0 ? key.trim() : undefined;
  }

  private initClient(): void {
    const key = this.getApiKey();
    this.lastApiKey = key;
    if (key) {
      try {
        this.client = new GoogleGenAI({
          apiKey: key,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
      } catch (e) {
        console.warn('[GeminiProvider] Initialization warning:', e);
        this.client = null;
      }
    } else {
      this.client = null;
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  private getModelsToTry(preferred: string): string[] {
    const list = [preferred, ...this.fallbackModels].filter(Boolean);
    return Array.from(new Set(list));
  }

  private isQuotaOrRateError(err: any): boolean {
    const msg = String(err?.message || err || '');
    return (
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('quota') ||
      msg.includes('RATE_LIMIT')
    );
  }

  private formatConciseError(err: any): string {
    const raw = String(err?.message || err || 'Unknown error');
    if (this.isQuotaOrRateError(err)) {
      return 'RATE_LIMIT: Gemini free-tier quota temporarily reached';
    }
    if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
      return 'Gemini service temporarily busy (503)';
    }
    return raw.length > 180 ? `${raw.slice(0, 180)}...` : raw;
  }

  public async checkHealth(modelName: string = this.defaultModel): Promise<ProviderHealthStatus> {
    if (!this.isConfigured()) {
      return {
        provider: 'gemini',
        configured: false,
        operational: false,
        model: modelName,
        message: 'GEMINI_API_KEY is not set in environment.',
      };
    }

    const start = Date.now();
    let lastErr: any = null;

    if (!this.client || this.getApiKey() !== this.lastApiKey) this.initClient();
    if (!this.client) {
      return {
        provider: 'gemini',
        configured: true,
        operational: false,
        latencyMs: Date.now() - start,
        model: modelName,
        message: 'Failed to instantiate Google GenAI client',
      };
    }

    for (const candidate of this.getModelsToTry(modelName)) {
      try {
        const response = await this.client.models.generateContent({
          model: candidate,
          contents: 'Respond with the word "READY" if you are operational for scientific research.',
        });

        const latencyMs = Date.now() - start;
        const text = response.text || '';
        if (text.length > 0) {
          return {
            provider: 'gemini',
            configured: true,
            operational: true,
            latencyMs,
            model: candidate,
            message: `Gemini API is operational (${candidate}, Latency: ${latencyMs}ms)`,
          };
        }
      } catch (err: any) {
        lastErr = err;
      }
    }

    const concise = this.formatConciseError(lastErr);
    return {
      provider: 'gemini',
      configured: true,
      operational: false,
      latencyMs: Date.now() - start,
      model: modelName,
      message: concise,
      error: concise,
    };
  }

  public async execute(
    request: AiModelRequest,
    modelName: string = this.defaultModel,
    enableSearchGrounding: boolean = false
  ): Promise<AiModelResponse> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY not configured in environment variables.');
    }

    if (!this.client || this.getApiKey() !== this.lastApiKey) this.initClient();
    if (!this.client) throw new Error('Google GenAI client unavailable.');

    const start = Date.now();
    const useGrounding = enableSearchGrounding && Date.now() >= this.searchGroundingCooldownUntil;

    const buildConfig = (grounded: boolean) => {
      const cfg: any = {
        systemInstruction: request.systemPrompt,
      };
      if (request.responseMimeType && !grounded) {
        cfg.responseMimeType = request.responseMimeType;
      }
      if (grounded) {
        cfg.tools = [{ googleSearch: {} }];
      }
      return cfg;
    };

    let lastErr: any = null;
    for (const candidate of this.getModelsToTry(modelName)) {
      try {
        const response = await this.client.models.generateContent({
          model: candidate,
          contents: request.userPrompt,
          config: buildConfig(useGrounding),
        });

        const text = (response.text || '').trim();
        const durationMs = Date.now() - start;

        const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = rawChunks
          .map((chunk: any) => ({
            title: chunk.web?.title || 'Official Reference',
            url: chunk.web?.uri || '',
          }))
          .filter((s: any) => Boolean(s.url));

        if (!text && sources.length === 0) {
          throw new Error(`Gemini model ${candidate} returned an empty response.`);
        }

        return {
          text,
          provider: 'gemini',
          model: candidate,
          sources,
          durationMs,
        };
      } catch (err: any) {
        lastErr = err;
        // If search grounding triggered quota/tool error, cool down grounding & retry ungrounded on same model once
        if (useGrounding) {
          if (this.isQuotaOrRateError(err)) {
            this.searchGroundingCooldownUntil = Date.now() + 10 * 60 * 1000;
          }
          try {
            const ungroundedResponse = await this.client.models.generateContent({
              model: candidate,
              contents: request.userPrompt,
              config: buildConfig(false),
            });
            const text = (ungroundedResponse.text || '').trim();
            if (text.length > 0) {
              return {
                text,
                provider: 'gemini',
                model: candidate,
                sources: [],
                durationMs: Date.now() - start,
              };
            }
          } catch (fallbackErr: any) {
            lastErr = fallbackErr;
          }
        }
      }
    }

    throw new Error(this.formatConciseError(lastErr));
  }
}
