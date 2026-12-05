import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDeadlineExpired,
  isOpportunityVerified,
  resolveOpportunityStatus,
  formatPlural,
  dedupeInternships,
  extractEligibilityTag,
  formatCompensationTag,
  getHowToApplySummary,
} from '../src/utils/opportunityStatus.ts';
import {
  getSubjectDisplayUnits,
  getActualSubjectCounts,
  getSubjectStudyMeta,
  getTopicStudyMeta,
} from '../src/utils/subjectCounts.ts';
import { INTERNSHIP_OPPORTUNITIES } from '../src/data/internshipsData.ts';
import { RESEARCH_PROPOSAL_SCHEMES } from '../src/data/researchCommunityData.ts';
import { CORE_SUBJECTS } from '../src/data/subjectsData.ts';
import { TOPICS_COMPREHENSIVE_KNOWLEDGE } from '../src/data/topicsKnowledgeBase.ts';

const REFERENCE_NOW = new Date('2026-12-04T12:00:00Z');

test('isDeadlineExpired accurately evaluates past dates and non-expiring statuses', () => {
  assert.equal(isDeadlineExpired('2026-11-30', REFERENCE_NOW), true);
  assert.equal(isDeadlineExpired('2026-11-25', REFERENCE_NOW), true);
  assert.equal(isDeadlineExpired('2026-12-04', REFERENCE_NOW), false);
  assert.equal(isDeadlineExpired('2027-01-15', REFERENCE_NOW), false);
  assert.equal(isDeadlineExpired('Rolling', REFERENCE_NOW), false);
  assert.equal(isDeadlineExpired('Tentative / Awaited', REFERENCE_NOW), false);
  assert.equal(isDeadlineExpired('Not Notified', REFERENCE_NOW), false);
});

test('resolveOpportunityStatus automatically marks past-deadline internships and grants as EXPIRED', () => {
  const srfp = INTERNSHIP_OPPORTUNITIES.find((item) => item.id === 'intern-iasc-srfp');
  const biocon = INTERNSHIP_OPPORTUNITIES.find((item) => item.id === 'intern-biocon-academy');
  assert.ok(srfp, 'SRFP 2027 internship should exist');
  assert.ok(biocon, 'Biocon Academy internship should exist');

  assert.equal(resolveOpportunityStatus(srfp, REFERENCE_NOW), 'EXPIRED');
  assert.equal(resolveOpportunityStatus(biocon, REFERENCE_NOW), 'EXPIRED');

  for (const grant of RESEARCH_PROPOSAL_SCHEMES) {
    assert.equal(
      resolveOpportunityStatus(
        {
          applicationDeadline: grant.submissionDeadline,
          applicationStatus: grant.isActive ? 'OPEN' : 'EXPIRED',
          isVerified: true,
        },
        REFERENCE_NOW
      ),
      'EXPIRED',
      `Grant ${grant.id} (${grant.submissionDeadline}) should be resolved as EXPIRED`
    );
  }
});

test('isOpportunityVerified distinguishes official verified listings from unverified ones', () => {
  assert.equal(isOpportunityVerified({ verificationStatus: 'VERIFIED_OFFICIAL' }), true);
  assert.equal(isOpportunityVerified({ verificationStatus: 'VERIFIED' }), true);
  assert.equal(isOpportunityVerified({ verificationStatus: 'UNVERIFIED', isVerified: true }), false);
  assert.equal(isOpportunityVerified({ verificationStatus: 'UNVERIFIED', isVerified: false }), false);
  assert.equal(isOpportunityVerified({ isVerified: false }), false);
  assert.equal(isOpportunityVerified({ isVerified: true }), true);
});

test('formatPlural produces grammatically accurate singular and plural strings', () => {
  assert.equal(formatPlural(0, 'Program', 'Programs'), '0 Programs');
  assert.equal(formatPlural(1, 'Program', 'Programs'), '1 Program');
  assert.equal(formatPlural(2, 'Program', 'Programs'), '2 Programs');
  assert.equal(formatPlural(1, 'Topic', 'Topics'), '1 Topic');
  assert.equal(formatPlural(12, 'Topic', 'Topics'), '12 Topics');
});

test('dedupeInternships collapses duplicate SRFP seed row and curated catalog entry into one SRFP 2027 record', () => {
  const srfpStatic = INTERNSHIP_OPPORTUNITIES.find((item) => item.id === 'intern-iasc-srfp');
  assert.ok(srfpStatic);

  const dbDuplicate = {
    id: 'opp-02',
    title: 'Science Academies Summer Research Fellowship Programme (SRFP)',
    slug: 'science-academies-summer-research-fellowship-programme-srfp',
    institution: 'IASc / INSA / NASI',
  };

  const deduped = dedupeInternships([dbDuplicate, srfpStatic]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].id, 'intern-iasc-srfp');
});

test('Cell Cycle Checkpoints topic contains accurate Cyclin/CDK/p53/Rb biology without enzyme boilerplate', () => {
  const topic = TOPICS_COMPREHENSIVE_KNOWLEDGE['cell-cycle-checkpoints'];
  assert.ok(topic, 'cell-cycle-checkpoints topic should exist in knowledge base');

  const serialized = JSON.stringify(topic);
  assert.match(serialized, /Cyclin/i);
  assert.match(serialized, /CDK/i);
  assert.match(serialized, /p53/i);
  assert.match(serialized, /Rb/);
  assert.equal(/Arrhenius|Keq/i.test(serialized), false, 'Must not contain mismatched enzyme/Arrhenius boilerplate');
});

test('Subject and topic study metadata return valid readTimeMin and CSIR-NET/GATE weightage across all 11 subjects', () => {
  assert.equal(CORE_SUBJECTS.length, 11);

  CORE_SUBJECTS.forEach((subject, idx) => {
    const label = String(subject.orderIndex || idx + 1).padStart(2, '0');
    assert.match(label, /^(0[1-9]|1[01])$/);

    const displayUnits = getSubjectDisplayUnits(subject, 'en');
    const expectedTopicsCount = displayUnits.reduce((sum, u) => sum + u.topics.length, 0);
    const counts = getActualSubjectCounts(subject);

    assert.equal(counts.unitsCount, displayUnits.length);
    assert.equal(counts.topicsCount, expectedTopicsCount);

    const subjMeta = getSubjectStudyMeta(subject);
    assert.ok(subjMeta.avgReadTimeMin > 0);
    assert.ok(subjMeta.totalReadTimeMin > 0);
    assert.ok(subjMeta.examWeightage === 'High' || subjMeta.examWeightage === 'Medium');

    displayUnits.forEach((unit) => {
      unit.topics.forEach((topic) => {
        const topicMeta = getTopicStudyMeta(topic.slug, subject.slug, topic.readTimeMin);
        assert.ok(topicMeta.readTimeMin > 0);
        assert.ok(topicMeta.examWeightage === 'High' || topicMeta.examWeightage === 'Medium');
      });
    });
  });
});

test('Opportunity structured helper tags and How-to-Apply summaries return non-empty actionable strings', () => {
  const elig = extractEligibilityTag('M.Sc. / B.Tech in Biotechnology', 'Qualified CSIR-NET or GATE');
  const comp = formatCompensationTag('₹37,000 + HRA (Revised DST-OM)');
  const applyEn = getHowToApplySummary(
    { resolvedStatus: 'OPEN', isVerifiedOfficial: true, deadline: '2027-01-15', kind: 'job' },
    'en'
  );
  const applyHi = getHowToApplySummary(
    { resolvedStatus: 'EXPIRED', isVerifiedOfficial: true, deadline: '2026-11-30', kind: 'internship' },
    'hinglish'
  );

  assert.ok(elig.includes('M.Sc.'));
  assert.ok(elig.includes('NET/GATE'));
  assert.equal(comp, '₹37,000 + HRA');
  assert.ok(applyEn.length > 20);
  assert.ok(applyHi.length > 20);
});
