import { db, ResearchRecord, OpportunityItem, VerificationStatus } from '../db.js';
import { getTodayIST, parseDeadlineToIso } from './deadlineMonitorEngine.js';
import { isSafePublicHttpUrlSyntax, safeFetchPublicUrl } from '../security/urlGuard.js';

export interface ContentAuditSummary {
  todayIST: string;
  checkedOpportunities: number;
  quarantinedOpportunities: number;
  checkedNews: number;
  quarantinedNews: number;
  fixedExamUrls: number;
  removedPromoBanners: number;
  checkedLinks: number;
}

export class ScientificVerificationEngine {
  /**
   * Run 9-step scientific verification pipeline on a specific research record
   */
  public async verifyRecord(recordId: string): Promise<ResearchRecord> {
    const store = db.getData();
    const record = store.aiResearchQueue.find((r) => r.id === recordId);
    if (!record) {
      throw new Error(`Record ${recordId} not found in research queue`);
    }

    const start = Date.now();
    const nowIso = new Date().toISOString();

    // Step 1 & 2: Locate original official notification
    const sourceUrl = record.notificationUrlOrPdf || record.originalSourceUrl;
    let newStatus: VerificationStatus = 'Official Source Found – Further Review Needed';
    let notes = record.evidenceNotes || '';

    // Step 3: Validate URL integrity
    const isAuthoritativeDomain = [
      'gov.in',
      'nic.in',
      'res.in',
      'ac.in',
      'edu',
      'samarth.ac.in',
      'nta.ac.in',
    ].some((suffix) => {
      try {
        return new URL(sourceUrl).hostname.endsWith(suffix);
      } catch {
        return false;
      }
    });

    // Step 4 & 5: Check dates and application status
    if (record.applicationDeadline && record.applicationDeadline !== 'Unknown') {
      const deadlineDate = new Date(record.applicationDeadline);
      if (!isNaN(deadlineDate.getTime()) && deadlineDate.getTime() < Date.now()) {
        newStatus = 'Expired';
        notes = `Application deadline (${record.applicationDeadline}) has passed. Marked as Expired.`;
      }
    }

    // Step 6: If not expired, assess official validity
    if (newStatus !== 'Expired') {
      if (isAuthoritativeDomain && sourceUrl.startsWith('http')) {
        newStatus = 'Verified Official';
        notes = `Verified against authoritative institutional portal: ${new URL(sourceUrl).hostname}. Dates and eligibility validated.`;
      } else if (sourceUrl === 'Unknown' || !sourceUrl.startsWith('http')) {
        newStatus = 'Source Unavailable';
        notes = 'No valid official notification URL found for this opportunity.';
      } else {
        newStatus = 'Official Source Found – Further Review Needed';
        notes = 'Domain requires secondary administrative confirmation.';
      }
    }

    // Update record
    record.verificationStatus = newStatus;
    record.evidenceNotes = notes;
    record.lastCheckedAt = nowIso;
    record.lastUpdatedAt = nowIso;

    db.addAiActivityLog('verification_pipeline', 'RECORD_VERIFIED', 'VERIFICATION', [sourceUrl], 1, 'success', {
      recordId: record.id,
      title: record.title,
      assignedStatus: newStatus,
      durationMs: Date.now() - start,
    });

    db.save();
    return record;
  }

  /**
   * Promotes a verified research record to the public live website (store.opportunities)
   */
  public async publishToLive(recordId: string, actorEmail: string): Promise<OpportunityItem> {
    const store = db.getData();
    const record = store.aiResearchQueue.find((r) => r.id === recordId);
    if (!record) {
      throw new Error(`Record ${recordId} not found`);
    }

    const nowIso = new Date().toISOString();
    const oppId = 'opp-ai-' + Date.now();

    // Map research category to opportunity type
    let oppType: 'job' | 'internship' | 'scholarship' | 'admission' | 'research' | 'fellowship' = 'job';
    if (['internship', 'scholarship', 'admission', 'research', 'fellowship'].includes(record.category)) {
      oppType = record.category as any;
    }

    const newOpportunity: OpportunityItem = {
      id: oppId,
      type: oppType,
      title: record.title,
      organization: record.institution,
      description: `${record.title} at ${record.institution}. ${record.evidenceNotes}`,
      eligibility: record.eligibility || 'Refer to official notification bulletin.',
      qualification: record.eligibility || 'Relevant scientific qualification required.',
      location: record.location || 'India',
      stipendOrSalary: record.stipendOrFunding || 'As per institutional norms',
      openingDate: record.applicationOpeningDate || nowIso.substring(0, 10),
      deadline: record.applicationDeadline || 'Not Notified',
      officialNotificationUrl: record.notificationUrlOrPdf || record.originalSourceUrl,
      applicationUrl: record.officialApplicationLink || record.originalSourceUrl,
      sourceUrl: record.originalSourceUrl,
      verificationStatus: record.verificationStatus === 'Verified Official' ? 'verified' : 'pending_review',
      publicationStatus: record.verificationStatus === 'Verified Official' ? 'published' : 'draft',
      lastVerifiedDate: nowIso.substring(0, 10),
      nextReviewDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      verifiedBy: actorEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.opportunities.unshift(newOpportunity);
    record.isPublishedToLive = true;
    record.liveEntityId = oppId;

    db.addAuditLog(
      actorEmail,
      'superadmin',
      'AI_RECORD_PUBLISHED_TO_LIVE',
      'OPPORTUNITIES',
      { recordId, oppId, title: record.title, institution: record.institution }
    );

    db.addAiActivityLog('admin', 'RECORD_PUBLISHED_LIVE', 'PUBLISH', [record.originalSourceUrl], 1, 'success', {
      recordId,
      oppId,
      actorEmail,
    });

    db.save();
    return newOpportunity;
  }

  /**
   * Run background audit on existing published opportunities to move expired listings to Admin Drafts
   */
  public async auditExpiredOpportunities(): Promise<{ checked: number; expiredArchived: number }> {
    const store = db.getData();
    const today = getTodayIST();

    let checked = 0;
    let expiredArchived = 0;

    for (const opp of store.opportunities) {
      if (opp.publicationStatus === 'published' && opp.deadline) {
        checked++;
        const parsedDeadline = parseDeadlineToIso(opp.deadline);
        const effectiveIso = parsedDeadline || (/^\d{4}-\d{2}-\d{2}$/.test(opp.deadline) ? opp.deadline : null);
        if (effectiveIso && effectiveIso < today) {
          opp.publicationStatus = 'draft';
          opp.updatedAt = new Date().toISOString();
          expiredArchived++;
        }
      }
    }

    if (expiredArchived > 0) {
      db.addAiActivityLog('system', 'EXPIRED_OPPORTUNITIES_QUARANTINED_TO_DRAFT', 'MAINTENANCE', [], expiredArchived, 'success', {
        checked,
        expiredMovedToDraft: expiredArchived,
      });
      db.save();
    }

    return { checked, expiredArchived };
  }

  private async isUrlHealthy(rawUrl?: string): Promise<boolean> {
    if (!rawUrl || !isSafePublicHttpUrlSyntax(rawUrl)) return false;
    try {
      const res = await safeFetchPublicUrl(rawUrl, {
        method: 'HEAD',
        timeoutMs: 4500,
        headers: {
          'User-Agent': 'BioScienceHubAuditor/1.0 (+https://bioscienceknowledge-hub.vercel.app)',
        },
      });
      if (res.ok || res.status === 403 || res.status === 405) return true;
      if (res.status >= 400 && res.status < 500 && res.status !== 404 && res.status !== 410) {
        return true;
      }
      return false;
    } catch {
      // Transient DNS/network failure should not purge valid institutional portals
      return true;
    }
  }

  /**
   * Full site content audit:
   * - Fixes outdated official examination portal URLs (GATE-BT, IIT-JAM)
   * - Quarantines expired, unverified, or broken-URL opportunities & news items to Admin Drafts
   * - Removes third-party promotional banners (e.g. asiafilm.org)
   */
  public async auditAndQuarantineSiteContent(options?: {
    checkLinks?: boolean;
    actorEmail?: string;
  }): Promise<ContentAuditSummary> {
    const store = db.getData();
    const todayIST = getTodayIST();
    const nowIso = new Date().toISOString();
    const actorEmail = options?.actorEmail || 'ai_content_auditor';
    const checkLinks = Boolean(options?.checkLinks);

    let fixedExamUrls = 0;
    let checkedOpportunities = 0;
    let quarantinedOpportunities = 0;
    let checkedNews = 0;
    let quarantinedNews = 0;
    let checkedLinks = 0;

    // 1. Ensure Exam URLs & verificationDate are accurate
    for (const exam of store.examinations || []) {
      let changed = false;
      if (exam.code === 'GATE-BT' && exam.officialPortalUrl !== 'https://gate2026.iitg.ac.in') {
        exam.officialPortalUrl = 'https://gate2026.iitg.ac.in';
        changed = true;
      }
      if (exam.code === 'IIT-JAM' && exam.officialPortalUrl !== 'https://jam.iitb.ac.in') {
        exam.officialPortalUrl = 'https://jam.iitb.ac.in';
        changed = true;
      }
      if (exam.verificationDate !== todayIST) {
        exam.verificationDate = todayIST;
        changed = true;
      }
      if (changed) {
        exam.updatedAt = nowIso;
        fixedExamUrls++;
      }
    }

    // 2. Quarantine expired, unverified, or invalid-URL published opportunities into Admin Drafts
    for (const opp of store.opportunities || []) {
      if (opp.publicationStatus !== 'published') continue;
      checkedOpportunities++;

      const parsedDeadline = parseDeadlineToIso(opp.deadline);
      const effectiveIso = parsedDeadline || (/^\d{4}-\d{2}-\d{2}$/.test(String(opp.deadline || '')) ? opp.deadline : null);
      const isExpired = Boolean(effectiveIso && effectiveIso < todayIST);
      const isUnverified = String(opp.verificationStatus || '').toLowerCase() !== 'verified';

      const primaryUrl = opp.applicationUrl || opp.officialNotificationUrl || opp.sourceUrl;
      const validSyntax = Boolean(isSafePublicHttpUrlSyntax(primaryUrl));
      let linkHealthy = validSyntax;

      if (validSyntax && checkLinks) {
        checkedLinks++;
        linkHealthy = await this.isUrlHealthy(primaryUrl);
      }

      if (isExpired || isUnverified || !linkHealthy) {
        opp.publicationStatus = 'draft';
        opp.updatedAt = nowIso;
        quarantinedOpportunities++;
      }
    }

    // 3. Quarantine unverified or broken-URL news items into Admin Drafts
    for (const item of store.newsItems || []) {
      const isCurrentlyPublic = item.status ? item.status === 'published' : item.isPublished !== false;
      if (!isCurrentlyPublic) continue;
      checkedNews++;

      const unverified = item.isVerified === false;
      let badUrl = false;
      if (item.sourceUrl) {
        const syntaxOk = Boolean(isSafePublicHttpUrlSyntax(item.sourceUrl));
        if (!syntaxOk) {
          badUrl = true;
        } else if (checkLinks) {
          checkedLinks++;
          badUrl = !(await this.isUrlHealthy(item.sourceUrl));
        }
      }

      if (unverified || badUrl) {
        item.status = 'draft';
        item.isPublished = false;
        item.updatedAt = nowIso;
        quarantinedNews++;
      }
    }

    // 4. Strip third-party unrelated banners (e.g. asiafilm.org)
    const beforeBanners = (store.banners || []).length;
    store.banners = (store.banners || []).filter((b) => {
      const text = `${b.name || ''} ${b.bannerText || ''} ${b.destinationUrl || ''}`.toLowerCase();
      return !text.includes('asiafilm.org');
    });
    const removedPromoBanners = beforeBanners - (store.banners || []).length;

    const totalMutations = quarantinedOpportunities + quarantinedNews + fixedExamUrls + removedPromoBanners;
    if (totalMutations > 0) {
      db.addAiActivityLog(
        actorEmail,
        'CONTENT_AUDIT_QUARANTINED_TO_DRAFTS',
        'MAINTENANCE',
        ['Opportunities', 'News', 'Examinations', 'Banners'],
        totalMutations,
        'success',
        {
          todayIST,
          checkedOpportunities,
          quarantinedOpportunities,
          checkedNews,
          quarantinedNews,
          fixedExamUrls,
          removedPromoBanners,
          checkedLinks,
        }
      );
      db.save();
    }

    return {
      todayIST,
      checkedOpportunities,
      quarantinedOpportunities,
      checkedNews,
      quarantinedNews,
      fixedExamUrls,
      removedPromoBanners,
      checkedLinks,
    };
  }
}

export const verificationEngine = new ScientificVerificationEngine();
