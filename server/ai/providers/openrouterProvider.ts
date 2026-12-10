import { AiModelRequest, AiModelResponse, ProviderHealthStatus } from '../types.js';

export class OpenRouterProvider {
  private readonly defaultModel = 'openrouter/free';
  private readonly endpoint = 'https://openrouter.ai/api/v1/chat/completions';

  // Strict list of allowed FREE-tier models to prevent any paid billing
  public readonly allowedFreeModels = [
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-lightning:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    'openrouter/free',
  ];

  public isConfigured(): boolean {
    return Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
  }

  private validateFreeModel(model: string): string {
    // Enforce that only :free models or openrouter/free are used
    if (!model.endsWith(':free') && !this.allowedFreeModels.includes(model)) {
      console.warn(`[OpenRouter] Model "${model}" is not in free tier list. Defaulting to free model.`);
      return this.defaultModel;
    }
    return model;
  }

  public async checkHealth(modelName: string = this.defaultModel): Promise<ProviderHealthStatus> {
    if (!this.isConfigured()) {
      return {
        provider: 'openrouter',
        configured: false,
        operational: false,
        model: modelName,
        message: 'OPENROUTER_API_KEY is not set in environment.',
      };
    }

    const safeModel = this.validateFreeModel(modelName);
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'HTTP-Referer': 'https://bioscienceknowledge-hub.vercel.app',
          'X-Title': 'BioScience Hub',
        },
        body: JSON.stringify({
          model: safeModel,
          messages: [{ role: 'user', content: 'Respond with the word "READY".' }],
          max_tokens: 50,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const errMsg = errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`;
        return {
          provider: 'openrouter',
          configured: true,
          operational: false,
          latencyMs,
          model: safeModel,
          message: `OpenRouter error: ${errMsg}`,
          error: errMsg,
        };
      }

      const data = await res.json();
      const msg = data.choices?.[0]?.message;
      const content = msg?.content || msg?.reasoning || '';

      return {
        provider: 'openrouter',
        configured: true,
        operational: content.length > 0,
        latencyMs,
        model: safeModel,
        message: `OpenRouter free tier operational (Latency: ${latencyMs}ms)`,
      };
    } catch (err: any) {
      clearTimeout(timeout);
      return {
        provider: 'openrouter',
        configured: true,
        operational: false,
        latencyMs: Date.now() - start,
        model: safeModel,
        message: err.message || 'OpenRouter connectivity failed.',
        error: String(err),
      };
    }
  }

  public async execute(
    request: AiModelRequest,
    modelName: string = this.defaultModel
  ): Promise<AiModelResponse> {
    if (!this.isConfigured()) {
      throw new Error('OPENROUTER_API_KEY not configured in environment variables.');
    }

    const safeModel = this.validateFreeModel(modelName);
    const start = Date.now();

    const sendReq = async (useJsonObjectFormat: boolean) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const body: any = {
        model: safeModel,
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userPrompt },
        ],
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens ?? 2048,
      };
      if (useJsonObjectFormat && request.responseMimeType === 'application/json') {
        body.response_format = { type: 'json_object' };
      }

      try {
        const res = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://bioscienceknowledge-hub.vercel.app',
            'X-Title': 'BioScience Hub',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        return res;
      } catch (err) {
        clearTimeout(timeout);
        throw err;
      }
    };

    let res = await sendReq(true);
    if (!res.ok && res.status === 400 && request.responseMimeType === 'application/json') {
      res = await sendReq(false);
    }

    const durationMs = Date.now() - start;

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const errMsg = errJson?.error?.message || `OpenRouter API error HTTP ${res.status}`;
      if (res.status === 429) {
        throw new Error(`RATE_LIMIT: ${errMsg}`);
      }
      throw new Error(`OpenRouter request failed: ${errMsg}`);
    }

    const data = await res.json();
    const msg = data.choices?.[0]?.message;
    const text = String(msg?.content || msg?.reasoning || '').trim();
    if (!text) {
      throw new Error(`OpenRouter model ${safeModel} returned an empty response.`);
    }
    const tokensUsed = data.usage?.total_tokens || 0;

    return {
      text,
      provider: 'openrouter',
      model: safeModel,
      tokensUsed,
      durationMs,
    };
  }
}
