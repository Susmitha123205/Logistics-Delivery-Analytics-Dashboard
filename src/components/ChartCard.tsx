import React from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  unavailableReason?: string;
  className?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  unavailableReason,
  className = '',
  action,
  children,
}: ChartCardProps) {
  return (
    <section className={`bg-white border border-slate-200 rounded-xl p-5 flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {unavailableReason ? (
        <div className="flex-1 min-h-[220px] flex items-center justify-center text-center px-6 py-8 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500 max-w-xs leading-relaxed">{unavailableReason}</p>
        </div>
      ) : (
        <div className="flex-1 min-w-0">{children}</div>
      )}
    </section>
  );
}
