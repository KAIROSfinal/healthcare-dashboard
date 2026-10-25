import React, { useState } from 'react';
import { useTheme } from '../providers/ThemeProvider';
import { useAuth } from '../providers/AuthProvider';
import type { DemoEmergencyType } from '../services/DemoOrchestrator';

export type DashboardView = 'COMMAND' | 'ANALYTICS' | 'RADAR';

export interface TopCommandBarProps {
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  hospitalName?: string;
  availableBeds?: number;
  updatingBeds?: boolean;
  onUpdateBedCapacity?: (newBeds: number) => void;
  isAudioMuted?: boolean;
  onToggleAudio?: () => void;
  autoAcceptDemos?: boolean;
  onToggleAutoAcceptDemos?: (val: boolean) => void;
  onQuickDemoIncident?: (type?: DemoEmergencyType) => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  activeView,
  onViewChange,
  hospitalName = 'Apollo Trauma Center',
  availableBeds = 14,
  updatingBeds = false,
  onUpdateBedCapacity,
  isAudioMuted = false,
  onToggleAudio,
  autoAcceptDemos = false,
  onToggleAutoAcceptDemos,
  onQuickDemoIncident,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navTabs: { id: DashboardView; label: string; icon: string }[] = [
    { id: 'COMMAND', label: 'ER Command', icon: '🚨' },
    { id: 'ANALYTICS', label: 'Analytics', icon: '📊' },
    { id: 'RADAR', label: 'Fleet Radar', icon: '📡' },
  ];

  return (
    <header className="mb-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left Side: Hospital Brand & Nav Tabs */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div>
            <div className="flex items-center gap-2 sm:gap-3">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {hospitalName}
              </h1>
              <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-[10px] sm:text-[11px] font-black text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50">
                COMMAND MATRIX
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
              Pre-Hospital Resuscitation & Multispecialty Telemetry
            </p>
          </div>

          {/* --- HORIZONTAL NAVIGATION TABS --- */}
          <nav className="flex items-center gap-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 border border-slate-200/80 dark:border-slate-700/60">
            {navTabs.map((tab) => {
              const isActive = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onViewChange(tab.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Side: Primary Actions always visible, Secondary actions inline on md+ */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Desktop Secondary Actions (Hidden on mobile < md) */}
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Demo Orchestrator Toggle */}
            {onToggleAutoAcceptDemos && (
              <div className="flex items-center gap-2 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-2 shadow-sm">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">Auto Demos</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={autoAcceptDemos}
                    onChange={(e) => onToggleAutoAcceptDemos(e.target.checked)}
                  />
                  <div className="w-8 h-4 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            )}

            {/* Quick Inject Demo Incident */}
            {onQuickDemoIncident && (
              <div className="flex items-center">
                <button
                  onClick={() => onQuickDemoIncident('STEMI')}
                  className="rounded-l-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-3 py-2 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  title="Inject simulated STEMI emergency dispatch via state gateway"
                >
                  <span>⚡</span>
                  <span>+ Demo</span>
                </button>
                <select
                  aria-label="Select demo scenario"
                  onChange={(e) => {
                    const val = e.target.value as DemoEmergencyType;
                    if (val) {
                      onQuickDemoIncident(val);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                  className="rounded-r-2xl border border-l-0 border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 py-2 px-1 text-xs font-bold transition cursor-pointer focus:outline-none"
                >
                  <option value="" disabled>Scenario...</option>
                  <option value="STEMI">STEMI</option>
                  <option value="TRAUMA">Trauma</option>
                  <option value="STROKE">Stroke</option>
                  <option value="PEDIATRIC">Pediatric</option>
                  <option value="OMNI_CRISIS">Omni-Crisis</option>
                </select>
              </div>
            )}

            {/* Audio Chime Toggle */}
            {onToggleAudio && (
              <button
                onClick={onToggleAudio}
                className={`rounded-2xl border px-3 py-2 text-xs font-bold transition flex items-center gap-1.5 shadow-sm ${
                  isAudioMuted
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:border-emerald-300'
                }`}
              >
                <span>{isAudioMuted ? '🔇' : '🔔'}</span>
                <span>{isAudioMuted ? 'Muted' : 'Audio'}</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 shadow-sm"
            >
              <span>{isDark ? '☀️' : '🌙'}</span>
            </button>
          </div>

          {/* Bed Capacity Controls (Always visible, enlarged 36x36 accessible touch targets) */}
          {onUpdateBedCapacity && (
            <div className="flex items-center gap-2 sm:gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 sm:px-4 py-1.5 sm:py-2 shadow-sm">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Beds</p>
                <p className="text-lg sm:text-xl font-black text-sky-600 dark:text-sky-400">{availableBeds}</p>
              </div>
              <div className="flex gap-1.5 border-l border-slate-200 dark:border-slate-700 pl-2.5 sm:pl-3">
                <button
                  onClick={() => onUpdateBedCapacity(availableBeds - 1)}
                  disabled={updatingBeds || availableBeds <= 0}
                  aria-label="Decrease Bed Capacity"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-red-50 dark:bg-red-950/50 p-2 text-sm font-black text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900 disabled:opacity-40 transition flex items-center justify-center"
                >
                  -
                </button>
                <button
                  onClick={() => onUpdateBedCapacity(availableBeds + 1)}
                  disabled={updatingBeds}
                  aria-label="Increase Bed Capacity"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-green-50 dark:bg-green-950/50 p-2 text-sm font-black text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900 disabled:opacity-40 transition flex items-center justify-center"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Mobile Secondary Toggle (Visible on < lg screens) */}
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle Secondary Controls"
            className="lg:hidden min-w-[36px] min-h-[36px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition flex items-center justify-center gap-1 shadow-sm"
          >
            <span>⚙️</span>
          </button>

          {/* Sign Out (Always accessible) */}
          <button
            onClick={() => void signOut()}
            className="min-h-[36px] rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
          >
            <span>🚪</span>
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Secondary Action Drawer (< lg viewports) */}
      {mobileMenuOpen && (
        <div className="lg:hidden mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 animate-in fade-in duration-150">
          {onToggleAutoAcceptDemos && (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              <span>Auto Demos</span>
              <input
                type="checkbox"
                checked={autoAcceptDemos}
                onChange={(e) => onToggleAutoAcceptDemos(e.target.checked)}
                className="cursor-pointer"
              />
            </div>
          )}

          {onQuickDemoIncident && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Inject Simulated Incident</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['STEMI', 'TRAUMA', 'STROKE', 'PEDIATRIC', 'OMNI_CRISIS'] as DemoEmergencyType[]).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => {
                      onQuickDemoIncident(sc);
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-2.5 py-1.5 text-xs font-bold transition text-left"
                  >
                    ⚡ {sc}
                  </button>
                ))}
              </div>
            </div>
          )}

          {onToggleAudio && (
            <button
              onClick={onToggleAudio}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 transition"
            >
              {isAudioMuted ? '🔇 Audio Muted' : '🔔 Audio On'}
            </button>
          )}

          <button
            onClick={toggleTheme}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 transition"
          >
            {isDark ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
        </div>
      )}
    </header>
  );
};

export default TopCommandBar;
