import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CategoryFolder, Language, LauncherConfig, ProgramItem } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import { getCategoryDisplayName, sortCategories } from '../utils/launcherLogic';
import { generateFolderSetupBatch } from '../utils/windowsExeGenerator';

interface StructureViewProps {
  lang: Language;
  config: LauncherConfig;
  onAddCategory: () => void;
  onEditCategory: (cat: CategoryFolder) => void;
  onDeleteCategory: (catId: string) => void;
  onAddProgram: (catId?: string) => void;
  onEditProgram: (prog: ProgramItem) => void;
  onDeleteProgram: (progId: string) => void;
  onResetDefaults: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
}

export function StructureView({
  lang,
  config,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onAddProgram,
  onEditProgram,
  onDeleteProgram,
  onResetDefaults,
  onExportJson,
  onImportJson,
}: StructureViewProps) {
  const t = UI_COPY[lang];
  const [copied, setCopied] = useState(false);
  const categories = sortCategories(config.categories);
  const cleanRoot = config.rootFolder.replace(/[\\/]+$/, '') || 'D:\\Installers';

  const handleCopyBatch = async () => {
    const script = generateFolderSetupBatch(config);
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.structureTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
            {t.structureSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddCategory}
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
            {t.addCategoryBtn}
          </button>

          <button
            type="button"
            onClick={() => onAddProgram()}
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {t.addProgramBtn}
          </button>

          <button
            type="button"
            onClick={handleCopyBatch}
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {copied ? t.structureCopied : t.structureCopyBatBtn}
          </button>

          <button
            type="button"
            onClick={onExportJson}
            data-testid="structure-export-json-btn"
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.exportJsonBtn}
          </button>

          <button
            type="button"
            onClick={onImportJson}
            data-testid="structure-import-json-btn"
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            {t.importJsonBtn}
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t.resetDefaultsBtn}
          </button>
        </div>
      </div>

      <div className="emboss-panel zone-surface zone-accent-emerald rounded-xl overflow-hidden">
        <div className="zone-table-head px-5 py-3.5 pt-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
            <FolderOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.structureTreeHeading}</span>
          </div>
          <span className="emboss-well px-2.5 py-1 rounded-md text-xs font-mono text-sky-700 dark:text-sky-300">
            {cleanRoot}\
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {categories.map((cat, idx) => {
            const catPrograms = config.programs.filter((p) => p.categoryId === cat.id);
            const tintCycle = ['zone-tint-sky', 'zone-tint-indigo', 'zone-tint-emerald'] as const;
            const catTint = tintCycle[idx % tintCycle.length];
            return (
              <div key={cat.id} className="p-5 hover:bg-slate-50/60 dark:hover:bg-[#121D34]/60 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {getCategoryDisplayName(cat, lang)}
                      </h2>
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        ·
                      </span>
                      <span className="emboss-well px-2 py-0.5 rounded text-xs font-mono text-slate-600 dark:text-slate-300">
                        {cleanRoot}\{cat.folderName}\
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        · {catPrograms.length}{t.programsCountUnit}
                      </span>
                    </div>
                    {(cat.descriptionKo || cat.descriptionEn) && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {lang === 'ko' ? cat.descriptionKo : cat.descriptionEn}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAddProgram(cat.id)}
                      className="emboss-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.addProgramBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCategory(cat)}
                      aria-label={`${t.editBtn} ${cat.folderName}`}
                      className="emboss-btn p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      aria-label={`${t.deleteBtn} ${cat.folderName}`}
                      className="emboss-btn p-1.5 rounded-lg text-slate-600 hover:text-red-600 dark:text-slate-300 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {catPrograms.length > 0 && (
                  <div className="mt-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {catPrograms.map((prog) => (
                      <div
                        key={prog.id}
                        className={`emboss-panel emboss-card-hover ${catTint} flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className="emboss-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-base shrink-0 select-none"
                          >
                            {prog.emoji || '⚙️'}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                              {lang === 'ko' ? prog.nameKo : prog.nameEn}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-700 dark:text-emerald-400 truncate">
                              <FileCode2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{prog.exeName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditProgram(prog)}
                            aria-label={`${t.editBtn} ${prog.nameKo}`}
                            className="emboss-btn p-1.5 rounded-md text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProgram(prog.id)}
                            aria-label={`${t.deleteBtn} ${prog.nameKo}`}
                            className="emboss-btn p-1.5 rounded-md text-slate-600 hover:text-red-600 dark:text-slate-300 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
