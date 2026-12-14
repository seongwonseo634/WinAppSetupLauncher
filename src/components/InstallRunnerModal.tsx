import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Hourglass,
  Loader2,
  RotateCcw,
  Terminal,
  Timer,
  X,
} from 'lucide-react';
import type { InstallQueueItem, Language } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import {
  MAX_INSTALL_DELAY_SECONDS,
  MIN_INSTALL_DELAY_SECONDS,
  analyzeSilentParameters,
  clampInstallDelaySeconds,
  estimateBatchRemainingSeconds,
  formatDurationLabel,
  shouldWaitBetweenInstalls,
} from '../utils/launcherLogic';

interface InstallRunnerModalProps {
  lang: Language;
  isSingleLaunch: boolean;
  isDryRun?: boolean;
  useSilentArgs?: boolean;
  rootFolder?: string;
  queue: InstallQueueItem[];
  isRunning: boolean;
  runStartedAt?: number | null;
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
  isDryRun = false,
  useSilentArgs = true,
  rootFolder = 'D:\\Installers',
  queue,
  isRunning,
  runStartedAt = null,
  installDelaySeconds,
  delayRemainingSec,
  onChangeInstallDelay,
  onRerunQueue,
  onGoToBuild,
  onClose,
}: InstallRunnerModalProps) {
  const t = UI_COPY[lang];
  const [showLogPanel, setShowLogPanel] = useState(isDryRun);
  const [copiedLog, setCopiedLog] = useState(false);
  const [fallbackStartedAt, setFallbackStartedAt] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [finishedElapsedSec, setFinishedElapsedSec] = useState<number | null>(null);

  const effectiveStartedAt = runStartedAt ?? fallbackStartedAt;

  useEffect(() => {
    if (isRunning && runStartedAt === null) {
      setFallbackStartedAt(Date.now());
    }
    if (isRunning) {
      setFinishedElapsedSec(null);
      setNowMs(Date.now());
    }
  }, [isRunning, runStartedAt]);

  useEffect(() => {
    if (!isRunning) {
      setFinishedElapsedSec((prev) =>
        prev !== null ? prev : Math.max(0, Math.round((Date.now() - effectiveStartedAt) / 1000))
      );
      return;
    }
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(tickId);
  }, [isRunning, effectiveStartedAt]);

  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const activeItem = queue.find((q) => q.status === 'running');
  const totalProgressSum = queue.reduce((sum, item) => {
    if (item.status === 'completed') return sum + 100;
    if (item.status === 'running') return sum + (item.progress ?? 35);
    return sum;
  }, 0);
  const pct = queue.length > 0 ? Math.round(totalProgressSum / queue.length) : 0;
  const isWaitingCooldown =
    isRunning && delayRemainingSec !== null && delayRemainingSec > 0;
  const elapsedMs = Math.max(0, nowMs - effectiveStartedAt);
  const elapsedSec = isRunning
    ? Math.floor(elapsedMs / 1000)
    : finishedElapsedSec ?? Math.floor(elapsedMs / 1000);

  const estimatedRemainingSec = useMemo(() => {
    if (!isRunning || queue.length === 0) return 0;
    return estimateBatchRemainingSeconds({
      queue,
      elapsedMs,
      installDelaySeconds,
      delayRemainingSec,
      isDryRun,
    });
  }, [isRunning, queue, elapsedMs, installDelaySeconds, delayRemainingSec, isDryRun]);

  const logLines = useMemo(() => {
    const lines: string[] = [];
    const header = isDryRun
      ? lang === 'ko'
        ? `[DRY-RUN] WinAppSetup 테스트 실행 로그 미리보기 (실제 설치 미실행)`
        : `[DRY-RUN] WinAppSetup Test Run Log Preview (No installers launched)`
      : lang === 'ko'
      ? `[EXEC-LOG] WinAppSetup 실행 명령줄 로그 미리보기`
      : `[EXEC-LOG] WinAppSetup Execution Command Log`;
    lines.push(header);
    lines.push(
      `[CONFIG] Root="${rootFolder}" | SilentMode=${useSilentArgs ? 'ON' : 'OFF'} | Delay=${installDelaySeconds}s | Queue=${queue.length}`
    );
    lines.push('----------------------------------------------------------------');

    let passCount = 0;
    let warnCount = 0;
    let infoCount = 0;

    queue.forEach((item, idx) => {
      const diag = analyzeSilentParameters(
        item.exePath,
        item.silentArgs,
        useSilentArgs,
        lang
      );
      if (item.status === 'pending') {
        lines.push(`[#${idx + 1}] [QUEUED] ${lang === 'ko' ? item.nameKo : item.nameEn}`);
        return;
      }

      if (diag.level === 'ok') passCount++;
      else if (diag.level === 'warn') warnCount++;
      else infoCount++;

      const title = lang === 'ko' ? item.nameKo : item.nameEn;
      lines.push(`[#${idx + 1}] ${title}`);
      lines.push(`  [ENGINE] ${diag.engineGuess}`);
      lines.push(`  [WORKDIR] ${diag.workingDirectory}`);
      lines.push(`  [CMD] ${diag.resolvedCommand}`);
      const tag = diag.level === 'ok' ? 'PASS' : diag.level === 'warn' ? 'WARN' : 'INFO';
      lines.push(`  [${tag}] ${diag.message}`);
      if (item.status === 'completed') {
        lines.push(
          isDryRun
            ? `  [DRY-RUN] ${lang === 'ko' ? '테스트 검증 완료 (EXIT 0)' : 'Dry-run check complete (EXIT 0)'}`
            : `  [STATUS] ${t.installStatusCompleted}`
        );
        if (shouldWaitBetweenInstalls(queue.length, idx, installDelaySeconds)) {
          lines.push(
            lang === 'ko'
              ? `  [WAIT] 다음 설치 전 정리 대기 설정: ${installDelaySeconds}초`
              : `  [WAIT] Inter-install cooldown configured: ${installDelaySeconds}s`
          );
        }
      }
    });

    if (!isRunning && queue.length > 0) {
      lines.push('----------------------------------------------------------------');
      lines.push(
        lang === 'ko'
          ? `[SUMMARY] 총 ${queue.length}개 항목 검증 완료 — 정상 ${passCount} · 안내 ${infoCount} · 주의 ${warnCount}`
          : `[SUMMARY] Verified ${queue.length} item(s) — PASS ${passCount} · INFO ${infoCount} · WARN ${warnCount}`
      );
    }
    return lines;
  }, [
    isDryRun,
    isRunning,
    installDelaySeconds,
    lang,
    queue,
    rootFolder,
    t.installStatusCompleted,
    useSilentArgs,
  ]);

  const handleCopyLog = async () => {
    try {
      await navigator.clipboard.writeText(logLines.join('\n'));
      setCopiedLog(true);
      window.setTimeout(() => setCopiedLog(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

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
              {isDryRun
                ? t.testRunModalTitle
                : isSingleLaunch
                ? t.installModalSingleTitle
                : t.installModalTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isDryRun ? t.testRunModalSubtitle : t.installModalSubtitle}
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
          {/* Animated Overall Installation Progress Bar + Remaining ETA */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                {isWaitingCooldown ? (
                  <>
                    <Hourglass className="w-3.5 h-3.5 text-amber-500 animate-pulse shrink-0" aria-hidden="true" />
                    <span className="truncate text-amber-700 dark:text-amber-300 font-semibold">
                      {t.installDelayWaiting} ({delayRemainingSec}
                      {t.installDelayUnit})
                    </span>
                  </>
                ) : isRunning ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 animate-spin shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {t.installStatusRunning}
                      {activeItem
                        ? ` · ${lang === 'ko' ? activeItem.nameKo : activeItem.nameEn}`
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate text-emerald-700 dark:text-emerald-300 font-semibold">
                      {isDryRun ? t.testRunDoneBadge : t.installAllDone}
                    </span>
                  </>
                )}
              </span>
              <span className="font-semibold shrink-0 text-slate-800 dark:text-slate-100">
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
              data-animated={isRunning ? 'true' : 'false'}
              className="emboss-well h-4 rounded-full overflow-hidden p-0.5 relative"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out relative overflow-hidden ${
                  pct >= 100 && !isRunning
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    : isWaitingCooldown
                    ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-orange-400'
                    : 'bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400'
                }`}
                style={{ width: `${Math.max(isRunning && pct === 0 ? 4 : 0, pct)}%` }}
              >
                {isRunning && (
                  <>
                    <span className="progress-stripes-anim" aria-hidden="true" />
                    <span className="progress-sheen-anim" aria-hidden="true" />
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span
                data-testid="install-eta-display"
                className="inline-flex items-center gap-1.5 font-medium"
              >
                <Clock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isRunning
                      ? isWaitingCooldown
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-sky-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                {isRunning ? (
                  <>
                    <span>{t.installEtaLabel}:</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {queue.length === 0
                        ? t.installEtaCalculating
                        : `${formatDurationLabel(estimatedRemainingSec, lang)} ${t.installEtaRemainingSuffix}`}
                    </span>
                  </>
                ) : (
                  <>
                    <span>{t.installCompletedInLabel}:</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatDurationLabel(elapsedSec, lang)}
                    </span>
                  </>
                )}
              </span>

              <span
                data-testid="install-elapsed-display"
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {t.installElapsedLabel} {formatDurationLabel(elapsedSec, lang)}
              </span>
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
          <div className="emboss-panel max-h-52 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg">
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
                        {item.iconDataUrl ? (
                          <img
                            src={item.iconDataUrl}
                            alt=""
                            className="w-4 h-4 object-contain shrink-0"
                          />
                        ) : (
                          <span aria-hidden="true">{item.emoji}</span>
                        )}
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
                          {isDryRun ? t.testRunDoneBadge : t.installStatusCompleted}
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

          {/* Test Execution Log Preview Console */}
          {showLogPanel && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Terminal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  {t.testRunLogHeading}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyLog()}
                  className="emboss-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {copiedLog ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedLog ? t.copiedLogBtn : t.copyLogBtn}</span>
                </button>
              </div>
              <pre
                data-testid="runner-log-preview"
                className="rounded-lg bg-slate-950 text-slate-100 p-3.5 text-[11px] font-mono leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap break-all border border-slate-800"
              >
                {logLines.join('\n')}
              </pre>
            </div>
          )}

          <div className="emboss-panel zone-tint-amber rounded-lg p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {isDryRun ? t.testRunNoteDryRun : t.installNoteWebSandbox}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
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
              <button
                type="button"
                onClick={() => setShowLogPanel((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  showLogPanel
                    ? 'emboss-btn-emerald'
                    : 'emboss-btn text-slate-700 dark:text-slate-200'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.testRunLogHeading}</span>
              </button>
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
