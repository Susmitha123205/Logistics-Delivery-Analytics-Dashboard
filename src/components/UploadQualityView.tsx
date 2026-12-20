import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, XCircle } from 'lucide-react';
import type { DatasetAnalytics } from '../types/logistics';
import { formatCurrency, formatDate } from '../utils/analytics';

interface UploadQualityViewProps {
  analytics: DatasetAnalytics;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  loadingSample: boolean;
  error: string | null;
}

export function UploadQualityView({
  analytics,
  onFileSelected,
  onLoadSample,
  loadingSample,
  error,
}: UploadQualityViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [previewMode, setPreviewMode] = useState<'all' | 'issues'>('all');
  const { quality, records, currency } = analytics;

  const isRowFlagged = (row: (typeof records)[number]) =>
    row.isDuplicate ||
    Boolean(row.orderDateRaw && !row.orderDate) ||
    Boolean(row.deliveryDateRaw && !row.deliveryDate) ||
    Boolean(row.expectedDeliveryDateRaw && !row.expectedDeliveryDate) ||
    Boolean(row.actualDeliveryDateRaw && !row.actualDeliveryDate) ||
    Boolean(row.shippingCostRaw && row.shippingCost === null) ||
    Boolean(row.distanceKmRaw && row.distanceKm === null);

  const flaggedRows = records.filter(isRowFlagged);
  const previewRows = (previewMode === 'issues' ? flaggedRows : records).slice(0, 50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          CSV upload &amp; data-quality report
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Inspect detected columns, missing values, duplicate orders, and data type checks for{' '}
          <span className="font-mono text-slate-700">{quality.filename}</span>.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          {error}
        </div>
      )}

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFileSelected(file);
        }}
        className={`bg-white border border-dashed rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
          dragging ? 'border-brand-600 bg-blue-50/40' : 'border-slate-300'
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
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-brand-700 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Replace active CSV dataset</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Drag and drop a new .csv file here, or choose one from your computer. Every chart and KPI recalculates immediately.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Upload CSV
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {loadingSample ? 'Loading…' : 'Reload sample'}
          </button>
          <a
            href="/api/sample-csv"
            download="sample_logistics_orders.csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Sample CSV
          </a>
        </div>
      </div>

      {/* Quality KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total rows read</p>
          <p className="font-mono text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {quality.totalRows.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Unique orders</p>
          <p className="font-mono text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {quality.uniqueRows.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Duplicate rows</p>
          <p
            className={`font-mono text-xl font-semibold mt-1 tabular-nums ${
              quality.duplicateRowCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {quality.duplicateRowCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Missing cells</p>
          <p
            className={`font-mono text-xl font-semibold mt-1 tabular-nums ${
              quality.totalMissingCells > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {quality.totalMissingCells}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">Invalid type cells</p>
          <p
            className={`font-mono text-xl font-semibold mt-1 tabular-nums ${
              quality.totalInvalidCells > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {quality.totalInvalidCells}
          </p>
        </div>
      </div>

      {/* Column Detection + Missing/Type Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Expected column detection</h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {quality.presentColumns.length} / {quality.columnMatches.length} matched
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2 px-5">Expected column</th>
                  <th className="py-2 px-4">CSV header</th>
                  <th className="py-2 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {quality.columnMatches.map((col) => (
                  <tr key={col.canonical}>
                    <td className="py-2 px-5 font-mono text-slate-900">{col.canonical}</td>
                    <td className="py-2 px-4 font-mono text-slate-500">
                      {col.matchedHeader ?? '—'}
                    </td>
                    <td className="py-2 px-5 text-right">
                      {col.present ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Found
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Missing
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          {/* Missing Values */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Missing values by column</h2>
            </div>
            {quality.missingValueCounts.length === 0 ? (
              <p className="px-5 py-6 text-xs text-emerald-700">
                No empty or missing values were detected in this file.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                    <th className="py-2 px-5">Column</th>
                    <th className="py-2 px-4 text-right">Missing rows</th>
                    <th className="py-2 px-5 text-right">% of file</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quality.missingValueCounts.map((item) => (
                    <tr key={item.column}>
                      <td className="py-2 px-5 font-mono text-slate-900">{item.column}</td>
                      <td className="py-2 px-4 text-right font-mono text-amber-700 tabular-nums">
                        {item.count}
                      </td>
                      <td className="py-2 px-5 text-right font-mono text-slate-600 tabular-nums">
                        {item.percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Type Errors */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Data type issues &amp; duplicates</h2>
            </div>
            <div className="p-5 space-y-4 text-xs">
              {quality.duplicateRowCount > 0 ? (
                <div className="flex items-start gap-2.5 text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded-lg p-3">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-medium">
                      {quality.duplicateRowCount} duplicate record(s) excluded from KPIs &amp; charts
                    </p>
                    {quality.duplicateOrderIds.length > 0 && (
                      <p className="font-mono text-amber-700 mt-1">
                        Order IDs: {quality.duplicateOrderIds.slice(0, 10).join(', ')}
                        {quality.duplicateOrderIds.length > 10 ? '…' : ''}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-emerald-700">No duplicate records detected.</p>
              )}

              {quality.typeIssues.length === 0 ? (
                <p className="text-emerald-700">All detected date and numeric fields parsed cleanly.</p>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-1.5 pr-3">Column</th>
                      <th className="py-1.5 px-2">Expected</th>
                      <th className="py-1.5 px-2 text-right">Invalid</th>
                      <th className="py-1.5 pl-3">Examples</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quality.typeIssues.map((issue) => (
                      <tr key={issue.column}>
                        <td className="py-2 pr-3 font-mono text-slate-900">{issue.column}</td>
                        <td className="py-2 px-2 text-slate-600">{issue.expectedType}</td>
                        <td className="py-2 px-2 text-right font-mono text-red-700 tabular-nums">
                          {issue.invalidCount}
                        </td>
                        <td className="py-2 pl-3 font-mono text-slate-500">
                          {issue.sampleValues.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Unavailable Analyses */}
      {quality.unavailableAnalyses.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Unavailable analyses due to missing columns
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {quality.unavailableAnalyses.map((item) => (
              <div key={item.name} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-slate-800">{item.name}</p>
                  <p className="text-slate-500 mt-0.5">{item.reason}</p>
                </div>
                <span className="font-mono text-red-700 shrink-0">
                  Missing: {item.missingColumns.join(', ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Raw Dataset Preview Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Uploaded dataset preview</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {previewRows.length} of{' '}
              {(previewMode === 'issues' ? flaggedRows.length : records.length).toLocaleString()} row(s)
              {quality.duplicateRowCount > 0 ? ' · Original records preserved; duplicates excluded from KPIs' : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setPreviewMode('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                previewMode === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All rows ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('issues')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                previewMode === 'issues' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flagged only ({flaggedRows.length})
            </button>
          </div>
        </div>
        <p className="px-5 py-2.5 text-[11px] text-slate-600 bg-slate-50/70 border-b border-slate-100">
          Original CSV records are never silently deleted or modified. Duplicate records are retained here for auditability and excluded from KPI/chart totals; invalid dates or numbers remain visible as raw values and are skipped only in calculations requiring those fields.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                <th className="py-2.5 px-4 whitespace-nowrap">#</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Order ID</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Order Date</th>
                <th className="py-2.5 px-4 whitespace-nowrap">City</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Warehouse</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Partner</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Cost</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">KM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewRows.map((row) => (
                <tr
                  key={row.rowIndex}
                  className={row.isDuplicate ? 'bg-amber-50/60' : 'hover:bg-slate-50/60'}
                >
                  <td className="py-2 px-4 font-mono text-slate-400 tabular-nums">{row.rowIndex}</td>
                  <td className="py-2 px-4 font-mono text-slate-900 whitespace-nowrap">
                    {row.orderId ?? '—'}
                    {row.isDuplicate && (
                      <span className="ml-1.5 text-[11px] text-amber-700 font-sans font-medium">
                        (duplicate)
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {formatDate(row.orderDate, row.orderDateRaw)}
                  </td>
                  <td className="py-2 px-4 text-slate-700 whitespace-nowrap">
                    {row.customerCity ?? <span className="text-amber-700">Missing</span>}
                  </td>
                  <td className="py-2 px-4 text-slate-700 whitespace-nowrap">
                    {row.warehouse ?? <span className="text-amber-700">Missing</span>}
                  </td>
                  <td className="py-2 px-4 text-slate-700 whitespace-nowrap">
                    {row.deliveryPartner ?? <span className="text-amber-700">Missing</span>}
                  </td>
                  <td className="py-2 px-4 text-slate-700 whitespace-nowrap">
                    {row.deliveryStatusRaw}
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.shippingCost !== null ? (
                      formatCurrency(row.shippingCost, currency)
                    ) : row.shippingCostRaw ? (
                      <span className="text-red-700">{row.shippingCostRaw}</span>
                    ) : (
                      <span className="text-amber-700">Missing</span>
                    )}
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.distanceKm !== null ? (
                      row.distanceKm
                    ) : row.distanceKmRaw ? (
                      <span className="text-red-700">{row.distanceKmRaw}</span>
                    ) : (
                      '—'
                    )}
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
