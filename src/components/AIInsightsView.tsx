import React, { useMemo, useState } from 'react';
import { AlertCircle, Info, RefreshCw, Send, Sparkles } from 'lucide-react';
import type { AIInsightResponse, DatasetAnalytics } from '../types/logistics';
import { buildSummaryPayloadForAI } from '../utils/analytics';

interface AIInsightsViewProps {
  analytics: DatasetAnalytics;
  cachedInsights: AIInsightResponse | null;
  cachedAt: string | null;
  onInsightsGenerated: (insights: AIInsightResponse, generatedAt: string) => void;
}

export function AIInsightsView({
  analytics,
  cachedInsights,
  cachedAt,
  onInsightsGenerated,
}: AIInsightsViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const summaryPayload = useMemo(() => buildSummaryPayloadForAI(analytics), [analytics]);
  const { comparison, currency, kpiDefinitions, kpis, quality } = analytics;

  const generateInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: summaryPayload }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
      }
      onInsightsGenerated(data.insights, data.generatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI insights right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    setAsking(true);
    setAskError(null);
    try {
      const response = await fetch('/api/insights/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: summaryPayload, question: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
      }
      setQaHistory((prev) => [{ q: trimmed, a: data.answer }, ...prev]);
      setQuestion('');
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to answer question right now.');
    } finally {
      setAsking(false);
    }
  };

  const hasReliabilityWarnings =
    !comparison.hasReliablePartnerComparison ||
    !comparison.hasReliableCityComparison ||
    !comparison.topOnTimePartner ||
    currency.source === 'unspecified' ||
    kpis.onTimeSampleSize === 0;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            AI-powered operational insights
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Strictly grounded in calculated metrics for{' '}
            <span className="font-mono text-slate-700">{quality.filename}</span>
            <span aria-hidden="true"> · </span>
            {currency.label}
          </p>
        </div>

        <button
          type="button"
          onClick={generateInsights}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 self-start sm:self-auto"
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              Analyzing dataset…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {cachedInsights ? 'Regenerate insights' : 'Generate AI insights'}
            </>
          )}
        </button>
      </div>

      {/* Reliability & Comparison Guard Banner */}
      {hasReliabilityWarnings && (
        <section className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-1.5 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Data reliability &amp; comparison notices</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-amber-800">
            {!comparison.topOnTimePartner && <li>{comparison.topPartnerMessage}</li>}
            {!comparison.hasReliablePartnerComparison && <li>{comparison.partnerComparisonNote}</li>}
            {!comparison.hasReliableCityComparison && <li>{comparison.cityComparisonNote}</li>}
            {kpis.onTimeSampleSize === 0 && (
              <li>
                On-time delivery % is unavailable because no rows contain both a valid Expected_Delivery_Date and Actual_Delivery_Date.
              </li>
            )}
            {currency.source === 'unspecified' && (
              <li>
                Shipping cost currency is not specified in the CSV headers, cells, or a Currency column; amounts are shown without assuming USD/$.
              </li>
            )}
          </ul>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!cachedInsights && !loading && (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-6 h-6 text-brand-700 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Ready to analyze {quality.uniqueRows.toLocaleString()} unique orders
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            Click <span className="font-medium text-slate-900">Generate AI insights</span> to produce a grounded briefing honoring exact denominators, distinct order statuses, strict date-based on-time checks, currency labels, and partner eligibility rules.
          </p>
        </section>
      )}

      {loading && !cachedInsights && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-4 w-40 bg-slate-200 rounded animate-pulse" />
          <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-5/6 bg-slate-100 rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>
      )}

      {cachedInsights && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-slate-900">Executive summary</h2>
              {cachedAt && (
                <span className="text-xs font-mono text-slate-400">
                  {new Date(cachedAt).toLocaleString()}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{cachedInsights.summary}</p>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Which cities have more delivery delays?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {cachedInsights.delayedCities}
              </p>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Which delivery partners perform better?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {cachedInsights.partnerPerformance}
              </p>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Where are shipping costs higher?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {cachedInsights.shippingCosts}
              </p>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Operational problems identified
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700 list-disc pl-5">
                {cachedInsights.operationalProblems.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">{item}</li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Recommended improvements
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700 list-disc pl-5">
                {cachedInsights.recommendations.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">{item}</li>
                ))}
              </ul>
            </section>
          </div>

          {cachedInsights.dataLimitations.length > 0 && (
            <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">
                Data limitations &amp; quality caveats
              </h3>
              <ul className="space-y-1 text-xs text-slate-600 list-disc pl-5">
                {cachedInsights.dataLimitations.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Ask a grounded follow-up question */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Ask a question about this dataset
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Answers are restricted strictly to the computed statistics, formulas, and currency metadata from your active CSV.
          </p>
        </div>

        <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., How is delivery success rate calculated and which partner has the most delays?"
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 focus:bg-white"
            maxLength={600}
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            {asking ? 'Answering…' : 'Ask'}
          </button>
        </form>

        {askError && (
          <p role="alert" className="text-xs text-red-700">{askError}</p>
        )}

        {qaHistory.length > 0 && (
          <div className="divide-y divide-slate-100 pt-2">
            {qaHistory.map((item, idx) => (
              <div key={idx} className="py-3 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900">{item.q}</p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{item.a}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Transparent KPI Definitions & Calculation Denominators */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              KPI definitions &amp; calculation denominators
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exact formulas verified from your uploaded CSV and passed to AI Insights.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 whitespace-nowrap">
            Top partner: {comparison.topOnTimePartner ? comparison.topOnTimePartner.partner : 'None assigned'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-2.5 px-5 whitespace-nowrap">Metric</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Calculated value</th>
                <th className="py-2.5 px-4">Denominator / basis</th>
                <th className="py-2.5 px-5">Definition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kpiDefinitions.map((def) => (
                <tr key={def.key} className="align-top hover:bg-slate-50/60">
                  <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                    {def.label}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                    {def.valueDisplay}
                  </td>
                  <td className="py-3 px-4 text-slate-600 leading-relaxed">
                    {def.denominator}
                  </td>
                  <td className="py-3 px-5 text-slate-600 leading-relaxed">
                    <span className="font-mono text-[11px] text-slate-800 block mb-0.5">
                      {def.formula}
                    </span>
                    {def.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
