import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  ApplicantRecord,
  CleaningOptions,
  DataQualityReport,
} from '../types/recruitment';
import { exportApplicantsCsv } from '../utils/recruitmentAnalytics';

interface UploadCleaningViewProps {
  quality: DataQualityReport;
  rawRecords: ApplicantRecord[];
  cleanedRecords: ApplicantRecord[];
  cleaningOptions: CleaningOptions;
  onChangeCleaningOptions: (next: CleaningOptions) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onDownloadSample: () => void;
  loadingSample: boolean;
  uploadError: string | null;
}

type PreviewMode = 'cleaned' | 'raw' | 'flagged';

export function UploadCleaningView({
  quality,
  rawRecords,
  cleanedRecords,
  cleaningOptions,
  onChangeCleaningOptions,
  onFileSelected,
  onLoadSample,
  onDownloadSample,
  loadingSample,
  uploadError,
}: UploadCleaningViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('flagged');

  const flaggedRows = useMemo(
    () =>
      rawRecords.filter(
        (r) => r.isDuplicate || r.hasMissingField || r.hasInvalidField || r.statusWasNormalized
      ),
    [rawRecords]
  );

  const previewRows =
    previewMode === 'cleaned'
      ? cleanedRecords.slice(0, 60)
      : previewMode === 'flagged'
      ? flaggedRows.slice(0, 60)
      : rawRecords.slice(0, 60);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const toggleOption = (key: keyof CleaningOptions) => {
    onChangeCleaningOptions({
      ...cleaningOptions,
      [key]: !cleaningOptions[key],
    });
  };

  return (
    <div className="space-y-6">
      {uploadError && (
        <div
          role="alert"
          className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          {uploadError}
        </div>
      )}

      {/* Upload Dropzone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-xl p-6 sm:p-8 text-center transition-all duration-200 anim-card ${
          dragging ? 'border-brand-600 bg-brand-50/70 scale-[1.01]' : 'border-slate-300 hover:border-brand-500/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelected(file);
            e.target.value = '';
          }}
        />
        <div className="mx-auto w-12 h-12 rounded-2xl accent-gradient-bg text-white accent-shadow flex items-center justify-center mb-3">
          <Upload className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Upload a recruitment CSV dataset
        </h2>
        <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto leading-relaxed">
          Drag and drop your CSV file here or browse. Headers are matched flexibly across Candidate ID, Name, Email, Job Role, Experience, Application Date, Screening Score, and Recruitment Status.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-white accent-gradient-bg accent-shadow hover:opacity-95 rounded-lg whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Choose CSV file
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            {loadingSample ? 'Loading…' : 'Load sample dataset'}
          </button>
          <button
            type="button"
            onClick={onDownloadSample}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download sample CSV
          </button>
          <button
            type="button"
            onClick={() => exportApplicantsCsv(cleanedRecords, 'talentpulse_cleaned_dataset.csv')}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export cleaned CSV ({cleanedRecords.length})
          </button>
        </div>
      </section>

      {/* Quality Summary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-slate-100/80 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-1">
          <div className="h-1 w-full bg-gradient-to-r from-slate-700 to-navy-900" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-500">Raw CSV Rows</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {quality.totalRows}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">{quality.filename}</div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-emerald-50/80 border border-emerald-200/70 rounded-xl overflow-hidden card-interactive anim-card stagger-2">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-emerald-800/80">Active Cleaned Rows</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {cleanedRecords.length}
            </div>
            <div className="text-xs text-slate-500 mt-1">Used by all charts &amp; KPIs</div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-amber-50/80 border border-amber-200/70 rounded-xl overflow-hidden card-interactive anim-card stagger-3">
          <div className="h-1 w-full bg-gradient-to-r from-amber-400 to-orange-500" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-amber-800/80">Duplicates Detected</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
              {quality.duplicateRowCount}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">
              {quality.duplicateIds.length > 0 ? quality.duplicateIds.join(', ') : 'None detected'}
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-brand-50/80 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-4">
          <div className="h-1 w-full accent-gradient-bg" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-600">Missing Cells</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {quality.totalMissingCells}
            </div>
            <div className="text-xs text-slate-500 mt-1">Blank, NA, N/A, null</div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-rose-50/80 border border-rose-200/70 rounded-xl overflow-hidden card-interactive anim-card stagger-5">
          <div className="h-1 w-full bg-gradient-to-r from-rose-500 to-red-600" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-rose-800/80">Invalid Values</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
              {quality.totalInvalidCells}
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {quality.completenessScore.toFixed(1)}% completeness
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Cleaning Rules */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Data Cleaning Pipeline</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Raw records are always preserved for inspection. Toggle rules below to control how the cleaned dataset feeds KPIs, charts, and exports.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              key: 'removeDuplicates' as const,
              title: 'Remove duplicate records',
              desc: `Excludes ${quality.duplicateRowCount} repeated Candidate ID / row record(s).`,
            },
            {
              key: 'normalizeStatuses' as const,
              title: 'Normalize status labels',
              desc: `Standardizes ${quality.normalizedStatusCount} casing/alias value(s) (e.g. "In Review" → Shortlisted).`,
            },
            {
              key: 'trimAndFormatText' as const,
              title: 'Trim & format text fields',
              desc: 'Cleans extra spaces, title-cases names, and lowercases emails.',
            },
            {
              key: 'dropInvalidScores' as const,
              title: 'Exclude invalid scores',
              desc: 'Drops non-numeric or out-of-range (<0 or >100) screening scores from averages.',
            },
            {
              key: 'dropInvalidExperience' as const,
              title: 'Exclude invalid experience',
              desc: 'Drops negative or non-numeric experience values from distributions.',
            },
            {
              key: 'fillMissingLabels' as const,
              title: 'Fill missing labels',
              desc: 'Displays blank names, roles, or emails as clear placeholder labels.',
            },
          ].map((rule) => (
            <label
              key={rule.key}
              className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-lg hover:border-brand-500/50 hover:bg-brand-50/40 cursor-pointer transition-colors"
            >
              <input
                type="checkbox"
                checked={cleaningOptions[rule.key]}
                onChange={() => toggleOption(rule.key)}
                className="mt-0.5 w-4 h-4 accent-brand-600 rounded shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">{rule.title}</div>
                <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{rule.desc}</div>
              </div>
            </label>
          ))}
        </div>
      </section>

      {/* Unavailable Analyses warning if any */}
      {quality.unavailableAnalyses.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-semibold text-amber-900">Unavailable analyses due to missing columns</h2>
          <ul className="text-xs text-amber-800 space-y-1 list-disc pl-5">
            {quality.unavailableAnalyses.map((u) => (
              <li key={u.name}>
                <span className="font-semibold">{u.name}:</span> {u.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Column Mapping + Missing & Invalid Issues */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Column validation &amp; mapping</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="px-5 py-2.5">Expected Field</th>
                  <th className="px-4 py-2.5">Matched CSV Header</th>
                  <th className="px-5 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quality.columnMatches.map((col) => (
                  <tr key={col.canonical}>
                    <td className="px-5 py-2.5 font-mono text-slate-800">{col.canonical}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {col.matchedHeader ?? '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {col.present ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Detected
                        </span>
                      ) : (
                        <span className="text-slate-500">Missing</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Missing values by column</h2>
            </div>
            {quality.missingValueCounts.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">No missing cells detected.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                      <th className="px-5 py-2.5">Column</th>
                      <th className="px-4 py-2.5 text-right">Missing Count</th>
                      <th className="px-5 py-2.5 text-right">% of Rows</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quality.missingValueCounts.map((m) => (
                      <tr key={m.column}>
                        <td className="px-5 py-2.5 font-mono text-slate-800">{m.column}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">{m.count}</td>
                        <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-600">{m.percentage.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Data type validation issues</h2>
            </div>
            {quality.typeIssues.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">All detected values passed type validation.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                      <th className="px-5 py-2.5">Column</th>
                      <th className="px-4 py-2.5">Expected</th>
                      <th className="px-4 py-2.5 text-right">Count</th>
                      <th className="px-5 py-2.5">Samples</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quality.typeIssues.map((issue) => (
                      <tr key={issue.column}>
                        <td className="px-5 py-2.5 font-mono text-slate-800">{issue.column}</td>
                        <td className="px-4 py-2.5 text-slate-600">{issue.expectedType}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-700 font-medium">
                          {issue.invalidCount}
                        </td>
                        <td className="px-5 py-2.5 font-mono text-slate-600">
                          {issue.sampleValues.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Record Preview Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Dataset record audit preview</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing up to 60 rows. Inspect flagged duplicates, missing values, invalid cells, and status normalizations.
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg text-xs">
            {[
              { id: 'flagged' as const, label: `Flagged (${flaggedRows.length})` },
              { id: 'cleaned' as const, label: `Cleaned (${cleanedRecords.length})` },
              { id: 'raw' as const, label: `All raw (${rawRecords.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewMode(tab.id)}
                className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                  previewMode === tab.id
                    ? 'accent-gradient-bg text-white accent-shadow'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div key={previewMode} className="overflow-x-auto anim-page">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <th className="px-4 py-2.5">Row</th>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Job Role</th>
                <th className="px-4 py-2.5 text-right">Exp</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5 text-right">Score</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Audit Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No records match this preview filter.
                  </td>
                </tr>
              ) : (
                previewRows.map((r) => {
                  const flags: string[] = [];
                  if (r.isDuplicate) flags.push('Duplicate');
                  if (r.hasMissingField) flags.push('Missing cell');
                  if (r.dateInvalid) flags.push(`Bad date (${r.applicationDateRaw})`);
                  if (r.scoreInvalid) flags.push(`Bad score (${r.screeningScoreRaw})`);
                  if (r.experienceInvalid) flags.push(`Bad exp (${r.experienceRaw})`);
                  if (r.email && !r.emailValid && r.email !== 'Not provided') flags.push('Invalid email');
                  if (r.statusWasNormalized) flags.push(`"${r.statusRaw}" → ${r.status}`);

                  return (
                    <tr
                      key={`${previewMode}-${r.uid}`}
                      className={r.isDuplicate ? 'bg-amber-50/50' : r.hasInvalidField ? 'bg-red-50/40' : ''}
                    >
                      <td className="px-4 py-2 font-mono tabular-nums text-slate-500">{r.rowIndex}</td>
                      <td className="px-4 py-2 font-mono text-slate-800 whitespace-nowrap">{r.candidateId}</td>
                      <td className="px-4 py-2 text-slate-900 whitespace-nowrap">{r.candidateName || '—'}</td>
                      <td className="px-4 py-2 text-slate-700 whitespace-nowrap">{r.jobRole || '—'}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {previewMode === 'cleaned' ? (r.experienceYears ?? '—') : (r.experienceRaw || '—')}
                      </td>
                      <td className="px-4 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {previewMode === 'cleaned' ? (r.applicationDate ?? '—') : (r.applicationDateRaw || '—')}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {previewMode === 'cleaned' ? (r.screeningScore ?? '—') : (r.screeningScoreRaw || '—')}
                      </td>
                      <td className="px-4 py-2 text-slate-800 whitespace-nowrap">
                        {previewMode === 'cleaned' ? r.status : (r.statusRaw || '—')}
                      </td>
                      <td className="px-4 py-2 text-slate-600">
                        {flags.length > 0 ? flags.join(' · ') : 'Clean'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
