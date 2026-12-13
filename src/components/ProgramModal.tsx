import { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  Info,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import type { CategoryFolder, Language, ProgramItem } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import { SILENT_SWITCH_PRESETS } from '../data/silentSwitches';
import {
  SUGGESTED_PROGRAM_EMOJIS,
  analyzeSilentParameters,
  buildTestRunLogLines,
  getCategoryDisplayName,
  getExeFullPath,
  suggestEmojiForProgram,
} from '../utils/launcherLogic';
import { extractIconFromFile } from '../utils/peIconExtractor';

interface ProgramModalProps {
  lang: Language;
  rootFolder?: string;
  useSilentArgs?: boolean;
  categories: CategoryFolder[];
  defaultCategoryId: string;
  initialProgram: ProgramItem | null;
  onSave: (data: {
    categoryId: string;
    emoji: string;
    nameKo: string;
    nameEn: string;
    exeName: string;
    silentArgs: string;
    descriptionKo: string;
    descriptionEn: string;
    useFileIcon?: boolean;
    iconDataUrl?: string;
  }) => void;
  onClose: () => void;
}

const QUICK_SWITCH_SHORTCUTS = [
  {
    flag: '/S',
    labelKo: 'NSIS (/S)',
    labelEn: 'NSIS (/S)',
    tipKo: 'Nullsoft (NSIS) — 대문자 /S 필수 (7-Zip, 반디집, 팟플레이어)',
    tipEn: 'Nullsoft (NSIS) — uppercase /S required',
  },
  {
    flag: '/VERYSILENT /NORESTART',
    labelKo: 'Inno (/VERYSILENT)',
    labelEn: 'Inno (/VERYSILENT)',
    tipKo: 'Inno Setup — 완전 무인 및 재부팅 방지 (VS Code, RocketDock, Uninstall Tool)',
    tipEn: 'Inno Setup — hidden install & no restart',
  },
  {
    flag: '/qn /norestart',
    labelKo: 'MSI (/qn)',
    labelEn: 'MSI (/qn)',
    tipKo: 'Windows Installer (.msi) — UI 숨김 및 재부팅 방지',
    tipEn: 'Windows Installer (.msi) — silent & no restart',
  },
  {
    flag: '/silent',
    labelKo: '/silent',
    labelEn: '/silent',
    tipKo: '경량 전용 Setup (StartAllBack 등)',
    tipEn: 'Lightweight / custom installers (StartAllBack, etc.)',
  },
];

export function ProgramModal({
  lang,
  rootFolder = 'D:\\Installers',
  useSilentArgs = true,
  categories,
  defaultCategoryId,
  initialProgram,
  onSave,
  onClose,
}: ProgramModalProps) {
  const t = UI_COPY[lang];
  const [categoryId, setCategoryId] = useState(
    initialProgram
      ? initialProgram.categoryId
      : defaultCategoryId !== 'all'
      ? defaultCategoryId
      : categories[0]?.id ?? ''
  );
  const [emoji, setEmoji] = useState(initialProgram?.emoji ?? '⚙️');
  const [useFileIcon, setUseFileIcon] = useState(
    Boolean(initialProgram?.useFileIcon && initialProgram?.iconDataUrl)
  );
  const [iconDataUrl, setIconDataUrl] = useState<string | undefined>(
    initialProgram?.iconDataUrl
  );
  const [iconNotice, setIconNotice] = useState('');
  const [nameKo, setNameKo] = useState(initialProgram?.nameKo ?? '');
  const [nameEn, setNameEn] = useState(initialProgram?.nameEn ?? '');
  const [exeName, setExeName] = useState(initialProgram?.exeName ?? '');
  const [silentArgs, setSilentArgs] = useState(initialProgram?.silentArgs ?? '');
  const [descriptionKo, setDescriptionKo] = useState(
    initialProgram?.descriptionKo ?? ''
  );
  const [descriptionEn, setDescriptionEn] = useState(
    initialProgram?.descriptionEn ?? ''
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [showSwitchRef, setShowSwitchRef] = useState(false);
  const [showTestPreview, setShowTestPreview] = useState(false);
  const [testUseSilent, setTestUseSilent] = useState(useSilentArgs);
  const [copiedTestLog, setCopiedTestLog] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExtractExeFile = async (file: File | undefined) => {
    if (!file) return;
    setIconNotice('');
    const extracted = await extractIconFromFile(file);
    if (extracted) {
      setIconDataUrl(extracted);
      setUseFileIcon(true);
    } else {
      setIconNotice(t.extractExeIconEmpty);
    }
    if (!exeName.trim()) {
      setExeName(file.name);
    }
    const stem = file.name.replace(/\.(exe|msi|bat|cmd|ico)$/i, '');
    if (!initialProgram && !nameKo.trim() && stem) {
      setNameKo(stem);
      if (!nameEn.trim()) setNameEn(stem);
    }
    if (!extracted && emoji === '⚙️') {
      setEmoji(suggestEmojiForProgram(nameKo || stem, file.name));
    }
  };

  const selectedCat = categories.find((c) => c.id === categoryId);
  const previewExePath = getExeFullPath(rootFolder, selectedCat, {
    id: initialProgram?.id ?? 'preview',
    categoryId,
    emoji,
    nameKo: nameKo.trim() || exeName.trim() || 'Installer',
    nameEn: nameEn.trim() || nameKo.trim() || exeName.trim() || 'Installer',
    exeName: exeName.trim() || 'Setup.exe',
    silentArgs: silentArgs.trim(),
    descriptionKo,
    descriptionEn,
    checked: true,
  });

  const testDiagnostic = analyzeSilentParameters(
    previewExePath,
    silentArgs,
    testUseSilent,
    lang
  );
  const testLogLines = buildTestRunLogLines(
    rootFolder,
    categories,
    [
      {
        id: initialProgram?.id ?? 'preview',
        categoryId,
        emoji,
        nameKo: nameKo.trim() || exeName.trim() || 'Installer',
        nameEn: nameEn.trim() || nameKo.trim() || exeName.trim() || 'Installer',
        exeName: exeName.trim() || 'Setup.exe',
        silentArgs: silentArgs.trim(),
        descriptionKo,
        descriptionEn,
        checked: true,
      },
    ],
    testUseSilent,
    0,
    lang
  );

  const handleCopyTestLog = async () => {
    try {
      await navigator.clipboard.writeText(testLogLines.join('\n'));
      setCopiedTestLog(true);
      window.setTimeout(() => setCopiedTestLog(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !nameKo.trim() || !exeName.trim()) {
      setErrorMsg(t.validationRequired);
      return;
    }
    onSave({
      categoryId,
      emoji: emoji.trim() || '⚙️',
      nameKo: nameKo.trim(),
      nameEn: nameEn.trim() || nameKo.trim(),
      exeName: exeName.trim(),
      silentArgs: silentArgs.trim(),
      descriptionKo: descriptionKo.trim(),
      descriptionEn: descriptionEn.trim(),
      useFileIcon,
      iconDataUrl: useFileIcon ? iconDataUrl : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="program-modal-title"
    >
      <div className="emboss-panel zone-surface relative w-full max-w-lg max-h-[92vh] rounded-xl overflow-hidden flex flex-col">
        <div className="zone-table-head flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2
            id="program-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-50"
          >
            {initialProgram ? t.modalEditProgramTitle : t.modalAddProgramTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="emboss-btn p-2 rounded-lg text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {errorMsg && (
            <p
              role="alert"
              className="text-sm font-medium text-red-600 dark:text-red-400"
            >
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label
                htmlFor="prog-emoji"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programEmojiLabel}
              </label>
              <div className="flex items-center gap-1.5">
                {useFileIcon && iconDataUrl ? (
                  <div className="emboss-input w-full h-[38px] px-2 rounded-lg flex items-center justify-center gap-1.5">
                    <img
                      src={iconDataUrl}
                      alt=""
                      className="w-5 h-5 object-contain shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setUseFileIcon(false);
                        setIconDataUrl(undefined);
                      }}
                      title={t.restoreEmojiBtn}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <input
                    id="prog-emoji"
                    type="text"
                    value={emoji}
                    onChange={(e) => {
                      setEmoji(e.target.value);
                      setUseFileIcon(false);
                    }}
                    className="emboss-input w-full px-3 py-2 text-center text-base rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}
              </div>
            </div>

            <div className="sm:col-span-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".exe,.ico"
                className="hidden"
                onChange={(e) => {
                  void handleExtractExeFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`w-full h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  useFileIcon && iconDataUrl
                    ? 'emboss-btn-primary'
                    : 'emboss-btn text-slate-700 dark:text-slate-200'
                }`}
              >
                <FileUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.extractExeIconBtn}</span>
              </button>
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="prog-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programCategoryLabel} *
              </label>
              <select
                id="prog-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="emboss-input w-full h-[38px] px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getCategoryDisplayName(cat, lang)} ({cat.folderName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {iconNotice && (
            <p className="text-xs text-amber-600 dark:text-amber-400">{iconNotice}</p>
          )}

          <div className="grid grid-cols-10 gap-1.5">
            {SUGGESTED_PROGRAM_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setEmoji(em);
                  setUseFileIcon(false);
                }}
                aria-label={em}
                className={`emboss-btn w-8 h-8 rounded-md text-sm flex items-center justify-center ${
                  !useFileIcon && emoji === em ? 'ring-2 ring-blue-600' : ''
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prog-name-ko"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programNameKoLabel} *
              </label>
              <input
                id="prog-name-ko"
                type="text"
                value={nameKo}
                onChange={(e) => setNameKo(e.target.value)}
                placeholder="VS Code"
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-name-en"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programNameEnLabel}
              </label>
              <input
                id="prog-name-en"
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Visual Studio Code"
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prog-exe"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programExeLabel} *
              </label>
              <input
                id="prog-exe"
                type="text"
                value={exeName}
                onChange={(e) => {
                  const val = e.target.value;
                  setExeName(val);
                  if (!initialProgram && !useFileIcon && emoji === '⚙️' && val.trim().length >= 3) {
                    setEmoji(suggestEmojiForProgram(nameKo, val));
                  }
                }}
                placeholder="ChromeSetup.exe / 포토샵\Set-up.exe"
                className="emboss-input w-full px-3 py-2 text-sm font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="prog-args"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.programArgsLabel}
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowTestPreview((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md whitespace-nowrap ${
                      showTestPreview
                        ? 'emboss-btn-emerald'
                        : 'emboss-btn text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    <Terminal className="w-3 h-3" aria-hidden="true" />
                    {t.testRunBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSwitchRef(true)}
                    title={t.switchRefSubtitle}
                    className="emboss-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md text-blue-700 dark:text-sky-300 whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                    {t.switchRefBtn}
                  </button>
                </div>
              </div>
              <input
                id="prog-args"
                type="text"
                value={silentArgs}
                onChange={(e) => setSilentArgs(e.target.value)}
                placeholder="/VERYSILENT /NORESTART"
                className="emboss-input w-full px-3 py-2 text-sm font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex flex-wrap items-center gap-1 mt-1.5">
                {QUICK_SWITCH_SHORTCUTS.map((sc) => {
                  const isActive = silentArgs.trim() === sc.flag;
                  return (
                    <button
                      key={sc.flag}
                      type="button"
                      onClick={() => setSilentArgs(sc.flag)}
                      title={lang === 'ko' ? sc.tipKo : sc.tipEn}
                      className={`px-1.5 py-0.5 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                          : 'emboss-btn text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {lang === 'ko' ? sc.labelKo : sc.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {showTestPreview && (
            <div
              data-testid="program-test-run-preview"
              className="emboss-well rounded-lg p-3.5 space-y-2.5 border border-slate-200 dark:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {testDiagnostic.level === 'ok' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  {testDiagnostic.level === 'warn' && (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  )}
                  {testDiagnostic.level === 'info' && (
                    <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.testRunLogHeading}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={testUseSilent}
                      onChange={(e) => setTestUseSilent(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-blue-600"
                    />
                    <span>{t.silentModeLabel}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleCopyTestLog()}
                    className="emboss-btn inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {copiedTestLog ? (
                      <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{copiedTestLog ? t.copiedLogBtn : t.copyLogBtn}</span>
                  </button>
                </div>
              </div>

              <pre className="rounded-md bg-slate-950 text-slate-100 p-3 text-[11px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap break-all">
                {testLogLines.join('\n')}
              </pre>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prog-desc-ko"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programDescKoLabel}
              </label>
              <input
                id="prog-desc-ko"
                type="text"
                value={descriptionKo}
                onChange={(e) => setDescriptionKo(e.target.value)}
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-desc-en"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programDescEnLabel}
              </label>
              <input
                id="prog-desc-en"
                type="text"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowTestPreview((prev) => !prev)}
              className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.testRunPreviewBtn}</span>
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="emboss-btn px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="emboss-btn-primary px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap"
              >
                {t.saveBtn}
              </button>
            </div>
          </div>
        </form>

        {showSwitchRef && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="switch-ref-modal-title"
          >
            <div className="emboss-panel zone-surface w-full max-w-xl rounded-xl overflow-hidden shadow-2xl">
              <div className="zone-table-head flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3
                    id="switch-ref-modal-title"
                    className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5"
                  >
                    <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
                    {t.switchRefTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {t.switchRefSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSwitchRef(false)}
                  aria-label={t.closeBtn}
                  className="emboss-btn p-1.5 rounded-lg text-slate-600 dark:text-slate-300 shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto p-4 space-y-2">
                {SILENT_SWITCH_PRESETS.map((preset) => {
                  const isCurrent = silentArgs.trim() === preset.flag;
                  const engineLabel = lang === 'ko' ? preset.engineKo : preset.engineEn;
                  const examplesLabel = lang === 'ko' ? preset.examplesKo : preset.examplesEn;
                  const tooltipLabel = lang === 'ko' ? preset.tooltipKo : preset.tooltipEn;
                  const flagLabel =
                    preset.flag ||
                    (lang === 'ko' ? preset.flagDisplayKo : preset.flagDisplayEn) ||
                    '""';

                  return (
                    <div
                      key={preset.id}
                      title={tooltipLabel}
                      className={`emboss-well rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 border transition-colors ${
                        isCurrent
                          ? 'border-blue-500 bg-sky-50/70 dark:bg-sky-950/35'
                          : 'border-slate-200/80 dark:border-slate-700/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-50">
                            {engineLabel}
                          </span>
                          <code className="px-2 py-0.5 rounded bg-slate-900/90 dark:bg-slate-950 text-emerald-400 font-mono text-xs font-semibold">
                            {flagLabel}
                          </code>
                          <span
                            title={tooltipLabel}
                            className="inline-flex items-center text-slate-400 hover:text-blue-600 dark:text-slate-500 dark:hover:text-sky-300 cursor-help"
                          >
                            <Info className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {examplesLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tooltipLabel}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSilentArgs(preset.flag);
                          setShowSwitchRef(false);
                        }}
                        className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                          isCurrent
                            ? 'emboss-btn-primary'
                            : 'emboss-btn text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {isCurrent && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        {isCurrent ? t.switchRefAppliedBadge : t.switchRefApplyBtn}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="zone-table-head px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {t.switchRefHint}
                </p>
                <button
                  type="button"
                  onClick={() => setShowSwitchRef(false)}
                  className="emboss-btn px-3.5 py-1.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {t.closeBtn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
