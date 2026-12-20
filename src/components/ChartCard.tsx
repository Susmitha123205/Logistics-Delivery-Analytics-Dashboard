import React from 'react';
import { AlertCircle } from 'lucide-react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  unavailableReason?: string;
  missingColumns?: string[];
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  unavailableReason,
  missingColumns,
  action,
  children,
  className = '',
}: ChartCardProps) {
  return (
    <section
      className={`flex flex-col bg-white border border-slate-200 rounded-xl p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 leading-snug">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {unavailableReason ? (
        <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-8 bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
          <AlertCircle className="w-5 h-5 text-slate-400 mb-2.5" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-700">Analysis unavailable</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{unavailableReason}</p>
          {missingColumns && missingColumns.length > 0 && (
            <p className="text-xs font-mono text-slate-600 mt-2.5">
              Missing: {missingColumns.join(', ')}
            </p>
          )}
        </div>
      ) : (
        <div className="flex-1 min-w-0">{children}</div>
      )}
    </section>
  );
}
