import Papa from 'papaparse';
import {
  ApplicantRecord,
  CANONICAL_COLUMNS,
  CanonicalColumn,
  CleaningOptions,
  ColumnMatch,
  DEFAULT_CLEANING_OPTIONS,
  DataQualityReport,
  DepartmentMetric,
  ExperienceBand,
  ExperienceMetric,
  FilterState,
  FilteredAnalytics,
  FunnelStage,
  KpiDefinition,
  KpiMetrics,
  MIN_ROLE_SAMPLE_FOR_COMPARISON,
  MonthlyTrend,
  RecruitmentStatus,
  RoleMetric,
  ScatterPoint,
  ScoreBandMetric,
  SourceMetric,
  StatusMetric,
  StatusScoreMetric,
  TypeIssue,
} from '../types/recruitment';

const COLUMN_ALIASES: Record<CanonicalColumn, string[]> = {
  Candidate_ID: ['candidate_id', 'candidateid', 'id', 'applicant_id', 'app_id'],
  Candidate_Name: ['candidate_name', 'name', 'full_name', 'applicant_name'],
  Email: ['email', 'email_address', 'contact_email', 'mail'],
  Job_Role: ['job_role', 'role', 'position', 'job_title', 'title', 'opening'],
  Experience: ['experience', 'years_experience', 'experience_years', 'exp', 'exp_years', 'yoe'],
  Application_Date: ['application_date', 'applied_date', 'date_applied', 'date', 'created_at', 'submitted_date'],
  Screening_Score: ['screening_score', 'score', 'assessment_score', 'test_score', 'match_score', 'rating'],
  Recruitment_Status: ['recruitment_status', 'status', 'hiring_status', 'stage', 'application_status', 'outcome'],
  Department: ['department', 'dept', 'team', 'function'],
  Source: ['source', 'channel', 'application_source', 'referral_source'],
};

const MISSING_TOKENS = new Set(['', 'null', 'na', 'n/a', 'none', '-', '--', 'undefined']);

const STATUS_COLORS: Record<RecruitmentStatus, string> = {
  Selected: '#047857',
  Shortlisted: '#1D4ED8',
  Pending: '#D97706',
  Rejected: '#DC2626',
  Other: '#64748B',
};

const EXPERIENCE_BAND_ORDER: ExperienceBand[] = [
  'Entry (0–1 yr)',
  'Junior (2–3 yrs)',
  'Mid (4–6 yrs)',
  'Senior (7–9 yrs)',
  'Lead (10+ yrs)',
  'Unspecified',
];

function cleanHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s\-()]+/g, '_').replace(/^_+|_+$/g, '');
}

function matchHeaderToCanonical(header: string): CanonicalColumn | null {
  const cleaned = cleanHeaderKey(header);
  for (const canonical of CANONICAL_COLUMNS) {
    if (cleaned === canonical.toLowerCase() || COLUMN_ALIASES[canonical].includes(cleaned)) {
      return canonical;
    }
  }
  return null;
}

export function isMissingToken(value: string | null | undefined): boolean {
  if (value === null || value === undefined) return true;
  return MISSING_TOKENS.has(String(value).trim().toLowerCase());
}

export function parseDateSafe(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || isMissingToken(trimmed)) return null;

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      ) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
    return null;
  }

  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const month = a > 12 ? b : a;
    const day = a > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      ) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
    return null;
  }

  return null;
}

export function parseNumberSafe(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || isMissingToken(trimmed)) return null;
  const cleaned = trimmed.replace(/[,\s%]/g, '').replace(/\s*(yrs?|years?)$/i, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || isMissingToken(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function normalizeStatusValue(raw: string): { status: RecruitmentStatus; normalized: boolean } {
  const trimmed = raw.trim();
  if (!trimmed || isMissingToken(trimmed)) return { status: 'Other', normalized: false };
  const lower = trimmed.toLowerCase();

  if (lower === 'selected' || lower === 'hired' || lower === 'offer accepted' || lower === 'offer') {
    return { status: 'Selected', normalized: trimmed !== 'Selected' };
  }
  if (
    lower === 'shortlisted' ||
    lower === 'shortlist' ||
    lower === 'interview' ||
    lower === 'interviewing' ||
    lower === 'in review' ||
    lower === 'under review'
  ) {
    return { status: 'Shortlisted', normalized: trimmed !== 'Shortlisted' };
  }
  if (lower === 'pending' || lower === 'applied' || lower === 'new' || lower === 'screening' || lower === 'on hold') {
    return { status: 'Pending', normalized: trimmed !== 'Pending' };
  }
  if (lower === 'rejected' || lower === 'declined' || lower === 'withdrawn' || lower === 'not selected') {
    return { status: 'Rejected', normalized: trimmed !== 'Rejected' };
  }

  return { status: 'Other', normalized: false };
}

export function getExperienceBand(years: number | null): ExperienceBand {
  if (years === null || !Number.isFinite(years) || years < 0) return 'Unspecified';
  if (years < 2) return 'Entry (0–1 yr)';
  if (years < 4) return 'Junior (2–3 yrs)';
  if (years < 7) return 'Mid (4–6 yrs)';
  if (years < 10) return 'Senior (7–9 yrs)';
  return 'Lead (10+ yrs)';
}

function round(value: number | null, decimals = 1): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function buildUnavailableAnalyses(presentSet: Set<CanonicalColumn>) {
  const unavailable: Array<{ name: string; reason: string; missingColumns: string[] }> = [];
  if (!presentSet.has('Recruitment_Status')) {
    unavailable.push({
      name: 'Status Distribution & Selection Rate',
      reason: 'Recruitment_Status is required to classify selected, shortlisted, pending, and rejected candidates.',
      missingColumns: ['Recruitment_Status'],
    });
  }
  if (!presentSet.has('Job_Role')) {
    unavailable.push({
      name: 'Applications & Selection Rate by Job Role',
      reason: 'Job_Role is required to compare hiring demand and conversion across openings.',
      missingColumns: ['Job_Role'],
    });
  }
  if (!presentSet.has('Application_Date')) {
    unavailable.push({
      name: 'Monthly Application Trends',
      reason: 'Application_Date is required to chart volume and outcomes over time.',
      missingColumns: ['Application_Date'],
    });
  }
  if (!presentSet.has('Experience')) {
    unavailable.push({
      name: 'Candidate Experience Distribution',
      reason: 'Experience (years) is required to band candidates by seniority level.',
      missingColumns: ['Experience'],
    });
  }
  if (!presentSet.has('Screening_Score')) {
    unavailable.push({
      name: 'Screening Score Analysis',
      reason: 'Screening_Score (0–100) is required to evaluate assessment bands and selection correlation.',
      missingColumns: ['Screening_Score'],
    });
  }
  return unavailable;
}

export interface ParsedRecruitmentDataset {
  rawRecords: ApplicantRecord[];
  quality: DataQualityReport;
}

export function parseRecruitmentCsv(
  csvText: string,
  filename: string,
  isSample = false
): { dataset?: ParsedRecruitmentDataset; error?: string } {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return { error: 'The uploaded CSV file is empty. Please choose a file containing headers and applicant rows.' };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return { error: `Unable to parse CSV file: ${parsed.errors[0].message}` };
  }

  const rawHeaders = (parsed.meta.fields ?? []).filter((h) => h.trim().length > 0);
  if (rawHeaders.length === 0) {
    return { error: 'No column headers were found in the uploaded CSV file.' };
  }

  const rows = parsed.data.filter((row) => rawHeaders.some((h) => String(row[h] ?? '').trim().length > 0));
  if (rows.length === 0) {
    return { error: 'The CSV has headers, but no applicant data rows were detected.' };
  }

  const canonicalToHeader = new Map<CanonicalColumn, string>();
  const extraColumns: string[] = [];

  for (const header of rawHeaders) {
    const matched = matchHeaderToCanonical(header);
    if (matched && !canonicalToHeader.has(matched)) {
      canonicalToHeader.set(matched, header);
    } else if (!matched) {
      extraColumns.push(header);
    }
  }

  const presentColumns = CANONICAL_COLUMNS.filter((c) => canonicalToHeader.has(c));
  const missingColumns = CANONICAL_COLUMNS.filter((c) => !canonicalToHeader.has(c));
  const presentSet = new Set<CanonicalColumn>(presentColumns);

  const columnMatches: ColumnMatch[] = CANONICAL_COLUMNS.map((canonical) => ({
    canonical,
    matchedHeader: canonicalToHeader.get(canonical) ?? null,
    present: canonicalToHeader.has(canonical),
  }));

  const missingCountByHeader = new Map<string, number>(rawHeaders.map((h) => [h, 0]));
  const invalidMap = new Map<string, { expectedType: string; count: number; samples: string[] }>();

  const recordInvalid = (col: string, expectedType: string, val: string) => {
    const cur = invalidMap.get(col) ?? { expectedType, count: 0, samples: [] };
    cur.count += 1;
    if (cur.samples.length < 3 && !cur.samples.includes(val)) cur.samples.push(val);
    invalidMap.set(col, cur);
  };

  const getRawCell = (row: Record<string, string>, canonical: CanonicalColumn): string => {
    const header = canonicalToHeader.get(canonical);
    if (!header) return '';
    return String(row[header] ?? '').trim();
  };

  const seenKeys = new Set<string>();
  const duplicateIdSet = new Set<string>();
  let duplicateRowCount = 0;
  let normalizedStatusCount = 0;

  const rawRecords: ApplicantRecord[] = rows.map((row, idx) => {
    for (const h of rawHeaders) {
      if (isMissingToken(row[h])) {
        missingCountByHeader.set(h, (missingCountByHeader.get(h) ?? 0) + 1);
      }
    }

    const idRaw = getRawCell(row, 'Candidate_ID');
    const nameRaw = getRawCell(row, 'Candidate_Name');
    const emailRaw = getRawCell(row, 'Email');
    const roleRaw = getRawCell(row, 'Job_Role');
    const deptRaw = getRawCell(row, 'Department');
    const sourceRaw = getRawCell(row, 'Source');
    const expRaw = getRawCell(row, 'Experience');
    const dateRaw = getRawCell(row, 'Application_Date');
    const scoreRaw = getRawCell(row, 'Screening_Score');
    const statusRaw = getRawCell(row, 'Recruitment_Status');

    const candidateId = !isMissingToken(idRaw) ? idRaw : `ROW-${idx + 1}`;
    const candidateName = !isMissingToken(nameRaw) ? nameRaw : '';
    const email = !isMissingToken(emailRaw) ? emailRaw : '';
    const emailValid = !email ? false : isValidEmail(email);
    if (presentSet.has('Email') && email && !emailValid) {
      recordInvalid('Email', 'valid email', email);
    }

    const jobRole = !isMissingToken(roleRaw) ? roleRaw : '';
    const department = !isMissingToken(deptRaw) ? deptRaw : null;
    const source = !isMissingToken(sourceRaw) ? sourceRaw : null;

    const expParsed = parseNumberSafe(expRaw);
    const experienceInvalid =
      presentSet.has('Experience') && !isMissingToken(expRaw) && (expParsed === null || expParsed < 0 || expParsed > 50);
    if (experienceInvalid) {
      recordInvalid('Experience', 'number (0–50 yrs)', expRaw);
    }
    const experienceYears = !experienceInvalid && expParsed !== null ? Math.round(expParsed * 10) / 10 : null;

    const applicationDate = parseDateSafe(dateRaw);
    const dateInvalid = presentSet.has('Application_Date') && !isMissingToken(dateRaw) && applicationDate === null;
    if (dateInvalid) {
      recordInvalid('Application_Date', 'date (YYYY-MM-DD)', dateRaw);
    }

    const scoreParsed = parseNumberSafe(scoreRaw);
    const scoreInvalid =
      presentSet.has('Screening_Score') &&
      !isMissingToken(scoreRaw) &&
      (scoreParsed === null || scoreParsed < 0 || scoreParsed > 100);
    if (scoreInvalid) {
      recordInvalid('Screening_Score', 'number (0–100)', scoreRaw);
    }
    const screeningScore = !scoreInvalid && scoreParsed !== null ? Math.round(scoreParsed * 10) / 10 : null;

    const { status, normalized } = presentSet.has('Recruitment_Status')
      ? normalizeStatusValue(statusRaw)
      : { status: 'Other' as RecruitmentStatus, normalized: false };
    if (normalized) normalizedStatusCount += 1;

    const dedupeKey =
      presentSet.has('Candidate_ID') && !isMissingToken(idRaw)
        ? `id:${idRaw.toLowerCase()}`
        : `row:${rawHeaders.map((h) => String(row[h] ?? '').trim().toLowerCase()).join('|')}`;
    const isDuplicate = seenKeys.has(dedupeKey);
    if (isDuplicate) {
      duplicateRowCount += 1;
      if (!isMissingToken(idRaw)) duplicateIdSet.add(idRaw);
    } else {
      seenKeys.add(dedupeKey);
    }

    const hasMissingField = rawHeaders.some((h) => isMissingToken(row[h]));
    const hasInvalidField = Boolean(
      (presentSet.has('Email') && email && !emailValid) || experienceInvalid || dateInvalid || scoreInvalid
    );

    return {
      uid: `${candidateId}-${idx + 1}`,
      rowIndex: idx + 1,
      candidateId,
      candidateName,
      email,
      emailValid,
      jobRole,
      department,
      source,
      experienceYears,
      experienceRaw: expRaw,
      experienceInvalid,
      experienceBand: getExperienceBand(experienceYears),
      applicationDate,
      applicationDateRaw: dateRaw,
      dateInvalid,
      screeningScore,
      screeningScoreRaw: scoreRaw,
      scoreInvalid,
      statusRaw,
      status,
      statusWasNormalized: normalized,
      isDuplicate,
      hasMissingField,
      hasInvalidField,
      rawRow: row,
    };
  });

  const missingValueCounts = Array.from(missingCountByHeader.entries())
    .filter(([, count]) => count > 0)
    .map(([column, count]) => ({
      column,
      count,
      percentage: round((count / rows.length) * 100, 1) ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  const totalMissingCells = missingValueCounts.reduce((acc, m) => acc + m.count, 0);

  const typeIssues: TypeIssue[] = Array.from(invalidMap.entries()).map(([column, info]) => ({
    column,
    expectedType: info.expectedType,
    invalidCount: info.count,
    sampleValues: info.samples,
  }));
  const totalInvalidCells = typeIssues.reduce((acc, i) => acc + i.invalidCount, 0);

  const totalCells = rows.length * rawHeaders.length;
  const completenessScore =
    totalCells > 0
      ? round(Math.max(0, ((totalCells - totalMissingCells - totalInvalidCells) / totalCells) * 100), 1) ?? 0
      : 0;

  const quality: DataQualityReport = {
    filename,
    isSample,
    totalRows: rows.length,
    cleanedRows: rows.length - duplicateRowCount,
    duplicateRowCount,
    duplicateIds: Array.from(duplicateIdSet),
    totalColumnsInFile: rawHeaders.length,
    rawHeaders,
    columnMatches,
    presentColumns,
    missingColumns,
    extraColumns,
    missingValueCounts,
    totalMissingCells,
    typeIssues,
    totalInvalidCells,
    normalizedStatusCount,
    completenessScore,
    unavailableAnalyses: buildUnavailableAnalyses(presentSet),
  };

  return { dataset: { rawRecords, quality } };
}

function titleCaseClean(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function applyCleaningPipeline(
  rawRecords: ApplicantRecord[],
  options: CleaningOptions = DEFAULT_CLEANING_OPTIONS
): ApplicantRecord[] {
  const records = options.removeDuplicates ? rawRecords.filter((r) => !r.isDuplicate) : rawRecords;

  return records.map((rec) => {
    let candidateName = rec.candidateName;
    let jobRole = rec.jobRole;
    let email = rec.email;

    if (options.trimAndFormatText) {
      candidateName = candidateName ? titleCaseClean(candidateName) : candidateName;
      jobRole = jobRole.trim().replace(/\s+/g, ' ');
      email = email.trim().toLowerCase();
    }

    if (options.fillMissingLabels) {
      if (!candidateName) candidateName = 'Unnamed Candidate';
      if (!jobRole) jobRole = 'Unspecified Role';
      if (!email) email = 'Not provided';
    }

    const status = options.normalizeStatuses
      ? rec.status
      : (normalizeStatusValue(rec.statusRaw).status === rec.status ? rec.status : 'Other');

    const screeningScore = rec.scoreInvalid && !options.dropInvalidScores ? null : rec.screeningScore;
    const experienceYears =
      rec.experienceInvalid && !options.dropInvalidExperience ? null : rec.experienceYears;

    return {
      ...rec,
      candidateName,
      jobRole,
      email,
      status,
      screeningScore,
      experienceYears,
      experienceBand: getExperienceBand(experienceYears),
    };
  });
}

export function filterApplicants(records: ApplicantRecord[], filters: FilterState): ApplicantRecord[] {
  const q = filters.searchQuery.trim().toLowerCase();

  return records.filter((rec) => {
    if (q) {
      const hay = `${rec.candidateId} ${rec.candidateName} ${rec.email} ${rec.jobRole} ${rec.department ?? ''} ${rec.source ?? ''} ${rec.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filters.jobRole !== 'ALL' && rec.jobRole !== filters.jobRole) return false;
    if (filters.status !== 'ALL' && rec.status !== filters.status) return false;
    if (filters.experienceLevel !== 'ALL' && rec.experienceBand !== filters.experienceLevel) return false;
    if (filters.department !== 'ALL' && (rec.department ?? 'Unspecified') !== filters.department) return false;
    if (filters.source !== 'ALL' && (rec.source ?? 'Unspecified') !== filters.source) return false;
    if (filters.dateFrom && (!rec.applicationDate || rec.applicationDate < filters.dateFrom)) return false;
    if (filters.dateTo && (!rec.applicationDate || rec.applicationDate > filters.dateTo)) return false;

    if (filters.scoreMin !== null && (rec.screeningScore === null || rec.screeningScore < filters.scoreMin)) {
      return false;
    }
    if (filters.scoreMax !== null && (rec.screeningScore === null || rec.screeningScore > filters.scoreMax)) {
      return false;
    }

    if (filters.qualityFlag === 'CLEAN') {
      if (rec.hasMissingField || rec.hasInvalidField || rec.statusWasNormalized) return false;
    } else if (filters.qualityFlag === 'FLAGGED') {
      if (!rec.hasMissingField && !rec.hasInvalidField && !rec.statusWasNormalized) return false;
    } else if (filters.qualityFlag === 'VALID_SCORE') {
      if (rec.screeningScore === null) return false;
    } else if (filters.qualityFlag === 'VALID_DATE') {
      if (!rec.applicationDate) return false;
    }

    return true;
  });
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.searchQuery.trim()) count += 1;
  if (filters.jobRole !== 'ALL') count += 1;
  if (filters.status !== 'ALL') count += 1;
  if (filters.experienceLevel !== 'ALL') count += 1;
  if (filters.department !== 'ALL') count += 1;
  if (filters.source !== 'ALL') count += 1;
  if (filters.dateFrom) count += 1;
  if (filters.dateTo) count += 1;
  if (filters.scoreMin !== null || filters.scoreMax !== null) count += 1;
  if (filters.qualityFlag !== 'ALL') count += 1;
  return count;
}

export function computeFilteredAnalytics(
  records: ApplicantRecord[],
  presentColumns: CanonicalColumn[]
): FilteredAnalytics {
  const presentSet = new Set<CanonicalColumn>(presentColumns);
  const total = records.length;
  const hasStatusData = presentSet.has('Recruitment_Status');
  const hasScoreData = presentSet.has('Screening_Score');
  const hasExperienceData = presentSet.has('Experience');

  const selected = hasStatusData ? records.filter((r) => r.status === 'Selected').length : 0;
  const rejected = hasStatusData ? records.filter((r) => r.status === 'Rejected').length : 0;
  const shortlisted = hasStatusData ? records.filter((r) => r.status === 'Shortlisted').length : 0;
  const pending = hasStatusData ? records.filter((r) => r.status === 'Pending').length : 0;
  const other = hasStatusData ? records.filter((r) => r.status === 'Other').length : 0;

  const decided = selected + rejected;
  const scoreValues = records.map((r) => r.screeningScore).filter((v): v is number => v !== null);
  const expValues = records.map((r) => r.experienceYears).filter((v): v is number => v !== null);
  const selectedScores = records
    .filter((r) => r.status === 'Selected' && r.screeningScore !== null)
    .map((r) => r.screeningScore as number);
  const rejectedScores = records
    .filter((r) => r.status === 'Rejected' && r.screeningScore !== null)
    .map((r) => r.screeningScore as number);

  const kpis: KpiMetrics = {
    totalApplicants: total,
    selectedCandidates: selected,
    rejectedCandidates: rejected,
    shortlistedCandidates: shortlisted,
    pendingApplications: pending,
    otherCandidates: other,
    overallSelectionRate: hasStatusData && total > 0 ? round((selected / total) * 100, 1) : null,
    decidedSelectionRate: hasStatusData && decided > 0 ? round((selected / decided) * 100, 1) : null,
    shortlistRate: hasStatusData && total > 0 ? round((shortlisted / total) * 100, 1) : null,
    pendingRate: hasStatusData && total > 0 ? round((pending / total) * 100, 1) : null,
    rejectionRate: hasStatusData && total > 0 ? round((rejected / total) * 100, 1) : null,
    avgScreeningScore: round(avg(scoreValues), 1),
    scoreSampleSize: scoreValues.length,
    avgExperienceYears: round(avg(expValues), 1),
    experienceSampleSize: expValues.length,
    avgSelectedScore: round(avg(selectedScores), 1),
    avgRejectedScore: round(avg(rejectedScores), 1),
    hasStatusData,
    hasScoreData: scoreValues.length > 0 && hasScoreData,
    hasExperienceData: expValues.length > 0 && hasExperienceData,
  };

  // Funnel stages
  const advancedOrSelected = shortlisted + selected;
  const screenedCount = scoreValues.length;
  const funnelStages: FunnelStage[] = [
    {
      label: 'Total Applicants',
      count: total,
      sharePct: total > 0 ? 100 : 0,
      color: '#0F172A',
      note: 'Cleaned records in current view',
    },
    {
      label: 'Scored / Screened',
      count: screenedCount,
      sharePct: total > 0 ? round((screenedCount / total) * 100, 1) ?? 0 : 0,
      color: '#334155',
      note: 'Valid screening scores (0–100)',
    },
    {
      label: 'Shortlisted + Selected',
      count: advancedOrSelected,
      sharePct: total > 0 ? round((advancedOrSelected / total) * 100, 1) ?? 0 : 0,
      color: '#1D4ED8',
      note: 'Reached shortlist or final offer',
    },
    {
      label: 'Selected Candidates',
      count: selected,
      sharePct: total > 0 ? round((selected / total) * 100, 1) ?? 0 : 0,
      color: '#047857',
      note: 'Overall selection conversion',
    },
  ];

  // Role breakdown
  const roleMetrics: RoleMetric[] = [];
  if (presentSet.has('Job_Role')) {
    const map = new Map<string, ApplicantRecord[]>();
    for (const r of records) {
      const key = r.jobRole || 'Unspecified Role';
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    for (const [role, list] of map.entries()) {
      const rSelected = list.filter((x) => x.status === 'Selected').length;
      const rShort = list.filter((x) => x.status === 'Shortlisted').length;
      const rPending = list.filter((x) => x.status === 'Pending').length;
      const rRejected = list.filter((x) => x.status === 'Rejected').length;
      const rOther = list.filter((x) => x.status === 'Other').length;
      const scores = list.map((x) => x.screeningScore).filter((v): v is number => v !== null);
      const exps = list.map((x) => x.experienceYears).filter((v): v is number => v !== null);
      const dept = list.find((x) => x.department)?.department ?? 'Unspecified';
      roleMetrics.push({
        role,
        department: dept,
        total: list.length,
        selected: rSelected,
        shortlisted: rShort,
        pending: rPending,
        rejected: rRejected,
        other: rOther,
        selectionRate: list.length > 0 ? round((rSelected / list.length) * 100, 1) ?? 0 : 0,
        pendingRate: list.length > 0 ? round((rPending / list.length) * 100, 1) ?? 0 : 0,
        avgScore: round(avg(scores), 1),
        avgExperience: round(avg(exps), 1),
        reliableComparison: list.length >= MIN_ROLE_SAMPLE_FOR_COMPARISON,
      });
    }
    roleMetrics.sort((a, b) => b.total - a.total || a.role.localeCompare(b.role));
  }

  // Department breakdown
  const departmentMetrics: DepartmentMetric[] = [];
  if (presentSet.has('Department')) {
    const map = new Map<string, ApplicantRecord[]>();
    for (const r of records) {
      const key = r.department ?? 'Unspecified';
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    for (const [department, list] of map.entries()) {
      const rSel = list.filter((x) => x.status === 'Selected').length;
      const scores = list.map((x) => x.screeningScore).filter((v): v is number => v !== null);
      departmentMetrics.push({
        department,
        total: list.length,
        selected: rSel,
        shortlisted: list.filter((x) => x.status === 'Shortlisted').length,
        pending: list.filter((x) => x.status === 'Pending').length,
        rejected: list.filter((x) => x.status === 'Rejected').length,
        selectionRate: list.length > 0 ? round((rSel / list.length) * 100, 1) ?? 0 : 0,
        avgScore: round(avg(scores), 1),
      });
    }
    departmentMetrics.sort((a, b) => b.total - a.total || a.department.localeCompare(b.department));
  }

  // Source / Channel breakdown
  const sourceMetrics: SourceMetric[] = [];
  if (presentSet.has('Source')) {
    const map = new Map<string, ApplicantRecord[]>();
    for (const r of records) {
      const key = r.source ?? 'Unspecified';
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    for (const [source, list] of map.entries()) {
      const rSel = list.filter((x) => x.status === 'Selected').length;
      const scores = list.map((x) => x.screeningScore).filter((v): v is number => v !== null);
      sourceMetrics.push({
        source,
        total: list.length,
        selected: rSel,
        shortlisted: list.filter((x) => x.status === 'Shortlisted').length,
        pending: list.filter((x) => x.status === 'Pending').length,
        rejected: list.filter((x) => x.status === 'Rejected').length,
        selectionRate: list.length > 0 ? round((rSel / list.length) * 100, 1) ?? 0 : 0,
        avgScore: round(avg(scores), 1),
      });
    }
    sourceMetrics.sort((a, b) => b.selectionRate - a.selectionRate || b.total - a.total);
  }

  // Scatter points (Experience vs Screening Score)
  const scatterPoints: ScatterPoint[] = records
    .filter((r) => r.experienceYears !== null && r.screeningScore !== null)
    .map((r) => ({
      candidateId: r.candidateId,
      name: r.candidateName || 'Unnamed',
      role: r.jobRole || 'Unspecified',
      experience: r.experienceYears as number,
      score: r.screeningScore as number,
      status: r.status,
      color: STATUS_COLORS[r.status],
    }));

  // Status distribution
  const statusOrder: RecruitmentStatus[] = ['Selected', 'Shortlisted', 'Pending', 'Rejected', 'Other'];
  const statusDistribution: StatusMetric[] = hasStatusData
    ? statusOrder
        .map((st) => {
          const count =
            st === 'Selected'
              ? selected
              : st === 'Shortlisted'
              ? shortlisted
              : st === 'Pending'
              ? pending
              : st === 'Rejected'
              ? rejected
              : other;
          return {
            status: st,
            count,
            percentage: total > 0 ? round((count / total) * 100, 1) ?? 0 : 0,
            color: STATUS_COLORS[st],
          };
        })
        .filter((s) => s.count > 0 || s.status !== 'Other')
    : [];

  // Monthly application trends
  const monthlyTrends: MonthlyTrend[] = [];
  if (presentSet.has('Application_Date')) {
    const mMap = new Map<string, ApplicantRecord[]>();
    for (const r of records) {
      if (!r.applicationDate) continue;
      const monthKey = r.applicationDate.slice(0, 7);
      const arr = mMap.get(monthKey) ?? [];
      arr.push(r);
      mMap.set(monthKey, arr);
    }
    for (const [monthKey, list] of Array.from(mMap.entries()).sort(([a], [b]) => a.localeCompare(b))) {
      const [yr, mo] = monthKey.split('-').map(Number);
      const label = new Date(Date.UTC(yr, mo - 1, 1)).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const mSel = list.filter((x) => x.status === 'Selected').length;
      monthlyTrends.push({
        monthKey,
        label,
        total: list.length,
        selected: mSel,
        shortlisted: list.filter((x) => x.status === 'Shortlisted').length,
        pending: list.filter((x) => x.status === 'Pending').length,
        rejected: list.filter((x) => x.status === 'Rejected').length,
        selectionRate: list.length > 0 ? round((mSel / list.length) * 100, 1) ?? 0 : 0,
      });
    }
  }

  // Experience distribution
  const experienceDistribution: ExperienceMetric[] = [];
  if (presentSet.has('Experience')) {
    for (const band of EXPERIENCE_BAND_ORDER) {
      const list = records.filter((r) => r.experienceBand === band);
      if (list.length === 0 && band === 'Unspecified') continue;
      const sel = list.filter((x) => x.status === 'Selected').length;
      const scores = list.map((x) => x.screeningScore).filter((v): v is number => v !== null);
      experienceDistribution.push({
        band,
        total: list.length,
        selected: sel,
        shortlisted: list.filter((x) => x.status === 'Shortlisted').length,
        rejected: list.filter((x) => x.status === 'Rejected').length,
        pending: list.filter((x) => x.status === 'Pending').length,
        selectionRate: list.length > 0 ? round((sel / list.length) * 100, 1) ?? 0 : 0,
        avgScore: round(avg(scores), 1),
      });
    }
  }

  // Screening score bands
  const scoreRanges: Array<{ band: string; min: number; max: number }> = [
    { band: '0–49', min: 0, max: 49.99 },
    { band: '50–64', min: 50, max: 64.99 },
    { band: '65–79', min: 65, max: 79.99 },
    { band: '80–89', min: 80, max: 89.99 },
    { band: '90–100', min: 90, max: 100 },
  ];
  const scoreDistribution: ScoreBandMetric[] = presentSet.has('Screening_Score')
    ? scoreRanges.map(({ band, min, max }) => {
        const list = records.filter(
          (r) => r.screeningScore !== null && r.screeningScore >= min && r.screeningScore <= max
        );
        const sel = list.filter((x) => x.status === 'Selected').length;
        return {
          band,
          total: list.length,
          selected: sel,
          shortlisted: list.filter((x) => x.status === 'Shortlisted').length,
          pending: list.filter((x) => x.status === 'Pending').length,
          rejected: list.filter((x) => x.status === 'Rejected').length,
          selectionRate: list.length > 0 ? round((sel / list.length) * 100, 1) ?? 0 : 0,
        };
      })
    : [];

  // Score by status
  const scoreByStatus: StatusScoreMetric[] =
    presentSet.has('Screening_Score') && hasStatusData
      ? (['Selected', 'Shortlisted', 'Pending', 'Rejected'] as RecruitmentStatus[])
          .map((st) => {
            const vals = records
              .filter((r) => r.status === st && r.screeningScore !== null)
              .map((r) => r.screeningScore as number);
            if (vals.length === 0) return null;
            return {
              status: st,
              avgScore: round(avg(vals), 1) ?? 0,
              minScore: Math.min(...vals),
              maxScore: Math.max(...vals),
              count: vals.length,
              color: STATUS_COLORS[st],
            };
          })
          .filter((x): x is StatusScoreMetric => x !== null)
      : [];

  const kpiDefinitions: KpiDefinition[] = [
    {
      key: 'totalApplicants',
      label: 'Total Applicants',
      valueDisplay: `${total.toLocaleString()} candidates`,
      formula: 'Count of cleaned applicant rows matching active filters',
      numerator: `${total} matching applicants`,
      denominator: 'All cleaned (deduplicated if enabled) records in view',
      note: 'Duplicates remain preserved in Raw Upload view for auditing.',
    },
    {
      key: 'overallSelectionRate',
      label: 'Overall Selection Rate',
      valueDisplay: kpis.overallSelectionRate !== null ? `${kpis.overallSelectionRate.toFixed(1)}%` : 'Unavailable',
      formula: 'Selected Candidates ÷ Total Applicants × 100',
      numerator: `${selected} Selected`,
      denominator: `${total} Total Applicants`,
      note: `Measures share of all applicants who were selected. Decided-only offer rate (Selected ÷ (Selected + Rejected)) is ${kpis.decidedSelectionRate !== null ? `${kpis.decidedSelectionRate.toFixed(1)}% (${selected}/${decided})` : 'Unavailable'}.`,
    },
    {
      key: 'shortlistRate',
      label: 'Shortlist Rate',
      valueDisplay: kpis.shortlistRate !== null ? `${kpis.shortlistRate.toFixed(1)}%` : 'Unavailable',
      formula: 'Shortlisted Candidates ÷ Total Applicants × 100',
      numerator: `${shortlisted} Shortlisted`,
      denominator: `${total} Total Applicants`,
      note: 'Candidates actively advancing in interview/evaluation rounds.',
    },
    {
      key: 'pendingRate',
      label: 'Pending Backlog Rate',
      valueDisplay: kpis.pendingRate !== null ? `${kpis.pendingRate.toFixed(1)}%` : 'Unavailable',
      formula: 'Pending Applications ÷ Total Applicants × 100',
      numerator: `${pending} Pending`,
      denominator: `${total} Total Applicants`,
      note: 'Unresolved applications awaiting screening or final review.',
    },
    {
      key: 'avgScreeningScore',
      label: 'Average Screening Score',
      valueDisplay: kpis.avgScreeningScore !== null ? `${kpis.avgScreeningScore.toFixed(1)} / 100` : 'Unavailable',
      formula: 'Sum of valid Screening_Score (0–100) ÷ Valid score rows',
      numerator: `${kpis.scoreSampleSize} valid scores`,
      denominator: `${kpis.scoreSampleSize} applicants with numeric scores in 0–100`,
      note: 'Out-of-range (>100 or <0) and non-numeric scores are excluded during cleaning.',
    },
    {
      key: 'avgExperience',
      label: 'Average Experience',
      valueDisplay: kpis.avgExperienceYears !== null ? `${kpis.avgExperienceYears.toFixed(1)} yrs` : 'Unavailable',
      formula: 'Sum of valid Experience (0–50 yrs) ÷ Valid rows',
      numerator: `${kpis.experienceSampleSize} valid entries`,
      denominator: `${kpis.experienceSampleSize} applicants with valid experience`,
      note: 'Negative or non-numeric entries are flagged and excluded.',
    },
  ];

  return {
    records,
    kpis,
    roleMetrics,
    departmentMetrics,
    sourceMetrics,
    scatterPoints,
    funnelStages,
    statusDistribution,
    monthlyTrends,
    experienceDistribution,
    scoreDistribution,
    scoreByStatus,
    kpiDefinitions,
  };
}

export function exportApplicantsCsv(records: ApplicantRecord[], filename = 'talentpulse_applicants.csv'): string {
  const rows = records.map((r) => ({
    Candidate_ID: r.candidateId,
    Candidate_Name: r.candidateName,
    Email: r.email,
    Job_Role: r.jobRole,
    Department: r.department ?? '',
    Experience: r.experienceYears ?? '',
    Application_Date: r.applicationDate ?? '',
    Screening_Score: r.screeningScore ?? '',
    Recruitment_Status: r.status,
    Source: r.source ?? '',
  }));
  const csv = Papa.unparse(rows);
  if (typeof document !== 'undefined') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  return csv;
}

export function buildRecruitmentSummaryForAI(
  analytics: FilteredAnalytics,
  quality: DataQualityReport,
  filters: FilterState
) {
  const activeFilters = Object.entries(filters)
    .filter(([, v]) => v !== null && v !== '' && v !== 'ALL')
    .reduce<Record<string, string | number>>((acc, [k, v]) => {
      acc[k] = v as string | number;
      return acc;
    }, {});

  return {
    dataset: {
      filename: quality.filename,
      activeFilters: Object.keys(activeFilters).length > 0 ? activeFilters : 'None (all cleaned records)',
      rawRowsInFile: quality.totalRows,
      duplicatesDetected: quality.duplicateRowCount,
      missingCellsInFile: quality.totalMissingCells,
      invalidTypeCellsInFile: quality.totalInvalidCells,
      completenessScorePct: quality.completenessScore,
      missingColumns: quality.missingColumns,
    },
    kpis: analytics.kpis,
    kpiDefinitions: analytics.kpiDefinitions.map((d) => ({
      label: d.label,
      value: d.valueDisplay,
      formula: d.formula,
      denominator: d.denominator,
    })),
    rolePerformance: analytics.roleMetrics,
    departmentPerformance: analytics.departmentMetrics,
    sourcePerformance: analytics.sourceMetrics,
    minimumRoleSampleForReliableComparison: MIN_ROLE_SAMPLE_FOR_COMPARISON,
    statusDistribution: analytics.statusDistribution,
    monthlyTrends: analytics.monthlyTrends,
    experienceDistribution: analytics.experienceDistribution,
    screeningScoreBands: analytics.scoreDistribution,
    screeningScoreByStatus: analytics.scoreByStatus,
  };
}
