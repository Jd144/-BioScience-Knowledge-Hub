import { GoogleGenAI } from '@google/genai';
import { AiModelRequest, AiModelResponse, ProviderHealthStatus } from '../types.js';

export class GeminiProvider {
  private client: GoogleGenAI | null = null;
  private readonly defaultModel = 'gemini-3.1-flash-lite';
  private readonly fallbackModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

  constructor() {
    this.initClient();
  }

  private getApiKey(): string | undefined {
    const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
    return key && key.trim().length > 0 ? key.trim() : undefined;
  }

  private initClient(): void {
    const key = this.getApiKey();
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

    if (!this.client) this.initClient();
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

    return {
      provider: 'gemini',
      configured: true,
      operational: false,
      latencyMs: Date.now() - start,
      model: modelName,
      message: lastErr?.message || 'Gemini connectivity failed.',
      error: String(lastErr || 'Unknown error'),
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

    if (!this.client) this.initClient();
    if (!this.client) throw new Error('Google GenAI client unavailable.');

    const start = Date.now();

    const config: any = {
      systemInstruction: request.systemPrompt,
    };

    if (request.responseMimeType) {
      config.responseMimeType = request.responseMimeType;
    }

    if (enableSearchGrounding) {
      config.tools = [{ googleSearch: {} }];
    }

    let lastErr: any = null;
    for (const candidate of this.getModelsToTry(modelName)) {
      try {
        const response = await this.client.models.generateContent({
          model: candidate,
          contents: request.userPrompt,
          config,
        });

        const text = response.text || '';
        const durationMs = Date.now() - start;

        // Extract grounding sources if search was enabled
        const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = rawChunks
          .map((chunk: any) => ({
            title: chunk.web?.title || 'Official Reference',
            url: chunk.web?.uri || '',
          }))
          .filter((s: any) => Boolean(s.url));

        return {
          text,
          provider: 'gemini',
          model: candidate,
          sources,
          durationMs,
        };
      } catch (err: any) {
        lastErr = err;
      }
    }

    throw lastErr || new Error('Gemini execution failed across candidate models.');
  }
}
