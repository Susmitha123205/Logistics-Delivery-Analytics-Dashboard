import React from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AccentTheme, DensityMode, NavSection } from '../types/recruitment';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  datasetName: string;
  cleanedCount: number;
  rawCount: number;
  isSample: boolean;
  onResetSample: () => void;
  accentTheme: AccentTheme;
  onChangeAccent: (theme: AccentTheme) => void;
  density: DensityMode;
  onChangeDensity: (mode: DensityMode) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'applicants', label: 'Applicants', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'upload', label: 'Upload & Cleaning', icon: FileSpreadsheet },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
];

const ACCENT_OPTIONS: Array<{ id: AccentTheme; label: string; from: string; to: string }> = [
  { id: 'cobalt', label: 'Cobalt', from: '#1d4ed8', to: '#0284c7' },
  { id: 'violet', label: 'Violet', from: '#6d28d9', to: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', from: '#047857', to: '#0d9488' },
  { id: 'sunset', label: 'Sunset', from: '#c2410c', to: '#e11d48' },
  { id: 'rose', label: 'Rose', from: '#be185d', to: '#9333ea' },
];

export function Sidebar({
  activeSection,
  onNavigate,
  datasetName,
  cleanedCount,
  rawCount,
  isSample,
  onResetSample,
  accentTheme,
  onChangeAccent,
  density,
  onChangeDensity,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950 text-slate-200 select-none">
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
          TalentPulse
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                onNavigate(id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                active
                  ? 'accent-gradient-bg accent-shadow text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}

        <div className="pt-6 mt-6 border-t border-white/10 px-1 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400 px-1">Color theme</div>
            <div className="grid grid-cols-5 gap-1.5 px-1">
              {ACCENT_OPTIONS.map((opt) => {
                const selected = accentTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    aria-label={`${opt.label} color theme`}
                    aria-pressed={selected}
                    onClick={() => onChangeAccent(opt.id)}
                    className={`group h-9 rounded-lg border flex items-center justify-center ${
                      selected
                        ? 'border-white bg-white/15 scale-105 shadow-md'
                        : 'border-white/15 bg-white/5 hover:border-white/40'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/40 transition-transform group-hover:scale-110"
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${opt.from}, ${opt.to})`,
                      }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-400 px-1 capitalize">
              Active: <span className="text-white font-medium">{accentTheme}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400 px-1">Table density</div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-white/8 rounded-lg text-[11px]">
              {(['comfortable', 'compact'] as DensityMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeDensity(mode)}
                  className={`py-1.5 rounded-md font-medium capitalize ${
                    density === mode ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3 bg-navy-950/70">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-400">Active dataset</div>
          <div className="text-xs font-medium text-white truncate" title={datasetName}>
            {datasetName}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {cleanedCount.toLocaleString()} cleaned · {rawCount.toLocaleString()} raw
          </div>
        </div>
        <button
          type="button"
          onClick={onResetSample}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/20 rounded-lg whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {isSample ? 'Reload sample data' : 'Reset to sample data'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:w-[258px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen shadow-xl">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] anim-backdrop"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-2xl anim-drawer">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
