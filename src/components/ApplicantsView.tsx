import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  List,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  ApplicantRecord,
  DensityMode,
  RecruitmentStatus,
} from '../types/recruitment';
import { exportApplicantsCsv } from '../utils/recruitmentAnalytics';

interface ApplicantsViewProps {
  records: ApplicantRecord[];
  roles: string[];
  density: DensityMode;
  onUpdateStatus: (uid: string, nextStatus: RecruitmentStatus) => void;
  onBulkUpdateStatus: (uids: string[], nextStatus: RecruitmentStatus) => void;
  onAddApplicant: (draft: {
    candidateName: string;
    email: string;
    jobRole: string;
    experienceYears: number | null;
    applicationDate: string;
    screeningScore: number | null;
    status: RecruitmentStatus;
  }) => void;
}

type SortKey =
  | 'candidateId'
  | 'candidateName'
  | 'email'
  | 'jobRole'
  | 'experienceYears'
  | 'applicationDate'
  | 'screeningScore'
  | 'status';

type ViewMode = 'table' | 'cards';

const PAGE_SIZE = 15;

const STATUS_TEXT_CLASS: Record<RecruitmentStatus, string> = {
  Selected: 'text-emerald-700',
  Shortlisted: 'text-brand-700',
  Pending: 'text-amber-700',
  Rejected: 'text-red-700',
  Other: 'text-slate-600',
};

const STATUS_TOP_BAR: Record<RecruitmentStatus, string> = {
  Selected: 'bg-gradient-to-r from-emerald-500 to-teal-500',
  Shortlisted: 'accent-gradient-bg',
  Pending: 'bg-gradient-to-r from-amber-400 to-orange-500',
  Rejected: 'bg-gradient-to-r from-rose-500 to-red-600',
  Other: 'bg-gradient-to-r from-slate-400 to-slate-500',
};

const STATUS_AVATAR_BG: Record<RecruitmentStatus, string> = {
  Selected: 'bg-gradient-to-br from-emerald-600 to-teal-600',
  Shortlisted: 'accent-gradient-bg',
  Pending: 'bg-gradient-to-br from-amber-500 to-orange-500',
  Rejected: 'bg-gradient-to-br from-rose-600 to-red-600',
  Other: 'bg-navy-900',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ApplicantsView({
  records,
  roles,
  density,
  onUpdateStatus,
  onBulkUpdateStatus,
  onAddApplicant,
}: ApplicantsViewProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('applicationDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [checkedUids, setCheckedUids] = useState<string[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add modal form state
  const [draftName, setDraftName] = useState('');
  const [draftEmail, setDraftEmail] = useState('');
  const [draftRole, setDraftRole] = useState(roles[0] || 'Data Analyst');
  const [draftExp, setDraftExp] = useState('3');
  const [draftDate, setDraftDate] = useState(new Date().toISOString().slice(0, 10));
  const [draftScore, setDraftScore] = useState('78');
  const [draftStatus, setDraftStatus] = useState<RecruitmentStatus>('Pending');
  const [formError, setFormError] = useState<string | null>(null);

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.candidateId.toLowerCase().includes(q) ||
        r.candidateName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.jobRole.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [records, query]);

  const sorted = useMemo(() => {
    const copy = [...searched];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [searched, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const detailRecord = records.find((r) => r.uid === selectedUid) ?? null;

  const pageUids = pageRows.map((r) => r.uid);
  const allPageChecked = pageUids.length > 0 && pageUids.every((id) => checkedUids.includes(id));

  const toggleAllOnPage = () => {
    if (allPageChecked) {
      setCheckedUids((prev) => prev.filter((id) => !pageUids.includes(id)));
    } else {
      setCheckedUids((prev) => Array.from(new Set([...prev, ...pageUids])));
    }
  };

  const toggleRowCheck = (uid: string) => {
    setCheckedUids((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const applyBulk = (status: RecruitmentStatus) => {
    if (checkedUids.length === 0) return;
    onBulkUpdateStatus(checkedUids, status);
    setCheckedUids([]);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) {
      setFormError('Candidate name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draftEmail.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!draftRole.trim()) {
      setFormError('Job role is required.');
      return;
    }
    const expNum = draftExp.trim() === '' ? null : Number(draftExp);
    if (expNum !== null && (!Number.isFinite(expNum) || expNum < 0 || expNum > 50)) {
      setFormError('Experience must be a number between 0 and 50.');
      return;
    }
    const scoreNum = draftScore.trim() === '' ? null : Number(draftScore);
    if (scoreNum !== null && (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > 100)) {
      setFormError('Screening score must be between 0 and 100.');
      return;
    }

    onAddApplicant({
      candidateName: draftName.trim(),
      email: draftEmail.trim().toLowerCase(),
      jobRole: draftRole.trim(),
      experienceYears: expNum,
      applicationDate: draftDate,
      screeningScore: scoreNum,
      status: draftStatus,
    });

    setDraftName('');
    setDraftEmail('');
    setDraftExp('3');
    setDraftScore('78');
    setDraftStatus('Pending');
    setFormError(null);
    setShowAddModal(false);
    setPage(1);
  };

  const columns: Array<{ key: SortKey; label: string; align?: 'left' | 'right' }> = [
    { key: 'candidateId', label: 'Candidate ID' },
    { key: 'candidateName', label: 'Candidate Name' },
    { key: 'email', label: 'Email' },
    { key: 'jobRole', label: 'Job Role' },
    { key: 'experienceYears', label: 'Experience', align: 'right' },
    { key: 'applicationDate', label: 'Application Date' },
    { key: 'screeningScore', label: 'Screening Score', align: 'right' },
    { key: 'status', label: 'Recruitment Status' },
  ];

  const cellPadY = density === 'compact' ? 'py-1.5' : 'py-2.5';

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search within table by ID, name, email, role…"
            aria-label="Search applicants"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="group" aria-label="Toggle table or card view">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'table'
                  ? 'accent-gradient-bg text-white accent-shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'cards'
                  ? 'accent-gradient-bg text-white accent-shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              Cards
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportApplicantsCsv(sorted, 'talentpulse_filtered_applicants.csv')}
            disabled={sorted.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export ({sorted.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium text-white accent-gradient-bg accent-shadow hover:opacity-95 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add applicant
          </button>
        </div>
      </div>

      {/* Bulk action toolbar */}
      {checkedUids.length > 0 && (
        <div className="hero-gradient-bg text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg anim-pop">
          <div className="text-xs font-medium">
            <span className="font-mono tabular-nums font-semibold">{checkedUids.length}</span> candidate(s) selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-white/80">Bulk mark as:</span>
            {(['Selected', 'Shortlisted', 'Pending', 'Rejected'] as RecruitmentStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => applyBulk(st)}
                className="px-2.5 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 border border-white/20 rounded-md whitespace-nowrap"
              >
                {st}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCheckedUids([])}
              className="px-2 py-1 text-xs text-white/80 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {pageRows.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No applicants found</p>
          <p className="text-xs text-slate-500">
            Try clearing your search query or adjusting the global filters above.
          </p>
        </section>
      ) : viewMode === 'cards' ? (
        <div key="cards" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 anim-page">
          {pageRows.map((rec, idx) => (
            <article
              key={rec.uid}
              className={`bg-white border border-slate-200 hover:border-brand-500/40 rounded-xl overflow-hidden flex flex-col card-interactive anim-card stagger-${Math.min(6, (idx % 6) + 1)}`}
            >
              <div className={`h-1.5 w-full ${STATUS_TOP_BAR[rec.status]}`} aria-hidden="true" />
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0 shadow-sm ${STATUS_AVATAR_BG[rec.status]}`}>
                      {getInitials(rec.candidateName || rec.candidateId)}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedUid(rec.uid)}
                        className="text-sm font-semibold text-slate-900 hover:text-brand-700 truncate block text-left"
                      >
                        {rec.candidateName || 'Unnamed Candidate'}
                      </button>
                      <div className="text-xs text-slate-500 truncate">{rec.jobRole || 'Unspecified Role'}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{rec.candidateId}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                  <div>
                    <div className="text-slate-500">Experience</div>
                    <div className="font-mono tabular-nums font-medium text-slate-900">
                      {rec.experienceYears !== null ? `${rec.experienceYears} yrs` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Applied</div>
                    <div className="font-mono tabular-nums text-slate-900">{rec.applicationDate ?? '—'}</div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Screening score</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {rec.screeningScore !== null ? `${rec.screeningScore} / 100` : 'Unavailable'}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full accent-gradient-bg transition-all duration-300"
                      style={{ width: `${Math.min(100, rec.screeningScore ?? 0)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 mt-auto">
                  <select
                    aria-label={`Update status for ${rec.candidateName || rec.candidateId}`}
                    value={rec.status === 'Other' ? 'Pending' : rec.status}
                    onChange={(e) => onUpdateStatus(rec.uid, e.target.value as RecruitmentStatus)}
                    className={`h-8 px-2 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-600 ${STATUS_TEXT_CLASS[rec.status]}`}
                  >
                    <option value="Selected">Selected</option>
                    <option value="Shortlisted">Shortlisted</option>
                    <option value="Pending">Pending</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelectedUid(rec.uid)}
                    className="text-xs font-semibold text-brand-700 hover:underline whitespace-nowrap"
                  >
                    View details
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section key="table" className="bg-white border border-slate-200 rounded-xl overflow-hidden anim-page shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-brand-50/40 to-slate-50 text-xs font-medium text-slate-600">
                  <th className="pl-4 pr-2 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allPageChecked}
                      onChange={toggleAllOnPage}
                      aria-label="Select all applicants on page"
                      className="w-4 h-4 accent-brand-600 rounded"
                    />
                  </th>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-slate-900 focus-visible:outline-none focus-visible:underline ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.label}</span>
                        <ArrowUpDown
                          className={`w-3 h-3 ${sortKey === col.key ? 'text-brand-700' : 'text-slate-400'}`}
                          aria-hidden="true"
                        />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pageRows.map((rec) => {
                  const isChecked = checkedUids.includes(rec.uid);
                  return (
                    <tr
                      key={rec.uid}
                      className={`transition-colors ${isChecked ? 'bg-brand-50/70' : 'hover:bg-slate-50'}`}
                    >
                      <td className={`pl-4 pr-2 ${cellPadY}`}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRowCheck(rec.uid)}
                          aria-label={`Select ${rec.candidateName || rec.candidateId}`}
                          className="w-4 h-4 accent-brand-600 rounded"
                        />
                      </td>
                      <td className={`px-4 ${cellPadY} font-mono text-xs text-slate-700 whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => setSelectedUid(rec.uid)}
                          className="text-brand-700 hover:underline font-medium"
                        >
                          {rec.candidateId}
                        </button>
                      </td>
                      <td className={`px-4 ${cellPadY} font-medium text-slate-900 whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => setSelectedUid(rec.uid)}
                          className="hover:text-brand-700 text-left"
                        >
                          {rec.candidateName || 'Unnamed Candidate'}
                        </button>
                      </td>
                      <td className={`px-4 ${cellPadY} text-xs text-slate-600 whitespace-nowrap`}>
                        {rec.email || 'Not provided'}
                        {rec.email && !rec.emailValid && rec.email !== 'Not provided' && (
                          <span className="ml-1.5 text-red-700">(invalid)</span>
                        )}
                      </td>
                      <td className={`px-4 ${cellPadY} text-xs text-slate-800 whitespace-nowrap`}>
                        {rec.jobRole || 'Unspecified Role'}
                      </td>
                      <td className={`px-4 ${cellPadY} text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap`}>
                        {rec.experienceYears !== null ? `${rec.experienceYears} yrs` : '—'}
                      </td>
                      <td className={`px-4 ${cellPadY} font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap`}>
                        {rec.applicationDate ?? '—'}
                      </td>
                      <td className={`px-4 ${cellPadY} text-right font-mono tabular-nums text-xs font-medium text-slate-900 whitespace-nowrap`}>
                        {rec.screeningScore !== null ? rec.screeningScore : '—'}
                      </td>
                      <td className={`px-4 ${cellPadY} whitespace-nowrap`}>
                        <select
                          aria-label={`Update status for ${rec.candidateName || rec.candidateId}`}
                          value={rec.status === 'Other' ? 'Pending' : rec.status}
                          onChange={(e) => onUpdateStatus(rec.uid, e.target.value as RecruitmentStatus)}
                          className={`h-8 px-2 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-600 ${STATUS_TEXT_CLASS[rec.status]}`}
                        >
                          <option value="Selected">Selected</option>
                          <option value="Shortlisted">Shortlisted</option>
                          <option value="Pending">Pending</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pagination */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span className="font-mono tabular-nums">
          {sorted.length === 0
            ? '0 results'
            : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, sorted.length)} of ${sorted.length}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="inline-flex items-center gap-1 h-8 px-2.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Prev
          </button>
          <span className="font-mono tabular-nums px-1">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="inline-flex items-center gap-1 h-8 px-2.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slide-over detail drawer */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-950/45 anim-backdrop" onClick={() => setSelectedUid(null)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col anim-drawer">
            <div className={`h-1.5 w-full ${STATUS_TOP_BAR[detailRecord.status]}`} aria-hidden="true" />
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0 shadow-sm ${STATUS_AVATAR_BG[detailRecord.status]}`}>
                  {getInitials(detailRecord.candidateName || detailRecord.candidateId)}
                </div>
                <div>
                  <div className="font-mono text-xs text-slate-500">{detailRecord.candidateId}</div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {detailRecord.candidateName || 'Unnamed Candidate'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                aria-label="Close applicant details"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Job Role</div>
                  <div className="font-medium text-slate-900 mt-0.5">{detailRecord.jobRole}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Department</div>
                  <div className="font-medium text-slate-900 mt-0.5">{detailRecord.department ?? '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Experience</div>
                  <div className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {detailRecord.experienceYears !== null ? `${detailRecord.experienceYears} yrs` : 'Unavailable'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Experience Band</div>
                  <div className="text-slate-900 mt-0.5">{detailRecord.experienceBand}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Screening Score</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {detailRecord.screeningScore !== null ? `${detailRecord.screeningScore} / 100` : 'Unavailable'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Application Date</div>
                  <div className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {detailRecord.applicationDate ?? 'Unavailable'}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-xs text-slate-500">Email</div>
                  <div className="text-slate-900 mt-0.5">{detailRecord.email}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-xs text-slate-500">Source</div>
                  <div className="text-slate-900 mt-0.5">{detailRecord.source ?? 'Not specified'}</div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <label className="block text-xs font-medium text-slate-600">
                  Update Recruitment Status
                </label>
                <select
                  value={detailRecord.status === 'Other' ? 'Pending' : detailRecord.status}
                  onChange={(e) => onUpdateStatus(detailRecord.uid, e.target.value as RecruitmentStatus)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                >
                  <option value="Selected">Selected</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                </select>
                <p className="text-xs text-slate-500">
                  Status updates immediately recalculate all KPIs, charts, and AI insight metrics.
                </p>
              </div>

              {(detailRecord.hasInvalidField || detailRecord.hasMissingField || detailRecord.statusWasNormalized) && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">Data quality notes</div>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                    {detailRecord.statusWasNormalized && (
                      <li>Status normalized from raw value &ldquo;{detailRecord.statusRaw}&rdquo; to &ldquo;{detailRecord.status}&rdquo;.</li>
                    )}
                    {detailRecord.dateInvalid && (
                      <li>Invalid raw date &ldquo;{detailRecord.applicationDateRaw}&rdquo; excluded from time trends.</li>
                    )}
                    {detailRecord.scoreInvalid && (
                      <li>Invalid raw score &ldquo;{detailRecord.screeningScoreRaw}&rdquo; excluded (must be 0–100).</li>
                    )}
                    {detailRecord.experienceInvalid && (
                      <li>Invalid raw experience &ldquo;{detailRecord.experienceRaw}&rdquo; excluded (must be 0–50 yrs).</li>
                    )}
                    {detailRecord.hasMissingField && (
                      <li>One or more cells were blank or contained missing tokens in the original file.</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Applicant modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/50 anim-backdrop" onClick={() => setShowAddModal(false)} aria-hidden="true" />
          <form
            onSubmit={handleCreate}
            className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 anim-pop"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Add applicant</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Candidate Name</span>
                <input
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Email</span>
                <input
                  type="email"
                  required
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-700">Job Role</span>
                <input
                  list="talentpulse-roles"
                  required
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
                <datalist id="talentpulse-roles">
                  {roles.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Experience (years)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={draftExp}
                  onChange={(e) => setDraftExp(e.target.value)}
                  className="w-full h-10 px-3 font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Screening Score (0–100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  value={draftScore}
                  onChange={(e) => setDraftScore(e.target.value)}
                  className="w-full h-10 px-3 font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Application Date</span>
                <input
                  type="date"
                  required
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="w-full h-10 px-3 font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Recruitment Status</span>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as RecruitmentStatus)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
                >
                  <option value="Pending">Pending</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Selected">Selected</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="h-10 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-4 text-xs font-medium text-white accent-gradient-bg accent-shadow hover:opacity-95 rounded-lg"
              >
                Save applicant
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
