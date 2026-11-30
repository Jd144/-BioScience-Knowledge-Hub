import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { db, AssistantConversation, AssistantMessage } from './db.js';
import { assistantEngine } from './ai/assistantEngine.js';

export const assistantRouter = express.Router();

// Allow base64 audio uploads up to 5MB specifically on assistant routes
assistantRouter.use(express.json({ limit: '5mb' }));

const SERVER_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getHmacSecret(): string {
  return process.env.ASSISTANT_TOKEN_SECRET || process.env.ADMIN_SESSION_SECRET || SERVER_EPHEMERAL_SECRET;
}

interface OwnerClaims {
  ownerHash: string;
  ownerType: 'member' | 'guest';
  exp: number;
}

function signOwnerToken(claims: OwnerClaims): string {
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyOwnerToken(token?: string | null): OwnerClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getHmacSecret()).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as OwnerClaims;
    if (!parsed || !parsed.ownerHash || !parsed.ownerType || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// Optional Supabase token verification cache (short 5-minute TTL)
const verifiedSupabaseCache = new Map<string, { userId: string; expiresAt: number }>();

async function verifySupabaseBearer(accessToken: string): Promise<string | null> {
  const cached = verifiedSupabaseCache.get(accessToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.userId;
  }
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: supabaseKey,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data.id === 'string' && data.id.length > 0) {
      if (verifiedSupabaseCache.size >= 2000) {
        const firstKey = verifiedSupabaseCache.keys().next().value;
        if (firstKey !== undefined) verifiedSupabaseCache.delete(firstKey);
      }
      verifiedSupabaseCache.set(accessToken, {
        userId: data.id,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return data.id;
    }
    return null;
  } catch {
    return null;
  }
}

function hashOwnerKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// Sliding window rate limiter & daily usage guard
const minuteRateMap = new Map<string, number[]>();
const dailyUsageMap = new Map<string, { day: string; count: number }>();
const activeVoiceSessions = new Map<string, number>(); // voiceSessionId -> lastPingMs

function cleanupExpiredVoiceSessions() {
  const cutoff = Date.now() - 2 * 60 * 1000;
  for (const [id, ts] of activeVoiceSessions.entries()) {
    if (ts < cutoff) activeVoiceSessions.delete(id);
  }
}

function pruneBoundedMap<K, V>(map: Map<K, V>, maxEntries: number) {
  if (map.size >= maxEntries) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
}

function checkRateLimit(rateKey: string): { allowed: boolean; reason?: string; retryAfterSec?: number } {
  const cfg = db.getData().assistantConfig;
  const maxPerMin = Math.max(3, cfg.rateLimitPerMinute || 18);
  const maxDaily = Math.max(10, cfg.dailyMessageCap || 120);
  const now = Date.now();

  const timestamps = (minuteRateMap.get(rateKey) || []).filter((t) => now - t < 60 * 1000);
  if (timestamps.length >= maxPerMin) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(5, Math.ceil((60 * 1000 - (now - oldest)) / 1000));
    minuteRateMap.set(rateKey, timestamps);
    return {
      allowed: false,
      reason: `Too many messages sent too quickly. Please wait ${retryAfterSec}s before sending another message.`,
      retryAfterSec,
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const daily = dailyUsageMap.get(rateKey);
  if (daily && daily.day === today && daily.count >= maxDaily) {
    return {
      allowed: false,
      reason: 'Daily assistant message limit reached for this session. Please try again tomorrow.',
      retryAfterSec: 3600,
    };
  }

  pruneBoundedMap(minuteRateMap, 5000);
  pruneBoundedMap(dailyUsageMap, 5000);
  timestamps.push(now);
  minuteRateMap.set(rateKey, timestamps);

  if (!daily || daily.day !== today) {
    dailyUsageMap.set(rateKey, { day: today, count: 1 });
  } else {
    daily.count += 1;
  }

  return { allowed: true };
}

function extractOwner(req: Request): OwnerClaims | null {
  const token = req.headers['x-assistant-owner-token'];
  if (typeof token === 'string') {
    return verifyOwnerToken(token);
  }
  return null;
}

const STARTER_SUGGESTIONS = [
  'CSIR-NET aur GATE-BT mein kya difference hai?',
  'CRISPR-Cas9 ko simple Hinglish mein samjhao.',
  'GAT-B exam ke liye best preparation strategy kya hai?',
  'PCR troubleshooting steps batao.',
  'BioScience Mastery platform kaise use karein?',
  'Explain enzyme kinetics simply.',
];

// 1. Public safe config & real capability check
assistantRouter.get('/config', (_req: Request, res: Response) => {
  const store = db.getData();
  const cfg = store.assistantConfig;
  const capabilities = assistantEngine.getCapabilities();
  const resolvedVoiceName = assistantEngine.resolveSafeMaleVoice(cfg.voiceName);
  const resolvedVoiceModel = assistantEngine.resolveSafeTtsModel(cfg.voiceModel);

  res.json({
    enabled: cfg.enabled,
    voiceEnabled: cfg.voiceEnabled,
    assistantName: cfg.assistantName,
    welcomeMessageEn: cfg.welcomeMessageEn,
    welcomeMessageHinglish: cfg.welcomeMessageHinglish,
    voiceWelcomeHinglish: cfg.voiceWelcomeHinglish,
    allowGuestAccess: cfg.allowGuestAccess,
    voiceGender: 'male',
    voiceName: resolvedVoiceName,
    voiceModel: resolvedVoiceModel,
    speakingSpeed: typeof cfg.speakingSpeed === 'number' ? cfg.speakingSpeed : 1.0,
    voiceTtsMode: cfg.voiceTtsMode,
    maxMessageLength: cfg.maxMessageLength,
    starterSuggestions: STARTER_SUGGESTIONS,
    status: {
      chatAvailable: cfg.enabled && capabilities.chatAvailable,
      voiceAvailable: cfg.enabled && cfg.voiceEnabled && capabilities.chatAvailable,
      serverVoiceAvailable: capabilities.serverVoiceAvailable,
      activeProvider: capabilities.activeAdminProvider,
    },
  });
});

// 2. Session initialization (issues HMAC-signed ownership token)
assistantRouter.post('/session-init', async (req: Request, res: Response) => {
  const cfg = db.getData().assistantConfig;
  if (!cfg.enabled) {
    return res.status(403).json({ error: 'Virtual Assistant is currently disabled by administrator.' });
  }

  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : '';
  const { userId, clientSecret, guestId } = req.body || {};

  let ownerType: 'member' | 'guest' = 'guest';
  let ownerKey = '';

  if (bearer && bearer !== 'undefined' && bearer !== 'null') {
    const verifiedSupabaseId = await verifySupabaseBearer(bearer);
    if (verifiedSupabaseId) {
      ownerType = 'member';
      ownerKey = `supabase:${verifiedSupabaseId}`;
    }
  }

  // Local scholar session binding using client-generated secret so user IDs cannot be spoofed directly
  if (!ownerKey && typeof userId === 'string' && userId.trim().length > 0) {
    if (typeof clientSecret !== 'string' || clientSecret.trim().length < 16) {
      return res.status(400).json({ error: 'Valid client session secret is required for member history binding.' });
    }
    ownerType = 'member';
    ownerKey = `local:${userId.trim()}:${clientSecret.trim()}`;
  }

  if (!ownerKey) {
    if (!cfg.allowGuestAccess) {
      return res.status(401).json({ error: 'Please sign in to your BioScience Hub account to use the Virtual Assistant.' });
    }
    const safeGuestId =
      typeof guestId === 'string' && guestId.trim().length >= 8
        ? guestId.trim().slice(0, 80)
        : crypto.randomUUID();
    ownerType = 'guest';
    ownerKey = `guest:${safeGuestId}`;
  }

  const ownerHash = hashOwnerKey(ownerKey);
  const claims: OwnerClaims = {
    ownerHash,
    ownerType,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const ownerToken = signOwnerToken(claims);

  res.json({
    ownerToken,
    ownerType,
  });
});

// 3. List logged-in member conversations (strictly owner-scoped)
assistantRouter.get('/conversations', (req: Request, res: Response) => {
  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Missing or invalid assistant session token.' });
  }
  if (owner.ownerType !== 'member') {
    return res.json({ conversations: [] });
  }

  const store = db.getData();
  const list = (store.assistantConversations || [])
    .filter((c) => c.ownerHash === owner.ownerHash)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((c) => ({
      id: c.id,
      title: c.title,
      messageCount: c.messages.length,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      preview: c.messages[c.messages.length - 1]?.content?.slice(0, 90) || '',
    }));

  res.json({ conversations: list });
});

// 4. Get a specific conversation (strictly owner-scoped)
assistantRouter.get('/conversations/:id', (req: Request, res: Response) => {
  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Missing or invalid assistant session token.' });
  }

  const { id } = req.params;
  const store = db.getData();
  const conv = (store.assistantConversations || []).find((c) => c.id === id);
  if (!conv) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  if (conv.ownerHash !== owner.ownerHash) {
    return res.status(403).json({ error: 'Forbidden: You do not have access to this conversation.' });
  }

  res.json({ conversation: conv });
});

// 5. Delete a specific conversation (strictly owner-scoped)
assistantRouter.delete('/conversations/:id', (req: Request, res: Response) => {
  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Missing or invalid assistant session token.' });
  }

  const { id } = req.params;
  const store = db.getData();
  const idx = (store.assistantConversations || []).findIndex((c) => c.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  if (store.assistantConversations[idx].ownerHash !== owner.ownerHash) {
    return res.status(403).json({ error: 'Forbidden: You cannot delete another user conversation.' });
  }

  store.assistantConversations.splice(idx, 1);
  db.save();
  res.json({ success: true });
});

// 6. Chat endpoint (supports SSE streaming & standard JSON response)
assistantRouter.post('/chat', async (req: Request, res: Response) => {
  const store = db.getData();
  const cfg = store.assistantConfig;

  if (!cfg.enabled) {
    return res.status(403).json({ error: 'Virtual Assistant is currently disabled.', code: 'assistant_disabled' });
  }

  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Assistant session expired or invalid. Refreshing session...', code: 'invalid_session' });
  }
  if (owner.ownerType === 'guest' && !cfg.allowGuestAccess) {
    return res.status(401).json({ error: 'Guest access is disabled. Please sign in to continue.', code: 'auth_required' });
  }

  const {
    message,
    conversationId,
    history: clientHistory,
    mode = 'text',
    routeContext,
    stream = true,
  } = req.body || {};

  if (typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'Message text cannot be empty.', code: 'invalid_input' });
  }

  const hardMaxLen = Math.min(4000, Math.max(200, cfg.maxMessageLength || 1500));
  const cleanMessage = message.trim();
  if (cleanMessage.length > hardMaxLen) {
    return res.status(400).json({
      error: `Message exceeds the maximum length of ${hardMaxLen} characters.`,
      code: 'message_too_long',
    });
  }

  const rateKey = `${owner.ownerHash}:${getClientIp(req)}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    store.assistantStats.rateLimitedCount += 1;
    db.save();
    return res.status(429).json({
      error: rate.reason,
      code: 'rate_limited',
      retryAfterSec: rate.retryAfterSec,
    });
  }

  const normalizedMode: 'text' | 'voice' = mode === 'voice' ? 'voice' : 'text';
  const safeRouteContext =
    typeof routeContext === 'string' && /^\/[a-zA-Z0-9/_-]{0,100}$/.test(routeContext.trim())
      ? routeContext.trim()
      : undefined;
  const nowIso = new Date().toISOString();

  // Resolve or create owned conversation
  let conv: AssistantConversation | undefined;
  if (typeof conversationId === 'string' && conversationId.trim()) {
    conv = store.assistantConversations.find((c) => c.id === conversationId.trim());
    if (conv && conv.ownerHash !== owner.ownerHash) {
      return res.status(403).json({ error: 'Forbidden: Conversation ownership mismatch.', code: 'forbidden' });
    }
  }

  const isNewConv = !conv;
  let effectiveConvId = conv?.id || `conv-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  let contextHistory: { role: 'user' | 'assistant'; content: string }[] = [];
  if (conv) {
    contextHistory = conv.messages.map((m) => ({ role: m.role, content: m.content }));
  } else if (Array.isArray(clientHistory)) {
    contextHistory = clientHistory
      .filter(
        (m: any) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-Math.max(2, cfg.maxHistoryTurns || 14))
      .map((m: any) => ({
        role: m.role,
        content: m.content.trim().slice(0, hardMaxLen),
      }));
  }

  const userMsgObj: AssistantMessage = {
    id: `msg-u-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    role: 'user',
    content: cleanMessage,
    mode: normalizedMode,
    timestamp: nowIso,
  };

  const wantsStream = stream !== false && (req.headers.accept?.includes('text/event-stream') || stream === true);

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: any) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const reply = await assistantEngine.generateReply({
        history: contextHistory,
        userMessage: cleanMessage,
        mode: normalizedMode,
        routeContext: safeRouteContext,
        onChunk: (delta) => {
          sendEvent('chunk', { text: delta });
        },
      });

      const assistantMsgObj: AssistantMessage = {
        id: `msg-a-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        role: 'assistant',
        content: reply.text,
        mode: normalizedMode,
        provider: reply.provider,
        model: reply.model,
        timestamp: new Date().toISOString(),
      };

      // Save persisted history ONLY for verified members (guests keep session client-side)
      if (owner.ownerType === 'member') {
        if (!conv) {
          conv = {
            id: effectiveConvId,
            ownerHash: owner.ownerHash,
            ownerType: 'member',
            title: cleanMessage.slice(0, 60) + (cleanMessage.length > 60 ? '...' : ''),
            messages: [userMsgObj, assistantMsgObj],
            createdAt: nowIso,
            updatedAt: assistantMsgObj.timestamp,
          };
          store.assistantConversations.unshift(conv);
          if (store.assistantConversations.length > 200) {
            store.assistantConversations = store.assistantConversations.slice(0, 200);
          }
        } else {
          conv.messages.push(userMsgObj, assistantMsgObj);
          if (conv.messages.length > 60) {
            conv.messages = conv.messages.slice(-60);
          }
          conv.updatedAt = assistantMsgObj.timestamp;
        }
      }

      if (isNewConv) {
        store.assistantStats.totalChatSessions += 1;
      }
      store.assistantStats.totalMessages += 2;
      store.assistantStats.lastActivityAt = assistantMsgObj.timestamp;
      db.save();

      sendEvent('done', {
        conversationId: effectiveConvId,
        message: assistantMsgObj,
        provider: reply.provider,
        model: reply.model,
      });
      res.end();
    } catch (err: any) {
      sendEvent('error', {
        code: err?.code || 'chat_failed',
        error: err?.message || 'Unable to generate response right now. Please try again.',
      });
      res.end();
    }
    return;
  }

  // Standard JSON mode
  try {
    const reply = await assistantEngine.generateReply({
      history: contextHistory,
      userMessage: cleanMessage,
      mode: normalizedMode,
      routeContext: safeRouteContext,
    });

    const assistantMsgObj: AssistantMessage = {
      id: `msg-a-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      role: 'assistant',
      content: reply.text,
      mode: normalizedMode,
      provider: reply.provider,
      model: reply.model,
      timestamp: new Date().toISOString(),
    };

    if (owner.ownerType === 'member') {
      if (!conv) {
        conv = {
          id: effectiveConvId,
          ownerHash: owner.ownerHash,
          ownerType: 'member',
          title: cleanMessage.slice(0, 60) + (cleanMessage.length > 60 ? '...' : ''),
          messages: [userMsgObj, assistantMsgObj],
          createdAt: nowIso,
          updatedAt: assistantMsgObj.timestamp,
        };
        store.assistantConversations.unshift(conv);
        if (store.assistantConversations.length > 200) {
          store.assistantConversations = store.assistantConversations.slice(0, 200);
        }
      } else {
        conv.messages.push(userMsgObj, assistantMsgObj);
        if (conv.messages.length > 60) {
          conv.messages = conv.messages.slice(-60);
        }
        conv.updatedAt = assistantMsgObj.timestamp;
      }
    }

    if (isNewConv) {
      store.assistantStats.totalChatSessions += 1;
    }
    store.assistantStats.totalMessages += 2;
    store.assistantStats.lastActivityAt = assistantMsgObj.timestamp;
    db.save();

    res.json({
      conversationId: effectiveConvId,
      message: assistantMsgObj,
      provider: reply.provider,
      model: reply.model,
    });
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    res.status(status).json({
      code: err?.code || 'chat_failed',
      error: err?.message || 'Unable to connect. Please try again.',
    });
  }
});

// 7. Voice Session Concurrency & Telemetry Guard
assistantRouter.post('/voice/session', (req: Request, res: Response) => {
  const store = db.getData();
  const cfg = store.assistantConfig;
  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Invalid session token.' });
  }
  if (!cfg.enabled || !cfg.voiceEnabled) {
    return res.status(403).json({ error: 'Voice Mode is currently disabled by administrator.', code: 'voice_disabled' });
  }

  cleanupExpiredVoiceSessions();

  const { action, sessionId } = req.body || {};
  const id = typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim().slice(0, 80) : '';

  if (action === 'end' && id) {
    activeVoiceSessions.delete(id);
    return res.json({ success: true, activeCount: activeVoiceSessions.size });
  }

  const newId = id || `vs-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  if (!activeVoiceSessions.has(newId)) {
    const cap = Math.max(1, cfg.maxConcurrentVoiceSessions || 12);
    if (activeVoiceSessions.size >= cap) {
      return res.status(429).json({
        error: 'Voice assistant is currently at maximum concurrent capacity. Please try again in a few moments.',
        code: 'voice_capacity_reached',
      });
    }
    store.assistantStats.totalVoiceSessions += 1;
    store.assistantStats.lastActivityAt = new Date().toISOString();
    db.save();
  }

  activeVoiceSessions.set(newId, Date.now());
  res.json({
    sessionId: newId,
    activeCount: activeVoiceSessions.size,
    voiceTtsMode: cfg.voiceTtsMode,
    serverVoiceAvailable: assistantEngine.getCapabilities().serverVoiceAvailable,
  });
});

// 8. Server-side Audio Transcription (gemini-3.5-transcribe)
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
]);

assistantRouter.post('/transcribe', async (req: Request, res: Response) => {
  const store = db.getData();
  const cfg = store.assistantConfig;
  if (!cfg.enabled || !cfg.voiceEnabled) {
    return res.status(403).json({ error: 'Voice Mode is currently disabled.', code: 'voice_disabled' });
  }

  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Invalid session token.', code: 'invalid_session' });
  }

  const { audioBase64, mimeType } = req.body || {};
  if (typeof audioBase64 !== 'string' || audioBase64.trim().length === 0) {
    return res.status(400).json({ error: 'Audio payload is required.', code: 'invalid_input' });
  }

  // Strip optional data URI prefix and enforce 4MB decoded cap
  const cleanB64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
  const approxBytes = Math.ceil((cleanB64.length * 3) / 4);
  if (approxBytes > 4 * 1024 * 1024) {
    return res.status(413).json({ error: 'Audio clip exceeds maximum 4MB size limit.', code: 'payload_too_large' });
  }

  const baseMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
  const safeMime = ALLOWED_AUDIO_MIMES.has(baseMime) ? baseMime : 'audio/webm';

  const rate = checkRateLimit(`voice:${owner.ownerHash}:${getClientIp(req)}`);
  if (!rate.allowed) {
    store.assistantStats.rateLimitedCount += 1;
    db.save();
    return res.status(429).json({ error: rate.reason, code: 'rate_limited', retryAfterSec: rate.retryAfterSec });
  }

  try {
    const result = await assistantEngine.transcribeAudio(cleanB64, safeMime);
    store.assistantStats.totalTranscribeRequests += 1;
    store.assistantStats.lastActivityAt = new Date().toISOString();
    db.save();

    res.json({
      text: result.text,
      model: result.model,
    });
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    res.status(status).json({
      code: err?.code || 'transcribe_failed',
      error: err?.message || 'Unable to transcribe audio right now.',
    });
  }
});

// 9. Server-side Natural Text-to-Speech (gemini-3.8-flash-lite-tts)
assistantRouter.post('/tts', async (req: Request, res: Response) => {
  const store = db.getData();
  const cfg = store.assistantConfig;
  if (!cfg.enabled || !cfg.voiceEnabled) {
    return res.status(403).json({ error: 'Voice Mode is currently disabled.', code: 'voice_disabled' });
  }

  const owner = extractOwner(req);
  if (!owner) {
    return res.status(401).json({ error: 'Invalid session token.', code: 'invalid_session' });
  }

  if (cfg.voiceTtsMode === 'browser_fallback') {
    return res.status(409).json({
      code: 'browser_tts_configured',
      error: 'Administrator configured browser voice synthesis mode.',
    });
  }

  const { text, voiceName } = req.body || {};
  if (typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'Speech text is required.', code: 'invalid_input' });
  }
  if (text.length > 2000) {
    return res.status(400).json({ error: 'Speech text exceeds 2000 characters.', code: 'invalid_input' });
  }

  const ttsRate = checkRateLimit(`tts:${owner.ownerHash}:${getClientIp(req)}`);
  if (!ttsRate.allowed) {
    store.assistantStats.rateLimitedCount += 1;
    db.save();
    return res.status(429).json({ error: ttsRate.reason, code: 'rate_limited', retryAfterSec: ttsRate.retryAfterSec });
  }

  const safeRequestedVoice =
    typeof voiceName === 'string' && voiceName.trim()
      ? assistantEngine.resolveSafeMaleVoice(voiceName.trim())
      : undefined;

  try {
    const result = await assistantEngine.synthesizeSpeech(text, safeRequestedVoice);
    store.assistantStats.totalTtsRequests += 1;
    store.assistantStats.lastActivityAt = new Date().toISOString();
    db.save();

    res.json({
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      model: result.model,
      voiceName: result.voiceName,
      voiceGender: 'male',
      languageStyle: result.languageStyle,
      speakingSpeed: typeof cfg.speakingSpeed === 'number' ? cfg.speakingSpeed : 1.0,
      spokenText: result.spokenText,
    });
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    res.status(status).json({
      code: err?.code || 'tts_failed',
      error: err?.message || 'Voice synthesis failed.',
    });
  }
});
