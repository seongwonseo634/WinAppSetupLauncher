import { useState } from 'react';
import { X } from 'lucide-react';
import type { CategoryFolder, Language } from '../types/launcher';
import { UI_COPY } from '../data/i18n';
import {
  SUGGESTED_CATEGORY_EMOJIS,
  hasHangul,
  suggestCategoryEnglishName,
} from '../utils/launcherLogic';

interface CategoryModalProps {
  lang: Language;
  initialCategory: CategoryFolder | null;
  nextOrder: number;
  onSave: (data: {
    order: number;
    emoji: string;
    folderName: string;
    nameKo: string;
    nameEn: string;
    descriptionKo: string;
    descriptionEn: string;
  }) => void;
  onClose: () => void;
}

export function CategoryModal({
  lang,
  initialCategory,
  nextOrder,
  onSave,
  onClose,
}: CategoryModalProps) {
  const t = UI_COPY[lang];
  const [order, setOrder] = useState(
    initialCategory ? initialCategory.order : nextOrder
  );
  const [emoji, setEmoji] = useState(
    initialCategory ? initialCategory.emoji : '📁'
  );
  const [folderName, setFolderName] = useState(
    initialCategory ? initialCategory.folderName : `${nextOrder}. `
  );
  const [nameKo, setNameKo] = useState(
    initialCategory ? initialCategory.nameKo : ''
  );
  const [nameEn, setNameEn] = useState(
    initialCategory ? initialCategory.nameEn : ''
  );
  const [descriptionKo, setDescriptionKo] = useState(
    initialCategory ? initialCategory.descriptionKo : ''
  );
  const [descriptionEn, setDescriptionEn] = useState(
    initialCategory ? initialCategory.descriptionEn : ''
  );
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim() || !nameKo.trim()) {
      setErrorMsg(t.validationRequired);
      return;
    }
    const cleanKo = nameKo.trim();
    const cleanEn = nameEn.trim();
    const resolvedEn =
      cleanEn && !hasHangul(cleanEn) && cleanEn.toLowerCase() !== cleanKo.toLowerCase()
        ? cleanEn
        : suggestCategoryEnglishName(cleanKo, cleanEn) || cleanKo;
    onSave({
      order: Number(order) > 0 ? Number(order) : nextOrder,
      emoji: emoji.trim() || '📁',
      folderName: folderName.trim(),
      nameKo: cleanKo,
      nameEn: resolvedEn,
      descriptionKo: descriptionKo.trim(),
      descriptionEn: descriptionEn.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
    >
      <div className="emboss-panel zone-surface w-full max-w-lg rounded-xl overflow-hidden">
        <div className="zone-table-head flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="category-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-50"
          >
            {initialCategory ? t.modalEditCategoryTitle : t.modalAddCategoryTitle}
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
                htmlFor="cat-emoji"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryEmojiLabel}
              </label>
              <input
                id="cat-emoji"
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="emboss-input w-full px-3 py-2 text-center text-base rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cat-order"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryOrderLabel}
              </label>
              <input
                id="cat-order"
                type="number"
                min={1}
                value={order}
                onChange={(e) => setOrder(Number(e.target.value))}
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="col-span-2">
              <label
                htmlFor="cat-folder"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryFolderLabel} *
              </label>
              <input
                id="cat-folder"
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="7. 개발도구"
                className="emboss-input w-full px-3 py-2 text-sm font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-12 gap-1.5">
            {SUGGESTED_CATEGORY_EMOJIS.map((em) => (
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
                htmlFor="cat-name-ko"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryNameKoLabel} *
              </label>
              <input
                id="cat-name-ko"
                type="text"
                value={nameKo}
                onChange={(e) => {
                  const val = e.target.value;
                  const prevSuggested = suggestCategoryEnglishName(nameKo, '');
                  setNameKo(val);
                  if (!initialCategory && folderName.trim() === `${order}.`) {
                    setFolderName(`${order}. ${val}`);
                  }
                  const trimmedEn = nameEn.trim();
                  if (
                    !trimmedEn ||
                    hasHangul(trimmedEn) ||
                    trimmedEn === nameKo.trim() ||
                    trimmedEn === prevSuggested
                  ) {
                    const nextSuggested = suggestCategoryEnglishName(val, '');
                    if (nextSuggested && nextSuggested !== val.trim()) {
                      setNameEn(nextSuggested);
                    }
                  }
                }}
                placeholder="개발도구"
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cat-name-en"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryNameEnLabel}
              </label>
              <input
                id="cat-name-en"
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Developer Tools"
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cat-desc-ko"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryDescKoLabel}
              </label>
              <input
                id="cat-desc-ko"
                type="text"
                value={descriptionKo}
                onChange={(e) => setDescriptionKo(e.target.value)}
                className="emboss-input w-full px-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cat-desc-en"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.categoryDescEnLabel}
              </label>
              <input
                id="cat-desc-en"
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
