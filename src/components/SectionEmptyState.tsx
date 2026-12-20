import React, { useRef } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';

interface SectionEmptyStateProps {
  title: string;
  description: string;
  features: string[];
  icon: React.ComponentType<{ className?: string }>;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  loadingSample: boolean;
  error: string | null;
}

export function SectionEmptyState({
  title,
  description,
  features,
  icon: Icon,
  onFileSelected,
  onLoadSample,
  loadingSample,
  error,
}: SectionEmptyStateProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          No CSV dataset is currently uploaded.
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

      <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-4">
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
        <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-brand-700 flex items-center justify-center">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <h2 className="text-base font-semibold text-slate-900">
            Upload a CSV dataset to view {title.toLowerCase()}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        </div>

        <ul className="max-w-lg mx-auto text-left text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pt-1 list-disc pl-5">
          {features.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Upload CSV file
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            {loadingSample ? 'Loading sample…' : 'Load sample dataset (120 rows)'}
          </button>
        </div>
      </section>
    </div>
  );
}
