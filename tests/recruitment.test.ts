import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyCleaningPipeline,
  buildRecruitmentSummaryForAI,
  computeFilteredAnalytics,
  filterApplicants,
  isValidEmail,
  normalizeStatusValue,
  parseDateSafe,
  parseNumberSafe,
  parseRecruitmentCsv,
} from '../src/utils/recruitmentAnalytics.ts';
import { DEFAULT_CLEANING_OPTIONS, DEFAULT_FILTERS } from '../src/types/recruitment.ts';

const SAMPLE_CSV = fs.readFileSync(
  path.resolve(process.cwd(), 'data', 'sample_recruitment_data.csv'),
  'utf-8'
);

test('1. Sample recruitment CSV parses cleanly and detects duplicates, missing cells, and invalid types', () => {
  const res = parseRecruitmentCsv(SAMPLE_CSV, 'sample_recruitment_data.csv', true);
  assert.equal(res.error, undefined);
  const { rawRecords, quality } = res.dataset!;

  assert.equal(quality.totalRows, 144);
  assert.equal(quality.duplicateRowCount, 4);
  assert.equal(quality.cleanedRows, 140);
  assert.deepEqual(quality.duplicateIds.sort(), ['CND-1005', 'CND-1022', 'CND-1047', 'CND-1082']);
  assert.ok(quality.totalMissingCells >= 6, 'Expected blank, NA, and null tokens to be detected');
  assert.ok(quality.totalInvalidCells >= 5, 'Expected invalid email, negative exp, out-of-range score, and bad dates');
  assert.equal(rawRecords.length, 144, 'Raw records must be preserved without silent deletion');
});

test('2. Cleaned status counts reconcile exactly to total cleaned applicants', () => {
  const { rawRecords, quality } = parseRecruitmentCsv(SAMPLE_CSV, 'sample.csv', true).dataset!;
  const cleaned = applyCleaningPipeline(rawRecords, DEFAULT_CLEANING_OPTIONS);
  const a = computeFilteredAnalytics(cleaned, quality.presentColumns);

  assert.equal(a.kpis.totalApplicants, 140);
  const statusSum =
    a.kpis.selectedCandidates +
    a.kpis.shortlistedCandidates +
    a.kpis.pendingApplications +
    a.kpis.rejectedCandidates +
    a.kpis.otherCandidates;
  assert.equal(statusSum, a.kpis.totalApplicants);

  const expectedRate = Math.round((a.kpis.selectedCandidates / a.kpis.totalApplicants) * 1000) / 10;
  assert.equal(a.kpis.overallSelectionRate, expectedRate);

  const roleSum = a.roleMetrics.reduce((acc, r) => acc + r.total, 0);
  assert.equal(roleSum, a.kpis.totalApplicants);

  const expSum = a.experienceDistribution.reduce((acc, e) => acc + e.total, 0);
  assert.equal(expSum, a.kpis.totalApplicants);
});

test('3. Global filters dynamically recalculate KPIs and charts', () => {
  const { rawRecords, quality } = parseRecruitmentCsv(SAMPLE_CSV, 'sample.csv', true).dataset!;
  const cleaned = applyCleaningPipeline(rawRecords, DEFAULT_CLEANING_OPTIONS);

  const daOnly = filterApplicants(cleaned, { ...DEFAULT_FILTERS, jobRole: 'Data Analyst' });
  const daAnalytics = computeFilteredAnalytics(daOnly, quality.presentColumns);
  assert.ok(daAnalytics.kpis.totalApplicants > 0 && daAnalytics.kpis.totalApplicants < 140);
  assert.equal(daAnalytics.roleMetrics.length, 1);
  assert.equal(daAnalytics.roleMetrics[0].role, 'Data Analyst');

  const dateFiltered = filterApplicants(cleaned, {
    ...DEFAULT_FILTERS,
    dateFrom: '2026-08-01',
    dateTo: '2026-08-31',
  });
  const augAnalytics = computeFilteredAnalytics(dateFiltered, quality.presentColumns);
  assert.equal(augAnalytics.monthlyTrends.length, 1);
  assert.equal(augAnalytics.monthlyTrends[0].monthKey, '2026-08');
});

test('4. Cleaning pipeline toggles accurately keep or remove duplicates', () => {
  const { rawRecords } = parseRecruitmentCsv(SAMPLE_CSV, 'sample.csv', true).dataset!;
  const withDupes = applyCleaningPipeline(rawRecords, {
    ...DEFAULT_CLEANING_OPTIONS,
    removeDuplicates: false,
  });
  const noDupes = applyCleaningPipeline(rawRecords, {
    ...DEFAULT_CLEANING_OPTIONS,
    removeDuplicates: true,
  });
  assert.equal(withDupes.length, 144);
  assert.equal(noDupes.length, 140);
});

test('5. Alias headers and custom uploaded CSV files are supported', () => {
  const csv = [
    'ID,Full Name,Email Address,Role,YOE,Applied Date,Score,Stage',
    'A-1,  jane doe  ,JANE@COMPANY.COM,Product Analyst,3 yrs,2026-04-01,88,Hired',
    'A-2,John Smith,john@company.com,Product Analyst,5,2026-04-03,64,In Review',
    'A-3,Sam Lee,sam@company.com,Engineer,1,2026-04-05,45,Declined',
  ].join('\n');

  const res = parseRecruitmentCsv(csv, 'custom.csv', false);
  assert.equal(res.error, undefined);
  const cleaned = applyCleaningPipeline(res.dataset!.rawRecords, DEFAULT_CLEANING_OPTIONS);
  const a = computeFilteredAnalytics(cleaned, res.dataset!.quality.presentColumns);

  assert.equal(a.kpis.totalApplicants, 3);
  assert.equal(a.kpis.selectedCandidates, 1);
  assert.equal(a.kpis.shortlistedCandidates, 1);
  assert.equal(a.kpis.rejectedCandidates, 1);
  assert.equal(a.kpis.overallSelectionRate, 33.3);
  assert.equal(cleaned[0].candidateName, 'Jane Doe');
  assert.equal(cleaned[0].email, 'jane@company.com');
  assert.equal(cleaned[0].experienceYears, 3);
});

test('6. Validators catch bad dates, invalid scores, negative experience, and malformed emails', () => {
  assert.equal(parseDateSafe('2026-02-30'), null);
  assert.equal(parseDateSafe('bad-date'), null);
  assert.equal(parseDateSafe('2026-07-04'), '2026-07-04');
  assert.equal(parseNumberSafe('not-a-score'), null);
  assert.equal(parseNumberSafe('85%'), 85);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('hr@example.com'), true);
  assert.deepEqual(normalizeStatusValue('In Review'), { status: 'Shortlisted', normalized: true });
  assert.deepEqual(normalizeStatusValue('SELECTED'), { status: 'Selected', normalized: true });
});

test('7. Missing columns report unavailable analyses and empty/header-only CSVs return errors', () => {
  assert.ok(parseRecruitmentCsv('', 'empty.csv').error);
  assert.ok(parseRecruitmentCsv('Candidate_ID,Candidate_Name\n', 'headers.csv').error);

  const partial = parseRecruitmentCsv('Candidate_ID,Candidate_Name\n1,Alex', 'partial.csv').dataset!;
  assert.ok(partial.quality.unavailableAnalyses.length >= 4);
  const a = computeFilteredAnalytics(partial.rawRecords, partial.quality.presentColumns);
  assert.equal(a.kpis.overallSelectionRate, null);
  assert.equal(a.kpis.avgScreeningScore, null);
});

test('8. AI summary payload includes denominators, active filters, and data-quality metrics', () => {
  const { rawRecords, quality } = parseRecruitmentCsv(SAMPLE_CSV, 'sample.csv', true).dataset!;
  const cleaned = applyCleaningPipeline(rawRecords, DEFAULT_CLEANING_OPTIONS);
  const filters = { ...DEFAULT_FILTERS, jobRole: 'Senior Frontend Engineer' };
  const filtered = filterApplicants(cleaned, filters);
  const a = computeFilteredAnalytics(filtered, quality.presentColumns);
  const payload = buildRecruitmentSummaryForAI(a, quality, filters);

  assert.equal(payload.kpis.totalApplicants, filtered.length);
  assert.ok(payload.kpiDefinitions.length === 6);
  assert.equal(payload.dataset.duplicatesDetected, 4);
  assert.deepEqual(payload.dataset.activeFilters, { jobRole: 'Senior Frontend Engineer' });
});

test('9. Advanced filters (department, source, score range, qualityFlag, search) and new analytics reconcile', () => {
  const { rawRecords, quality } = parseRecruitmentCsv(SAMPLE_CSV, 'sample.csv', true).dataset!;
  const cleaned = applyCleaningPipeline(rawRecords, DEFAULT_CLEANING_OPTIONS);

  const highScore = filterApplicants(cleaned, { ...DEFAULT_FILTERS, scoreMin: 80, scoreMax: 100 });
  assert.ok(highScore.every((r) => r.screeningScore !== null && r.screeningScore >= 80));

  const referral = filterApplicants(cleaned, { ...DEFAULT_FILTERS, source: 'Referral' });
  assert.ok(referral.length > 0 && referral.every((r) => r.source === 'Referral'));

  const eng = filterApplicants(cleaned, { ...DEFAULT_FILTERS, department: 'Engineering' });
  assert.ok(eng.length > 0 && eng.every((r) => r.department === 'Engineering'));

  const cleanOnly = filterApplicants(cleaned, { ...DEFAULT_FILTERS, qualityFlag: 'CLEAN' });
  const flaggedOnly = filterApplicants(cleaned, { ...DEFAULT_FILTERS, qualityFlag: 'FLAGGED' });
  assert.equal(cleanOnly.length + flaggedOnly.length, cleaned.length);

  const fullAnalytics = computeFilteredAnalytics(cleaned, quality.presentColumns);
  assert.equal(fullAnalytics.funnelStages.length, 4);
  assert.equal(
    fullAnalytics.departmentMetrics.reduce((s, d) => s + d.total, 0),
    cleaned.length
  );
  assert.equal(
    fullAnalytics.sourceMetrics.reduce((s, x) => s + x.total, 0),
    cleaned.length
  );
  assert.ok(fullAnalytics.scatterPoints.length > 100);
});
