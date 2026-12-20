import React from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { DataQualityReport } from '../types/logistics';

export type NavTab = 'overview' | 'upload' | 'analytics' | 'shipments' | 'insights';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  quality: DataQualityReport | null;
  onClearDataset: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload & Quality', icon: FileSpreadsheet },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'shipments', label: 'Shipments', icon: Package },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  quality,
  onClearDataset,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-navy-950 text-slate-200 w-[248px] shrink-0">
      <div className="flex items-center justify-between px-6 h-16 border-b border-white/10">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
          LogiPulse
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                isActive
                  ? 'bg-brand-700 text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        {quality ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-400">Active dataset</p>
              <p className="text-xs font-mono text-white truncate" title={quality.filename}>
                {quality.filename}
              </p>
              <p className="text-xs text-slate-400 tabular-nums">
                {quality.uniqueRows.toLocaleString()} orders
                <span aria-hidden="true"> · </span>
                {quality.isSample ? 'Sample CSV' : 'Uploaded CSV'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearDataset}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear dataset
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-300">No dataset loaded</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Upload a CSV file or load the sample dataset to calculate metrics.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
