import { CheckCircle2, Clock, Loader2, X } from 'lucide-react';
import type { InstallQueueItem, Language } from '../types/launcher';
import { UI_COPY } from '../data/i18n';

interface InstallRunnerModalProps {
  lang: Language;
  isSingleLaunch: boolean;
  queue: InstallQueueItem[];
  isRunning: boolean;
  onGoToBuild: () => void;
  onClose: () => void;
}

export function InstallRunnerModal({
  lang,
  isSingleLaunch,
  queue,
  isRunning,
  onGoToBuild,
  onClose,
}: InstallRunnerModalProps) {
  const t = UI_COPY[lang];
  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const pct = queue.length > 0 ? Math.round((completedCount / queue.length) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-runner-title"
    >
      <div className="emboss-panel zone-surface w-full max-w-2xl rounded-xl overflow-hidden">
        <div className="zone-table-head flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="install-runner-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              {isSingleLaunch ? t.installModalSingleTitle : t.installModalTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.installModalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="emboss-btn p-2 rounded-lg text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-2 tabular-nums">
              <span>
                {isRunning ? t.installStatusRunning : t.installAllDone}
              </span>
              <span>
                {completedCount} / {queue.length} ({pct}%)
              </span>
            </div>
            <div className="emboss-well h-2.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${pct / 100})` }}
              />
            </div>
          </div>

          <div className="emboss-panel max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg">
            {queue.map((item) => (
              <div
                key={item.programId}
                className="px-4 py-3 flex items-start justify-between gap-4 zone-surface"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span aria-hidden="true">{item.emoji}</span>
                    <span>{lang === 'ko' ? item.nameKo : item.nameEn}</span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.commandLine}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium">
                  {item.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.installStatusPending}
                    </span>
                  )}
                  {item.status === 'running' && (
                    <span className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      {t.installStatusRunning}
                    </span>
                  )}
                  {item.status === 'completed' && (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.installStatusCompleted}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="emboss-panel zone-tint-amber rounded-lg p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {t.installNoteWebSandbox}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onGoToBuild}
              className="emboss-btn px-4 py-2 text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              {t.navBuild}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="emboss-btn-primary px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap"
            >
              {t.closeBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
