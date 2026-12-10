import { AiModelRequest, AiModelResponse, ProviderHealthStatus } from '../types.js';

export class GroqProvider {
  private readonly defaultModel = 'llama-3.1-8b-instant';
  private readonly endpoint = 'https://api.groq.com/openai/v1/chat/completions';
  private readonly modelsEndpoint = 'https://api.groq.com/openai/v1/models';

  public isConfigured(): boolean {
    return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
  }

  public async fetchAvailableModels(): Promise<{
    chatModels: string[];
    allModels: string[];
    status?: number;
    error?: string;
  }> {
    if (!this.isConfigured()) {
      return { chatModels: [], allModels: [], error: 'GROQ_API_KEY is not set in environment.' };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(this.modelsEndpoint, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const errMsg = errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`;
        return { chatModels: [], allModels: [], status: res.status, error: errMsg };
      }

      const data = await res.json().catch(() => ({}));
      const rawList: any[] = Array.isArray(data?.data) ? data.data : [];
      const activeList = rawList.filter((m) => m && m.active !== false && typeof m.id === 'string');
      const allModels = activeList.map((m) => m.id as string);

      const excludedPatterns = ['whisper', 'tts', 'orpheus', 'playai', 'guard', 'safeguard', 'prompt-guard'];
      const chatModels = allModels.filter((id) => {
        const lower = id.toLowerCase();
        return !excludedPatterns.some((pat) => lower.includes(pat));
      });

      const preferenceOrder = [
        'llama-3.3-70b-versatile',
        'llama-3.1-8b-instant',
        'meta-llama/',
        'llama',
        'qwen',
        'openai/gpt-oss',
        'gemma',
        'deepseek',
        'mixtral',
        'moonshotai/',
      ];

      chatModels.sort((a, b) => {
        const aLower = a.toLowerCase();
        const bLower = b.toLowerCase();
        const aRank = preferenceOrder.findIndex((p) => aLower.includes(p));
        const bRank = preferenceOrder.findIndex((p) => bLower.includes(p));
        const normA = aRank === -1 ? 999 : aRank;
        const normB = bRank === -1 ? 999 : bRank;
        return normA - normB;
      });

      return { chatModels, allModels, status: res.status };
    } catch (err: any) {
      clearTimeout(timeout);
      return { chatModels: [], allModels: [], error: err?.message || 'Failed to query Groq models.' };
    }
  }

  private isModelAccessError(status: number, errMsg: string, errCode?: string): boolean {
    const lower = (errMsg || '').toLowerCase();
    return (
      status === 404 ||
      errCode === 'model_not_found' ||
      lower.includes('does not exist') ||
      lower.includes('do not have access') ||
      lower.includes('decommissioned')
    );
  }

  private async sendHealthProbe(modelName: string): Promise<{
    ok: boolean;
    status: number;
    latencyMs: number;
    content: string;
    errMsg?: string;
    errCode?: string;
  }> {
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: 'Respond with the word "READY".' }],
          max_tokens: 10,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          ok: false,
          status: res.status,
          latencyMs,
          content: '',
          errMsg: errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`,
          errCode: errJson?.error?.code,
        };
      }

      const data = await res.json();
      const content = data.choices?.[0]?.message?.content || '';
      return { ok: true, status: res.status, latencyMs, content };
    } catch (err: any) {
      clearTimeout(timeout);
      return {
        ok: false,
        status: 0,
        latencyMs: Date.now() - start,
        content: '',
        errMsg: err?.message || 'Groq connectivity failed.',
      };
    }
  }

  public async checkHealth(modelName: string = this.defaultModel): Promise<ProviderHealthStatus> {
    if (!this.isConfigured()) {
      return {
        provider: 'groq',
        configured: false,
        operational: false,
        model: modelName,
        message: 'GROQ_API_KEY is not set in environment.',
      };
    }

    const probe = await this.sendHealthProbe(modelName);
    if (probe.ok) {
      return {
        provider: 'groq',
        configured: true,
        operational: probe.content.length > 0,
        latencyMs: probe.latencyMs,
        model: modelName,
        message: `Groq API is operational (Latency: ${probe.latencyMs}ms)`,
      };
    }

    if (this.isModelAccessError(probe.status, probe.errMsg || '', probe.errCode)) {
      const available = await this.fetchAvailableModels();
      if (available.error) {
        return {
          provider: 'groq',
          configured: true,
          operational: false,
          latencyMs: probe.latencyMs,
          model: modelName,
          message: `Groq API key/project error: ${available.error}`,
          error: available.error,
        };
      }

      const candidate = available.chatModels.find((id) => id !== modelName) || available.chatModels[0];
      if (candidate) {
        const retryProbe = await this.sendHealthProbe(candidate);
        if (retryProbe.ok && retryProbe.content.length > 0) {
          return {
            provider: 'groq',
            configured: true,
            operational: true,
            latencyMs: retryProbe.latencyMs,
            model: candidate,
            message: `Groq API is operational with ${candidate} (Latency: ${retryProbe.latencyMs}ms)`,
          };
        }
        return {
          provider: 'groq',
          configured: true,
          operational: false,
          latencyMs: retryProbe.latencyMs,
          model: candidate,
          message: `Groq error (${candidate}): ${retryProbe.errMsg}`,
          error: retryProbe.errMsg,
        };
      }

      const listSummary =
        available.allModels.length > 0
          ? `Only non-chat models enabled: ${available.allModels.slice(0, 5).join(', ')}`
          : 'No models enabled for this API key/project in Groq Console (Settings -> Limits / Models).';

      return {
        provider: 'groq',
        configured: true,
        operational: false,
        latencyMs: probe.latencyMs,
        model: modelName,
        message: `Groq error: ${probe.errMsg} — ${listSummary}`,
        error: `${probe.errMsg} (${listSummary})`,
      };
    }

    return {
      provider: 'groq',
      configured: true,
      operational: false,
      latencyMs: probe.latencyMs,
      model: modelName,
      message: `Groq error: ${probe.errMsg}`,
      error: probe.errMsg,
    };
  }

  private async sendCompletion(
    request: AiModelRequest,
    modelName: string,
    disableJsonFormat: boolean = false
  ): Promise<{
    ok: boolean;
    status: number;
    durationMs: number;
    data?: any;
    errMsg?: string;
    errCode?: string;
  }> {
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    const messages = [
      { role: 'system', content: request.systemPrompt },
      { role: 'user', content: request.userPrompt },
    ];

    const body: any = {
      model: modelName,
      messages,
      temperature: request.temperature ?? 0.2,
      max_tokens: request.maxTokens ?? 2048,
    };

    if (!disableJsonFormat && request.responseMimeType === 'application/json') {
      body.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const durationMs = Date.now() - start;
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          ok: false,
          status: res.status,
          durationMs,
          errMsg: errJson?.error?.message || `Groq API error HTTP ${res.status}`,
          errCode: errJson?.error?.code,
        };
      }

      const data = await res.json();
      return { ok: true, status: res.status, durationMs, data };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  public async execute(
    request: AiModelRequest,
    modelName: string = this.defaultModel
  ): Promise<AiModelResponse> {
    if (!this.isConfigured()) {
      throw new Error('GROQ_API_KEY not configured in environment variables.');
    }

    let activeModel = modelName;
    let result = await this.sendCompletion(request, activeModel);

    if (
      !result.ok &&
      result.status === 400 &&
      request.responseMimeType === 'application/json' &&
      !this.isModelAccessError(result.status, result.errMsg || '', result.errCode)
    ) {
      result = await this.sendCompletion(request, activeModel, true);
    }

    if (!result.ok && this.isModelAccessError(result.status, result.errMsg || '', result.errCode)) {
      const available = await this.fetchAvailableModels();
      const candidate = available.chatModels.find((id) => id !== activeModel) || available.chatModels[0];
      if (candidate) {
        activeModel = candidate;
        result = await this.sendCompletion(request, activeModel);
      }
    }

    if (!result.ok) {
      if (result.status === 429) {
        throw new Error(`RATE_LIMIT: ${result.errMsg}`);
      }
      throw new Error(`Groq request failed: ${result.errMsg}`);
    }

    const text = (result.data?.choices?.[0]?.message?.content || '').trim();
    if (!text) {
      throw new Error(`Groq model ${activeModel} returned an empty response.`);
    }
    const tokensUsed = result.data?.usage?.total_tokens || 0;

    return {
      text,
      provider: 'groq',
      model: activeModel,
      tokensUsed,
      durationMs: result.durationMs,
    };
  }
}
