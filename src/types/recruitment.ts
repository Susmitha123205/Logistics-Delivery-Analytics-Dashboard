export type CanonicalColumn =
  | 'Candidate_ID'
  | 'Candidate_Name'
  | 'Email'
  | 'Job_Role'
  | 'Experience'
  | 'Application_Date'
  | 'Screening_Score'
  | 'Recruitment_Status'
  | 'Department'
  | 'Source';

export const CANONICAL_COLUMNS: CanonicalColumn[] = [
  'Candidate_ID',
  'Candidate_Name',
  'Email',
  'Job_Role',
  'Experience',
  'Application_Date',
  'Screening_Score',
  'Recruitment_Status',
  'Department',
  'Source',
];

export const CORE_COLUMNS: CanonicalColumn[] = [
  'Candidate_ID',
  'Candidate_Name',
  'Email',
  'Job_Role',
  'Experience',
  'Application_Date',
  'Screening_Score',
  'Recruitment_Status',
];

export type RecruitmentStatus = 'Selected' | 'Shortlisted' | 'Pending' | 'Rejected' | 'Other';

export type ExperienceBand =
  | 'Entry (0–1 yr)'
  | 'Junior (2–3 yrs)'
  | 'Mid (4–6 yrs)'
  | 'Senior (7–9 yrs)'
  | 'Lead (10+ yrs)'
  | 'Unspecified';

export type QualityFilterMode =
  | 'ALL'
  | 'CLEAN'
  | 'FLAGGED'
  | 'VALID_SCORE'
  | 'VALID_DATE';

export type AccentTheme = 'cobalt' | 'violet' | 'emerald' | 'sunset' | 'rose';

export type DensityMode = 'comfortable' | 'compact';

export interface CleaningOptions {
  removeDuplicates: boolean;
  normalizeStatuses: boolean;
  trimAndFormatText: boolean;
  dropInvalidScores: boolean;
  dropInvalidExperience: boolean;
  fillMissingLabels: boolean;
}

export const DEFAULT_CLEANING_OPTIONS: CleaningOptions = {
  removeDuplicates: true,
  normalizeStatuses: true,
  trimAndFormatText: true,
  dropInvalidScores: true,
  dropInvalidExperience: true,
  fillMissingLabels: true,
};

export interface ColumnMatch {
  canonical: CanonicalColumn;
  matchedHeader: string | null;
  present: boolean;
}

export interface MissingValueIssue {
  column: string;
  count: number;
  percentage: number;
}

export interface TypeIssue {
  column: string;
  expectedType: string;
  invalidCount: number;
  sampleValues: string[];
}

export interface DataQualityReport {
  filename: string;
  isSample: boolean;
  totalRows: number;
  cleanedRows: number;
  duplicateRowCount: number;
  duplicateIds: string[];
  totalColumnsInFile: number;
  rawHeaders: string[];
  columnMatches: ColumnMatch[];
  presentColumns: CanonicalColumn[];
  missingColumns: CanonicalColumn[];
  extraColumns: string[];
  missingValueCounts: MissingValueIssue[];
  totalMissingCells: number;
  typeIssues: TypeIssue[];
  totalInvalidCells: number;
  normalizedStatusCount: number;
  completenessScore: number;
  unavailableAnalyses: Array<{ name: string; reason: string; missingColumns: string[] }>;
}

export interface ApplicantRecord {
  uid: string;
  rowIndex: number;
  candidateId: string;
  candidateName: string;
  email: string;
  emailValid: boolean;
  jobRole: string;
  department: string | null;
  source: string | null;
  experienceYears: number | null;
  experienceRaw: string;
  experienceInvalid: boolean;
  experienceBand: ExperienceBand;
  applicationDate: string | null; // ISO YYYY-MM-DD
  applicationDateRaw: string;
  dateInvalid: boolean;
  screeningScore: number | null; // 0..100
  screeningScoreRaw: string;
  scoreInvalid: boolean;
  statusRaw: string;
  status: RecruitmentStatus;
  statusWasNormalized: boolean;
  isDuplicate: boolean;
  hasMissingField: boolean;
  hasInvalidField: boolean;
  rawRow: Record<string, string>;
}

export interface FilterState {
  searchQuery: string;
  jobRole: string; // 'ALL' | role
  status: string; // 'ALL' | RecruitmentStatus
  experienceLevel: string; // 'ALL' | ExperienceBand
  department: string; // 'ALL' | department
  source: string; // 'ALL' | source
  dateFrom: string; // '' | YYYY-MM-DD
  dateTo: string; // '' | YYYY-MM-DD
  scoreMin: number | null; // 0..100
  scoreMax: number | null; // 0..100
  qualityFlag: QualityFilterMode;
}

export const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  jobRole: 'ALL',
  status: 'ALL',
  experienceLevel: 'ALL',
  department: 'ALL',
  source: 'ALL',
  dateFrom: '',
  dateTo: '',
  scoreMin: null,
  scoreMax: null,
  qualityFlag: 'ALL',
};

export interface SavedFilterPreset {
  id: string;
  name: string;
  filters: FilterState;
}

export interface KpiMetrics {
  totalApplicants: number;
  selectedCandidates: number;
  rejectedCandidates: number;
  shortlistedCandidates: number;
  pendingApplications: number;
  otherCandidates: number;
  overallSelectionRate: number | null;
  decidedSelectionRate: number | null;
  shortlistRate: number | null;
  pendingRate: number | null;
  rejectionRate: number | null;
  avgScreeningScore: number | null;
  scoreSampleSize: number;
  avgExperienceYears: number | null;
  experienceSampleSize: number;
  avgSelectedScore: number | null;
  avgRejectedScore: number | null;
  hasStatusData: boolean;
  hasScoreData: boolean;
  hasExperienceData: boolean;
}

export interface RoleMetric {
  role: string;
  department: string;
  total: number;
  selected: number;
  shortlisted: number;
  pending: number;
  rejected: number;
  other: number;
  selectionRate: number;
  pendingRate: number;
  avgScore: number | null;
  avgExperience: number | null;
  reliableComparison: boolean;
}

export interface DepartmentMetric {
  department: string;
  total: number;
  selected: number;
  shortlisted: number;
  pending: number;
  rejected: number;
  selectionRate: number;
  avgScore: number | null;
}

export interface SourceMetric {
  source: string;
  total: number;
  selected: number;
  shortlisted: number;
  pending: number;
  rejected: number;
  selectionRate: number;
  avgScore: number | null;
}

export interface ScatterPoint {
  candidateId: string;
  name: string;
  role: string;
  experience: number;
  score: number;
  status: RecruitmentStatus;
  color: string;
}

export interface FunnelStage {
  label: string;
  count: number;
  sharePct: number;
  color: string;
  note: string;
}

export interface StatusMetric {
  status: RecruitmentStatus;
  count: number;
  percentage: number;
  color: string;
}

export interface MonthlyTrend {
  monthKey: string;
  label: string;
  total: number;
  selected: number;
  shortlisted: number;
  pending: number;
  rejected: number;
  selectionRate: number;
}

export interface ExperienceMetric {
  band: ExperienceBand;
  total: number;
  selected: number;
  shortlisted: number;
  rejected: number;
  pending: number;
  selectionRate: number;
  avgScore: number | null;
}

export interface ScoreBandMetric {
  band: string;
  total: number;
  selected: number;
  shortlisted: number;
  pending: number;
  rejected: number;
  selectionRate: number;
}

export interface StatusScoreMetric {
  status: RecruitmentStatus;
  avgScore: number;
  minScore: number;
  maxScore: number;
  count: number;
  color: string;
}

export interface KpiDefinition {
  key: string;
  label: string;
  valueDisplay: string;
  formula: string;
  numerator: string;
  denominator: string;
  note: string;
}

export interface FilteredAnalytics {
  records: ApplicantRecord[];
  kpis: KpiMetrics;
  roleMetrics: RoleMetric[];
  departmentMetrics: DepartmentMetric[];
  sourceMetrics: SourceMetric[];
  scatterPoints: ScatterPoint[];
  funnelStages: FunnelStage[];
  statusDistribution: StatusMetric[];
  monthlyTrends: MonthlyTrend[];
  experienceDistribution: ExperienceMetric[];
  scoreDistribution: ScoreBandMetric[];
  scoreByStatus: StatusScoreMetric[];
  kpiDefinitions: KpiDefinition[];
}

export interface RecruitmentInsights {
  executiveSummary: string;
  topApplicationRoles: string;
  lowSelectionRoles: string;
  bottlenecks: string[];
  screeningAnalysis: string;
  recommendations: string[];
  dataLimitations: string[];
}

export type NavSection = 'overview' | 'applicants' | 'analytics' | 'upload' | 'insights';

export const MIN_ROLE_SAMPLE_FOR_COMPARISON = 5;
