import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileArchive,
  Play,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { Language } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import { buildOpenSystemPropertiesBatch } from '../utils/launcherLogic';

interface HelpGuideViewProps {
  lang: Language;
  onGoToLauncher: () => void;
  onGoToBuild: () => void;
}

const STEP_TINT_CLASSES = [
  'zone-tint-sky',
  'zone-tint-indigo',
  'zone-tint-emerald',
  'zone-tint-amber',
  'zone-tint-sky',
];

export function HelpGuideView({
  lang,
  onGoToLauncher,
  onGoToBuild,
}: HelpGuideViewProps) {
  const t = UI_COPY[lang];
  const [sysPropStatus, setSysPropStatus] = useState<'idle' | 'triggered'>('idle');

  const handleOpenSystemProperties = async () => {
    try {
      await navigator.clipboard?.writeText('SystemPropertiesProtection.exe');
    } catch {
      // ignore clipboard restrictions
    }
    setSysPropStatus('triggered');
  };

  const handleDownloadSystemPropScript = () => {
    const content = buildOpenSystemPropertiesBatch();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Open_System_Properties.bat';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="emboss-panel zone-surface zone-accent-rainbow rounded-xl p-6 pt-6.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
            {t.helpTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
            {t.helpSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoToLauncher}
            className="emboss-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.helpGoLauncherBtn}</span>
          </button>

          <button
            type="button"
            onClick={onGoToBuild}
            className="emboss-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap"
          >
            <FileArchive className="w-4 h-4" aria-hidden="true" />
            <span>{t.helpGoBuildBtn}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* System Preparation — Restore Point Recommendation & System Properties Launcher */}
      <section
        aria-labelledby="system-prep-heading"
        className="emboss-panel zone-tint-emerald zone-accent-emerald rounded-xl p-5 pt-5.5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="emboss-btn w-12 h-12 rounded-xl flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {t.helpSysPrepBadge}
              </span>
              <span aria-hidden="true" className="text-xs text-slate-400">
                ·
              </span>
              <h2
                id="system-prep-heading"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.helpSysPrepTitle}
              </h2>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {t.helpSysPrepDesc}
            </p>

            <ul className="space-y-1.5 pt-0.5">
              {t.helpSysPrepSteps.map((stepText) => (
                <li
                  key={stepText}
                  className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{stepText}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="open-system-properties-btn"
                onClick={handleOpenSystemProperties}
                className="emboss-btn-emerald inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                <span>{t.helpSysPrepOpenBtn}</span>
              </button>

              <button
                type="button"
                data-testid="download-system-properties-bat-btn"
                onClick={handleDownloadSystemPropScript}
                className="emboss-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.helpSysPrepDownloadBatBtn}</span>
              </button>

              <code className="emboss-well px-3 py-1.5 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-200">
                {t.helpSysPrepCommandHint}
              </code>
            </div>

            {sysPropStatus === 'triggered' && (
              <div
                role="status"
                data-testid="system-properties-feedback"
                className="emboss-well rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300"
              >
                <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.helpSysPrepCmdCopied}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Step-by-Step Embossed Cards */}
      <div className="space-y-4">
        {t.helpSteps.map((step, index) => {
          const tintClass = STEP_TINT_CLASSES[index % STEP_TINT_CLASSES.length];
          const accentCycle = ['zone-accent-indigo', 'zone-accent-emerald', 'zone-accent-amber', 'zone-accent-rainbow'] as const;
          const accentClass = accentCycle[index % accentCycle.length];
          return (
            <section
              key={step.stepNumber}
              className={`emboss-panel emboss-card-hover ${tintClass} ${accentClass} rounded-xl p-5 pt-5.5 sm:p-6`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="emboss-btn w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 select-none">
                  <span aria-hidden="true">{step.emoji}</span>
                </div>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-mono font-bold text-violet-700 dark:text-violet-300">
                      {step.stepNumber}
                    </span>
                    <span aria-hidden="true" className="text-xs text-slate-400">
                      ·
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                      {step.title}
                    </h2>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {step.summary}
                  </p>

                  <ul className="space-y-1.5 pt-1">
                    {step.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  {step.codeHint && (
                    <div className="pt-1">
                      <code className="emboss-well inline-block px-3.5 py-2 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-100">
                        {step.codeHint}
                      </code>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* PE Tips + Silent Flags Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="emboss-panel zone-tint-amber zone-accent-amber rounded-xl p-5 pt-5.5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-amber-900 dark:text-amber-300">
            {t.helpTipsTitle}
          </h2>
          <div className="space-y-3">
            {t.helpTips.map((tip) => (
              <div
                key={tip.title}
                className="emboss-panel emboss-card-hover zone-surface rounded-lg p-4"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {tip.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 mt-1">
                  {tip.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="emboss-panel zone-surface zone-accent-emerald rounded-xl overflow-hidden">
          <div className="zone-table-head px-5 py-4 pt-4.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {t.helpFlagsTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {t.helpFlagsSubtitle}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4">{t.helpFlagsColTool}</th>
                  <th className="py-2.5 px-4">{t.helpFlagsColSwitch}</th>
                  <th className="py-2.5 px-4">{t.helpFlagsColNote}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {t.helpFlagsRows.map((row) => (
                  <tr key={row.tool} className="hover:bg-slate-50/90 dark:hover:bg-[#15223C] transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-50 whitespace-nowrap">
                      {row.tool}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {row.sw}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
