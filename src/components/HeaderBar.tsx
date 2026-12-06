import { HelpCircle, Play } from 'lucide-react';
import type { Language, WorkspaceTab } from '../types/launcher';
import { UI_COPY } from '../data/i18n';

interface HeaderBarProps {
  lang: Language;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  selectedCount: number;
  onInstallSelected: () => void;
}

export function HeaderBar({
  lang,
  activeTab,
  onTabChange,
  selectedCount,
  onInstallSelected,
}: HeaderBarProps) {
  const t = UI_COPY[lang];

  const primaryTabs: { id: Exclude<WorkspaceTab, 'help'>; label: string }[] = [
    { id: 'launcher', label: t.navLauncher },
    { id: 'structure', label: t.navStructure },
    { id: 'build', label: t.navBuild },
  ];

  const isHelpActive = activeTab === 'help';

  return (
    <header className="zone-header">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
        <button
          type="button"
          onClick={() => onTabChange('launcher')}
          className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 hover:text-blue-600 dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1"
        >
          {t.appTitle}
        </button>

        <nav
          aria-label="Primary"
          className="flex items-center gap-2 sm:gap-4 overflow-x-auto"
        >
          {primaryTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative px-2.5 py-5 text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-md ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 bottom-0 h-0.5 bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-600"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onTabChange('help')}
            data-active={isHelpActive}
            className="emboss-btn-help inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
            <span>{t.navHelp}</span>
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onInstallSelected}
            disabled={selectedCount === 0}
            className="emboss-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>
              {t.installSelectedBtn} ({selectedCount})
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
