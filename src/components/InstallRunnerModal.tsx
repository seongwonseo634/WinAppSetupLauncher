import { CheckCircle2, Clock, Hourglass, Loader2, RotateCcw, Timer, X } from 'lucide-react';
import type { InstallQueueItem, Language } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import {
  MAX_INSTALL_DELAY_SECONDS,
  MIN_INSTALL_DELAY_SECONDS,
  clampInstallDelaySeconds,
} from '../utils/launcherLogic';

interface InstallRunnerModalProps {
  lang: Language;
  isSingleLaunch: boolean;
  queue: InstallQueueItem[];
  isRunning: boolean;
  installDelaySeconds: number;
  delayRemainingSec: number | null;
  onChangeInstallDelay: (seconds: number) => void;
  onRerunQueue: () => void;
  onGoToBuild: () => void;
  onClose: () => void;
}

const DELAY_PRESETS = [0, 2, 3, 5, 10] as const;

export function InstallRunnerModal({
  lang,
  isSingleLaunch,
  queue,
  isRunning,
  installDelaySeconds,
  delayRemainingSec,
  onChangeInstallDelay,
  onRerunQueue,
  onGoToBuild,
  onClose,
}: InstallRunnerModalProps) {
  const t = UI_COPY[lang];
  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const totalProgressSum = queue.reduce((sum, item) => {
    if (item.status === 'completed') return sum + 100;
    if (item.status === 'running') return sum + (item.progress ?? 35);
    return sum;
  }, 0);
  const pct = queue.length > 0 ? Math.round(totalProgressSum / queue.length) : 0;
  const isWaitingCooldown = isRunning && delayRemainingSec !== null && delayRemainingSec > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-runner-title"
    >
      <div className="emboss-panel zone-surface w-full max-w-2xl max-h-[92vh] rounded-xl overflow-hidden flex flex-col">
        <div className="zone-table-head flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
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

        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Overall Program Installation Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-2 tabular-nums">
              <span>
                {isWaitingCooldown
                  ? `${t.installDelayWaiting} (${delayRemainingSec}${t.installDelayUnit})`
                  : isRunning
                  ? t.installStatusRunning
                  : t.installAllDone}
              </span>
              <span className="font-semibold">
                {completedCount} / {queue.length} ({pct}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t.installOverallProgressLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              data-testid="overall-install-progressbar"
              className="emboss-well h-3 rounded-full overflow-hidden p-0.5"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                  pct >= 100
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    : 'bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Inter-Install Delay Setting */}
          <div className="emboss-panel zone-tint-indigo rounded-lg px-4 py-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Timer
                  className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <label
                    htmlFor="install-delay-seconds"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {t.installDelayLabel}
                  </label>
                  <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 mt-0.5">
                    {queue.length > 1 ? t.installDelayDesc : t.installDelaySingleNote}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {DELAY_PRESETS.map((presetSec) => {
                  const active = installDelaySeconds === presetSec;
                  return (
                    <button
                      key={presetSec}
                      type="button"
                      data-delay-preset={presetSec}
                      onClick={() => onChangeInstallDelay(presetSec)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md tabular-nums whitespace-nowrap ${
                        active
                          ? 'emboss-btn-primary'
                          : 'emboss-btn text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {presetSec}
                      {t.installDelayUnit}
                    </button>
                  );
                })}
                <div className="emboss-well flex items-center rounded-md px-2 py-1 gap-1">
                  <input
                    id="install-delay-seconds"
                    type="number"
                    min={MIN_INSTALL_DELAY_SECONDS}
                    max={MAX_INSTALL_DELAY_SECONDS}
                    step={1}
                    value={installDelaySeconds}
                    onChange={(e) =>
                      onChangeInstallDelay(
                        clampInstallDelaySeconds(Number(e.target.value))
                      )
                    }
                    className="w-11 bg-transparent text-xs font-mono font-semibold text-right text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
                  />
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.installDelayUnit}
                  </span>
                </div>
              </div>
            </div>

            {isWaitingCooldown && (
              <div
                role="status"
                data-testid="install-delay-countdown"
                className="emboss-well rounded-md px-3 py-1.5 flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-sky-300 tabular-nums"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Hourglass className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                  {t.installDelayWaiting}
                </span>
                <span>
                  {delayRemainingSec}
                  {t.installDelayUnit}
                </span>
              </div>
            )}
          </div>

          {/* Queue List with Per-Program Progress Bars */}
          <div className="emboss-panel max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg">
            {queue.map((item) => {
              const itemPct =
                item.status === 'completed'
                  ? 100
                  : item.status === 'running'
                  ? item.progress ?? 40
                  : 0;
              return (
                <div
                  key={item.programId}
                  data-queue-item-id={item.programId}
                  className="px-4 py-3 space-y-2 zone-surface"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <span aria-hidden="true">{item.emoji}</span>
                        <span>{lang === 'ko' ? item.nameKo : item.nameEn}</span>
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.commandLine}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium tabular-nums">
                      {item.status === 'pending' && (
                        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.installStatusPending}
                        </span>
                      )}
                      {item.status === 'running' && (
                        <span className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          {t.installStatusRunning} ({itemPct}%)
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

                  {/* Per-Program Installation Progress Bar */}
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={itemPct}
                    data-testid={`item-progressbar-${item.programId}`}
                    className="emboss-well h-1.5 rounded-full overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ease-out ${
                        item.status === 'completed'
                          ? 'bg-emerald-500'
                          : item.status === 'running'
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-400'
                          : 'bg-transparent'
                      }`}
                      style={{ width: `${itemPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="emboss-panel zone-tint-amber rounded-lg p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {t.installNoteWebSandbox}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {!isRunning && queue.length > 0 && (
                <button
                  type="button"
                  onClick={onRerunQueue}
                  className="emboss-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.installRerunBtn}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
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
    </div>
  );
}
