import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Info } from 'lucide-react';
import type { DatasetAnalytics } from '../types/logistics';
import { formatCurrency } from '../utils/analytics';
import { ChartCard } from './ChartCard';
import type { NavTab } from './Sidebar';

interface OverviewViewProps {
  analytics: DatasetAnalytics;
  onNavigate: (tab: NavTab) => void;
}

const STATUS_COLORS: Record<string, string> = {
  Delivered: '#047857',
  Delayed: '#dc2626',
  Pending: '#d97706',
  Cancelled: '#64748b',
  Other: '#1d4ed8',
  Unknown: '#94a3b8',
};

interface KpiItem {
  label: string;
  value: string;
  detail: string;
  accent?: 'default' | 'success' | 'danger' | 'warning';
}

export function OverviewView({ analytics, onNavigate }: OverviewViewProps) {
  const {
    kpis,
    quality,
    currency,
    comparison,
    monthlyTrends,
    statusBreakdown,
    cityMetrics,
    onTimeVsDelayed,
  } = analytics;

  const costLabelSuffix = currency.code ? '' : ' (currency unspecified)';

  const kpiItems: KpiItem[] = [
    {
      label: 'Total orders',
      value: kpis.totalOrders.toLocaleString(),
      detail:
        quality.duplicateRowCount > 0
          ? `${quality.totalRows} CSV rows − ${quality.duplicateRowCount} duplicate(s)`
          : `All ${quality.totalRows.toLocaleString()} unique CSV rows`,
    },
    {
      label: 'Delivered orders',
      value: kpis.deliveredOrders !== null ? kpis.deliveredOrders.toLocaleString() : 'Unavailable',
      detail:
        kpis.deliveredOrders !== null && kpis.totalOrders > 0
          ? `${kpis.deliveredOrders}/${kpis.totalOrders} unique orders (${((kpis.deliveredOrders / kpis.totalOrders) * 100).toFixed(1)}%)`
          : 'Requires Delivery_Status column',
      accent: kpis.deliveredOrders !== null ? 'success' : 'default',
    },
    {
      label: 'Pending orders',
      value: kpis.pendingOrders !== null ? kpis.pendingOrders.toLocaleString() : 'Unavailable',
      detail:
        kpis.pendingOrders !== null && kpis.totalOrders > 0
          ? `${kpis.pendingOrders}/${kpis.totalOrders} unique orders (${((kpis.pendingOrders / kpis.totalOrders) * 100).toFixed(1)}%)`
          : 'Requires Delivery_Status column',
      accent: kpis.pendingOrders !== null ? 'warning' : 'default',
    },
    {
      label: 'Delayed orders',
      value: kpis.delayedOrders !== null ? kpis.delayedOrders.toLocaleString() : 'Unavailable',
      detail:
        kpis.delayedOrders !== null && kpis.totalOrders > 0
          ? `${kpis.delayedOrders}/${kpis.totalOrders} unique orders (${((kpis.delayedOrders / kpis.totalOrders) * 100).toFixed(1)}%)`
          : 'Requires Delivery_Status column',
      accent: kpis.delayedOrders !== null && kpis.delayedOrders > 0 ? 'danger' : 'default',
    },
    {
      label: 'Average delivery time',
      value: kpis.avgDeliveryDays !== null ? `${kpis.avgDeliveryDays.toFixed(2)} days` : 'Unavailable',
      detail: kpis.hasDeliveryTimeData
        ? `Across ${kpis.deliveryTimeSampleSize} valid Order → Delivery pairs`
        : 'Requires Order_Date & delivery date',
    },
    {
      label: 'On-time delivery',
      value: kpis.onTimeDeliveryPct !== null ? `${kpis.onTimeDeliveryPct.toFixed(1)}%` : 'Unavailable',
      detail:
        kpis.onTimeSampleSize > 0
          ? `${kpis.onTimeCount}/${kpis.onTimeSampleSize} valid Expected vs Actual dates`
          : 'Requires valid Expected & Actual dates',
    },
    {
      label: 'Total shipping cost',
      value: kpis.hasCostData ? formatCurrency(kpis.totalShippingCost, currency) : 'Unavailable',
      detail: kpis.hasCostData
        ? `Avg ${formatCurrency(kpis.avgShippingCost, currency)} (${kpis.costSampleSize} rows)${costLabelSuffix}`
        : 'Requires valid Shipping_Cost values',
    },
    {
      label: 'Delivery success rate',
      value: kpis.deliverySuccessRate !== null ? `${kpis.deliverySuccessRate.toFixed(1)}%` : 'Unavailable',
      detail:
        kpis.deliverySuccessRate !== null && kpis.completedDeliveriesCount !== null
          ? `(${kpis.deliveredOrders} Delivered + ${kpis.delayedOrders} Delayed) / ${kpis.totalOrders} orders`
          : 'Requires Delivery_Status column',
    },
  ];

  const hasIssues =
    quality.duplicateRowCount > 0 ||
    quality.totalMissingCells > 0 ||
    quality.totalInvalidCells > 0 ||
    quality.missingColumns.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Delivery overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 tabular-nums">
            {quality.filename}
            <span aria-hidden="true"> · </span>
            {quality.uniqueRows.toLocaleString()} unique orders
            <span aria-hidden="true"> · </span>
            {quality.completenessScore}% completeness
            <span aria-hidden="true"> · </span>
            {currency.label}
            {kpis.cancelledOrders !== null && (
              <>
                <span aria-hidden="true"> · </span>
                {kpis.cancelledOrders} cancelled
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('insights')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-blue-900 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          View AI insights
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {hasIssues && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-blue-50/70 border border-blue-200/80 rounded-lg text-xs sm:text-sm text-slate-700">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Quality check detected{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {quality.duplicateRowCount}
              </span>{' '}
              duplicate rows,{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {quality.totalMissingCells}
              </span>{' '}
              missing cells,{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {quality.totalInvalidCells}
              </span>{' '}
              invalid values
              {quality.missingColumns.length > 0 && (
                <>
                  , and{' '}
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {quality.missingColumns.length}
                  </span>{' '}
                  missing optional columns
                </>
              )}
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="text-xs font-medium text-brand-700 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Open quality report
          </button>
        </div>
      )}

      {/* 8 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiItems.map((item) => {
          const valueColor =
            item.accent === 'success'
              ? 'text-emerald-700'
              : item.accent === 'danger'
              ? 'text-red-700'
              : item.accent === 'warning'
              ? 'text-amber-700'
              : 'text-slate-900';

          return (
            <div
              key={item.label}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2"
            >
              <span className="text-xs font-medium text-slate-500">{item.label}</span>
              <span
                className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                  item.value === 'Unavailable' ? 'text-slate-400 text-lg' : valueColor
                }`}
              >
                {item.value}
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">{item.detail}</span>
            </div>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          className="lg:col-span-2"
          title="Monthly delivery trend"
          subtitle="Order volume, delivered, delayed, and cancelled counts grouped by Order_Date month"
          unavailableReason={
            monthlyTrends.length === 0
              ? 'Monthly trend analysis requires valid dates in the Order_Date column.'
              : undefined
          }
          missingColumns={monthlyTrends.length === 0 ? ['Order_Date'] : undefined}
        >
          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={monthlyTrends} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total orders"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="delivered"
                  name="Delivered"
                  stroke="#047857"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="delayed"
                  name="Delayed"
                  stroke="#dc2626"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Delivery status breakdown"
          subtitle={`Delivered, delayed, pending, and cancelled across ${kpis.totalOrders} unique orders`}
          unavailableReason={
            statusBreakdown.length === 0
              ? 'Status distribution requires the Delivery_Status column.'
              : undefined
          }
          missingColumns={statusBreakdown.length === 0 ? ['Delivery_Status'] : undefined}
        >
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {statusBreakdown.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] ?? '#64748b'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [`${String(value)} orders`, String(name)]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {statusBreakdown.map((item) => (
              <div key={item.status} className="flex items-center justify-between py-1.5 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[item.status] ?? '#64748b' }}
                    aria-hidden="true"
                  />
                  <span>{item.status}</span>
                </div>
                <span className="font-mono text-slate-900 tabular-nums">
                  {item.count.toLocaleString()} ({item.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Bottom Summary Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Cities with most delayed deliveries"
          subtitle={
            comparison.missingCityOrders > 0
              ? `Ranked by delayed count · ${comparison.missingCityOrders} orders missing Customer_City`
              : 'Ranked by delayed count from Customer_City'
          }
          action={
            cityMetrics.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-brand-700 hover:underline whitespace-nowrap"
              >
                Full breakdown
              </button>
            ) : undefined
          }
          unavailableReason={
            cityMetrics.length === 0 ? 'City delay ranking requires the Customer_City column.' : undefined
          }
          missingColumns={cityMetrics.length === 0 ? ['Customer_City'] : undefined}
        >
          {!comparison.hasReliableCityComparison && cityMetrics.length > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
              {comparison.cityComparisonNote}
            </p>
          )}
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-4">City</th>
                  <th className="py-2 px-3 text-right">Orders</th>
                  <th className="py-2 px-3 text-right">Delayed</th>
                  <th className="py-2 pl-3 text-right">Delay rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {cityMetrics.slice(0, 6).map((row) => (
                  <tr key={row.city} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.city}
                      {!row.hasSufficientSample && (
                        <span className="ml-1.5 text-[11px] font-normal text-amber-700">
                          (n&lt;{comparison.minOrdersForComparison})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.total}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-red-700 tabular-nums">
                      {row.delayed}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {row.delayRate !== null ? `${row.delayRate.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          title="On-time vs late (date-verified)"
          subtitle="Strictly compares valid Expected_Delivery_Date vs Actual_Delivery_Date pairs only"
          unavailableReason={
            onTimeVsDelayed.denominator === 0
              ? 'Requires both valid Expected_Delivery_Date and Actual_Delivery_Date columns (no fallback to Delivery_Status).'
              : undefined
          }
          missingColumns={
            onTimeVsDelayed.denominator === 0
              ? ['Expected_Delivery_Date', 'Actual_Delivery_Date']
              : undefined
          }
        >
          <div className="space-y-5 pt-2">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-emerald-700">On-time (Actual ≤ Expected)</span>
                <span className="font-mono text-slate-900 tabular-nums">
                  {onTimeVsDelayed.onTime}/{onTimeVsDelayed.denominator} ({onTimeVsDelayed.onTimePct ?? 0}%)
                </span>
              </div>
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${onTimeVsDelayed.onTimePct ?? 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-red-700">Late (Actual &gt; Expected)</span>
                <span className="font-mono text-slate-900 tabular-nums">
                  {onTimeVsDelayed.late}/{onTimeVsDelayed.denominator} ({onTimeVsDelayed.latePct ?? 0}%)
                </span>
              </div>
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 rounded-full transition-all"
                  style={{ width: `${onTimeVsDelayed.latePct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
              <div>
                <span className="text-slate-500">Top on-time partner: </span>
                <span className={comparison.topOnTimePartner ? 'font-semibold text-slate-900' : 'text-amber-800'}>
                  {comparison.topPartnerMessage}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Not evaluated (missing Expected or Actual date): </span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {onTimeVsDelayed.notEvaluated}
                </span>
              </div>
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
