import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Express } from 'express';

import {
  getIstSnapshot,
  getIsoWeekKeyForIstDate,
  isWithinPublicationWindowIst,
  hasPassedPublicationWindowIst,
  computeNextScheduledRunIst,
  weeklyScheduler,
} from '../server/ai/weeklyScheduler.js';

let server: http.Server;
let baseUrl = '';
let originalStoreSnapshot: string | null = null;
const storeFilePath = path.resolve(process.cwd(), 'server/data/store.json');

const tempViewerToken = crypto.randomBytes(24).toString('hex');
const tempEditorToken = crypto.randomBytes(24).toString('hex');
const tempSuperToken = crypto.randomBytes(24).toString('hex');

const tempViewerId = 'usr-we-viewer';
const tempEditorId = 'usr-we-editor';
const tempSuperId = 'usr-we-super';

describe('BioScience Weekly Edition End-to-End Integration & Scheduler Suite', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.WEEKLY_CRON_SECRET = 'test-weekly-cron-secret-9988';

    if (fs.existsSync(storeFilePath)) {
      originalStoreSnapshot = fs.readFileSync(storeFilePath, 'utf-8');
    }

    const { app } = (await import('../server.js')) as { app: Express };
    const { db } = await import('../server/db.js');

    const store = db.getData();
    const nowIso = new Date().toISOString();
    const futureIso = new Date(Date.now() + 3600_000).toISOString();

    store.adminUsers.push(
      {
        id: tempViewerId,
        email: 'we-viewer@biosciencehub.local',
        fullName: 'Weekly Viewer',
        role: 'viewer',
        passwordHash: 'test',
        isInitialSetupPending: false,
        failedLoginAttempts: 0,
        createdAt: nowIso,
      },
      {
        id: tempEditorId,
        email: 'we-editor@biosciencehub.local',
        fullName: 'Weekly Editor',
        role: 'editor',
        passwordHash: 'test',
        isInitialSetupPending: false,
        failedLoginAttempts: 0,
        createdAt: nowIso,
      },
      {
        id: tempSuperId,
        email: 'we-super@biosciencehub.local',
        fullName: 'Weekly Superadmin',
        role: 'superadmin',
        passwordHash: 'test',
        isInitialSetupPending: false,
        failedLoginAttempts: 0,
        createdAt: nowIso,
      }
    );

    store.adminSessions.push(
      {
        token: tempViewerToken,
        userId: tempViewerId,
        expiresAt: futureIso,
        createdAt: nowIso,
        ip: '127.0.0.1',
        userAgent: 'weekly-test',
      },
      {
        token: tempEditorToken,
        userId: tempEditorId,
        expiresAt: futureIso,
        createdAt: nowIso,
        ip: '127.0.0.1',
        userAgent: 'weekly-test',
      },
      {
        token: tempSuperToken,
        userId: tempSuperId,
        expiresAt: futureIso,
        createdAt: nowIso,
        ip: '127.0.0.1',
        userAgent: 'weekly-test',
      }
    );

    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => {
      server.once('listening', () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (originalStoreSnapshot !== null) {
      fs.writeFileSync(storeFilePath, originalStoreSnapshot, 'utf-8');
    } else if (fs.existsSync(storeFilePath)) {
      fs.unlinkSync(storeFilePath);
    }
    delete process.env.WEEKLY_CRON_SECRET;
  });

  it('calculates Asia/Kolkata Tuesday 06:00-07:00 IST window accurately regardless of UTC host clock', () => {
    // 2026-12-01 is a Tuesday. 00:45 UTC = 06:15 IST (Inside 06:00-07:00 IST window)
    const tuesday0615Ist = new Date('2026-12-01T00:45:00Z');
    const snapIn = getIstSnapshot(tuesday0615Ist);
    assert.equal(snapIn.weekday, 'Tuesday');
    assert.equal(snapIn.hhmm, '06:15');
    assert.equal(
      isWithinPublicationWindowIst(
        { scheduleDay: 'Tuesday', windowStartIst: '06:00', windowEndIst: '07:00' },
        tuesday0615Ist
      ),
      true
    );

    // 02:00 UTC = 07:30 IST (After 07:00 IST window closes)
    const tuesday0730Ist = new Date('2026-12-01T02:00:00Z');
    assert.equal(
      isWithinPublicationWindowIst(
        { scheduleDay: 'Tuesday', windowStartIst: '06:00', windowEndIst: '07:00' },
        tuesday0730Ist
      ),
      false
    );
    assert.equal(
      hasPassedPublicationWindowIst(
        { scheduleDay: 'Tuesday', windowEndIst: '07:00' },
        tuesday0730Ist
      ),
      true
    );

    // ISO week key & next run calculation
    const weekKey = getIsoWeekKeyForIstDate(tuesday0615Ist);
    assert.match(weekKey, /^2026-W\d{2}$/);

    const next = computeNextScheduledRunIst(
      { scheduleDay: 'Tuesday', windowStartIst: '06:00' },
      new Date('2026-11-30T10:00:00Z') // Monday
    );
    assert.ok(next.nextRunIstLabel.includes('Tuesday'));
    assert.ok(next.nextRunIstLabel.includes('06:00 IST'));
  });

  it('enforces strict RBAC and secret authentication on Weekly Edition admin & cron endpoints', async () => {
    // Unauthenticated admin request -> 401
    const unauthOverview = await fetch(`${baseUrl}/api/admin/weekly-edition/overview`);
    assert.equal(unauthOverview.status, 401);

    // Viewer cannot create drafts -> 403
    const viewerDraft = await fetch(`${baseUrl}/api/admin/weekly-edition/editions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tempViewerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Unauthorized Viewer Draft' }),
    });
    assert.equal(viewerDraft.status, 403);

    // Editor cannot modify superadmin automation settings -> 403
    const editorSettings = await fetch(`${baseUrl}/api/admin/weekly-edition/settings`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tempEditorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ autoGenerateEnabled: true }),
    });
    assert.equal(editorSettings.status, 403);

    // Cron webhook rejects wrong secret -> 401
    const badCron = await fetch(`${baseUrl}/api/weekly-edition/cron/trigger`, {
      method: 'POST',
      headers: { Authorization: 'Bearer invalid-secret' },
    });
    assert.equal(badCron.status, 401);

    // Cron webhook accepts valid secret
    const okCron = await fetch(`${baseUrl}/api/weekly-edition/cron/trigger`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WEEKLY_CRON_SECRET}` },
    });
    assert.equal(okCron.status, 200);
    const cronBody: any = await okCron.json();
    assert.equal(cronBody.executed, false);
  });

  it('supports manual draft creation, URL sanitization, multi-pass verification logging, publishing, archive filtering, and bookmarks without exposing drafts publicly', async () => {
    // 1. Create Manual Draft as Editor
    const createRes = await fetch(`${baseUrl}/api/admin/weekly-edition/editions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tempEditorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'CRISPR Base Editing Precision Advances',
        editionWeekKey: '2026-W47',
        editionWeekLabel: 'Week 47 · Nov 17 – Nov 23, 2026',
        researchCategory: 'Genomics & CRISPR',
      }),
    });
    assert.equal(createRes.status, 201);
    const created: any = await createRes.json();
    const editionId = created.edition.id;
    const issueNumber = created.edition.issueNumber;
    assert.equal(created.edition.sections.length, 7);

    // Draft must NOT be visible on public /edition/:issueNumber yet -> 404
    const draftPublic = await fetch(`${baseUrl}/api/weekly-edition/edition/${issueNumber}`);
    assert.equal(draftPublic.status, 404);

    // 2. Edit Edition & inject both a valid public URL and unsafe URLs (javascript:, 127.0.0.1) to test sanitization
    const editRes = await fetch(`${baseUrl}/api/admin/weekly-edition/editions/${editionId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tempEditorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topicTags: ['CRISPR', 'Base Editing'],
        sources: [
          {
            id: 'src-1',
            sectionKey: '01_big_discovery',
            title: 'Nature Biotechnology Base Editing Article',
            url: 'https://www.nature.com/articles/example-base-edit',
            publisherOrJournal: 'Nature Biotechnology',
            sourceType: 'peer_reviewed',
          },
          {
            id: 'src-bad-1',
            sectionKey: '01_big_discovery',
            title: 'Blocked SSRF URL',
            url: 'http://127.0.0.1:3000/internal',
          },
          {
            id: 'src-bad-2',
            sectionKey: '01_big_discovery',
            title: 'Blocked XSS URL',
            url: 'javascript:alert(1)',
          },
        ],
        sections: [
          {
            sectionKey: '01_big_discovery',
            title: 'Precision Prime and Base Editing Study',
            bodyMarkdown: 'Verified summary of precision editing study.',
            sourceIds: ['src-1'],
          },
          {
            sectionKey: '07_weekly_challenge',
            title: 'Design a PAM-Compatible Guide',
            metadata: {
              challengeType: 'Conceptual Question',
              difficulty: 'MSc',
              questionPrompt: 'Why does Cas9 require an NGG PAM adjacent to the protospacer?',
              answer: 'PAM recognition initiates local DNA unwinding prior to RNA-DNA heteroduplex formation.',
              explanation: 'Without PAM licensing, off-target genomic DNA avoids cleavage.',
              learningObjective: 'Distinguish self vs non-self targeting rules.',
            },
          },
        ],
      }),
    });
    assert.equal(editRes.status, 200);
    const edited: any = await editRes.json();
    assert.equal(edited.edition.sources.length, 1);
    assert.equal(edited.edition.sources[0].url, 'https://www.nature.com/articles/example-base-edit');

    // 3. Publish Edition
    const pubRes = await fetch(`${baseUrl}/api/admin/weekly-edition/editions/${editionId}/publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tempEditorToken}` },
    });
    assert.equal(pubRes.status, 200);

    // Public latest & archive endpoints now serve published edition
    const latestRes = await fetch(`${baseUrl}/api/weekly-edition/latest`);
    assert.equal(latestRes.status, 200);
    const latestJson: any = await latestRes.json();
    assert.equal(latestJson.edition.id, editionId);

    const archiveRes = await fetch(
      `${baseUrl}/api/weekly-edition/archive?category=${encodeURIComponent('Genomics & CRISPR')}&q=Precision`
    );
    assert.equal(archiveRes.status, 200);
    const archiveJson: any = await archiveRes.json();
    assert.ok(archiveJson.editions.some((e: any) => e.id === editionId));

    // 4. Student Bookmarks: unauthenticated -> 401; authenticated -> persists & deletes
    const unauthBm = await fetch(`${baseUrl}/api/weekly-edition/bookmarks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ editionId }),
    });
    assert.equal(unauthBm.status, 401);

    const addBm = await fetch(`${baseUrl}/api/weekly-edition/bookmarks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-scholar-id': 'scholar-test-01',
        'x-scholar-email': 'scholar@bioscience.edu',
      },
      body: JSON.stringify({ editionId }),
    });
    assert.equal(addBm.status, 201);

    const listBm = await fetch(`${baseUrl}/api/weekly-edition/bookmarks`, {
      headers: {
        'x-scholar-id': 'scholar-test-01',
        'x-scholar-email': 'scholar@bioscience.edu',
      },
    });
    const bmListJson: any = await listBm.json();
    assert.ok(bmListJson.bookmarks.some((b: any) => b.editionId === editionId));

    const delBm = await fetch(`${baseUrl}/api/weekly-edition/bookmarks/${editionId}`, {
      method: 'DELETE',
      headers: {
        'x-scholar-id': 'scholar-test-01',
        'x-scholar-email': 'scholar@bioscience.edu',
      },
    });
    assert.equal(delBm.status, 200);

    // 5. Published edition deletion guard: editor blocked (403), superadmin without flag blocked (400), superadmin with flag succeeds
    const editorDelete = await fetch(`${baseUrl}/api/admin/weekly-edition/editions/${editionId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${tempEditorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmDeletePublished: true }),
    });
    assert.equal(editorDelete.status, 403);

    const superNoConfirm = await fetch(`${baseUrl}/api/admin/weekly-edition/editions/${editionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tempSuperToken}` },
    });
    assert.equal(superNoConfirm.status, 400);

    const superConfirmed = await fetch(`${baseUrl}/api/admin/weekly-edition/editions/${editionId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${tempSuperToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmDeletePublished: true }),
    });
    assert.equal(superConfirmed.status, 200);
  });

  it('halts autonomous publication cleanly with a delayed notification if Tuesday 07:00 IST window has closed', async () => {
    const { db } = await import('../server/db.js');
    const store = db.getData();
    store.weeklyEditionSettings.autoGenerateEnabled = true;
    store.weeklyEditions = store.weeklyEditions.filter((e) => e.editionWeekKey !== '2026-W50');

    // 2026-12-08 Tuesday 02:15 UTC = 07:45 IST (after 07:00 window close)
    const pastWindowDate = new Date('2026-12-08T02:15:00Z');
    const result = await weeklyScheduler.evaluateAndRunScheduledCycle(
      'scheduled_tuesday_ist',
      false,
      pastWindowDate
    );

    assert.equal(result.executed, false);
    assert.ok(result.reason.includes('closed'));
    const delayedNotice = store.weeklyEditionNotifications.find(
      (n) => n.editionWeekKey === getIsoWeekKeyForIstDate(pastWindowDate) && n.type === 'delayed'
    );
    assert.ok(delayedNotice, 'Expected delayed verification notice to be recorded');
  });
});
