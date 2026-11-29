import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import { adminRouter } from './server/adminRoutes.js';
import { aiRouter } from './server/aiRoutes.js';
import { publicRouter } from './server/publicRoutes.js';
import { assistantRouter } from './server/assistantRoutes.js';
import { aiEngine } from './server/ai/aiEngine.js';
import { deadlineMonitorEngine } from './server/ai/deadlineMonitorEngine.js';
import { db } from './server/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());


// Mount Public, Assistant & Admin API Routers
app.use('/api/public', publicRouter);
app.use('/api/assistant', assistantRouter);
app.use('/api/admin/ai', aiRouter);
app.use('/api/admin', adminRouter);

// Public Maintenance Status Check
app.get('/api/maintenance/status', (req, res) => {
  db.checkAndAutoExpireMaintenance();
  const m = db.getData().maintenance;
  res.json({
    enabled: m.enabled,
    title: m.title,
    message_en: m.message_en,
    message_hi: m.message_hi,
    personal_message_en: m.personal_message_en,
    personal_message_hi: m.personal_message_hi,
    expected_reopening_iso: m.expected_reopening_iso,
    timezone: m.timezone,
    mini_games: m.mini_games || {
      memory_match: true,
      number_puzzle: true,
      quick_math: true,
      word_scramble: true,
    },
    server_time_iso: new Date().toISOString(),
  });
});

// Public Active Website Popups Endpoint (supports optional ?route=/exams route check + auto-sync throttle)
let lastPopupSyncMs = 0;
app.get('/api/popups/active', async (req, res) => {
  try {
    const nowMs = Date.now();
    // Lightweight background-safe refresh if stale (> 5 min) so midnight IST transitions activate automatically
    if (nowMs - lastPopupSyncMs > 5 * 60 * 1000) {
      lastPopupSyncMs = nowMs;
      await deadlineMonitorEngine.syncDeadlinePopups({
        windowDays: 30,
        useAiCopy: false,
        actorEmail: 'ai_live_check',
      });
    }
  } catch {
    // non-fatal
  }

  const store = db.getData();
  const allPopups = store.popups || [];
  const now = new Date();
  const rawRoute = typeof req.query.route === 'string' ? req.query.route.trim() : '';

  const active = allPopups.filter((p) => {
    if (!p.enabled) return false;
    if (p.startDateTime) {
      const start = new Date(p.startDateTime);
      if (now < start) return false;
    }
    if (p.expiryDateTime) {
      const expiry = new Date(p.expiryDateTime);
      if (now > expiry) return false;
    }
    if (rawRoute) {
      if ((p.excludeHome || p.isAiDeadlineAlert) && rawRoute === '/') {
        return false;
      }
      if (Array.isArray(p.targetRoutes) && p.targetRoutes.length > 0) {
        const matches = p.targetRoutes.some(
          (r) => rawRoute === r || rawRoute.startsWith(`${r}/`)
        );
        if (!matches) return false;
      }
    }
    return true;
  });

  // Prioritize field-scoped deadline alerts on matching sections ahead of generic announcements
  active.sort((a, b) => Number(Boolean(b.isAiDeadlineAlert)) - Number(Boolean(a.isAiDeadlineAlert)));

  res.json(active);
});

// Server-side Gemini Search Grounding API route
app.post('/api/gemini-search-grounding', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Valid prompt string is required' });
    }

    let response;
    try {
      response = await aiEngine.executeWithFailover(
        {
          systemPrompt: 'You are an expert scientific researcher and biotechnology professor at BioScience Hub. Provide accurate, evidence-based scientific answers with authoritative references.',
          userPrompt: prompt,
        },
        { enableSearchGrounding: true, preferredProvider: 'gemini' }
      );
    } catch (groundingErr: any) {
      // Fallback to standard academic synthesis if search grounding tool hits quota
      response = await aiEngine.executeWithFailover(
        {
          systemPrompt: 'You are an expert scientific researcher and biotechnology professor at BioScience Hub. Provide accurate, evidence-based scientific answers with authoritative textbook and institutional references (NCBI, DBT, CSIR, Lehninger, Alberts).',
          userPrompt: prompt,
        },
        { enableSearchGrounding: false }
      );
    }

    res.json({
      text: response.text || 'No response generated.',
      sources: response.sources || [],
      provider: response.provider,
      model: response.model,
    });
  } catch (error: any) {
    console.error('Error in /api/gemini-search-grounding:', error);
    res.status(500).json({
      error: error.message || 'Internal server error during search grounding',
    });
  }
});

// Explicit JSON 404 Handler for Unmatched API Endpoints
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Express Error Handler for API routes (guarantees valid JSON responses)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.originalUrl.startsWith('/api')) {
    console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
    const statusCode = typeof err.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    return res.status(statusCode).json({
      success: false,
      error: err?.message || 'A server error occurred while processing the request',
    });
  }
  next(err);
});

// Mount Vite middleware in development or serve static in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`BioScience Hub full-stack server running on port ${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}
