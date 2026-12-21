import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  FilterX,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ApplicantRecord,
  DEFAULT_FILTERS,
  ExperienceBand,
  FilterState,
  QualityFilterMode,
  SavedFilterPreset,
} from '../types/recruitment';
import { countActiveFilters } from '../utils/recruitmentAnalytics';

interface GlobalFilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  allRecords: ApplicantRecord[];
  roles: string[];
  departments: string[];
  sources: string[];
  experienceBands: ExperienceBand[];
  matchingCount: number;
  totalCount: number;
  savedPresets: SavedFilterPreset[];
  onSavePreset: (name: string, filters: FilterState) => void;
  onDeletePreset: (id: string) => void;
}

const BUILTIN_PRESETS: Array<{ label: string; apply: FilterState }> = [
  { label: 'High scorers (80+)', apply: { ...DEFAULT_FILTERS, scoreMin: 80 } },
  { label: 'Pending backlog', apply: { ...DEFAULT_FILTERS, status: 'Pending' } },
  { label: 'Selected talent', apply: { ...DEFAULT_FILTERS, status: 'Selected' } },
  { label: 'Shortlisted pipeline', apply: { ...DEFAULT_FILTERS, status: 'Shortlisted' } },
  { label: 'Quality flagged', apply: { ...DEFAULT_FILTERS, qualityFlag: 'FLAGGED' } },
];

export function GlobalFilterBar({
  filters,
  onChange,
  allRecords,
  roles,
  departments,
  sources,
  experienceBands,
  matchingCount,
  totalCount,
  savedPresets,
  onSavePreset,
  onDeletePreset,
}: GlobalFilterBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState('');

  const activeCount = countActiveFilters(filters);
  const advancedActiveCount = useMemo(() => {
    let c = 0;
    if (filters.department !== 'ALL') c += 1;
    if (filters.source !== 'ALL') c += 1;
    if (filters.scoreMin !== null || filters.scoreMax !== null) c += 1;
    if (filters.dateFrom || filters.dateTo) c += 1;
    if (filters.qualityFlag !== 'ALL') c += 1;
    return c;
  }, [filters]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: allRecords.length,
      Selected: 0,
      Shortlisted: 0,
      Pending: 0,
      Rejected: 0,
    };
    for (const r of allRecords) {
      if (r.status in counts) counts[r.status] += 1;
    }
    return counts;
  }, [allRecords]);

  // Quick date bounds derived from uploaded dataset
  const datePresets = useMemo(() => {
    const dates = allRecords
      .map((r) => r.applicationDate)
      .filter((d): d is string => Boolean(d))
      .sort();
    if (dates.length === 0) return [];
    const maxDate = dates[dates.length - 1];
    const maxTs = Date.parse(`${maxDate}T00:00:00Z`);
    const subtractDays = (days: number) =>
      new Date(maxTs - days * 86400000).toISOString().slice(0, 10);

    const months = Array.from(new Set(dates.map((d) => d.slice(0, 7))));
    const recentMonth = months[months.length - 1];
    const [yr, mo] = recentMonth.split('-').map(Number);
    const lastDay = new Date(Date.UTC(yr, mo, 0)).toISOString().slice(0, 10);

    return [
      { label: 'All dates', from: '', to: '' },
      { label: 'Last 30 days', from: subtractDays(30), to: maxDate },
      { label: 'Last 90 days', from: subtractDays(90), to: maxDate },
      { label: `Latest month (${recentMonth})`, from: `${recentMonth}-01`, to: lastDay },
    ];
  }, [allRecords]);

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (filters.searchQuery.trim()) {
    activeChips.push({
      key: 'q',
      label: `Search: "${filters.searchQuery.trim()}"`,
      clear: () => onChange({ ...filters, searchQuery: '' }),
    });
  }
  if (filters.jobRole !== 'ALL') {
    activeChips.push({
      key: 'role',
      label: `Role: ${filters.jobRole}`,
      clear: () => onChange({ ...filters, jobRole: 'ALL' }),
    });
  }
  if (filters.status !== 'ALL') {
    activeChips.push({
      key: 'status',
      label: `Status: ${filters.status}`,
      clear: () => onChange({ ...filters, status: 'ALL' }),
    });
  }
  if (filters.experienceLevel !== 'ALL') {
    activeChips.push({
      key: 'exp',
      label: `Exp: ${filters.experienceLevel}`,
      clear: () => onChange({ ...filters, experienceLevel: 'ALL' }),
    });
  }
  if (filters.department !== 'ALL') {
    activeChips.push({
      key: 'dept',
      label: `Dept: ${filters.department}`,
      clear: () => onChange({ ...filters, department: 'ALL' }),
    });
  }
  if (filters.source !== 'ALL') {
    activeChips.push({
      key: 'src',
      label: `Source: ${filters.source}`,
      clear: () => onChange({ ...filters, source: 'ALL' }),
    });
  }
  if (filters.scoreMin !== null || filters.scoreMax !== null) {
    activeChips.push({
      key: 'score',
      label: `Score: ${filters.scoreMin ?? 0}–${filters.scoreMax ?? 100}`,
      clear: () => onChange({ ...filters, scoreMin: null, scoreMax: null }),
    });
  }
  if (filters.dateFrom || filters.dateTo) {
    activeChips.push({
      key: 'date',
      label: `Date: ${filters.dateFrom || 'Start'} → ${filters.dateTo || 'Latest'}`,
      clear: () => onChange({ ...filters, dateFrom: '', dateTo: '' }),
    });
  }
  if (filters.qualityFlag !== 'ALL') {
    activeChips.push({
      key: 'qual',
      label: `Quality: ${filters.qualityFlag.replace('_', ' ')}`,
      clear: () => onChange({ ...filters, qualityFlag: 'ALL' }),
    });
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    onSavePreset(presetName.trim(), filters);
    setPresetName('');
    setSavingPreset(false);
  };

  return (
    <section
      aria-label="Dashboard filter studio"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Top Row: Match Count + Quick Presets + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
          <span>
            Showing{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {matchingCount.toLocaleString()}
            </span>{' '}
            of{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {totalCount.toLocaleString()}
            </span>{' '}
            applicants
          </span>
          {activeCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-brand-700 font-mono tabular-nums">
                {activeCount} active filter{activeCount > 1 ? 's' : ''}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeCount > 0 && !savingPreset && (
            <button
              type="button"
              onClick={() => setSavingPreset(true)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              Save view
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              expanded || advancedActiveCount > 0
                ? 'bg-brand-50 text-brand-700 border-brand-500/30'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Advanced filters{advancedActiveCount > 0 ? ` (${advancedActiveCount})` : ''}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => onChange(DEFAULT_FILTERS)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <FilterX className="w-3.5 h-3.5" aria-hidden="true" />
              Reset all
            </button>
          )}
        </div>
      </div>

      {/* Inline save preset form */}
      {savingPreset && (
        <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2 p-3 bg-brand-50/70 border border-brand-500/30 rounded-lg anim-pop">
          <input
            type="text"
            autoFocus
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Name this filter view (e.g., Senior Engineering)"
            className="flex-1 min-w-[200px] h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
          <button
            type="submit"
            disabled={!presetName.trim()}
            className="h-9 px-3 text-xs font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-md disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setSavingPreset(false);
              setPresetName('');
            }}
            className="h-9 px-3 text-xs font-medium text-slate-600 hover:bg-slate-200/70 rounded-md"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Segmented Status Buttons + Search */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="relative flex-1 min-w-[220px] xl:max-w-sm">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Search name, ID, role, dept, or source…"
            aria-label="Global applicant search"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600"
          />
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          role="group"
          aria-label="Filter by recruitment status"
        >
          {(['ALL', 'Selected', 'Shortlisted', 'Pending', 'Rejected'] as const).map((st) => {
            const active = filters.status === st;
            const label = st === 'ALL' ? 'All' : st;
            const activeStyle =
              st === 'Selected'
                ? 'bg-emerald-600 text-white shadow-sm'
                : st === 'Shortlisted'
                ? 'accent-gradient-bg text-white shadow-sm'
                : st === 'Pending'
                ? 'bg-amber-500 text-white shadow-sm'
                : st === 'Rejected'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-navy-900 text-white shadow-sm';
            return (
              <button
                key={st}
                type="button"
                onClick={() => onChange({ ...filters, status: st })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active ? activeStyle : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <span>{label}</span>
                <span className={`font-mono tabular-nums text-[11px] ${active ? 'text-white/90' : 'text-slate-400'}`}>
                  {statusCounts[st]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Core Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Job role</span>
          <select
            value={filters.jobRole}
            onChange={(e) => onChange({ ...filters, jobRole: e.target.value })}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          >
            <option value="ALL">All job roles ({roles.length})</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Experience level</span>
          <select
            value={filters.experienceLevel}
            onChange={(e) => onChange({ ...filters, experienceLevel: e.target.value })}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          >
            <option value="ALL">All experience levels</option>
            {experienceBands.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Applied from</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
            className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Applied to</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
            className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
        </label>
      </div>

      {/* Quick Presets & Date shortcuts */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-[11px] font-medium text-slate-500 mr-1">Quick views:</span>
        {BUILTIN_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.apply)}
            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-brand-50 hover:text-brand-700 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}

        {savedPresets.map((preset) => (
          <span key={preset.id} className="inline-flex items-center rounded-md border border-brand-500/30 bg-brand-50">
            <button
              type="button"
              onClick={() => onChange(preset.filters)}
              className="pl-2.5 pr-1.5 py-1 text-[11px] font-medium text-brand-700 hover:underline whitespace-nowrap"
            >
              {preset.name}
            </button>
            <button
              type="button"
              aria-label={`Delete saved view ${preset.name}`}
              onClick={() => onDeletePreset(preset.id)}
              className="pr-2 pl-0.5 py-1 text-brand-700/70 hover:text-red-700"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </span>
        ))}

        {datePresets.length > 0 && (
          <>
            <span className="text-slate-300 mx-1" aria-hidden="true">|</span>
            {datePresets.map((dp) => {
              const active = filters.dateFrom === dp.from && filters.dateTo === dp.to;
              return (
                <button
                  key={dp.label}
                  type="button"
                  onClick={() => onChange({ ...filters, dateFrom: dp.from, dateTo: dp.to })}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    active && (dp.from || dp.to)
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {dp.label}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Expandable Advanced Filters */}
      {expanded && (
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 anim-pop">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Department</span>
            <select
              value={filters.department}
              onChange={(e) => onChange({ ...filters, department: e.target.value })}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="ALL">All departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Application source</span>
            <select
              value={filters.source}
              onChange={(e) => onChange({ ...filters, source: e.target.value })}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="ALL">All sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="text-xs font-medium text-slate-600">Screening score range (0–100)</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Min"
                value={filters.scoreMin ?? ''}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    scoreMin: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
              <span className="text-slate-400 text-xs">to</span>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Max"
                value={filters.scoreMax ?? ''}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    scoreMax: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>
            <div className="flex items-center gap-1 pt-0.5">
              {[
                { label: 'Any', min: null, max: null },
                { label: '80+', min: 80, max: 100 },
                { label: '60–79', min: 60, max: 79 },
                { label: '<60', min: 0, max: 59 },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => onChange({ ...filters, scoreMin: t.min, scoreMax: t.max })}
                  className="px-2 py-0.5 text-[11px] font-mono text-slate-600 bg-slate-100 hover:bg-slate-200 rounded"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Record quality filter</span>
            <select
              value={filters.qualityFlag}
              onChange={(e) =>
                onChange({ ...filters, qualityFlag: e.target.value as QualityFilterMode })
              }
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="ALL">All cleaned records</option>
              <option value="CLEAN">Clean records only</option>
              <option value="FLAGGED">Missing / invalid / normalized</option>
              <option value="VALID_SCORE">Valid screening score only</option>
              <option value="VALID_DATE">Valid application date only</option>
            </select>
          </label>
        </div>
      )}

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-brand-700 bg-brand-50 hover:bg-brand-50/70 border border-brand-500/25 rounded-md anim-pop"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3 opacity-75" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
