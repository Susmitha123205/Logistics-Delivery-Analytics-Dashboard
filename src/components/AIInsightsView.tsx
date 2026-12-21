import React, { useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import {
  DataQualityReport,
  FilterState,
  FilteredAnalytics,
  RecruitmentInsights,
} from '../types/recruitment';
import { buildRecruitmentSummaryForAI } from '../utils/recruitmentAnalytics';

interface AIInsightsViewProps {
  analytics: FilteredAnalytics;
  quality: DataQualityReport;
  filters: FilterState;
}

interface QaItem {
  question: string;
  answer: string;
}

const SUGGESTED_QUESTIONS = [
  'Which job role has the lowest selection rate with a reliable sample size?',
  'How do average screening scores compare between Selected and Rejected candidates?',
  'Where is the largest pending backlog right now?',
];

export function AIInsightsView({ analytics, quality, filters }: AIInsightsViewProps) {
  const [insights, setInsights] = useState<RecruitmentInsights | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [qaHistory, setQaHistory] = useState<QaItem[]>([]);

  const activeFilterCount = Object.values(filters).filter((v) => v && v !== 'ALL').length;

  const generateInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = buildRecruitmentSummaryForAI(analytics, quality, filters);
      const res = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Failed to generate AI insights.');
        return;
      }
      setInsights(data.insights);
      setGeneratedAt(data.generatedAt);
    } catch {
      setError('Unable to reach the insights server. Please verify the app server is running.');
    } finally {
      setLoading(false);
    }
  };

  const askQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAsking(true);
    setAskError(null);
    try {
      const summary = buildRecruitmentSummaryForAI(analytics, quality, filters);
      const res = await fetch('/api/insights/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary, question: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAskError(data?.error || 'Failed to answer question.');
        return;
      }
      setQaHistory((prev) => [{ question: trimmed, answer: data.answer }, ...prev]);
      setQuestion('');
    } catch {
      setAskError('Unable to reach the insights server.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="hero-gradient-bg bg-grid-subtle text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-lg anim-card">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-lg font-bold tracking-tight text-white">
            Automated Recruitment Insights
          </h2>
          <p className="text-xs text-white/80 leading-relaxed">
            Insights are generated on the server strictly from your currently filtered metrics (
            <span className="font-mono tabular-nums font-semibold text-white">
              {analytics.kpis.totalApplicants}
            </span>{' '}
            applicants{activeFilterCount > 0 ? `, ${activeFilterCount} filter(s) active` : ''}). Every claim cites exact counts and denominators — no fabricated findings.
          </p>
        </div>
        <button
          type="button"
          onClick={generateInsights}
          disabled={loading || analytics.kpis.totalApplicants === 0}
          className="inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 rounded-lg shadow-md whitespace-nowrap disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-brand-700" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 text-brand-700" aria-hidden="true" />
          )}
          {loading ? 'Analyzing dataset…' : insights ? 'Regenerate briefing' : 'Generate AI briefing'}
        </button>
      </section>

      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {insights ? (
        <div className="space-y-5">
          <section className="bg-gradient-to-br from-white via-white to-brand-50/70 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-1">
            <div className="h-1 w-full accent-gradient-bg" aria-hidden="true" />
            <div className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Executive summary</h3>
                {generatedAt && (
                  <span className="text-xs text-slate-500 font-mono">
                    Generated {new Date(generatedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{insights.executiveSummary}</p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-gradient-to-br from-white via-white to-emerald-50/50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-2">
              <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500" aria-hidden="true" />
              <div className="p-5 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Highest-volume job roles</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{insights.topApplicationRoles}</p>
              </div>
            </section>
            <section className="bg-gradient-to-br from-white via-white to-rose-50/50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-3">
              <div className="h-1 w-full bg-gradient-to-r from-rose-500 to-red-600" aria-hidden="true" />
              <div className="p-5 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Positions with low selection rates</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{insights.lowSelectionRoles}</p>
              </div>
            </section>
          </div>

          <section className="bg-gradient-to-br from-white via-white to-brand-50/50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-4">
            <div className="h-1 w-full accent-gradient-bg" aria-hidden="true" />
            <div className="p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">Screening score performance</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{insights.screeningAnalysis}</p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-gradient-to-br from-white via-white to-amber-50/50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-5">
              <div className="h-1 w-full bg-gradient-to-r from-amber-400 to-orange-500" aria-hidden="true" />
              <div className="p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">Recruitment bottlenecks</h3>
                <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {insights.bottlenecks.map((item, i) => (
                    <li key={i} className="leading-relaxed">{item}</li>
                  ))}
                </ul>
              </div>
            </section>
            <section className="bg-gradient-to-br from-white via-white to-emerald-50/50 border border-slate-200 rounded-xl overflow-hidden card-interactive anim-card stagger-6">
              <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-cyan-500" aria-hidden="true" />
              <div className="p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">Recommended improvements</h3>
                <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {insights.recommendations.map((item, i) => (
                    <li key={i} className="leading-relaxed">{item}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2 anim-card">
            <h3 className="text-sm font-semibold text-slate-900">Data limitations &amp; sample caveats</h3>
            <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5">
              {insights.dataLimitations.map((item, i) => (
                <li key={i} className="leading-relaxed">{item}</li>
              ))}
            </ul>
          </section>
        </div>
      ) : (
        !loading && (
          <section className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2 anim-card">
            <p className="text-sm font-medium text-slate-900">No briefing generated yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click <strong>Generate AI briefing</strong> to analyze hiring demand, low selection rates, bottlenecks, and screening score correlation from your current dataset.
            </p>
          </section>
        )
      )}

      {/* Ask a grounded question */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Ask a question about your dataset</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Answers use only the computed summary metrics for the active filter selection.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={asking || analytics.kpis.totalApplicants === 0}
              onClick={() => askQuestion(q)}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 text-slate-700 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={600}
            placeholder="e.g., Which experience band has the highest selection rate?"
            className="flex-1 h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
          <button
            type="submit"
            disabled={asking || !question.trim() || analytics.kpis.totalApplicants === 0}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium text-white accent-gradient-bg accent-shadow hover:opacity-95 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            {asking ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            Ask
          </button>
        </form>

        {askError && (
          <div role="alert" className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg anim-pop">
            {askError}
          </div>
        )}

        {qaHistory.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {qaHistory.map((item, idx) => (
              <div key={`${item.question}-${idx}`} className="p-4 rounded-xl bg-gradient-to-br from-slate-50 to-brand-50/40 border border-slate-200/80 space-y-1 anim-pop">
                <div className="text-xs font-semibold text-brand-700">{item.question}</div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{item.answer}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* KPI Definitions & Formulas Audit Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">KPI definitions &amp; calculation audit</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Exact formulas and denominators shared across the dashboard cards, charts, and AI briefing.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <th className="px-5 py-2.5">Metric</th>
                <th className="px-4 py-2.5">Current Value</th>
                <th className="px-4 py-2.5">Formula</th>
                <th className="px-5 py-2.5">Denominator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analytics.kpiDefinitions.map((def) => (
                <tr key={def.key}>
                  <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">{def.label}</td>
                  <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {def.valueDisplay}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{def.formula}</td>
                  <td className="px-5 py-3 text-slate-600">{def.denominator}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
