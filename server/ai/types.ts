/**
 * Autonomous AI Research & Management System Types & Sanitization Utilities
 */

export interface AiModelRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  responseMimeType?: string;
  tools?: any[];
}

export interface AiModelResponse {
  text: string;
  provider: string;
  model: string;
  sources?: { title: string; url: string }[];
  tokensUsed?: number;
  durationMs: number;
}

export interface ProviderHealthStatus {
  provider: string;
  configured: boolean;
  operational: boolean;
  latencyMs?: number;
  model: string;
  message: string;
  error?: string;
}

/**
 * Sanitizes untrusted text retrieved from external web sources / PDFs.
 * Protects against prompt injection by:
 * 1. Stripping control characters and raw HTML script/style blocks.
 * 2. Neutralizing common prompt override tokens (e.g., "Ignore previous instructions", "SYSTEM PROMPT:").
 * 3. Enclosing in clear untrusted payload tags so the LLM treats it as pure inert data.
 */
export function sanitizeUntrustedContent(raw: string, maxChars: number = 25000): string {
  if (!raw || typeof raw !== 'string') return '';

  // Bound input length prior to regex stripping to prevent ReDoS on pathological HTML payloads
  const preLimit = Math.max(maxChars * 4, 100000);
  const boundedRaw = raw.length > preLimit ? raw.slice(0, preLimit) : raw;

  let cleaned = boundedRaw
    // Strip script and style tags and their contents
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    // Strip HTML tags to plain text
    .replace(/<[^>]+>/g, ' ')
    // Normalize excessive whitespace
    .replace(/\s+/g, ' ')
    .trim();

  // Neutralize common prompt injection patterns
  const injectionPatterns = [
    /ignore\s+(all\s+)?previous\s+instructions/gi,
    /system\s+prompt\s*:/gi,
    /you\s+are\s+now\s+in\s+developer\s+mode/gi,
    /disregard\s+(the\s+)?above/gi,
    /override\s+all\s+safety/gi,
    /print\s+your\s+instructions/gi,
    /reveal\s+your\s+api\s+key/gi,
  ];

  for (const pattern of injectionPatterns) {
    cleaned = cleaned.replace(pattern, '[REDACTED_POTENTIAL_INJECTION]');
  }

  // Truncate to maximum allowable characters
  if (cleaned.length > maxChars) {
    cleaned = cleaned.substring(0, maxChars) + '... [TRUNCATED_FOR_SAFETY]';
  }

  return `<untrusted_web_source_content>\n${cleaned}\n</untrusted_web_source_content>`;
}

/**
 * Resiliently parses JSON returned by LLMs across Gemini, Groq, OpenRouter, and Ollama.
 * Handles empty responses, markdown code fences, prose wrappers, and truncated arrays
 * without throwing SyntaxError: Unexpected end of JSON input.
 */
export function parseAiJsonResponse<T = any>(
  rawText: string | undefined | null,
  fallback: T
): { parsed: T; ok: boolean; reason?: string } {
  if (!rawText || typeof rawText !== 'string') {
    return { parsed: fallback, ok: false, reason: 'Empty AI response' };
  }

  let candidate = rawText.trim();
  if (!candidate) {
    return { parsed: fallback, ok: false, reason: 'Empty AI response' };
  }

  // 1. Prefer content inside ```json ... ``` or ``` ... ``` block if present
  const fenceMatch = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidate = fenceMatch[1].trim();
  } else {
    candidate = candidate
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
  }

  if (!candidate) {
    return { parsed: fallback, ok: false, reason: 'Blank JSON payload after fence stripping' };
  }

  // 2. Direct parse attempt
  try {
    return { parsed: JSON.parse(candidate) as T, ok: true };
  } catch {
    // Continue to balanced extraction & truncated recovery
  }

  // 3. Extract outermost JSON object or array
  const firstObj = candidate.indexOf('{');
  const firstArr = candidate.indexOf('[');
  let startIdx = -1;
  let endChar = '}';

  if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
    startIdx = firstArr;
    endChar = ']';
  } else if (firstObj !== -1) {
    startIdx = firstObj;
    endChar = '}';
  }

  if (startIdx !== -1) {
    const lastIdx = candidate.lastIndexOf(endChar);
    if (lastIdx > startIdx) {
      const sliced = candidate.slice(startIdx, lastIdx + 1);
      try {
        return { parsed: JSON.parse(sliced) as T, ok: true };
      } catch {
        // Fall through to partial-object recovery
      }
    }

    // 4. Truncated JSON array/object recovery: salvage complete top-level {...} items
    const recoveredItems: any[] = [];
    let depth = 0;
    let inString = false;
    let escaped = false;
    let objStart = -1;

    const startsWithArray = candidate[startIdx] === '[';
    const targetDepth = startsWithArray ? 0 : 1;

    for (let i = startIdx; i < candidate.length; i++) {
      const ch = candidate[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        if (depth === targetDepth) {
          objStart = i;
        }
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === targetDepth && objStart !== -1) {
          const slice = candidate.slice(objStart, i + 1);
          try {
            const obj = JSON.parse(slice);
            if (obj && typeof obj === 'object') {
              recoveredItems.push(obj);
            }
          } catch {
            // Skip malformed fragment
          }
          objStart = -1;
        }
      }
    }

    if (recoveredItems.length > 0) {
      if (Array.isArray(fallback)) {
        return { parsed: recoveredItems as unknown as T, ok: true };
      }
      if (recoveredItems.length === 1) {
        return { parsed: recoveredItems[0] as T, ok: true };
      }
      return { parsed: { items: recoveredItems } as unknown as T, ok: true };
    }
  }

  return { parsed: fallback, ok: false, reason: 'Could not extract valid JSON from AI response' };
}

