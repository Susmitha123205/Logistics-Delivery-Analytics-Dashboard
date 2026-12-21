import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  DataQualityReport,
  FilteredAnalytics,
  MIN_ROLE_SAMPLE_FOR_COMPARISON,
} from '../types/recruitment';
import { ChartCard } from './ChartCard';

interface AnalyticsViewProps {
  analytics: FilteredAnalytics;
  quality: DataQualityReport;
}

type AnalyticsTab = 'all' | 'pipeline' | 'candidates' | 'channels';

export function AnalyticsView({ analytics, quality }: AnalyticsViewProps) {
  const [tab, setTab] = useState<AnalyticsTab>('all');

  const {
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
  } = analytics;

  const missingRole = quality.missingColumns.includes('Job_Role');
  const missingStatus = quality.missingColumns.includes('Recruitment_Status');
  const missingDate = quality.missingColumns.includes('Application_Date');
  const missingExp = quality.missingColumns.includes('Experience');
  const missingScore = quality.missingColumns.includes('Screening_Score');
  const missingDept = quality.missingColumns.includes('Department');
  const missingSource = quality.missingColumns.includes('Source');

  const selectionByRoleData = [...roleMetrics].sort((a, b) => a.selectionRate - b.selectionRate);

  const showPipeline = tab === 'all' || tab === 'pipeline';
  const showCandidates = tab === 'all' || tab === 'candidates';
  const showChannels = tab === 'all' || tab === 'channels';

  return (
    <div className="space-y-6">
      {/* Top Colorful Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white to-slate-50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-1">
          <div className="h-1.5 bg-gradient-to-r from-slate-900 to-slate-600" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-500">Filtered Applicants</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {kpis.totalApplicants.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">Across {roleMetrics.length} active role(s)</div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white to-brand-50/80 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-2">
          <div className="h-1.5 accent-gradient-bg" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-500">Overall Selection Rate</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-brand-700 mt-1">
              {kpis.overallSelectionRate !== null ? `${kpis.overallSelectionRate.toFixed(1)}%` : 'Unavailable'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.hasStatusData ? `${kpis.selectedCandidates} / ${kpis.totalApplicants} selected` : 'Missing status'}
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white to-emerald-50/70 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-3">
          <div className="h-1.5 bg-gradient-to-r from-emerald-600 to-teal-500" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-500">Avg Screening Score</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {kpis.avgScreeningScore !== null ? kpis.avgScreeningScore.toFixed(1) : 'Unavailable'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.scoreSampleSize > 0 ? `n = ${kpis.scoreSampleSize} valid scores` : 'No valid scores'}
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-white to-amber-50/70 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-4">
          <div className="h-1.5 bg-gradient-to-r from-amber-500 to-orange-500" aria-hidden="true" />
          <div className="p-4">
            <div className="text-xs text-slate-500">Avg Experience</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
              {kpis.avgExperienceYears !== null ? `${kpis.avgExperienceYears.toFixed(1)} yrs` : 'Unavailable'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.experienceSampleSize > 0 ? `n = ${kpis.experienceSampleSize} valid rows` : 'No valid entries'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Analytics View Lens Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-xs overflow-x-auto" role="tablist">
          {[
            { id: 'all' as const, label: 'All charts' },
            { id: 'pipeline' as const, label: 'Pipeline & roles' },
            { id: 'candidates' as const, label: 'Candidates & scores' },
            { id: 'channels' as const, label: 'Departments & sources' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                tab === item.id
                  ? 'accent-gradient-bg accent-shadow text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div key={tab} className="space-y-6 anim-page">

      {/* PIPELINE & ROLES */}
      {showPipeline && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
            <ChartCard
              title="Applications by Job Role"
              subtitle="Total volume broken down by recruitment outcome"
              className="xl:col-span-2"
              unavailableReason={
                missingRole
                  ? 'Job_Role column is missing from this dataset.'
                  : roleMetrics.length === 0
                  ? 'No applicants match the active filters.'
                  : undefined
              }
            >
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={roleMetrics} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis type="category" dataKey="role" width={155} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Bar dataKey="selected" stackId="a" name="Selected" fill="#047857" />
                    <Bar dataKey="shortlisted" stackId="a" name="Shortlisted" fill="#1D4ED8" />
                    <Bar dataKey="pending" stackId="a" name="Pending" fill="#D97706" />
                    <Bar dataKey="rejected" stackId="a" name="Rejected" fill="#DC2626" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Recruitment Status Distribution"
              subtitle="Candidate share across hiring stages"
              unavailableReason={
                missingStatus
                  ? 'Recruitment_Status column is missing from this dataset.'
                  : statusDistribution.length === 0 || kpis.totalApplicants === 0
                  ? 'No applicants match the active filters.'
                  : undefined
              }
            >
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie data={statusDistribution} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={56} outerRadius={84} paddingAngle={2}>
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: unknown, n: unknown) => [`${v} candidates`, String(n)]}
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {statusDistribution.map((item) => (
                  <div key={item.status} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                      {item.status}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {item.count} <span className="text-slate-500">({item.percentage.toFixed(1)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            <ChartCard
              title="Monthly Application Trends"
              subtitle="Applications submitted and outcomes by month"
              unavailableReason={
                missingDate
                  ? 'Application_Date column is missing from this dataset.'
                  : monthlyTrends.length === 0
                  ? 'No valid dated applications match the active filters.'
                  : undefined
              }
            >
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={monthlyTrends} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Line type="monotone" dataKey="total" name="Total" stroke="#0F172A" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="selected" name="Selected" stroke="#047857" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="shortlisted" name="Shortlisted" stroke="#1D4ED8" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="pending" name="Pending" stroke="#D97706" strokeWidth={1.75} strokeDasharray="4 4" dot={{ r: 2.5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Selection Rate by Job Role"
              subtitle={`Selected ÷ Total role applicants (n < ${MIN_ROLE_SAMPLE_FOR_COMPARISON} shown in slate)`}
              unavailableReason={
                missingRole || missingStatus
                  ? 'Requires both Job_Role and Recruitment_Status columns.'
                  : selectionByRoleData.length === 0
                  ? 'No applicants match the active filters.'
                  : undefined
              }
            >
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={selectionByRoleData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis type="category" dataKey="role" width={155} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(v: unknown, _name: unknown, item: { payload?: { selected: number; total: number; reliableComparison: boolean } }) => {
                        const p = item?.payload;
                        return [
                          `${Number(v).toFixed(1)}% (${p?.selected ?? 0}/${p?.total ?? 0}${p && !p.reliableComparison ? ', low sample' : ''})`,
                          'Selection Rate',
                        ];
                      }}
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="selectionRate" name="Selection Rate %" radius={[0, 4, 4, 0]}>
                      {selectionByRoleData.map((entry) => (
                        <Cell key={entry.role} fill={entry.reliableComparison ? '#1D4ED8' : '#94A3B8'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        </div>
      )}

      {/* CANDIDATES & SCORES */}
      {showCandidates && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            <ChartCard
              title="Candidate Experience Distribution"
              subtitle="Applicant volume and status across experience bands"
              unavailableReason={
                missingExp
                  ? 'Experience column is missing from this dataset.'
                  : experienceDistribution.length === 0
                  ? 'No valid experience entries match the active filters.'
                  : undefined
              }
            >
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={experienceDistribution} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Bar dataKey="selected" stackId="e" name="Selected" fill="#047857" />
                    <Bar dataKey="shortlisted" stackId="e" name="Shortlisted" fill="#1D4ED8" />
                    <Bar dataKey="pending" stackId="e" name="Pending" fill="#D97706" />
                    <Bar dataKey="rejected" stackId="e" name="Rejected" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Screening Score Analysis"
              subtitle="Applicant count by score band and average score by outcome"
              unavailableReason={
                missingScore
                  ? 'Screening_Score column is missing from this dataset.'
                  : kpis.scoreSampleSize === 0
                  ? 'No valid screening scores (0–100) match the active filters.'
                  : undefined
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-[250px] w-full">
                  <div className="text-xs font-medium text-slate-600 mb-2">Distribution by score band</div>
                  <ResponsiveContainer width="100%" height="90%" minWidth={0}>
                    <BarChart data={scoreDistribution} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                      <Bar dataKey="total" name="Applicants" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-[250px] w-full">
                  <div className="text-xs font-medium text-slate-600 mb-2">Avg score by status</div>
                  <ResponsiveContainer width="100%" height="90%" minWidth={0}>
                    <BarChart data={scoreByStatus} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} width={30} />
                      <Tooltip
                        formatter={(v: unknown, _n: unknown, item: { payload?: { count: number } }) => [
                          `${Number(v).toFixed(1)} / 100 (n = ${item?.payload?.count ?? 0})`,
                          'Average Score',
                        ]}
                        contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }}
                      />
                      <Bar dataKey="avgScore" name="Avg Score" radius={[4, 4, 0, 0]}>
                        {scoreByStatus.map((s) => (
                          <Cell key={s.status} fill={s.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
            <ChartCard
              title="Experience vs Screening Score"
              subtitle="Each point represents one candidate colored by recruitment outcome"
              className="xl:col-span-2"
              unavailableReason={
                missingExp || missingScore || scatterPoints.length === 0
                  ? 'Requires valid Experience and Screening_Score values.'
                  : undefined
              }
            >
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ScatterChart margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      dataKey="experience"
                      name="Experience"
                      unit=" yrs"
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="score"
                      name="Score"
                      domain={[30, 100]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      width={34}
                    />
                    <ZAxis range={[45, 45]} />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ payload }) => {
                        const pt = payload?.[0]?.payload as
                          | { candidateId: string; name: string; role: string; experience: number; score: number; status: string }
                          | undefined;
                        if (!pt) return null;
                        return (
                          <div className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs shadow-sm space-y-0.5">
                            <div className="font-semibold text-slate-900">{pt.name} ({pt.candidateId})</div>
                            <div className="text-slate-600">{pt.role}</div>
                            <div className="font-mono tabular-nums text-slate-800">
                              {pt.experience} yrs · Score {pt.score} · {pt.status}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={scatterPoints} name="Candidates">
                      {scatterPoints.map((pt, i) => (
                        <Cell key={`${pt.candidateId}-${i}`} fill={pt.color} fillOpacity={0.85} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
                {[
                  { label: 'Selected', color: '#047857' },
                  { label: 'Shortlisted', color: '#1D4ED8' },
                  { label: 'Pending', color: '#D97706' },
                  { label: 'Rejected', color: '#DC2626' },
                ].map((l) => (
                  <span key={l.label} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} aria-hidden="true" />
                    {l.label}
                  </span>
                ))}
              </div>
            </ChartCard>

            <ChartCard title="Hiring Funnel Conversion" subtitle="Stage-by-stage progression in active view">
              <div className="space-y-4 pt-2">
                {funnelStages.map((stage) => (
                  <div key={stage.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{stage.label}</span>
                      <span className="font-mono tabular-nums text-slate-900 font-semibold">
                        {stage.count} ({stage.sharePct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-md overflow-hidden">
                      <div
                        className="h-full rounded-md transition-all duration-300"
                        style={{
                          width: `${Math.max(stage.count > 0 ? 4 : 0, stage.sharePct)}%`,
                          backgroundColor: stage.color,
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500">{stage.note}</div>
                  </div>
                ))}
              </div>
            </ChartCard>
          </div>
        </div>
      )}

      {/* DEPARTMENTS & SOURCES */}
      {showChannels && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          <ChartCard
            title="Applications & Selection by Source"
            subtitle="Channel volume (bars) vs selection rate % (line)"
            unavailableReason={
              missingSource || sourceMetrics.length === 0
                ? 'Source column is missing or no applicants match the active filters.'
                : undefined
            }
          >
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={sourceMetrics} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="source" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} width={32} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} width={40} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Bar yAxisId="left" dataKey="total" name="Applicants" fill="#0F172A" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="left" dataKey="selected" name="Selected" fill="#047857" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="selectionRate" name="Selection Rate %" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Applications by Department"
            subtitle="Hiring demand and outcomes across organizational teams"
            unavailableReason={
              missingDept || departmentMetrics.length === 0
                ? 'Department column is missing or no applicants match the active filters.'
                : undefined
            }
          >
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={departmentMetrics} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Bar dataKey="selected" stackId="d" name="Selected" fill="#047857" />
                  <Bar dataKey="shortlisted" stackId="d" name="Shortlisted" fill="#1D4ED8" />
                  <Bar dataKey="pending" stackId="d" name="Pending" fill="#D97706" />
                  <Bar dataKey="rejected" stackId="d" name="Rejected" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}
      </div>
    </div>
  );
}
