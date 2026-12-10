import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import crypto from 'crypto';
import type { Express } from 'express';

let server: http.Server;
let baseUrl = '';
const tempAdminToken = crypto.randomBytes(24).toString('hex');
const tempAdminUserId = 'usr-test-audit-super';

describe('BioScience Hub Content Audit, Quarantine & AI Reactivation Suite', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    const { app } = (await import('../server.js')) as { app: Express };
    const { db } = await import('../server/db.js');
    const store = db.getData();

    store.adminUsers.push({
      id: tempAdminUserId,
      email: 'audit-super-test@biosciencehub.local',
      fullName: 'Audit Test Superadmin',
      role: 'superadmin',
      passwordHash: '$2b$10$dummyhashfortestingonlyxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      isInitialSetupPending: false,
      createdAt: new Date().toISOString(),
      failedLoginAttempts: 0,
    });
    store.adminSessions.push({
      token: tempAdminToken,
      userId: tempAdminUserId,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      ip: '127.0.0.1',
      userAgent: 'node-test',
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    const { db } = await import('../server/db.js');
    const store = db.getData();
    store.adminUsers = store.adminUsers.filter((u) => u.id !== tempAdminUserId);
    store.adminSessions = store.adminSessions.filter((s) => s.token !== tempAdminToken);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('keeps SEO/contact/social defaults clean and free of third-party promotional banners', async () => {
    const res = await fetch(`${baseUrl}/api/public/seo`);
    assert.equal(res.status, 200);
    const seo = await res.json();
    assert.equal(seo.officialEmail, '');
    assert.equal(seo.socialLinks?.whatsappChannel, '');
    assert.equal(seo.socialLinks?.linkedin, '');
    assert.equal(seo.announcementBanner?.enabled, false);
    assert.equal(seo.announcementBanner?.text, '');

    const { db } = await import('../server/db.js');
    const store = db.getData();
    const promoBanners = (store.banners || []).filter((b) =>
      `${b.name || ''} ${b.destinationUrl || ''}`.toLowerCase().includes('asiafilm.org')
    );
    assert.equal(promoBanners.length, 0);
  });

  it('quarantines expired/unverified opportunities & unverified news to Admin Drafts and excludes them from public feeds', async () => {
    const { db } = await import('../server/db.js');
    const { verificationEngine } = await import('../server/ai/verificationEngine.js');
    const store = db.getData();

    const expiredId = 'opp-test-expired-01';
    const unverifiedId = 'opp-test-unverified-01';
    const validId = 'opp-test-valid-01';
    const unverifiedNewsId = 'news-test-unverified-01';

    store.opportunities.push(
      {
        id: expiredId,
        type: 'job',
        title: 'Expired JRF Position',
        organization: 'NII New Delhi',
        location: 'New Delhi',
        stipendOrFunding: 'INR 37,000',
        eligibility: 'M.Sc.',
        deadline: '2025-01-15',
        verificationStatus: 'verified',
        publicationStatus: 'published',
        applicationUrl: 'https://www.nii.res.in/careers',
        officialNotificationUrl: 'https://www.nii.res.in/careers',
        description: 'Expired test role',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: unverifiedId,
        type: 'internship',
        title: 'Unverified Lab Internship',
        organization: 'Test Bio Lab',
        location: 'Bengaluru',
        stipendOrFunding: 'Not Specified',
        eligibility: 'B.Sc./M.Sc.',
        deadline: '2028-12-31',
        verificationStatus: 'pending',
        publicationStatus: 'published',
        applicationUrl: 'https://www.ias.ac.in',
        officialNotificationUrl: 'https://www.ias.ac.in',
        description: 'Unverified test internship',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
      {
        id: validId,
        type: 'job',
        title: 'Active Verified Project Associate',
        organization: 'NCBS Bengaluru',
        location: 'Bengaluru',
        stipendOrFunding: 'INR 35,000',
        eligibility: 'M.Sc. Life Sciences',
        deadline: '2028-12-31',
        verificationStatus: 'verified',
        publicationStatus: 'published',
        applicationUrl: 'https://www.ncbs.res.in',
        officialNotificationUrl: 'https://www.ncbs.res.in',
        description: 'Active verified role',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any
    );

    store.newsItems.push({
      id: unverifiedNewsId,
      title: 'Unverified Biotech Rumor',
      summary: 'Should be quarantined to draft.',
      category: 'Policy',
      sourceName: 'Unknown',
      sourceUrl: 'https://dbtindia.gov.in',
      publishedDate: '2026-12-05',
      status: 'published',
      isPublished: true,
      isVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    // Inject stale exam URL to verify audit correction
    const gateExam = store.examinations.find((e) => e.code === 'GATE-BT');
    if (gateExam) gateExam.officialPortalUrl = 'https://gate2026.iitr.ac.in';

    try {
      const summary = await verificationEngine.auditAndQuarantineSiteContent({
        checkLinks: false,
        actorEmail: 'test-auditor',
      });
      assert.ok(summary.quarantinedOpportunities >= 2);
      assert.ok(summary.quarantinedNews >= 1);

      const expiredAfter = store.opportunities.find((o) => o.id === expiredId);
      const unverifiedAfter = store.opportunities.find((o) => o.id === unverifiedId);
      const validAfter = store.opportunities.find((o) => o.id === validId);
      const newsAfter = store.newsItems.find((n) => n.id === unverifiedNewsId);

      assert.equal(expiredAfter?.publicationStatus, 'draft');
      assert.equal(unverifiedAfter?.publicationStatus, 'draft');
      assert.equal(validAfter?.publicationStatus, 'published');
      assert.equal(newsAfter?.status, 'draft');
      assert.equal(newsAfter?.isPublished, false);
      if (gateExam) {
        assert.equal(gateExam.officialPortalUrl, 'https://gate2026.iitg.ac.in');
      }

      const publicOppsRes = await fetch(`${baseUrl}/api/public/opportunities`);
      assert.equal(publicOppsRes.status, 200);
      const publicOppsPayload = await publicOppsRes.json();
      const publicOpps = publicOppsPayload.opportunities;
      assert.ok(Array.isArray(publicOpps));
      assert.equal(publicOpps.some((o: any) => o.id === expiredId), false);
      assert.equal(publicOpps.some((o: any) => o.id === unverifiedId), false);
      assert.equal(publicOpps.some((o: any) => o.id === validId), true);

      const publicNewsRes = await fetch(`${baseUrl}/api/public/news`);
      assert.equal(publicNewsRes.status, 200);
      const publicNewsPayload = await publicNewsRes.json();
      const publicNews = publicNewsPayload.news;
      assert.ok(Array.isArray(publicNews));
      assert.equal(publicNews.some((n: any) => n.id === unverifiedNewsId), false);
    } finally {
      store.opportunities = store.opportunities.filter(
        (o) => ![expiredId, unverifiedId, validId].includes(o.id)
      );
      store.newsItems = store.newsItems.filter((n) => n.id !== unverifiedNewsId);
    }
  });

  it('keeps Virtual Assistant config enabled and exposes admin run-all-now catch-up trigger', async () => {
    const cfgRes = await fetch(`${baseUrl}/api/assistant/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.equal(cfg.enabled, true);
    assert.equal(cfg.voiceEnabled, true);

    const runRes = await fetch(`${baseUrl}/api/admin/ai/tasks/run-all-now`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tempAdminToken}`,
      },
    });
    assert.equal(runRes.status, 200);
    const runJson = await runRes.json();
    assert.equal(runJson.success, true);
    assert.ok(runJson.result?.dateIST);
    assert.ok(runJson.result?.auditResult);

    // Also verify Search Grounding propagates honest HTTP error status without faking answers when unconfigured
    const savedGemini = process.env.GEMINI_API_KEY;
    const savedApi = process.env.API_KEY;
    const savedGroq = process.env.GROQ_API_KEY;
    const savedOpenRouter = process.env.OPENROUTER_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    try {
      const groundingRes = await fetch(`${baseUrl}/api/gemini-search-grounding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Explain CRISPR-Cas9 mechanism' }),
      });
      assert.ok([429, 503].includes(groundingRes.status));
      const errJson = await groundingRes.json();
      assert.ok(typeof errJson.error === 'string' && errJson.error.length > 0);
      assert.equal(errJson.error.includes('Admin AI Control Center'), false);
    } finally {
      if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
      if (savedApi !== undefined) process.env.API_KEY = savedApi;
      if (savedGroq !== undefined) process.env.GROQ_API_KEY = savedGroq;
      if (savedOpenRouter !== undefined) process.env.OPENROUTER_API_KEY = savedOpenRouter;
    }
  });

  it('safely parses empty, fenced, prose-wrapped, and truncated AI JSON without Unexpected end of JSON input errors', async () => {
    const { parseAiJsonResponse } = await import('../server/ai/types.js');
    const { webResearchEngine } = await import('../server/ai/webResearchEngine.js');

    // Empty / whitespace outputs never throw SyntaxError
    assert.deepEqual(parseAiJsonResponse('', []).parsed, []);
    assert.equal(parseAiJsonResponse('   \n```json\n```  ', null).ok, false);

    // Prose-wrapped and fenced JSON object
    const fenced = 'Here are the results:\n```json\n{"items":[{"title":"JRF Biotech","institution":"RCB"}]}\n```\nEnd.';
    const resFenced = parseAiJsonResponse<{ items: any[] }>(fenced, { items: [] });
    assert.equal(resFenced.ok, true);
    assert.equal(resFenced.parsed.items[0].title, 'JRF Biotech');

    // Truncated array recovers complete objects cleanly
    const truncated = '[{"title":"DBT JRF","institution":"DBT"},{"title":"Partial';
    const resTruncated = parseAiJsonResponse<any[]>(truncated, []);
    assert.equal(resTruncated.ok, true);
    assert.equal(resTruncated.parsed.length, 1);
    assert.equal(resTruncated.parsed[0].title, 'DBT JRF');

    // WebResearchEngine returns [] cleanly when no official leads are found without calling JSON.parse("")
    const origSearch = webResearchEngine.searchOfficialSources.bind(webResearchEngine);
    (webResearchEngine as any).searchOfficialSources = async () => [];
    try {
      const records = await webResearchEngine.conductResearchCycle({ category: 'job' });
      assert.deepEqual(records, []);
    } finally {
      (webResearchEngine as any).searchOfficialSources = origSearch;
    }
  });
});
