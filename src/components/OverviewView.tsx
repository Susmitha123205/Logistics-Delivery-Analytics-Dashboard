import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BarChart3, Sparkles, Users } from 'lucide-react';
import {
  DataQualityReport,
  FilteredAnalytics,
  MIN_ROLE_SAMPLE_FOR_COMPARISON,
  NavSection,
} from '../types/recruitment';
import { ChartCard } from './ChartCard';

interface OverviewViewProps {
  analytics: FilteredAnalytics;
  quality: DataQualityReport;
  onNavigate: (section: NavSection) => void;
}

export function OverviewView({ analytics, quality, onNavigate }: OverviewViewProps) {
  const { kpis, monthlyTrends, statusDistribution, roleMetrics, funnelStages } = analytics;
  const totalSafe = Math.max(kpis.totalApplicants, 1);

  const kpiCards = [
    {
      label: 'Total Applicants',
      value: kpis.totalApplicants.toLocaleString(),
      meta: `Cleaned records · ${kpis.avgExperienceYears !== null ? `avg ${kpis.avgExperienceYears.toFixed(1)} yrs exp` : 'experience N/A'}`,
      tone: 'text-slate-900',
      barColor: '#0F172A',
      barPct: kpis.totalApplicants > 0 ? 100 : 0,
      topAccent: 'bg-gradient-to-r from-slate-800 to-slate-600',
      cardBg: 'bg-gradient-to-br from-white via-white to-slate-50/90',
    },
    {
      label: 'Selected Candidates',
      value: kpis.hasStatusData ? kpis.selectedCandidates.toLocaleString() : 'Unavailable',
      meta:
        kpis.hasStatusData && kpis.totalApplicants > 0
          ? `${kpis.selectedCandidates} / ${kpis.totalApplicants} total · ${kpis.avgSelectedScore !== null ? `avg score ${kpis.avgSelectedScore}` : 'no score'}`
          : 'Requires Recruitment_Status',
      tone: 'text-emerald-700',
      barColor: '#059669',
      barPct: kpis.hasStatusData ? (kpis.selectedCandidates / totalSafe) * 100 : 0,
      topAccent: 'bg-gradient-to-r from-emerald-600 to-teal-500',
      cardBg: 'bg-gradient-to-br from-white via-white to-emerald-50/70',
    },
    {
      label: 'Shortlisted Candidates',
      value: kpis.hasStatusData ? kpis.shortlistedCandidates.toLocaleString() : 'Unavailable',
      meta:
        kpis.hasStatusData && kpis.shortlistRate !== null
          ? `${kpis.shortlistRate.toFixed(1)}% advancing in pipeline`
          : 'Requires Recruitment_Status',
      tone: 'text-brand-700',
      barColor: 'var(--accent-600)',
      barPct: kpis.hasStatusData ? (kpis.shortlistedCandidates / totalSafe) * 100 : 0,
      topAccent: 'accent-gradient-bg',
      cardBg: 'bg-gradient-to-br from-white via-white to-brand-50/90',
    },
    {
      label: 'Pending Applications',
      value: kpis.hasStatusData ? kpis.pendingApplications.toLocaleString() : 'Unavailable',
      meta:
        kpis.hasStatusData && kpis.pendingRate !== null
          ? `${kpis.pendingRate.toFixed(1)}% awaiting decision`
          : 'Requires Recruitment_Status',
      tone: 'text-amber-700',
      barColor: '#D97706',
      barPct: kpis.hasStatusData ? (kpis.pendingApplications / totalSafe) * 100 : 0,
      topAccent: 'bg-gradient-to-r from-amber-500 to-orange-500',
      cardBg: 'bg-gradient-to-br from-white via-white to-amber-50/70',
    },
    {
      label: 'Rejected Candidates',
      value: kpis.hasStatusData ? kpis.rejectedCandidates.toLocaleString() : 'Unavailable',
      meta:
        kpis.hasStatusData && kpis.rejectionRate !== null
          ? `${kpis.rejectionRate.toFixed(1)}% of filtered applicants`
          : 'Requires Recruitment_Status',
      tone: 'text-rose-700',
      barColor: '#E11D48',
      barPct: kpis.hasStatusData ? (kpis.rejectedCandidates / totalSafe) * 100 : 0,
      topAccent: 'bg-gradient-to-r from-rose-600 to-red-500',
      cardBg: 'bg-gradient-to-br from-white via-white to-rose-50/70',
    },
    {
      label: 'Overall Selection Rate',
      value: kpis.overallSelectionRate !== null ? `${kpis.overallSelectionRate.toFixed(1)}%` : 'Unavailable',
      meta:
        kpis.overallSelectionRate !== null
          ? `${kpis.selectedCandidates} / ${kpis.totalApplicants} · decided ${kpis.decidedSelectionRate !== null ? `${kpis.decidedSelectionRate.toFixed(1)}%` : 'N/A'}`
          : 'Requires Recruitment_Status',
      tone: 'text-brand-700',
      barColor: 'var(--accent-600)',
      barPct: kpis.overallSelectionRate ?? 0,
      topAccent: 'accent-gradient-bg',
      cardBg: 'bg-gradient-to-br from-white via-white to-brand-50/90',
    },
  ];

  const hasMonthly = monthlyTrends.length > 0;
  const hasStatus = statusDistribution.length > 0 && kpis.totalApplicants > 0;

  return (
    <div className="space-y-6">
      {/* Executive Theme-Gradient Command Strip with Live Hiring Funnel */}
      <section className="rounded-2xl hero-gradient-bg text-white p-6 sm:p-7 bg-grid-subtle border border-white/15 shadow-lg anim-card">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="text-xs font-medium text-blue-200">
              Hiring pipeline snapshot · {quality.filename}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
              {kpis.overallSelectionRate !== null
                ? `${kpis.overallSelectionRate.toFixed(1)}% overall selection rate across ${kpis.totalApplicants.toLocaleString()} applicants`
                : `${kpis.totalApplicants.toLocaleString()} cleaned applicant records ready for analysis`}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              {kpis.avgSelectedScore !== null && kpis.avgRejectedScore !== null
                ? `Selected candidates average ${kpis.avgSelectedScore.toFixed(1)} on screening assessments compared to ${kpis.avgRejectedScore.toFixed(1)} for rejected candidates. Data completeness stands at ${quality.completenessScore.toFixed(1)}%.`
                : `Data completeness stands at ${quality.completenessScore.toFixed(1)}% with ${quality.duplicateRowCount} duplicate(s) flagged and preserved for auditing.`}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium text-navy-900 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                Explore analytics
              </button>
              <button
                type="button"
                onClick={() => onNavigate('applicants')}
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium text-white bg-white/12 hover:bg-white/20 border border-white/20 rounded-lg transition-colors whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Manage applicants
              </button>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                AI briefing
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3 bg-white/6 border border-white/12 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold text-white">Live funnel conversion</span>
              <span className="font-mono tabular-nums text-blue-200">
                Decided rate: {kpis.decidedSelectionRate !== null ? `${kpis.decidedSelectionRate.toFixed(1)}%` : 'N/A'}
              </span>
            </div>
            <div className="space-y-2.5">
              {funnelStages.map((stage) => (
                <div key={stage.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200">{stage.label}</span>
                    <span className="font-mono tabular-nums text-white font-medium">
                      {stage.count.toLocaleString()}{' '}
                      <span className="text-slate-300 font-normal">({stage.sharePct.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/12 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(stage.count > 0 ? 3 : 0, Math.min(100, stage.sharePct))}%`,
                        backgroundColor:
                          stage.label === 'Selected Candidates'
                            ? '#34D399'
                            : stage.label === 'Shortlisted + Selected'
                            ? '#60A5FA'
                            : '#CBD5E1',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Upgraded Colorful KPI Grid with hover lift & staggered entrance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card, idx) => (
          <div
            key={card.label}
            className={`${card.cardBg} border border-slate-200/90 hover:border-slate-300 rounded-xl overflow-hidden flex flex-col card-interactive anim-card stagger-${idx + 1}`}
          >
            <div className={`h-1.5 w-full ${card.topAccent}`} aria-hidden="true" />
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {card.barPct.toFixed(1)}%
                </span>
              </div>
              <span className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${card.tone}`}>
                {card.value}
              </span>
              <div className="space-y-2">
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, card.barPct))}%`,
                      backgroundColor: card.barColor,
                    }}
                  />
                </div>
                <span className="block text-xs text-slate-500">{card.meta}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Data quality banner */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-900">Data quality</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{quality.completenessScore.toFixed(1)}% completeness</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{quality.duplicateRowCount} duplicates flagged</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{quality.totalMissingCells} missing cells</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{quality.totalInvalidCells} invalid values</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline whitespace-nowrap"
        >
          Inspect &amp; clean data
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        <ChartCard
          title="Monthly Application Trends"
          subtitle="Filtered volume and hiring outcomes over time"
          className="xl:col-span-2"
          unavailableReason={
            !hasMonthly
              ? quality.missingColumns.includes('Application_Date')
                ? 'Application_Date column is missing from this dataset.'
                : 'No applications with valid dates match the current filters.'
              : undefined
          }
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={monthlyTrends} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F172A" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#0F172A" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="selectedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="total" name="Total" stroke="#0F172A" fill="url(#totalGrad)" strokeWidth={2.25} />
                <Area type="monotone" dataKey="selected" name="Selected" stroke="#047857" fill="url(#selectedGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="shortlisted" name="Shortlisted" stroke="#1D4ED8" fill="none" strokeWidth={2} />
                <Area type="monotone" dataKey="rejected" name="Rejected" stroke="#DC2626" fill="none" strokeWidth={1.75} strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Recruitment Status Distribution"
          subtitle="Share of filtered applicants by stage"
          unavailableReason={
            !hasStatus
              ? quality.missingColumns.includes('Recruitment_Status')
                ? 'Recruitment_Status column is missing from this dataset.'
                : 'No applicants match the current filters.'
              : undefined
          }
        >
          <div className="h-[205px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {statusDistribution.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [`${value} candidates`, String(name)]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {statusDistribution.map((s) => (
              <div key={s.status} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: s.color }} aria-hidden="true" />
                    {s.status}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {s.count}{' '}
                    <span className="text-slate-500">({s.percentage.toFixed(1)}%)</span>
                  </span>
                </div>
                <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${s.percentage}%`, backgroundColor: s.color }} />
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Role Pipeline Snapshot Table with inline bars */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Role pipeline snapshot</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Selection rate = Selected ÷ Role applicants. Roles with fewer than {MIN_ROLE_SAMPLE_FOR_COMPARISON} applicants are flagged as low sample.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline whitespace-nowrap"
          >
            Open full analytics
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {roleMetrics.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No role data matches the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="px-5 py-3">Job Role</th>
                  <th className="px-4 py-3 text-right">Applicants</th>
                  <th className="px-4 py-3 text-right">Selected</th>
                  <th className="px-4 py-3 text-right">Shortlisted</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                  <th className="px-4 py-3 text-right">Rejected</th>
                  <th className="px-4 py-3 w-[170px]">Selection Rate</th>
                  <th className="px-5 py-3 w-[120px] text-right">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roleMetrics.map((row) => (
                  <tr key={row.role} className="hover:bg-slate-50/90 transition-colors">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {row.role}
                        {!row.reliableComparison && (
                          <span className="ml-2 text-xs font-normal text-amber-700">(low sample)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{row.department}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">{row.total}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-medium">{row.selected}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-brand-700">{row.shortlisted}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">{row.pending}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700">{row.rejected}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, row.selectionRate)}%`,
                              backgroundColor: row.reliableComparison ? 'var(--accent-700)' : '#94A3B8',
                            }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-xs font-medium text-slate-900 w-11 text-right">
                          {row.selectionRate.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.avgScore !== null ? `${row.avgScore.toFixed(1)}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
