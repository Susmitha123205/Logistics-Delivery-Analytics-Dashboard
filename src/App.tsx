import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, Menu, Upload, X } from 'lucide-react';
import {
  AccentTheme,
  ApplicantRecord,
  CleaningOptions,
  DEFAULT_CLEANING_OPTIONS,
  DEFAULT_FILTERS,
  DataQualityReport,
  DensityMode,
  ExperienceBand,
  FilterState,
  NavSection,
  RecruitmentStatus,
  SavedFilterPreset,
} from './types/recruitment';
import {
  applyCleaningPipeline,
  computeFilteredAnalytics,
  filterApplicants,
  getExperienceBand,
  parseRecruitmentCsv,
} from './utils/recruitmentAnalytics';
import { Sidebar } from './components/Sidebar';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import { OverviewView } from './components/OverviewView';
import { ApplicantsView } from './components/ApplicantsView';
import { AnalyticsView } from './components/AnalyticsView';
import { UploadCleaningView } from './components/UploadCleaningView';
import { AIInsightsView } from './components/AIInsightsView';

const STORAGE_KEY = 'talentpulse_dataset_v1';
const PREFS_KEY = 'talentpulse_prefs_v1';

interface StoredDataset {
  rawRecords: ApplicantRecord[];
  quality: DataQualityReport;
  cleaningOptions: CleaningOptions;
}

interface StoredPrefs {
  accentTheme: AccentTheme;
  density: DensityMode;
  savedPresets: SavedFilterPreset[];
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'brand' | 'emerald' | 'amber' | 'rose';
}

const VALID_ACCENTS: readonly AccentTheme[] = ['cobalt', 'violet', 'emerald', 'sunset', 'rose'];

const STATUS_TOAST_TONE: Record<RecruitmentStatus, ToastItem['tone']> = {
  Selected: 'emerald',
  Shortlisted: 'brand',
  Pending: 'amber',
  Rejected: 'rose',
  Other: 'brand',
};

const TOAST_CLASSES: Record<ToastItem['tone'], string> = {
  brand: 'accent-gradient-bg text-white accent-shadow',
  emerald: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg',
  amber: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg',
  rose: 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg',
};

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Executive hiring KPIs, live funnel conversion, and monthly trends',
  },
  applicants: {
    title: 'Applicants',
    subtitle: 'Table and card views with bulk actions, inline status updates, and search',
  },
  analytics: {
    title: 'Analytics',
    subtitle: 'Role demand, selection rates, scatter plots, departments, and source channels',
  },
  upload: {
    title: 'Upload & Cleaning',
    subtitle: 'Validate CSV columns, detect duplicates and invalid values, and configure cleaning rules',
  },
  insights: {
    title: 'AI Insights',
    subtitle: 'Data-grounded hiring insights, bottlenecks, and transparent KPI formula audit',
  },
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [accentTheme, setAccentTheme] = useState<AccentTheme>('cobalt');
  const [density, setDensity] = useState<DensityMode>('comfortable');
  const [savedPresets, setSavedPresets] = useState<SavedFilterPreset[]>([]);

  const [rawRecords, setRawRecords] = useState<ApplicantRecord[]>([]);
  const [quality, setQuality] = useState<DataQualityReport | null>(null);
  const [cleaningOptions, setCleaningOptions] = useState<CleaningOptions>(DEFAULT_CLEANING_OPTIONS);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [datasetVersion, setDatasetVersion] = useState(0);

  const [loadingSample, setLoadingSample] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const headerFileRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'brand') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  // Delegated global button click ripple animation across the entire app
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const target = event.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const diameter = Math.max(rect.width, rect.height) * 1.15;
      const ripple = document.createElement('span');

      // Pick light or dark ripple based on computed button background luminance
      const style = window.getComputedStyle(btn);
      const hasGradient = style.backgroundImage && style.backgroundImage !== 'none';
      let useDarkRipple = false;
      if (!hasGradient) {
        const match = style.backgroundColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (match) {
          const r = Number(match[1]);
          const g = Number(match[2]);
          const b = Number(match[3]);
          const a = match[4] !== undefined ? Number(match[4]) : 1;
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          useDarkRipple = a < 0.25 || luminance > 0.62;
        } else {
          useDarkRipple = true;
        }
      }

      ripple.className = useDarkRipple ? 'tp-ripple tp-ripple-dark' : 'tp-ripple';
      ripple.style.width = `${diameter}px`;
      ripple.style.height = `${diameter}px`;
      ripple.style.left = `${event.clientX - rect.left - diameter / 2}px`;
      ripple.style.top = `${event.clientY - rect.top - diameter / 2}px`;

      btn.appendChild(ripple);
      const cleanup = () => ripple.remove();
      ripple.addEventListener('animationend', cleanup, { once: true });
      window.setTimeout(cleanup, 650);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  useEffect(() => {
    try {
      const rawPrefs = localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Partial<StoredPrefs>;
        if (parsed.accentTheme && VALID_ACCENTS.includes(parsed.accentTheme)) {
          setAccentTheme(parsed.accentTheme);
        }
        if (parsed.density === 'comfortable' || parsed.density === 'compact') {
          setDensity(parsed.density);
        }
        if (Array.isArray(parsed.savedPresets)) {
          setSavedPresets(parsed.savedPresets);
        }
      }
    } catch {
      // Ignore invalid prefs
    }
  }, []);

  const persistPrefs = (next: StoredPrefs) => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleChangeAccent = (next: AccentTheme) => {
    setAccentTheme(next);
    persistPrefs({ accentTheme: next, density, savedPresets });
    pushToast(`Theme switched to ${next.charAt(0).toUpperCase() + next.slice(1)}`, 'brand');
  };

  const handleChangeDensity = (next: DensityMode) => {
    setDensity(next);
    persistPrefs({ accentTheme, density: next, savedPresets });
    pushToast(`Row density set to ${next}`, 'brand');
  };

  const handleSavePreset = (name: string, presetFilters: FilterState) => {
    const next = [...savedPresets, { id: `preset-${Date.now()}`, name, filters: presetFilters }];
    setSavedPresets(next);
    persistPrefs({ accentTheme, density, savedPresets: next });
    pushToast(`Saved filter preset "${name}"`, 'emerald');
  };

  const handleDeletePreset = (id: string) => {
    const target = savedPresets.find((p) => p.id === id);
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    persistPrefs({ accentTheme, density, savedPresets: next });
    pushToast(target ? `Removed preset "${target.name}"` : 'Preset removed', 'amber');
  };

  const persistState = (nextRaw: ApplicantRecord[], nextQuality: DataQualityReport, nextOpts: CleaningOptions) => {
    try {
      const payload: StoredDataset = {
        rawRecords: nextRaw,
        quality: nextQuality,
        cleaningOptions: nextOpts,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors safely
    }
  };

  const applyParsedDataset = (nextRaw: ApplicantRecord[], nextQuality: DataQualityReport, nextOpts = DEFAULT_CLEANING_OPTIONS) => {
    setRawRecords(nextRaw);
    setQuality(nextQuality);
    setCleaningOptions(nextOpts);
    setFilters(DEFAULT_FILTERS);
    setDatasetVersion((v) => v + 1);
    setUploadError(null);
    persistState(nextRaw, nextQuality, nextOpts);
  };

  const loadSampleDataset = async (skipStorageCheck = false) => {
    if (!skipStorageCheck) {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as StoredDataset;
          if (Array.isArray(parsed.rawRecords) && parsed.rawRecords.length > 0 && parsed.quality) {
            setRawRecords(parsed.rawRecords);
            setQuality(parsed.quality);
            setCleaningOptions(parsed.cleaningOptions ?? DEFAULT_CLEANING_OPTIONS);
            setLoadingSample(false);
            return;
          }
        }
      } catch {
        // Fallback to fetching sample dataset
      }
    }

    setLoadingSample(true);
    setUploadError(null);
    try {
      const res = await fetch('/api/sample-csv');
      if (!res.ok) throw new Error('Unable to load the built-in sample dataset.');
      const text = await res.text();
      const result = parseRecruitmentCsv(text, 'sample_recruitment_data.csv', true);
      if (result.error || !result.dataset) {
        setUploadError(result.error || 'Failed to parse sample CSV.');
        return;
      }
      applyParsedDataset(result.dataset.rawRecords, result.dataset.quality, DEFAULT_CLEANING_OPTIONS);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
    } finally {
      setLoadingSample(false);
    }
  };

  useEffect(() => {
    loadSampleDataset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileSelected = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setUploadError('Please upload a valid .csv file.');
      pushToast('Please upload a valid .csv file', 'rose');
      return;
    }
    try {
      const text = await file.text();
      const result = parseRecruitmentCsv(text, file.name, false);
      if (result.error || !result.dataset) {
        setUploadError(result.error || 'Could not parse uploaded CSV.');
        pushToast(result.error || 'Could not parse uploaded CSV', 'rose');
        return;
      }
      applyParsedDataset(result.dataset.rawRecords, result.dataset.quality, cleaningOptions);
      pushToast(`Loaded ${result.dataset.rawRecords.length} rows from ${file.name}`, 'emerald');
    } catch {
      setUploadError('Unable to read the selected CSV file.');
      pushToast('Unable to read the selected CSV file', 'rose');
    }
  };

  const handleDownloadSample = () => {
    const link = document.createElement('a');
    link.href = '/api/sample-csv';
    link.download = 'sample_recruitment_data.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    pushToast('Downloading sample CSV…', 'brand');
  };

  const handleChangeCleaningOptions = (next: CleaningOptions) => {
    setCleaningOptions(next);
    if (quality) persistState(rawRecords, quality, next);
  };

  const handleUpdateStatus = (uid: string, nextStatus: RecruitmentStatus) => {
    setRawRecords((prev) => {
      const updated = prev.map((r) =>
        r.uid === uid
          ? { ...r, status: nextStatus, statusRaw: nextStatus, statusWasNormalized: false }
          : r
      );
      if (quality) persistState(updated, quality, cleaningOptions);
      return updated;
    });
    pushToast(`Candidate marked as ${nextStatus}`, STATUS_TOAST_TONE[nextStatus]);
  };

  const handleBulkUpdateStatus = (uids: string[], nextStatus: RecruitmentStatus) => {
    const targetSet = new Set(uids);
    setRawRecords((prev) => {
      const updated = prev.map((r) =>
        targetSet.has(r.uid)
          ? { ...r, status: nextStatus, statusRaw: nextStatus, statusWasNormalized: false }
          : r
      );
      if (quality) persistState(updated, quality, cleaningOptions);
      return updated;
    });
    pushToast(`Updated ${uids.length} candidate(s) to ${nextStatus}`, STATUS_TOAST_TONE[nextStatus]);
  };

  const handleAddApplicant = (draft: {
    candidateName: string;
    email: string;
    jobRole: string;
    experienceYears: number | null;
    applicationDate: string;
    screeningScore: number | null;
    status: RecruitmentStatus;
  }) => {
    const nextNum = 1001 + rawRecords.length;
    const newId = `CND-${nextNum}`;
    const newRec: ApplicantRecord = {
      uid: `${newId}-${Date.now()}`,
      rowIndex: rawRecords.length + 1,
      candidateId: newId,
      candidateName: draft.candidateName,
      email: draft.email,
      emailValid: true,
      jobRole: draft.jobRole,
      department: null,
      source: 'Manual Entry',
      experienceYears: draft.experienceYears,
      experienceRaw: draft.experienceYears !== null ? String(draft.experienceYears) : '',
      experienceInvalid: false,
      experienceBand: getExperienceBand(draft.experienceYears),
      applicationDate: draft.applicationDate,
      applicationDateRaw: draft.applicationDate,
      dateInvalid: false,
      screeningScore: draft.screeningScore,
      screeningScoreRaw: draft.screeningScore !== null ? String(draft.screeningScore) : '',
      scoreInvalid: false,
      statusRaw: draft.status,
      status: draft.status,
      statusWasNormalized: false,
      isDuplicate: false,
      hasMissingField: false,
      hasInvalidField: false,
      rawRow: {
        Candidate_ID: newId,
        Candidate_Name: draft.candidateName,
        Email: draft.email,
        Job_Role: draft.jobRole,
        Experience: draft.experienceYears !== null ? String(draft.experienceYears) : '',
        Application_Date: draft.applicationDate,
        Screening_Score: draft.screeningScore !== null ? String(draft.screeningScore) : '',
        Recruitment_Status: draft.status,
      },
    };
    setRawRecords((prev) => {
      const updated = [newRec, ...prev];
      if (quality) {
        const nextQuality: DataQualityReport = {
          ...quality,
          totalRows: updated.length,
          cleanedRows: updated.filter((r) => !r.isDuplicate).length,
        };
        setQuality(nextQuality);
        persistState(updated, nextQuality, cleaningOptions);
      }
      return updated;
    });
    pushToast(`Added ${draft.candidateName} (${newId})`, 'emerald');
  };

  const cleanedRecords = useMemo(
    () => applyCleaningPipeline(rawRecords, cleaningOptions),
    [rawRecords, cleaningOptions]
  );

  const availableRoles = useMemo(
    () => Array.from(new Set(cleanedRecords.map((r) => r.jobRole).filter(Boolean))).sort(),
    [cleanedRecords]
  );

  const availableDepartments = useMemo(
    () => Array.from(new Set(cleanedRecords.map((r) => r.department ?? 'Unspecified'))).sort(),
    [cleanedRecords]
  );

  const availableSources = useMemo(
    () => Array.from(new Set(cleanedRecords.map((r) => r.source ?? 'Unspecified'))).sort(),
    [cleanedRecords]
  );

  const availableExperienceBands = useMemo<ExperienceBand[]>(() => {
    const order: ExperienceBand[] = [
      'Entry (0–1 yr)',
      'Junior (2–3 yrs)',
      'Mid (4–6 yrs)',
      'Senior (7–9 yrs)',
      'Lead (10+ yrs)',
      'Unspecified',
    ];
    const present = new Set(cleanedRecords.map((r) => r.experienceBand));
    return order.filter((b) => present.has(b));
  }, [cleanedRecords]);

  const filteredRecords = useMemo(
    () => filterApplicants(cleanedRecords, filters),
    [cleanedRecords, filters]
  );

  const analytics = useMemo(
    () => computeFilteredAnalytics(filteredRecords, quality?.presentColumns ?? []),
    [filteredRecords, quality]
  );

  const showFilterBar = activeSection !== 'upload';
  const meta = SECTION_META[activeSection];

  return (
    <div data-accent={accentTheme} className="min-h-screen flex canvas-backdrop text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        datasetName={quality?.filename ?? 'Loading…'}
        cleanedCount={cleanedRecords.length}
        rawCount={rawRecords.length}
        isSample={quality?.isSample ?? true}
        onResetSample={() => {
          localStorage.removeItem(STORAGE_KEY);
          loadSampleDataset(true);
          pushToast('Reset to built-in sample dataset', 'brand');
        }}
        accentTheme={accentTheme}
        onChangeAccent={handleChangeAccent}
        density={density}
        onChangeDensity={handleChangeDensity}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">{meta.subtitle}</p>
            </div>
          </div>

          <div className="shrink-0">
            <input
              ref={headerFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => headerFileRef.current?.click()}
              className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium text-white accent-gradient-bg accent-shadow hover:opacity-95 rounded-lg whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload CSV
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1440px] w-full mx-auto">
          {uploadError && activeSection !== 'upload' && (
            <div role="alert" className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {uploadError}
            </div>
          )}

          {loadingSample || !quality ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading recruitment dataset">
              <div className="bg-white border border-slate-200 rounded-2xl h-[210px] animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-[132px] animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {showFilterBar && (
                <GlobalFilterBar
                  filters={filters}
                  onChange={setFilters}
                  allRecords={cleanedRecords}
                  roles={availableRoles}
                  departments={availableDepartments}
                  sources={availableSources}
                  experienceBands={availableExperienceBands}
                  matchingCount={filteredRecords.length}
                  totalCount={cleanedRecords.length}
                  savedPresets={savedPresets}
                  onSavePreset={handleSavePreset}
                  onDeletePreset={handleDeletePreset}
                />
              )}

              <div key={activeSection} className="anim-page">
                {activeSection === 'overview' && (
                  <OverviewView
                    analytics={analytics}
                    quality={quality}
                    onNavigate={setActiveSection}
                  />
                )}

                {activeSection === 'applicants' && (
                  <ApplicantsView
                    key={`applicants-${datasetVersion}`}
                    records={filteredRecords}
                    roles={availableRoles}
                    density={density}
                    onUpdateStatus={handleUpdateStatus}
                    onBulkUpdateStatus={handleBulkUpdateStatus}
                    onAddApplicant={handleAddApplicant}
                  />
                )}

                {activeSection === 'analytics' && (
                  <AnalyticsView analytics={analytics} quality={quality} />
                )}

                {activeSection === 'upload' && (
                  <UploadCleaningView
                    key={`upload-${datasetVersion}`}
                    quality={quality}
                    rawRecords={rawRecords}
                    cleanedRecords={cleanedRecords}
                    cleaningOptions={cleaningOptions}
                    onChangeCleaningOptions={handleChangeCleaningOptions}
                    onFileSelected={handleFileSelected}
                    onLoadSample={() => {
                      loadSampleDataset(true);
                      pushToast('Sample dataset reloaded', 'emerald');
                    }}
                    onDownloadSample={handleDownloadSample}
                    loadingSample={loadingSample}
                    uploadError={uploadError}
                  />
                )}

                {activeSection === 'insights' && (
                  <AIInsightsView
                    key={`insights-${datasetVersion}`}
                    analytics={analytics}
                    quality={quality}
                    filters={filters}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Animated Toast Feedback Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium anim-toast ${TOAST_CLASSES[toast.tone]}`}
            >
              {toast.tone === 'emerald' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="leading-snug">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="ml-1 p-0.5 rounded hover:bg-white/20 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
