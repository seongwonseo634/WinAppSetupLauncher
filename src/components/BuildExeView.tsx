import { useMemo, useState } from 'react';
import { Download, FileArchive, Terminal } from 'lucide-react';
import type { Language, LauncherConfig, ThemeMode } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import {
  generateBuildExeBatch,
  generateFolderSetupBatch,
  generateLauncherConfigJson,
  generatePowerShellLauncher,
  generateWinFormsCSharpCode,
} from '../utils/windowsExeGenerator';
import { buildZipArchive } from '../utils/zipBuilder';

interface BuildExeViewProps {
  lang: Language;
  theme: ThemeMode;
  config: LauncherConfig;
}

type PreviewFileKey = 'bat' | 'cs' | 'ps1' | 'json';

function triggerDownload(filename: string, data: string | Uint8Array, mime: string) {
  const blobPart =
    typeof data === 'string'
      ? data
      : new Uint8Array(data).buffer;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toWindowsUtf8Bom(text: string): string {
  const crlf = text.replace(/\r?\n/g, '\r\n');
  return crlf.startsWith('\uFEFF') ? crlf : '\uFEFF' + crlf;
}

export function BuildExeView({ lang, theme, config }: BuildExeViewProps) {
  const t = UI_COPY[lang];
  const [previewKey, setPreviewKey] = useState<PreviewFileKey>('bat');

  const artifacts = useMemo(() => {
    const configJson = generateLauncherConfigJson(config, theme, lang);
    const csCode = generateWinFormsCSharpCode(config, theme, lang);
    const buildBat = generateBuildExeBatch(config);
    const ps1Code = generatePowerShellLauncher(config, theme, lang);
    const foldersBat = generateFolderSetupBatch(config);
    return { configJson, csCode, buildBat, ps1Code, foldersBat };
  }, [config, theme, lang]);

  const handleDownloadZip = () => {
    const readme = [
      'WinAppSetup Launcher - Windows .EXE Package',
      '=========================================',
      '1. Extract all files to your USB / PE / Secondary drive folder.',
      '2. Double-click Build_Launcher_EXE.bat to compile WinAppSetupLauncher.exe using Windows built-in .NET csc.exe.',
      '   (This also automatically creates the Installers\\1. ... subfolders.)',
      '3. Place your setup files (.exe / .msi) into each subfolder.',
      '4. Run WinAppSetupLauncher.exe (or WinAppSetupLauncher.ps1 in minimal PE).',
    ].join('\r\n');

    const zipBytes = buildZipArchive([
      { name: 'Build_Launcher_EXE.bat', content: artifacts.buildBat },
      { name: 'Create_Folders.bat', content: artifacts.foldersBat },
      { name: 'WinAppSetupLauncher.cs', content: toWindowsUtf8Bom(artifacts.csCode) },
      { name: 'WinAppSetupLauncher.ps1', content: toWindowsUtf8Bom(artifacts.ps1Code) },
      { name: 'launcher-config.json', content: artifacts.configJson },
      { name: 'README.txt', content: readme },
    ]);

    triggerDownload('WinAppSetupLauncher_Package.zip', zipBytes, 'application/zip');
  };

  const previewContent =
    previewKey === 'bat'
      ? artifacts.buildBat
      : previewKey === 'cs'
      ? artifacts.csCode
      : previewKey === 'ps1'
      ? artifacts.ps1Code
      : artifacts.configJson;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.buildTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
            {t.buildSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          className="emboss-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
        >
          <FileArchive className="w-4 h-4" aria-hidden="true" />
          {t.buildDownloadZipBtn}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="emboss-panel emboss-card-hover zone-tint-sky zone-accent-indigo rounded-xl p-5 pt-5.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            {t.buildStep1Title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 mt-2">
            {t.buildStep1Desc}
          </p>
        </div>

        <div className="emboss-panel emboss-card-hover zone-tint-indigo zone-accent-rainbow rounded-xl p-5 pt-5.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            {t.buildStep2Title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 mt-2">
            {t.buildStep2Desc}
          </p>
        </div>

        <div className="emboss-panel emboss-card-hover zone-tint-emerald zone-accent-emerald rounded-xl p-5 pt-5.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            {t.buildStep3Title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 mt-2">
            {t.buildStep3Desc}
          </p>
        </div>
      </div>

      <div className="emboss-panel zone-surface zone-accent-emerald rounded-xl overflow-hidden">
        <div className="zone-table-head px-5 py-3.5 pt-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
            <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.buildPreviewSourceTitle}</span>
          </div>

          <div className="emboss-well flex flex-wrap items-center gap-1 p-1 rounded-lg">
            {(
              [
                ['bat', 'Build_Launcher_EXE.bat'],
                ['cs', 'WinAppSetupLauncher.cs'],
                ['ps1', 'WinAppSetupLauncher.ps1'],
                ['json', 'launcher-config.json'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreviewKey(key)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  previewKey === key
                    ? 'emboss-btn text-slate-900 dark:text-slate-50 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/75 dark:hover:bg-slate-800/75'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="zone-toolbar px-5 py-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerDownload('Build_Launcher_EXE.bat', artifacts.buildBat, 'text/plain;charset=utf-8')
            }
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.buildDownloadBatBtn}
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload('WinAppSetupLauncher.cs', toWindowsUtf8Bom(artifacts.csCode), 'text/plain;charset=utf-8')
            }
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.buildDownloadCsBtn}
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload('WinAppSetupLauncher.ps1', toWindowsUtf8Bom(artifacts.ps1Code), 'text/plain;charset=utf-8')
            }
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.buildDownloadPs1Btn}
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload('launcher-config.json', artifacts.configJson, 'application/json;charset=utf-8')
            }
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            launcher-config.json
          </button>
        </div>

        <pre className="p-5 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50/90 dark:bg-[#090F1C] overflow-x-auto max-h-[420px]">
          <code>{previewContent}</code>
        </pre>
      </div>
    </div>
  );
}
