import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { CANONICAL_COLUMNS } from '../types/logistics';

interface EmptyDatasetViewProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  loadingSample: boolean;
  error: string | null;
}

const COLUMN_DESCRIPTIONS: Record<string, string> = {
  Order_ID: 'Unique shipment identifier (used for duplicate detection)',
  Order_Date: 'Date order was placed (monthly trends & transit time)',
  Delivery_Date: 'Date order reached destination',
  Customer_City: 'Destination city for delay & volume breakdown',
  Warehouse: 'Origin fulfillment hub or warehouse',
  Delivery_Partner: 'Carrier or courier handling delivery',
  Shipping_Cost: 'Freight cost per shipment',
  Delivery_Status: 'Delivered, Delayed, Pending, or Cancelled',
  Expected_Delivery_Date: 'Promised ETA for exact on-time calculation',
  Actual_Delivery_Date: 'Actual arrival date for transit & SLA checks',
  Distance_KM: 'Route distance in kilometers for cost per km',
  Payment_Mode: 'Payment method (Card, UPI, COD, Net Banking)',
};

export function EmptyDatasetView({
  onFileSelected,
  onLoadSample,
  loadingSample,
  error,
}: EmptyDatasetViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="space-y-2.5 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Upload a logistics CSV to compute live delivery analytics
        </h1>
        <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
          All KPIs, charts, data-quality checks, and AI insights are calculated directly from your uploaded file. No hardcoded statistics are shown before data is loaded.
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

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-colors ${
          dragging ? 'border-brand-600 bg-blue-50/40' : 'border-slate-300 hover:border-slate-400'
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
        <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-brand-700 flex items-center justify-center mb-4">
          <Upload className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Drop your shipment CSV file here
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
          Missing columns, blank cells, duplicate order IDs, and malformed dates or numbers are automatically flagged in the quality report.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            Choose CSV file
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {loadingSample ? 'Loading sample…' : 'Load sample dataset (120 rows)'}
          </button>
          <a
            href="/api/sample-csv"
            download="sample_logistics_orders.csv"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download sample CSV
          </a>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recognized dataset schema</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Optional columns — upload partial files anytime to see which analyses are available.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
            {CANONICAL_COLUMNS.length} columns
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6 whitespace-nowrap">Column name</th>
                <th className="py-2.5 px-6">Purpose in analytics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {CANONICAL_COLUMNS.map((col) => (
                <tr key={col} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-2.5 px-6 font-mono text-xs text-navy-900 whitespace-nowrap">
                    {col}
                  </td>
                  <td className="py-2.5 px-6 text-xs text-slate-600">
                    {COLUMN_DESCRIPTIONS[col]}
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
