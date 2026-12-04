import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDeadlineExpired,
  isOpportunityVerified,
  resolveOpportunityStatus,
  formatPlural,
} from '../src/utils/opportunityStatus.ts';
import {
  getSubjectDisplayUnits,
  getActualSubjectCounts,
} from '../src/utils/subjectCounts.ts';
import { INTERNSHIP_OPPORTUNITIES } from '../src/data/internshipsData.ts';
import { RESEARCH_PROPOSAL_SCHEMES } from '../src/data/researchCommunityData.ts';
import { CORE_SUBJECTS } from '../src/data/subjectsData.ts';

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

test('Subject cards render clean two-digit numbering (01-11) and synced unit/topic counts', () => {
  assert.equal(CORE_SUBJECTS.length, 11);

  CORE_SUBJECTS.forEach((subject, idx) => {
    const label = String(subject.orderIndex || idx + 1).padStart(2, '0');
    assert.match(label, /^(0[1-9]|1[01])$/);

    const displayUnits = getSubjectDisplayUnits(subject, 'en');
    const expectedTopicsCount = displayUnits.reduce((sum, u) => sum + u.topics.length, 0);
    const counts = getActualSubjectCounts(subject);

    assert.equal(counts.unitsCount, displayUnits.length);
    assert.equal(counts.topicsCount, expectedTopicsCount);
  });
});
