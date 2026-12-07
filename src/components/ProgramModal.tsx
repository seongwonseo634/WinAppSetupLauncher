import { useState } from 'react';
import { X } from 'lucide-react';
import type { CategoryFolder, Language, ProgramItem } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import {
  SUGGESTED_PROGRAM_EMOJIS,
  getCategoryDisplayName,
  suggestEmojiForProgram,
} from '../utils/launcherLogic';

interface ProgramModalProps {
  lang: Language;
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
  }) => void;
  onClose: () => void;
}

export function ProgramModal({
  lang,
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
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="program-modal-title"
    >
      <div className="emboss-panel zone-surface w-full max-w-lg rounded-xl overflow-hidden">
        <div className="zone-table-head flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <p
              role="alert"
              className="text-sm font-medium text-red-600 dark:text-red-400"
            >
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="prog-emoji"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programEmojiLabel}
              </label>
              <input
                id="prog-emoji"
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="emboss-input w-full px-3 py-2 text-center text-base rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="col-span-3">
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
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getCategoryDisplayName(cat, lang)} ({cat.folderName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5">
            {SUGGESTED_PROGRAM_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                aria-label={em}
                className={`emboss-btn w-8 h-8 rounded-md text-sm flex items-center justify-center ${
                  emoji === em ? 'ring-2 ring-blue-600' : ''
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
                  if (!initialProgram && emoji === '⚙️' && val.trim().length >= 3) {
                    setEmoji(suggestEmojiForProgram(nameKo, val));
                  }
                }}
                placeholder="ChromeSetup.exe / 포토샵\Set-up.exe"
                className="emboss-input w-full px-3 py-2 text-sm font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-args"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.programArgsLabel}
              </label>
              <input
                id="prog-args"
                type="text"
                value={silentArgs}
                onChange={(e) => setSilentArgs(e.target.value)}
                placeholder="/VERYSILENT /NORESTART"
                className="emboss-input w-full px-3 py-2 text-sm font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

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

          <div className="flex items-center justify-end gap-3 pt-2">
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
        </form>
      </div>
    </div>
  );
}
