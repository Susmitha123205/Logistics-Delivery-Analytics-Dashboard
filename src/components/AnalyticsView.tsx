import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import type { DatasetAnalytics } from '../types/logistics';
import { formatAxisCost, formatCurrency } from '../utils/analytics';
import { ChartCard } from './ChartCard';

interface AnalyticsViewProps {
  analytics: DatasetAnalytics;
}

export function AnalyticsView({ analytics }: AnalyticsViewProps) {
  const {
    cityMetrics,
    warehouseMetrics,
    partnerMetrics,
    monthlyTrends,
    paymentMetrics,
    costByDistanceBands,
    kpis,
    quality,
    currency,
    comparison,
  } = analytics;

  const cityCostData = [...cityMetrics]
    .filter((c) => c.avgShippingCost !== null)
    .sort((a, b) => (b.avgShippingCost ?? 0) - (a.avgShippingCost ?? 0))
    .slice(0, 10);

  const summaryKpis = [
    {
      label: 'Total orders',
      value: kpis.totalOrders.toLocaleString(),
      detail: `${quality.totalRows} rows − ${quality.duplicateRowCount} duplicate(s)`,
      color: 'text-slate-900',
    },
    {
      label: 'Delivered orders',
      value: kpis.deliveredOrders !== null ? kpis.deliveredOrders.toLocaleString() : 'Unavailable',
      detail:
        kpis.deliveredOrders !== null && kpis.totalOrders > 0
          ? `${kpis.deliveredOrders}/${kpis.totalOrders} (${((kpis.deliveredOrders / kpis.totalOrders) * 100).toFixed(1)}%)`
          : 'Requires Delivery_Status',
      color: kpis.deliveredOrders !== null ? 'text-emerald-700' : 'text-slate-400',
    },
    {
      label: 'Delayed orders',
      value: kpis.delayedOrders !== null ? kpis.delayedOrders.toLocaleString() : 'Unavailable',
      detail:
        kpis.delayedOrders !== null && kpis.totalOrders > 0
          ? `${kpis.delayedOrders}/${kpis.totalOrders} (${((kpis.delayedOrders / kpis.totalOrders) * 100).toFixed(1)}%)`
          : 'Requires Delivery_Status',
      color: kpis.delayedOrders !== null && kpis.delayedOrders > 0 ? 'text-red-700' : 'text-slate-900',
    },
    {
      label: 'On-time delivery',
      value: kpis.onTimeDeliveryPct !== null ? `${kpis.onTimeDeliveryPct.toFixed(1)}%` : 'Unavailable',
      detail:
        kpis.onTimeSampleSize > 0
          ? `${kpis.onTimeCount}/${kpis.onTimeSampleSize} valid date pairs`
          : 'Requires Expected & Actual dates',
      color: kpis.onTimeDeliveryPct !== null ? 'text-brand-700' : 'text-slate-400',
    },
    {
      label: 'Avg delivery time',
      value: kpis.avgDeliveryDays !== null ? `${kpis.avgDeliveryDays.toFixed(2)} days` : 'Unavailable',
      detail: kpis.hasDeliveryTimeData
        ? `${kpis.deliveryTimeSampleSize} valid date pairs`
        : 'Requires Order & Delivery dates',
      color: kpis.avgDeliveryDays !== null ? 'text-slate-900' : 'text-slate-400',
    },
  ];

  const costUnitSubtitle = currency.code ? currency.label : 'Currency unspecified in dataset';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Operational &amp; cost analytics
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1 tabular-nums">
          Dynamic metrics for <span className="font-mono text-slate-700">{quality.filename}</span>
          <span aria-hidden="true"> · </span>
          {quality.uniqueRows.toLocaleString()} unique orders
          <span aria-hidden="true"> · </span>
          {currency.label}
          <span aria-hidden="true"> · </span>
          {quality.isSample ? 'Sample dataset' : 'Uploaded dataset'}
        </p>
      </div>

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {summaryKpis.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-1.5"
          >
            <span className="text-xs font-medium text-slate-500">{item.label}</span>
            <span
              className={`font-mono font-semibold tracking-tight tabular-nums ${
                item.value === 'Unavailable' ? 'text-base text-slate-400' : `text-xl ${item.color}`
              }`}
            >
              {item.value}
            </span>
            <span className="text-[11px] text-slate-500">{item.detail}</span>
          </div>
        ))}
      </div>

      {/* Status distinction line */}
      {kpis.hasStatusData && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 tabular-nums">
          <span className="font-medium text-slate-900">Status breakdown ({kpis.totalOrders} total):</span>
          <span className="text-emerald-700 font-medium">{kpis.deliveredOrders} Delivered</span>
          <span className="text-red-700 font-medium">{kpis.delayedOrders} Delayed</span>
          <span className="text-amber-700 font-medium">{kpis.pendingOrders} Pending</span>
          <span className="text-slate-600 font-medium">{kpis.cancelledOrders} Cancelled</span>
          {(kpis.otherOrUnknownOrders ?? 0) > 0 && (
            <span className="text-slate-500">{kpis.otherOrUnknownOrders} Other/Unknown</span>
          )}
        </div>
      )}

      {/* Monthly Delivery Trends */}
      <ChartCard
        title="Monthly delivery trends"
        subtitle="Total, delivered, delayed, and pending order volume grouped by Order_Date month"
        unavailableReason={
          monthlyTrends.length === 0
            ? 'Monthly delivery trends require valid dates in the Order_Date column.'
            : undefined
        }
        missingColumns={monthlyTrends.length === 0 ? ['Order_Date'] : undefined}
      >
        <div className="h-[270px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={monthlyTrends} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="monthLabel" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
              <Line type="monotone" dataKey="total" name="Total orders" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 3.5 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="delivered" name="Delivered" stroke="#047857" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="delayed" name="Delayed" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* City-wise + Partner performance */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="City-wise delivery performance"
          subtitle={
            comparison.missingCityOrders > 0
              ? `Delivered, delayed, pending & cancelled · ${comparison.missingCityOrders} orders missing Customer_City`
              : 'Delivered, delayed, pending, and cancelled shipments by Customer_City'
          }
          unavailableReason={cityMetrics.length === 0 ? 'Requires Customer_City column.' : undefined}
          missingColumns={cityMetrics.length === 0 ? ['Customer_City'] : undefined}
        >
          {!comparison.hasReliableCityComparison && cityMetrics.length > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
              {comparison.cityComparisonNote}
            </p>
          )}
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={cityMetrics.slice(0, 10)} margin={{ top: 8, right: 12, left: -14, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="city" tick={{ fill: '#475569', fontSize: 11 }} angle={-25} textAnchor="end" interval={0} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Bar dataKey="delivered" name="Delivered" stackId="a" fill="#047857" />
                <Bar dataKey="delayed" name="Delayed" stackId="a" fill="#dc2626" />
                <Bar dataKey="pending" name="Pending" stackId="a" fill="#d97706" />
                <Bar dataKey="cancelled" name="Cancelled" stackId="a" fill="#64748b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Delivery partner performance"
          subtitle="Date-verified on-time rate (%) vs average delivery days per carrier"
          unavailableReason={partnerMetrics.length === 0 ? 'Requires Delivery_Partner column.' : undefined}
          missingColumns={partnerMetrics.length === 0 ? ['Delivery_Partner'] : undefined}
        >
          {(!comparison.hasReliablePartnerComparison || !comparison.topOnTimePartner) && partnerMetrics.length > 0 && (
            <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {!comparison.topOnTimePartner ? comparison.topPartnerMessage : comparison.partnerComparisonNote}
              </span>
            </div>
          )}
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart data={partnerMetrics} margin={{ top: 8, right: 12, left: -10, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="partner" tick={{ fill: '#475569', fontSize: 11 }} angle={-15} textAnchor="end" interval={0} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis yAxisId="left" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}d`} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar yAxisId="left" dataKey="onTimeRate" name="On-time rate (%)" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={42} />
                <Line yAxisId="right" type="monotone" dataKey="avgDeliveryDays" name="Avg days" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Warehouse + Shipping Cost */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="Warehouse-wise order performance"
          subtitle={
            comparison.missingWarehouseOrders > 0
              ? `Total vs delayed · ${comparison.missingWarehouseOrders} orders missing Warehouse`
              : 'Shipment volume and delayed orders across fulfillment hubs'
          }
          unavailableReason={warehouseMetrics.length === 0 ? 'Requires Warehouse column.' : undefined}
          missingColumns={warehouseMetrics.length === 0 ? ['Warehouse'] : undefined}
        >
          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={warehouseMetrics} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="warehouse" tick={{ fill: '#475569', fontSize: 11 }} angle={-18} textAnchor="end" interval={0} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Bar dataKey="total" name="Total orders" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                <Bar dataKey="delayed" name="Delayed orders" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Shipping cost analysis by city"
          subtitle={
            kpis.avgCostPerKm !== null
              ? `Average shipping cost per city · Network avg ${formatCurrency(kpis.avgCostPerKm, currency)}/km · ${costUnitSubtitle}`
              : `Average shipping cost per city · ${costUnitSubtitle}`
          }
          unavailableReason={
            !kpis.hasCostData || cityCostData.length === 0
              ? 'Requires both Customer_City and Shipping_Cost columns with valid numeric values.'
              : undefined
          }
          missingColumns={
            !kpis.hasCostData || cityCostData.length === 0
              ? [
                  ...(!kpis.hasCostData ? ['Shipping_Cost'] : []),
                  ...(cityMetrics.length === 0 ? ['Customer_City'] : []),
                ]
              : undefined
          }
        >
          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={cityCostData} margin={{ top: 8, right: 12, left: -4, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="city" tick={{ fill: '#475569', fontSize: 11 }} angle={-25} textAnchor="end" interval={0} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis tickFormatter={(v) => formatAxisCost(Number(v), currency)} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [
                    `${formatCurrency(Number(v), currency)}${currency.code ? '' : ' (unspecified)'}`,
                    'Avg cost',
                  ]}
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }}
                />
                <Bar dataKey="avgShippingCost" name="Avg shipping cost" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Monthly Cost Trend + Distance Bands */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="Monthly shipping spend trend"
          subtitle={`Total freight spend by Order_Date month · ${costUnitSubtitle}`}
          unavailableReason={
            monthlyTrends.length === 0 || !kpis.hasCostData
              ? 'Requires both Order_Date and Shipping_Cost columns.'
              : undefined
          }
          missingColumns={
            monthlyTrends.length === 0 || !kpis.hasCostData
              ? [
                  ...(monthlyTrends.length === 0 ? ['Order_Date'] : []),
                  ...(!kpis.hasCostData ? ['Shipping_Cost'] : []),
                ]
              : undefined
          }
        >
          <div className="h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={monthlyTrends} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis tickFormatter={(v) => formatAxisCost(Number(v), currency)} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [
                    `${formatCurrency(Number(v), currency)}${currency.code ? '' : ' (unspecified)'}`,
                    'Total spend',
                  ]}
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="totalShippingCost" name="Total spend" stroke="#1e3a5f" strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Shipping cost by distance band"
          subtitle={`Average cost vs Distance_KM · ${costUnitSubtitle}`}
          unavailableReason={
            costByDistanceBands.length === 0
              ? 'Requires both Distance_KM and Shipping_Cost columns.'
              : undefined
          }
          missingColumns={
            costByDistanceBands.length === 0 ? ['Distance_KM', 'Shipping_Cost'] : undefined
          }
        >
          <div className="h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={costByDistanceBands} margin={{ top: 8, right: 12, left: -4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="band" tick={{ fill: '#475569', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis tickFormatter={(v) => formatAxisCost(Number(v), currency)} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [
                    `${formatCurrency(Number(v), currency)}${currency.code ? '' : ' (unspecified)'}`,
                    'Avg cost',
                  ]}
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#f8fafc', fontSize: 12 }}
                />
                <Bar dataKey="avgCost" name="Avg shipping cost" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Partner & Payment summary tables */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <ChartCard
          className="xl:col-span-2"
          title="Delivery partner scorecard"
          subtitle={`Rank requires on-time > 0% and ≥${comparison.minOrdersForComparison} valid Expected/Actual date pairs · ${costUnitSubtitle}`}
          unavailableReason={
            partnerMetrics.length === 0 ? 'Requires Delivery_Partner column.' : undefined
          }
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 px-3">Partner</th>
                  <th className="py-2 px-2 text-right">Orders</th>
                  <th className="py-2 px-2 text-right">Del / Dly / Pnd / Cnl</th>
                  <th className="py-2 px-2 text-right">On-time (n)</th>
                  <th className="py-2 px-2 text-right">Avg days</th>
                  <th className="py-2 pl-2 text-right">Avg cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {partnerMetrics.map((p) => (
                  <tr key={p.partner} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">
                      {p.rank !== null ? `#${p.rank}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {p.partner}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">{p.total}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {p.delivered}/{p.delayed}/{p.pending}/{p.cancelled}
                    </td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                      p.onTimeRate === null ? 'text-slate-400' : p.onTimeRate === 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}>
                      {p.onTimeRate !== null
                        ? `${p.onTimeRate}% (${p.onTimeCount}/${p.onTimeSampleSize})`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">
                      {p.avgDeliveryDays !== null ? `${p.avgDeliveryDays}d` : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-slate-900 tabular-nums">
                      {p.avgShippingCost !== null ? formatCurrency(p.avgShippingCost, currency) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison.missingPartnerOrders > 0 && (
            <p className="text-[11px] text-slate-500 mt-3">
              {comparison.missingPartnerOrders} unique order(s) have missing Delivery_Partner and are excluded from this table.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Payment mode breakdown"
          subtitle={`Orders & delay rate by Payment_Mode · ${costUnitSubtitle}`}
          unavailableReason={paymentMetrics.length === 0 ? 'Requires Payment_Mode column.' : undefined}
          missingColumns={paymentMetrics.length === 0 ? ['Payment_Mode'] : undefined}
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 px-2 text-right">Orders</th>
                  <th className="py-2 px-2 text-right">Delay %</th>
                  <th className="py-2 pl-2 text-right">Avg cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentMetrics.map((pm) => (
                  <tr key={pm.mode} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{pm.mode}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">{pm.total}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">
                      {pm.delayRate !== null ? `${pm.delayRate}%` : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-slate-900 tabular-nums">
                      {pm.avgShippingCost !== null ? formatCurrency(pm.avgShippingCost, currency) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
