import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  FileArchive,
  Folder,
  FolderPlus,
  FolderSearch,
  Globe,
  GripVertical,
  HardDrive,
  Moon,
  Pencil,
  Play,
  Plus,
  Search,
  Square,
  Sun,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { extractIconFromFile } from './utils/peIconExtractor';
import { DEFAULT_LAUNCHER_CONFIG } from './data/defaultCatalog';
import { UI_COPY } from './data/i18n';
import type {
  CategoryFolder,
  InstallQueueItem,
  Language,
  LauncherConfig,
  ProgramItem,
  ScannedFileEntry,
  ThemeMode,
  WorkspaceTab,
} from './types/launcher';
import {
  DEFAULT_INSTALL_DELAY_SECONDS,
  EXECUTABLE_EXT_REGEX,
  PcLocalSearchCandidate,
  addCategory,
  addOrUpdateProgramFromPcCandidate,
  addProgram,
  buildInstallQueue,
  clampInstallDelaySeconds,
  deleteCategoryAndPrograms,
  deleteProgram,
  deriveScannedProgramName,
  extractProgramHints,
  filterPcLocalCandidates,
  filterPrograms,
  getCategoryDisplayName,
  getExeFullPath,
  getSelectedPrograms,
  hydrateCatalogEmojis,
  mergeScannedEntries,
  moveProgramToCategory,
  normalizeExeRelativePath,
  parseLauncherBackupJson,
  pickBestExecutableFromList,
  reorderCategoryRelative,
  reorderProgramRelative,
  serializeLauncherBackupJson,
  setProgramsSelectionByIds,
  shouldWaitBetweenInstalls,
  sortCategories,
  toggleProgramSelection,
  updateCategory,
  updateProgram,
} from './utils/launcherLogic';
import { HeaderBar } from './components/HeaderBar';
import { CategoryModal } from './components/CategoryModal';
import { ProgramModal } from './components/ProgramModal';
import { InstallRunnerModal } from './components/InstallRunnerModal';
import { StructureView } from './components/StructureView';
import { BuildExeView } from './components/BuildExeView';
import { HelpGuideView } from './components/HelpGuideView';

const STORAGE_CONFIG_KEY = 'winappsetup_launcher_config_v1';
const STORAGE_THEME_KEY = 'winappsetup_launcher_theme_v1';
const STORAGE_LANG_KEY = 'winappsetup_launcher_lang_v1';
const STORAGE_DELAY_KEY = 'winappsetup_launcher_delay_v1';

interface DirectoryHandleLike {
  name: string;
  kind: 'file' | 'directory';
  entries?: () => AsyncIterable<[string, DirectoryHandleLike]>;
  getFile?: () => Promise<File>;
}

function loadInitialConfig(): LauncherConfig {
  try {
    const raw =
      localStorage.getItem(STORAGE_CONFIG_KEY) ??
      localStorage.getItem('winsetup_launcher_config_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as LauncherConfig;
      if (
        parsed &&
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.programs)
      ) {
        return hydrateCatalogEmojis(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LAUNCHER_CONFIG;
}

export default function App() {
  const [config, setConfig] = useState<LauncherConfig>(loadInitialConfig);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const val =
        localStorage.getItem(STORAGE_THEME_KEY) ??
        localStorage.getItem('winsetup_launcher_theme_v1');
      return val === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lang, setLang] = useState<Language>(() => {
    try {
      const val =
        localStorage.getItem(STORAGE_LANG_KEY) ??
        localStorage.getItem('winsetup_launcher_lang_v1');
      return val === 'en' ? 'en' : 'ko';
    } catch {
      return 'ko';
    }
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('launcher');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [useSilentArgs, setUseSilentArgs] = useState(true);
  const [scanNotice, setScanNotice] = useState('');
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set());

  // Modals state
  const [categoryModalState, setCategoryModalState] = useState<{
    open: boolean;
    editing: CategoryFolder | null;
  }>({ open: false, editing: null });

  const [programModalState, setProgramModalState] = useState<{
    open: boolean;
    editing: ProgramItem | null;
    defaultCategoryId: string;
  }>({ open: false, editing: null, defaultCategoryId: 'all' });

  const [installDelaySeconds, setInstallDelaySeconds] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DELAY_KEY);
      if (saved !== null) {
        return clampInstallDelaySeconds(Number(saved));
      }
    } catch {
      // ignore
    }
    return DEFAULT_INSTALL_DELAY_SECONDS;
  });

  const [installModal, setInstallModal] = useState<{
    open: boolean;
    single: boolean;
    dryRun: boolean;
    queue: InstallQueueItem[];
    isRunning: boolean;
    runStartedAt: number | null;
    delayRemainingSec: number | null;
  }>({
    open: false,
    single: false,
    dryRun: false,
    queue: [],
    isRunning: false,
    runStartedAt: null,
    delayRemainingSec: null,
  });

  const [draggedProgramId, setDraggedProgramId] = useState<string | null>(null);
  const [draggedCategoryId, setDraggedCategoryId] = useState<string | null>(null);
  const [draggedPcItemId, setDraggedPcItemId] = useState<string | null>(null);
  const [externalFileDragActive, setExternalFileDragActive] = useState(false);
  const [recentlyDroppedCategoryId, setRecentlyDroppedCategoryId] = useState<
    string | null
  >(null);
  const [dropConfirmTick, setDropConfirmTick] = useState(0);
  const [dropRowTarget, setDropRowTarget] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);
  const [dropCategoryReorder, setDropCategoryReorder] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);
  const [dropCategoryTargetId, setDropCategoryTargetId] = useState<string | null>(
    null
  );
  const [dndNotice, setDndNotice] = useState('');
  const [pcSearchQuery, setPcSearchQuery] = useState('');
  const [pcIndexedItems, setPcIndexedItems] = useState<PcLocalSearchCandidate[]>([]);
  const [pcScanning, setPcScanning] = useState(false);
  const [pcTrayDragOver, setPcTrayDragOver] = useState(false);

  const runnerTimerRef = useRef<number | null>(null);
  const dndNoticeTimerRef = useRef<number | null>(null);
  const dropConfirmTimerRef = useRef<number | null>(null);
  const externalDragCounterRef = useRef<number>(0);
  const backupNoticeTimerRef = useRef<number | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const installDelayRef = useRef<number>(installDelaySeconds);
  const lastQueueProgramsRef = useRef<{
    programs: ProgramItem[];
    single: boolean;
    dryRun: boolean;
  }>({ programs: [], single: false, dryRun: false });

  const t = UI_COPY[lang];

  useEffect(() => {
    const rootEl = document.documentElement;
    if (theme === 'dark') {
      rootEl.classList.add('dark');
    } else {
      rootEl.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  useEffect(() => {
    installDelayRef.current = installDelaySeconds;
    try {
      localStorage.setItem(STORAGE_DELAY_KEY, String(installDelaySeconds));
    } catch {
      // ignore
    }
  }, [installDelaySeconds]);

  useEffect(() => {
    return () => {
      if (runnerTimerRef.current) {
        window.clearTimeout(runnerTimerRef.current);
      }
      if (dndNoticeTimerRef.current) {
        window.clearTimeout(dndNoticeTimerRef.current);
      }
      if (dropConfirmTimerRef.current) {
        window.clearTimeout(dropConfirmTimerRef.current);
      }
      if (backupNoticeTimerRef.current) {
        window.clearTimeout(backupNoticeTimerRef.current);
      }
    };
  }, []);

  const categories = useMemo(
    () => sortCategories(config.categories),
    [config.categories]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const visiblePrograms = useMemo(
    () => filterPrograms(config.programs, activeCategoryId, searchQuery),
    [config.programs, activeCategoryId, searchQuery]
  );

  const selectedPrograms = useMemo(
    () => getSelectedPrograms(config.programs),
    [config.programs]
  );

  const filteredPcItems = useMemo(
    () => filterPcLocalCandidates(pcIndexedItems, pcSearchQuery),
    [pcIndexedItems, pcSearchQuery]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of config.programs) {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [config.programs]);

  const handleChangeInstallDelay = (seconds: number) => {
    const clamped = clampInstallDelaySeconds(seconds);
    installDelayRef.current = clamped;
    setInstallDelaySeconds(clamped);
  };

  const startQueueRunner = (
    programsToRun: ProgramItem[],
    isSingle: boolean,
    isDryRun = false
  ) => {
    if (programsToRun.length === 0) return;
    if (runnerTimerRef.current) {
      window.clearTimeout(runnerTimerRef.current);
    }

    lastQueueProgramsRef.current = {
      programs: programsToRun,
      single: isSingle,
      dryRun: isDryRun,
    };

    const initialQueue = buildInstallQueue(
      config.rootFolder,
      categories,
      programsToRun,
      useSilentArgs
    );

    setInstallModal({
      open: true,
      single: isSingle,
      dryRun: isDryRun,
      queue: initialQueue,
      isRunning: true,
      runStartedAt: Date.now(),
      delayRemainingSec: null,
    });

    const waitBeforeNextInstall = (
      remainingSec: number,
      nextIndex: number
    ) => {
      const capped = Math.min(remainingSec, installDelayRef.current);
      if (capped <= 0 || isDryRun) {
        setInstallModal((prev) => ({ ...prev, delayRemainingSec: null }));
        stepInstall(nextIndex);
        return;
      }
      setInstallModal((prev) => ({ ...prev, delayRemainingSec: capped }));
      runnerTimerRef.current = window.setTimeout(() => {
        waitBeforeNextInstall(capped - 1, nextIndex);
      }, 1000);
    };

    const stepInstall = (index: number) => {
      if (index >= initialQueue.length) {
        setInstallModal((prev) => ({
          ...prev,
          isRunning: false,
          delayRemainingSec: null,
        }));
        return;
      }

      const updateActiveItemProgress = (pctVal: number) => {
        setInstallModal((prev) => ({
          ...prev,
          delayRemainingSec: null,
          queue: prev.queue.map((item, idx) =>
            idx === index ? { ...item, status: 'running', progress: pctVal } : item
          ),
        }));
      };

      if (isDryRun) {
        updateActiveItemProgress(55);
        runnerTimerRef.current = window.setTimeout(() => {
          setInstallModal((prev) => ({
            ...prev,
            queue: prev.queue.map((item, idx) =>
              idx === index
                ? { ...item, status: 'completed', progress: 100 }
                : item
            ),
          }));
          runnerTimerRef.current = window.setTimeout(() => {
            stepInstall(index + 1);
          }, 90);
        }, 100);
        return;
      }

      updateActiveItemProgress(20);

      runnerTimerRef.current = window.setTimeout(() => {
        updateActiveItemProgress(58);

        runnerTimerRef.current = window.setTimeout(() => {
          updateActiveItemProgress(88);

          runnerTimerRef.current = window.setTimeout(() => {
            const finishedId = initialQueue[index].programId;
            setCompletedIds((prev) => {
              const next = new Set(prev);
              next.add(finishedId);
              return next;
            });

            setInstallModal((prev) => ({
              ...prev,
              queue: prev.queue.map((item, idx) =>
                idx === index
                  ? { ...item, status: 'completed', progress: 100 }
                  : item
              ),
            }));

            const currentDelay = installDelayRef.current;
            if (
              shouldWaitBetweenInstalls(initialQueue.length, index, currentDelay)
            ) {
              waitBeforeNextInstall(currentDelay, index + 1);
            } else {
              runnerTimerRef.current = window.setTimeout(() => {
                stepInstall(index + 1);
              }, 140);
            }
          }, 180);
        }, 180);
      }, 180);
    };

    stepInstall(0);
  };

  const handleScanLocalFolder = async () => {
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirectoryHandleLike> })
      .showDirectoryPicker;
    if (!picker) {
      setScanNotice(t.scanUnsupported);
      return;
    }

    const collectRelExecutables = async (
      dirHandle: DirectoryHandleLike,
      prefix: string,
      depth: number,
      outList: Array<{ rel: string; handle: DirectoryHandleLike }>
    ): Promise<void> => {
      if (!dirHandle.entries || depth > 3) return;
      for await (const [entryName, entryHandle] of dirHandle.entries()) {
        const rel = prefix ? `${prefix}\\${entryName}` : entryName;
        if (entryHandle.kind === 'file' && EXECUTABLE_EXT_REGEX.test(entryName)) {
          outList.push({ rel, handle: entryHandle });
        } else if (entryHandle.kind === 'directory' && depth < 3) {
          await collectRelExecutables(entryHandle, rel, depth + 1, outList);
        }
      }
    };

    const tryExtractHandleIcon = async (
      fileHandle: DirectoryHandleLike | undefined
    ): Promise<string | undefined> => {
      if (!fileHandle?.getFile) return undefined;
      try {
        const file = await fileHandle.getFile();
        return (await extractIconFromFile(file)) ?? undefined;
      } catch {
        return undefined;
      }
    };

    try {
      const rootHandle = await picker();
      const scanned: ScannedFileEntry[] = [];
      if (rootHandle.entries) {
        for await (const [subName, subHandle] of rootHandle.entries()) {
          if (subHandle.kind === 'directory' && subHandle.entries) {
            for await (const [itemName, itemHandle] of subHandle.entries()) {
              if (
                itemHandle.kind === 'file' &&
                EXECUTABLE_EXT_REGEX.test(itemName)
              ) {
                const iconDataUrl = await tryExtractHandleIcon(itemHandle);
                scanned.push({
                  folderName: subName,
                  fileName: itemName,
                  iconDataUrl,
                });
              } else if (itemHandle.kind === 'directory') {
                const nestedCandidates: Array<{
                  rel: string;
                  handle: DirectoryHandleLike;
                }> = [];
                await collectRelExecutables(itemHandle, '', 0, nestedCandidates);
                if (nestedCandidates.length > 0) {
                  const pickedRel = pickBestExecutableFromList(
                    nestedCandidates.map((c) => c.rel),
                    extractProgramHints([itemName])
                  );
                  if (pickedRel) {
                    const matchedHandle = nestedCandidates.find(
                      (c) => c.rel === pickedRel
                    )?.handle;
                    const iconDataUrl = await tryExtractHandleIcon(matchedHandle);
                    scanned.push({
                      folderName: subName,
                      fileName: `${itemName}\\${pickedRel}`,
                      displayName: deriveScannedProgramName(itemName, pickedRel),
                      iconDataUrl,
                    });
                  }
                }
              }
            }
          }
        }
      }
      const merged = mergeScannedEntries(
        config.categories,
        config.programs,
        scanned
      );
      setConfig((prev) => ({
        ...prev,
        rootFolder: rootHandle.name ? `${rootHandle.name}\\` : prev.rootFolder,
        categories: merged.categories,
        programs: merged.programs,
      }));
      setScanNotice(`${t.scanComplete} (+${merged.addedCount})`);
    } catch {
      // User cancelled directory picker
    }
  };

  const handleSaveCategory = (data: {
    order: number;
    emoji: string;
    folderName: string;
    nameKo: string;
    nameEn: string;
    descriptionKo: string;
    descriptionEn: string;
  }) => {
    if (categoryModalState.editing) {
      setConfig((prev) => ({
        ...prev,
        categories: updateCategory(
          prev.categories,
          categoryModalState.editing!.id,
          data
        ),
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        categories: addCategory(prev.categories, data),
      }));
    }
    setCategoryModalState({ open: false, editing: null });
  };

  const handleDeleteCategory = (catId: string) => {
    setConfig((prev) => {
      const next = deleteCategoryAndPrograms(
        prev.categories,
        prev.programs,
        catId
      );
      return { ...prev, ...next };
    });
    if (activeCategoryId === catId) {
      setActiveCategoryId('all');
    }
  };

  const handleSaveProgram = (data: {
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
  }) => {
    if (programModalState.editing) {
      setConfig((prev) => ({
        ...prev,
        programs: updateProgram(
          prev.programs,
          programModalState.editing!.id,
          data
        ),
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        programs: addProgram(prev.programs, { ...data, checked: true }),
      }));
    }
    setProgramModalState({
      open: false,
      editing: null,
      defaultCategoryId: 'all',
    });
  };

  const handleDeleteProgram = (progId: string) => {
    setConfig((prev) => ({
      ...prev,
      programs: deleteProgram(prev.programs, progId),
    }));
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_LAUNCHER_CONFIG);
    setActiveCategoryId('all');
    setSearchQuery('');
    setCompletedIds(new Set());
  };

  const showBackupNotice = (type: 'success' | 'error', message: string) => {
    setBackupNotice({ type, message });
    if (backupNoticeTimerRef.current) {
      window.clearTimeout(backupNoticeTimerRef.current);
    }
    backupNoticeTimerRef.current = window.setTimeout(() => {
      setBackupNotice(null);
    }, 4500);
  };

  const handleExportJson = () => {
    const jsonText = serializeLauncherBackupJson(config, {
      defaultTheme: theme,
      defaultLanguage: lang,
      installDelaySeconds,
      useSilentArgs,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `WinAppSetup_Backup_${stamp}.json`;
    const blob = new Blob([jsonText], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showBackupNotice('success', `${t.exportJsonNotice} (${filename})`);
  };

  const handleTriggerImportJson = () => {
    jsonFileInputRef.current?.click();
  };

  const handleImportJsonFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseLauncherBackupJson(text);
      if (!result.ok) {
        showBackupNotice(
          'error',
          result.reason === 'empty_catalog'
            ? t.importJsonErrorEmpty
            : t.importJsonErrorInvalid
        );
        return;
      }

      setConfig(result.config);
      if (result.meta.defaultTheme) {
        setTheme(result.meta.defaultTheme);
      }
      if (result.meta.defaultLanguage) {
        setLang(result.meta.defaultLanguage);
      }
      if (typeof result.meta.installDelaySeconds === 'number') {
        handleChangeInstallDelay(result.meta.installDelaySeconds);
      }
      if (typeof result.meta.useSilentArgs === 'boolean') {
        setUseSilentArgs(result.meta.useSilentArgs);
      }
      setActiveCategoryId('all');
      setSearchQuery('');
      setCompletedIds(new Set());
      setScanNotice('');

      const nextT = UI_COPY[result.meta.defaultLanguage ?? lang];
      showBackupNotice(
        'success',
        `${nextT.importJsonSuccess}: ${result.config.categories.length} / ${result.config.programs.length}${nextT.programsCountUnit}`
      );
    } catch {
      showBackupNotice('error', t.importJsonErrorInvalid);
    }
  };

  const showDndToast = (message: string) => {
    setDndNotice(message);
    if (dndNoticeTimerRef.current) {
      window.clearTimeout(dndNoticeTimerRef.current);
    }
    dndNoticeTimerRef.current = window.setTimeout(() => {
      setDndNotice('');
    }, 2800);
  };

  const triggerDropConfirmFlash = (catId: string) => {
    setRecentlyDroppedCategoryId(catId);
    setDropConfirmTick((n) => n + 1);
    if (dropConfirmTimerRef.current) {
      window.clearTimeout(dropConfirmTimerRef.current);
    }
    dropConfirmTimerRef.current = window.setTimeout(() => {
      setRecentlyDroppedCategoryId(null);
    }, 700);
  };

  const resetDragState = () => {
    setDraggedProgramId(null);
    setDraggedCategoryId(null);
    setDraggedPcItemId(null);
    setExternalFileDragActive(false);
    externalDragCounterRef.current = 0;
    setDropRowTarget(null);
    setDropCategoryReorder(null);
    setDropCategoryTargetId(null);
  };

  const importPcCandidateIntoCategory = (
    candidate: PcLocalSearchCandidate,
    catId: string
  ) => {
    const targetCat = categoryMap.get(catId);
    if (!targetCat) return;
    setConfig((prev) => ({
      ...prev,
      programs: addOrUpdateProgramFromPcCandidate(
        prev.programs,
        candidate,
        catId
      ).programs,
    }));
    triggerDropConfirmFlash(catId);
    const catLabel = getCategoryDisplayName(targetCat, lang);
    showDndToast(
      `${candidate.displayName} → ${catLabel} ${t.pcSearchAddedNotice}`
    );
  };

  const extractCandidatesFromDataTransfer = async (
    dt: DataTransfer
  ): Promise<PcLocalSearchCandidate[]> => {
    const collected: PcLocalSearchCandidate[] = [];
    const readEntryFile = (entry: FileSystemFileEntry): Promise<File> =>
      new Promise((resolve, reject) => entry.file(resolve, reject));
    const readDirEntries = (
      dirEntry: FileSystemDirectoryEntry
    ): Promise<FileSystemEntry[]> =>
      new Promise((resolve, reject) => {
        const reader = dirEntry.createReader();
        const all: FileSystemEntry[] = [];
        const pump = () => {
          reader.readEntries(
            (batch) => {
              if (batch.length === 0) resolve(all);
              else {
                all.push(...batch);
                pump();
              }
            },
            reject
          );
        };
        pump();
      });

    const walkDroppedDir = async (
      dirEntry: FileSystemDirectoryEntry,
      prefix: string,
      depth: number,
      filesOut: Array<{ rel: string; file: File }>
    ): Promise<void> => {
      if (depth > 3) return;
      const entries = await readDirEntries(dirEntry);
      for (const entry of entries) {
        const rel = prefix ? `${prefix}\\${entry.name}` : entry.name;
        if (entry.isFile && EXECUTABLE_EXT_REGEX.test(entry.name)) {
          try {
            const file = await readEntryFile(entry as FileSystemFileEntry);
            filesOut.push({ rel, file });
          } catch {
            // ignore unreadable file
          }
        } else if (entry.isDirectory && depth < 3) {
          await walkDroppedDir(
            entry as FileSystemDirectoryEntry,
            rel,
            depth + 1,
            filesOut
          );
        }
      }
    };

    const items = dt.items ? Array.from(dt.items) : [];
    const hasWebkitEntries = items.some(
      (it) => typeof (it as unknown as { webkitGetAsEntry?: () => FileSystemEntry | null }).webkitGetAsEntry === 'function'
    );

    if (hasWebkitEntries) {
      for (const item of items) {
        const getEntry = (item as unknown as { webkitGetAsEntry?: () => FileSystemEntry | null }).webkitGetAsEntry;
        const entry = getEntry ? getEntry.call(item) : null;
        if (!entry) continue;
        if (entry.isDirectory) {
          const nested: Array<{ rel: string; file: File }> = [];
          await walkDroppedDir(
            entry as FileSystemDirectoryEntry,
            '',
            0,
            nested
          );
          if (nested.length > 0) {
            const pickedRel = pickBestExecutableFromList(
              nested.map((n) => n.rel),
              extractProgramHints([entry.name])
            );
            if (pickedRel) {
              const matched = nested.find((n) => n.rel === pickedRel);
              const iconDataUrl = matched
                ? (await extractIconFromFile(matched.file)) ?? undefined
                : undefined;
              collected.push({
                id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                kind: 'dir',
                displayName: entry.name,
                exeRelativePath: `${entry.name}\\${pickedRel}`,
                sourceHint: `${entry.name}\\${pickedRel}`,
                iconDataUrl,
              });
            }
          }
        } else if (entry.isFile && EXECUTABLE_EXT_REGEX.test(entry.name)) {
          try {
            const file = await readEntryFile(entry as FileSystemFileEntry);
            const iconDataUrl = (await extractIconFromFile(file)) ?? undefined;
            collected.push({
              id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: 'file',
              displayName: deriveScannedProgramName(null, file.name),
              exeRelativePath: file.name,
              sourceHint: file.name,
              iconDataUrl,
            });
          } catch {
            // ignore
          }
        }
      }
      if (collected.length > 0) return collected;
    }

    for (const file of Array.from(dt.files ?? [])) {
      if (!EXECUTABLE_EXT_REGEX.test(file.name)) continue;
      const iconDataUrl = (await extractIconFromFile(file)) ?? undefined;
      collected.push({
        id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'file',
        displayName: deriveScannedProgramName(null, file.name),
        exeRelativePath: file.name,
        sourceHint: file.name,
        iconDataUrl,
      });
    }
    return collected;
  };

  const handleIndexPcFolder = async () => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: () => Promise<DirectoryHandleLike>;
      }
    ).showDirectoryPicker;
    if (!picker) {
      setScanNotice(t.scanUnsupported);
      return;
    }

    const collectNested = async (
      dirHandle: DirectoryHandleLike,
      prefix: string,
      depth: number,
      outList: Array<{ rel: string; handle: DirectoryHandleLike }>
    ): Promise<void> => {
      if (!dirHandle.entries || depth > 3) return;
      for await (const [entryName, entryHandle] of dirHandle.entries()) {
        const rel = prefix ? `${prefix}\\${entryName}` : entryName;
        if (entryHandle.kind === 'file' && EXECUTABLE_EXT_REGEX.test(entryName)) {
          outList.push({ rel, handle: entryHandle });
        } else if (entryHandle.kind === 'directory' && depth < 3) {
          await collectNested(entryHandle, rel, depth + 1, outList);
        }
      }
    };

    const tryIcon = async (
      fileHandle: DirectoryHandleLike | undefined
    ): Promise<string | undefined> => {
      if (!fileHandle?.getFile) return undefined;
      try {
        const file = await fileHandle.getFile();
        return (await extractIconFromFile(file)) ?? undefined;
      } catch {
        return undefined;
      }
    };

    try {
      const rootHandle = await picker();
      setPcScanning(true);
      const found: PcLocalSearchCandidate[] = [];
      const seen = new Set<string>();

      const walkRoot = async (
        dirHandle: DirectoryHandleLike,
        relPrefix: string,
        depth: number
      ): Promise<void> => {
        if (!dirHandle.entries || depth > 2 || found.length >= 100) return;
        for await (const [name, handle] of dirHandle.entries()) {
          if (found.length >= 100) break;
          const lower = name.toLowerCase();
          if (
            lower === 'node_modules' ||
            lower === '.git' ||
            lower === '$recycle.bin' ||
            lower === 'windows'
          ) {
            continue;
          }
          if (handle.kind === 'file' && EXECUTABLE_EXT_REGEX.test(name)) {
            if (!/unins|uninstall|uninst|cleanup|crash|updater|vcredist/i.test(name)) {
              const rel = relPrefix ? `${relPrefix}\\${name}` : name;
              if (!seen.has(rel.toLowerCase())) {
                seen.add(rel.toLowerCase());
                const iconDataUrl = await tryIcon(handle);
                found.push({
                  id: `pc-${Date.now()}-${found.length}`,
                  kind: 'file',
                  displayName: deriveScannedProgramName(null, name),
                  exeRelativePath: rel,
                  sourceHint: `${rootHandle.name}\\${rel}`,
                  iconDataUrl,
                });
              }
            }
          } else if (handle.kind === 'directory') {
            const nested: Array<{ rel: string; handle: DirectoryHandleLike }> = [];
            await collectNested(handle, '', 0, nested);
            if (nested.length > 0) {
              const pickedRel = pickBestExecutableFromList(
                nested.map((c) => c.rel),
                extractProgramHints([name])
              );
              if (pickedRel) {
                const fullRel = relPrefix
                  ? `${relPrefix}\\${name}\\${pickedRel}`
                  : `${name}\\${pickedRel}`;
                if (!seen.has(fullRel.toLowerCase())) {
                  seen.add(fullRel.toLowerCase());
                  const matchedHandle = nested.find(
                    (c) => c.rel === pickedRel
                  )?.handle;
                  const iconDataUrl = await tryIcon(matchedHandle);
                  found.push({
                    id: `pc-${Date.now()}-${found.length}`,
                    kind: 'dir',
                    displayName: name,
                    exeRelativePath: `${name}\\${pickedRel}`,
                    sourceHint: `${rootHandle.name}\\${fullRel}`,
                    iconDataUrl,
                  });
                }
              }
            }
            if (depth < 1) {
              const nextPrefix = relPrefix ? `${relPrefix}\\${name}` : name;
              await walkRoot(handle, nextPrefix, depth + 1);
            }
          }
        }
      };

      await walkRoot(rootHandle, '', 0);
      setPcIndexedItems(found);
      setPcScanning(false);
    } catch {
      setPcScanning(false);
    }
  };

  const handlePcTrayDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setPcTrayDragOver(false);
    const dropped = await extractCandidatesFromDataTransfer(e.dataTransfer);
    if (dropped.length > 0) {
      setPcIndexedItems((prev) => {
        const existingKeys = new Set(
          prev.map((p) => p.exeRelativePath.toLowerCase())
        );
        const fresh = dropped.filter(
          (d) => !existingKeys.has(d.exeRelativePath.toLowerCase())
        );
        return [...fresh, ...prev];
      });
    }
  };

  const handleProgramDragStart = (
    e: React.DragEvent<HTMLTableRowElement>,
    progId: string
  ) => {
    e.dataTransfer.setData('text/plain', progId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedProgramId(progId);
  };

  const handleSidebarCategoryDragStart = (
    e: React.DragEvent<HTMLElement>,
    catId: string
  ) => {
    e.dataTransfer.setData('text/plain', `CAT_REORDER|${catId}`);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedCategoryId(catId);
  };

  const handlePcCandidateDragStart = (
    e: React.DragEvent<HTMLElement>,
    itemId: string
  ) => {
    e.dataTransfer.setData('text/plain', `PC_LOCAL|${itemId}`);
    e.dataTransfer.effectAllowed = 'copy';
    setDraggedPcItemId(itemId);
  };

  const handleRowDragOver = (
    e: React.DragEvent<HTMLTableRowElement>,
    targetId: string
  ) => {
    if (draggedCategoryId || draggedPcItemId) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedProgramId === targetId) {
      if (dropRowTarget) setDropRowTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const pos: 'before' | 'after' =
      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (
      !dropRowTarget ||
      dropRowTarget.id !== targetId ||
      dropRowTarget.position !== pos
    ) {
      setDropRowTarget({ id: targetId, position: pos });
    }
    if (dropCategoryTargetId) {
      setDropCategoryTargetId(null);
    }
  };

  const handleRowDrop = (
    e: React.DragEvent<HTMLTableRowElement>,
    targetId: string
  ) => {
    e.preventDefault();
    const srcId = draggedProgramId || e.dataTransfer.getData('text/plain');
    if (
      !srcId ||
      srcId === targetId ||
      srcId.startsWith('PC_LOCAL|') ||
      srcId.startsWith('CAT_REORDER|')
    ) {
      resetDragState();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const pos: 'before' | 'after' =
      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';

    const srcProg = config.programs.find((p) => p.id === srcId);
    const targetProg = config.programs.find((p) => p.id === targetId);
    setConfig((prev) => ({
      ...prev,
      programs: reorderProgramRelative(prev.programs, srcId, targetId, pos),
    }));

    if (srcProg && targetProg && srcProg.categoryId !== targetProg.categoryId) {
      const targetCat = categoryMap.get(targetProg.categoryId);
      const progLabel = lang === 'ko' ? srcProg.nameKo : srcProg.nameEn;
      const catLabel = targetCat
        ? getCategoryDisplayName(targetCat, lang)
        : targetProg.categoryId;
      showDndToast(`${progLabel} → ${catLabel} ${t.dragMovedToCategory}`);
    } else if (srcProg) {
      const progLabel = lang === 'ko' ? srcProg.nameKo : srcProg.nameEn;
      showDndToast(`${progLabel}: ${t.dragReorderedNotice}`);
    }
    resetDragState();
  };

  const handleCategoryDragOver = (
    e: React.DragEvent<HTMLElement>,
    catId: string,
    sourceSurface: 'sidebar' | 'quick' = 'quick'
  ) => {
    if (draggedCategoryId) {
      if (sourceSurface !== 'sidebar') {
        if (dropCategoryTargetId) setDropCategoryTargetId(null);
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (draggedCategoryId === catId) {
        if (dropCategoryReorder) setDropCategoryReorder(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const pos: 'before' | 'after' =
        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      if (
        !dropCategoryReorder ||
        dropCategoryReorder.id !== catId ||
        dropCategoryReorder.position !== pos
      ) {
        setDropCategoryReorder({ id: catId, position: pos });
      }
      if (dropCategoryTargetId) {
        setDropCategoryTargetId(null);
      }
      if (dropRowTarget) {
        setDropRowTarget(null);
      }
      return;
    }

    e.preventDefault();
    e.dataTransfer.dropEffect = draggedPcItemId ? 'copy' : 'move';
    if (dropCategoryTargetId !== catId) {
      setDropCategoryTargetId(catId);
    }
    if (dropRowTarget) {
      setDropRowTarget(null);
    }
  };

  const handleCategoryDrop = async (
    e: React.DragEvent<HTMLElement>,
    catId: string,
    sourceSurface: 'sidebar' | 'quick' = 'quick'
  ) => {
    e.preventDefault();
    const rawCatReorderPayload = draggedCategoryId
      ? `CAT_REORDER|${draggedCategoryId}`
      : e.dataTransfer.getData('text/plain');

    if (
      rawCatReorderPayload &&
      rawCatReorderPayload.startsWith('CAT_REORDER|')
    ) {
      const srcCatId = rawCatReorderPayload.slice('CAT_REORDER|'.length);
      if (sourceSurface === 'sidebar' && srcCatId && srcCatId !== catId) {
        const rect = e.currentTarget.getBoundingClientRect();
        const pos: 'before' | 'after' =
          e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        setConfig((prev) => ({
          ...prev,
          categories: reorderCategoryRelative(
            prev.categories,
            srcCatId,
            catId,
            pos
          ),
        }));
        triggerDropConfirmFlash(srcCatId);
        const srcCat = categoryMap.get(srcCatId);
        const catLabel = srcCat ? getCategoryDisplayName(srcCat, lang) : srcCatId;
        showDndToast(`${catLabel}: ${t.dragCategoryReorderedNotice}`);
      }
      resetDragState();
      return;
    }

    const payload =
      draggedPcItemId
        ? `PC_LOCAL|${draggedPcItemId}`
        : draggedProgramId || e.dataTransfer.getData('text/plain');

    if (payload && payload.startsWith('PC_LOCAL|')) {
      const pcId = payload.slice('PC_LOCAL|'.length);
      const cand = pcIndexedItems.find((item) => item.id === pcId);
      if (cand) {
        importPcCandidateIntoCategory(cand, catId);
      }
      resetDragState();
      return;
    }

    if (!payload && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const dropped = await extractCandidatesFromDataTransfer(e.dataTransfer);
      for (const cand of dropped) {
        importPcCandidateIntoCategory(cand, catId);
      }
      resetDragState();
      return;
    }

    if (payload) {
      const srcProg = config.programs.find((p) => p.id === payload);
      const targetCat = categoryMap.get(catId);
      if (srcProg && srcProg.categoryId !== catId) {
        setConfig((prev) => ({
          ...prev,
          programs: moveProgramToCategory(prev.programs, payload, catId),
        }));
        triggerDropConfirmFlash(catId);
        const progLabel = lang === 'ko' ? srcProg.nameKo : srcProg.nameEn;
        const catLabel = targetCat
          ? getCategoryDisplayName(targetCat, lang)
          : catId;
        showDndToast(`${progLabel} → ${catLabel} ${t.dragMovedToCategory}`);
      }
    }
    resetDragState();
  };

  const visibleIds = visiblePrograms.map((p) => p.id);
  const allVisibleSelected =
    visiblePrograms.length > 0 && visiblePrograms.every((p) => p.checked);
  const isAnyCategoryDragActive =
    draggedPcItemId !== null ||
    draggedProgramId !== null ||
    externalFileDragActive;

  return (
    <div
      onDragEnter={(e) => {
        if (
          !draggedPcItemId &&
          !draggedProgramId &&
          !draggedCategoryId &&
          e.dataTransfer.types.includes('Files')
        ) {
          externalDragCounterRef.current += 1;
          setExternalFileDragActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (
          !draggedPcItemId &&
          !draggedProgramId &&
          !draggedCategoryId &&
          e.dataTransfer.types.includes('Files')
        ) {
          externalDragCounterRef.current = Math.max(
            0,
            externalDragCounterRef.current - 1
          );
          if (externalDragCounterRef.current === 0) {
            setExternalFileDragActive(false);
          }
        }
      }}
      onDrop={() => {
        externalDragCounterRef.current = 0;
        setExternalFileDragActive(false);
      }}
      className="min-h-screen flex flex-col zone-canvas text-slate-900 dark:text-slate-100"
    >
      <HeaderBar
        lang={lang}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedCount={selectedPrograms.length}
        onInstallSelected={() => startQueueRunner(selectedPrograms, false)}
      />

      {/* Workspace Control Strip */}
      <div className="zone-toolbar">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <label
              htmlFor="root-folder-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
            >
              {t.rootPathLabel}
            </label>
            <input
              id="root-folder-input"
              type="text"
              value={config.rootFolder}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, rootFolder: e.target.value }))
              }
              placeholder={t.rootPathPlaceholder}
              className="emboss-input w-40 sm:w-48 px-2.5 py-1.5 text-xs font-mono rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="hidden lg:flex items-center gap-1.5">
              {[
                ['D:\\Installers', t.drivePresetD],
                ['X:\\Installers', t.drivePresetPe],
                ['.\\Installers', t.drivePresetRelative],
              ].map(([presetPath, presetLabel]) => (
                <button
                  key={presetPath}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, rootFolder: presetPath }))
                  }
                  className={`px-2.5 py-1 text-xs font-mono rounded-md whitespace-nowrap ${
                    config.rootFolder === presetPath
                      ? 'emboss-btn-primary'
                      : 'emboss-btn text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {presetLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleScanLocalFolder}
              className="emboss-btn-emerald inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <FolderSearch className="w-3.5 h-3.5" aria-hidden="true" />
              {t.scanFolderBtn}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switcher */}
            <div
              className="emboss-well inline-flex items-center p-0.5 rounded-lg"
              role="group"
              aria-label="Language"
            >
              <button
                type="button"
                onClick={() => setLang('ko')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  lang === 'ko'
                    ? 'emboss-btn text-slate-900 dark:text-slate-50 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/75 dark:hover:bg-slate-800/75'
                }`}
              >
                <Globe className="w-3 h-3" aria-hidden="true" />
                {t.langKo}
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'emboss-btn text-slate-900 dark:text-slate-50 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/75 dark:hover:bg-slate-800/75'
                }`}
              >
                {t.langEn}
              </button>
            </div>

            {/* Light / Dark Mode Switcher */}
            <div
              className="emboss-well inline-flex items-center p-0.5 rounded-lg"
              role="group"
              aria-label="Theme"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  theme === 'light'
                    ? 'emboss-btn text-slate-900 dark:text-slate-50 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/75 dark:hover:bg-slate-800/75'
                }`}
              >
                <Sun className="w-3 h-3" aria-hidden="true" />
                {t.themeLight}
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  theme === 'dark'
                    ? 'emboss-btn text-slate-900 dark:text-slate-50 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/75 dark:hover:bg-slate-800/75'
                }`}
              >
                <Moon className="w-3 h-3" aria-hidden="true" />
                {t.themeDark}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('build')}
              className="emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <FileArchive className="w-3.5 h-3.5" aria-hidden="true" />
              {t.exportZipBtn}
            </button>
          </div>
        </div>

        {activeTab === 'launcher' && (
          <div
            role="region"
            aria-label={t.quickFilterLabel}
            className="border-t border-slate-200/80 dark:border-slate-800/80"
          >
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pr-1">
                {t.quickFilterLabel}
              </span>

              <button
                type="button"
                aria-pressed={activeCategoryId === 'all'}
                data-quick-category="all"
                onClick={() => setActiveCategoryId('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  activeCategoryId === 'all'
                    ? 'emboss-btn-primary text-white'
                    : 'emboss-btn text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-sky-300'
                }`}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.allCategories}</span>
                <span
                  className={`tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                    activeCategoryId === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {config.programs.length}
                </span>
              </button>

              {categories.map((cat) => {
                const isSelected = activeCategoryId === cat.id;
                const count = categoryCounts.get(cat.id) ?? 0;
                const draggedProg = draggedProgramId
                  ? config.programs.find((p) => p.id === draggedProgramId)
                  : undefined;
                const isDropTarget =
                  dropCategoryTargetId === cat.id &&
                  (draggedPcItemId !== null ||
                    externalFileDragActive ||
                    (draggedProgramId !== null &&
                      draggedProg?.categoryId !== cat.id));
                const isDropReady =
                  !isDropTarget &&
                  isAnyCategoryDragActive &&
                  (draggedPcItemId !== null ||
                    externalFileDragActive ||
                    draggedProg?.categoryId !== cat.id);
                const isConfirmedFlash = recentlyDroppedCategoryId === cat.id;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-quick-category={cat.id}
                    onClick={() => setActiveCategoryId(cat.id)}
                    onDragOver={(e) => handleCategoryDragOver(e, cat.id)}
                    onDragLeave={() => {
                      if (dropCategoryTargetId === cat.id) {
                        setDropCategoryTargetId(null);
                      }
                    }}
                    onDrop={(e) => void handleCategoryDrop(e, cat.id)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] origin-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isDropTarget
                        ? 'dnd-drop-target-active scale-[1.08] ring-2 ring-cyan-400 bg-sky-100 dark:bg-sky-900/75 text-cyan-800 dark:text-cyan-100 font-semibold z-10'
                        : isConfirmedFlash
                        ? 'dnd-drop-confirm-flash emboss-btn-emerald text-white font-semibold z-10'
                        : isDropReady
                        ? 'dnd-drop-target-ready scale-[1.02] emboss-btn text-sky-700 dark:text-sky-200 border-cyan-400/70'
                        : isSelected
                        ? 'emboss-btn-primary text-white font-semibold'
                        : 'emboss-btn text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-sky-300'
                    }`}
                  >
                    {isConfirmedFlash && (
                      <>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                        >
                          <span
                            key={`qf-ripple-${dropConfirmTick}`}
                            className="dnd-drop-ripple"
                          />
                        </span>
                        <span
                          key={`qf-ring-${dropConfirmTick}`}
                          aria-hidden="true"
                          className="dnd-drop-ripple-ring"
                        />
                      </>
                    )}
                    <span className="relative z-10">
                      {getCategoryDisplayName(cat, lang)}
                    </span>
                    <span
                      className={`relative z-10 tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                        isSelected && !isDropTarget
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <input
          ref={jsonFileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleImportJsonFile(e)}
          className="hidden"
          data-testid="import-json-file-input"
        />

        {scanNotice && (
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-2.5">
            <p className="text-xs text-blue-700 dark:text-blue-300 font-medium">
              {scanNotice}
            </p>
          </div>
        )}

        {backupNotice && (
          <div
            role="status"
            data-testid="json-backup-notice"
            className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-2.5"
          >
            <p
              className={`text-xs font-semibold ${
                backupNotice.type === 'error'
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {backupNotice.message}
            </p>
          </div>
        )}
      </div>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'launcher' && (
          <div className="space-y-6">
            {/* Concise Hero Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                  {t.heroHeadline}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-2xl">
                  {t.heroSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportJson}
                  data-testid="launcher-export-json-btn"
                  className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  {t.exportJsonBtn}
                </button>

                <button
                  type="button"
                  onClick={handleTriggerImportJson}
                  data-testid="launcher-import-json-btn"
                  className="emboss-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  {t.importJsonBtn}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCategoryModalState({ open: true, editing: null })
                  }
                  className="emboss-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  <FolderPlus className="w-4 h-4" aria-hidden="true" />
                  {t.addCategoryBtn}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setProgramModalState({
                      open: true,
                      editing: null,
                      defaultCategoryId: activeCategoryId,
                    })
                  }
                  className="emboss-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {t.addProgramBtn}
                </button>
              </div>
            </div>

            {/* Sidebar + Main Program Table */}
            <div className="grid grid-cols-1 lg:grid-cols-[268px_minmax(0,1fr)] gap-6 items-start">
              {/* Left Sidebar: Subfolders */}
              <aside
                aria-label={t.categoriesTitle}
                className="emboss-panel zone-sidebar zone-accent-indigo rounded-xl p-3 pt-3.5 space-y-2"
              >
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    {t.categoriesTitle}
                  </span>
                  <span className="emboss-well px-2 py-0.5 rounded text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {categories.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveCategoryId('all')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-left ${
                    activeCategoryId === 'all'
                      ? 'emboss-btn-primary'
                      : 'emboss-btn text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Folder className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.allCategories}</span>
                  </span>
                  <span
                    className={`text-xs tabular-nums ${
                      activeCategoryId === 'all'
                        ? 'text-blue-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {config.programs.length}
                  </span>
                </button>

                <div className="pt-0.5 space-y-1.5">
                  {categories.map((cat) => {
                    const isSelected = activeCategoryId === cat.id;
                    const count = categoryCounts.get(cat.id) ?? 0;
                    const draggedProg = draggedProgramId
                      ? config.programs.find((p) => p.id === draggedProgramId)
                      : undefined;
                    const isDropCatTarget =
                      dropCategoryTargetId === cat.id &&
                      (draggedPcItemId !== null ||
                        externalFileDragActive ||
                        (draggedProgramId !== null &&
                          draggedProg?.categoryId !== cat.id));
                    const isDropCatReady =
                      !isDropCatTarget &&
                      isAnyCategoryDragActive &&
                      (draggedPcItemId !== null ||
                        externalFileDragActive ||
                        draggedProg?.categoryId !== cat.id);
                    const isConfirmedCatFlash = recentlyDroppedCategoryId === cat.id;
                    const isSelfCatDragging = draggedCategoryId === cat.id;
                    const isCatDropBefore =
                      dropCategoryReorder?.id === cat.id &&
                      dropCategoryReorder.position === 'before';
                    const isCatDropAfter =
                      dropCategoryReorder?.id === cat.id &&
                      dropCategoryReorder.position === 'after';

                    return (
                      <div
                        key={cat.id}
                        draggable
                        data-drop-category-id={cat.id}
                        data-drop-active={isDropCatTarget ? 'true' : 'false'}
                        onDragStart={(e) =>
                          handleSidebarCategoryDragStart(e, cat.id)
                        }
                        onDragEnd={resetDragState}
                        onDragOver={(e) =>
                          handleCategoryDragOver(e, cat.id, 'sidebar')
                        }
                        onDragLeave={(e) => {
                          if (
                            !e.currentTarget.contains(
                              e.relatedTarget as Node | null
                            )
                          ) {
                            if (dropCategoryTargetId === cat.id) {
                              setDropCategoryTargetId(null);
                            }
                            if (dropCategoryReorder?.id === cat.id) {
                              setDropCategoryReorder(null);
                            }
                          }
                        }}
                        onDrop={(e) =>
                          void handleCategoryDrop(e, cat.id, 'sidebar')
                        }
                        className={`group flex items-center gap-1.5 rounded-lg transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] origin-left ${
                          isSelfCatDragging
                            ? 'opacity-45 scale-[0.98]'
                            : isCatDropBefore
                            ? 'bg-sky-100/80 dark:bg-sky-900/35 shadow-[inset_0_3px_0_0_#0284C7] dark:shadow-[inset_0_3px_0_0_#38BDF8] p-0.5 -m-0.5'
                            : isCatDropAfter
                            ? 'bg-sky-100/80 dark:bg-sky-900/35 shadow-[inset_0_-3px_0_0_#0284C7] dark:shadow-[inset_0_-3px_0_0_#38BDF8] p-0.5 -m-0.5'
                            : isDropCatTarget
                            ? 'dnd-drop-target-active scale-[1.04] bg-sky-100/85 dark:bg-sky-900/60 p-0.5 -m-0.5'
                            : isConfirmedCatFlash
                            ? 'dnd-drop-confirm-flash bg-emerald-100/80 dark:bg-emerald-900/45 p-0.5 -m-0.5'
                            : isDropCatReady
                            ? 'dnd-drop-target-ready'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveCategoryId(cat.id)}
                          className={`relative flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-lg text-sm font-medium text-left transition-all duration-200 ${
                            isDropCatTarget
                              ? 'emboss-btn border-cyan-400 text-cyan-800 dark:text-cyan-100 font-semibold'
                              : isConfirmedCatFlash
                              ? 'emboss-btn-emerald font-semibold text-white'
                              : isSelected
                              ? 'emboss-btn-primary font-semibold'
                              : 'emboss-btn text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {isConfirmedCatFlash && (
                            <>
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                              >
                                <span
                                  key={`sb-ripple-${dropConfirmTick}`}
                                  className="dnd-drop-ripple"
                                />
                              </span>
                              <span
                                key={`sb-ring-${dropConfirmTick}`}
                                aria-hidden="true"
                                className="dnd-drop-ripple-ring"
                              />
                            </>
                          )}
                          <span className="relative z-10 flex items-center gap-1.5 min-w-0">
                            <GripVertical
                              className={`w-3.5 h-3.5 shrink-0 cursor-grab active:cursor-grabbing transition-opacity ${
                                isSelected
                                  ? 'text-blue-200/80 group-hover:text-white'
                                  : 'text-slate-400/70 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {getCategoryDisplayName(cat, lang)}
                            </span>
                          </span>
                          <span
                            className={`relative z-10 text-xs tabular-nums shrink-0 ${
                              isSelected && !isDropCatTarget
                                ? 'text-blue-100'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {count}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCategoryModalState({ open: true, editing: cat })
                          }
                          aria-label={`${t.editBtn} ${cat.folderName}`}
                          className="emboss-btn p-2.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50 shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Main Program Installer Grid */}
              <section className="space-y-4 min-w-0">
                {/* Filter & Batch Action Bar */}
                <div className="emboss-panel zone-surface zone-accent-amber rounded-xl p-4 pt-4.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex-1 max-w-md flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.searchPlaceholder}
                        aria-label={t.searchPlaceholder}
                        className="emboss-input w-full pl-9 pr-3 py-2 text-sm rounded-lg text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      data-testid="program-search-reset-btn"
                      className="emboss-btn px-2.5 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
                    >
                      {t.searchResetBtn}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-2 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-slate-800/70 hover:text-blue-700 dark:hover:text-sky-300 transition-colors cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useSilentArgs}
                        onChange={(e) => setUseSilentArgs(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600 cursor-pointer"
                      />
                      <span>{t.silentModeLabel}</span>
                    </label>

                    <button
                      type="button"
                      disabled={visibleIds.length === 0}
                      aria-pressed={allVisibleSelected}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          programs: setProgramsSelectionByIds(
                            prev.programs,
                            visibleIds,
                            !allVisibleSelected
                          ),
                        }))
                      }
                      className={`emboss-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        allVisibleSelected
                          ? 'border-blue-500/70 bg-sky-50/80 dark:bg-sky-950/45 text-blue-700 dark:text-sky-200'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {allVisibleSelected ? (
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {allVisibleSelected
                        ? t.deselectAllVisible
                        : t.selectAllVisible}
                    </button>

                    <span className="emboss-well px-2.5 py-1 rounded-md text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                      {t.selectedCountLabel}: {selectedPrograms.length}
                      {t.programsCountUnit}
                    </span>
                  </div>
                </div>

                {/* PC Download / Arbitrary Folder Search + Drag-and-Drop Tray */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setPcTrayDragOver(true);
                  }}
                  onDragLeave={() => setPcTrayDragOver(false)}
                  onDrop={(e) => void handlePcTrayDrop(e)}
                  className={`emboss-panel zone-surface zone-accent-indigo rounded-xl p-3.5 space-y-2.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    pcTrayDragOver
                      ? 'dnd-drop-target-active scale-[1.01] bg-sky-50/80 dark:bg-sky-950/50'
                      : externalFileDragActive
                      ? 'dnd-drop-target-ready'
                      : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <HardDrive
                        className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={pcSearchQuery}
                        onChange={(e) => setPcSearchQuery(e.target.value)}
                        placeholder={t.pcSearchPlaceholder}
                        aria-label={t.pcSearchPlaceholder}
                        data-testid="pc-local-search-input"
                        className="emboss-input w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-lg text-slate-900 dark:text-slate-50 caret-cyan-600 dark:caret-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleIndexPcFolder()}
                        disabled={pcScanning}
                        data-testid="pc-local-search-btn"
                        className="emboss-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap"
                      >
                        <FolderSearch className="w-3.5 h-3.5" aria-hidden="true" />
                        {pcScanning ? t.pcSearchScanningLabel : t.pcSearchFolderBtn}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPcIndexedItems([]);
                          setPcSearchQuery('');
                          setPcScanning(false);
                        }}
                        data-testid="pc-local-reset-btn"
                        className="emboss-btn inline-flex items-center px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap"
                      >
                        {t.pcSearchClearBtn}
                      </button>
                    </div>
                  </div>

                  {pcIndexedItems.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.pcSearchEmptyDropHint}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span>
                          {filteredPcItems.length > 0
                            ? `${filteredPcItems.length} — ${t.pcSearchResultsHint}`
                            : t.pcSearchNoMatch}
                        </span>
                      </div>

                      {filteredPcItems.length > 0 && (
                        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                          {filteredPcItems.map((item) => {
                            const isPcItemDragging = draggedPcItemId === item.id;
                            const isOtherPcItemDragging =
                              draggedPcItemId !== null && draggedPcItemId !== item.id;
                            return (
                            <div
                              key={item.id}
                              draggable
                              onDragStart={(e) =>
                                handlePcCandidateDragStart(e, item.id)
                              }
                              onDragEnd={resetDragState}
                              onDoubleClick={() => {
                                const fallbackCat =
                                  activeCategoryId !== 'all'
                                    ? activeCategoryId
                                    : categories[0]?.id;
                                if (fallbackCat) {
                                  importPcCandidateIntoCategory(item, fallbackCat);
                                }
                              }}
                              title={item.sourceHint}
                              className={`emboss-btn inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-grab active:cursor-grabbing max-w-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                isPcItemDragging
                                  ? 'scale-95 opacity-55 ring-2 ring-cyan-400 shadow-lg'
                                  : isOtherPcItemDragging
                                  ? 'opacity-70 scale-[0.98]'
                                  : 'hover:scale-[1.04] hover:-translate-y-0.5'
                              }`}
                            >
                              {item.iconDataUrl ? (
                                <img
                                  src={item.iconDataUrl}
                                  alt=""
                                  className="w-4 h-4 rounded-sm shrink-0"
                                />
                              ) : (
                                <Folder
                                  className="w-3.5 h-3.5 text-indigo-500 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[180px]">
                                {item.displayName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100/80 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-semibold shrink-0">
                                {item.kind === 'dir'
                                  ? t.pcSearchFolderTag
                                  : t.pcSearchFileTag}
                              </span>
                            </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Programs Table */}
                {visiblePrograms.length === 0 ? (
                  <div className="emboss-panel zone-surface zone-accent-emerald rounded-xl p-12 text-center">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                      {t.emptyTitle}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      {t.emptyDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategoryId('all');
                        setSearchQuery('');
                      }}
                      className="emboss-btn-primary mt-4 px-4 py-2 text-sm font-semibold rounded-lg"
                    >
                      {t.emptyResetBtn}
                    </button>
                  </div>
                ) : (
                  <div className="emboss-panel zone-surface zone-accent-emerald rounded-xl overflow-hidden">
                    <div className="overflow-x-auto pt-0.5">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="zone-table-head border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <th className="py-3 pl-3 pr-2 w-16">{t.colCheck}</th>
                            <th className="py-3 px-3">{t.colProgram}</th>
                            <th className="py-3 px-3 hidden sm:table-cell">
                              {t.colFolder}
                            </th>
                            <th className="py-3 px-3">{t.colExecutable}</th>
                            <th className="py-3 pl-3 pr-4 text-right">
                              {t.colAction}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                          {visiblePrograms.map((prog) => {
                            const cat = categoryMap.get(prog.categoryId);
                            const fullPath = getExeFullPath(
                              config.rootFolder,
                              cat,
                              prog
                            );
                            const displayName =
                              lang === 'ko' ? prog.nameKo : prog.nameEn;
                            const displayDesc =
                              lang === 'ko'
                                ? prog.descriptionKo
                                : prog.descriptionEn;
                            const isDone = completedIds.has(prog.id);
                            const isDragging = draggedProgramId === prog.id;
                            const isDropBefore =
                              dropRowTarget?.id === prog.id &&
                              dropRowTarget.position === 'before';
                            const isDropAfter =
                              dropRowTarget?.id === prog.id &&
                              dropRowTarget.position === 'after';

                            return (
                              <tr
                                key={prog.id}
                                data-program-id={prog.id}
                                draggable
                                onDragStart={(e) =>
                                  handleProgramDragStart(e, prog.id)
                                }
                                onDragOver={(e) =>
                                  handleRowDragOver(e, prog.id)
                                }
                                onDrop={(e) => handleRowDrop(e, prog.id)}
                                onDragEnd={resetDragState}
                                className={`group/row transition-colors ${
                                  isDragging
                                    ? 'opacity-45 bg-slate-200/70 dark:bg-slate-800/70'
                                    : isDropBefore
                                    ? 'bg-sky-100/80 dark:bg-sky-900/35 shadow-[inset_0_3px_0_0_#0284C7] dark:shadow-[inset_0_3px_0_0_#38BDF8]'
                                    : isDropAfter
                                    ? 'bg-sky-100/80 dark:bg-sky-900/35 shadow-[inset_0_-3px_0_0_#0284C7] dark:shadow-[inset_0_-3px_0_0_#38BDF8]'
                                    : prog.checked
                                    ? 'bg-sky-50/85 hover:bg-sky-100/80 dark:bg-[#13223D] dark:hover:bg-[#192C4F]'
                                    : 'hover:bg-slate-100/85 dark:hover:bg-[#15223C]'
                                }`}
                              >
                                <td className="py-2.5 pl-2.5 pr-2 align-middle">
                                  <div className="inline-flex items-center gap-0.5">
                                    <span
                                      title={t.dragHandleLabel}
                                      aria-label={`${t.dragHandleLabel}: ${displayName}`}
                                      className="inline-flex items-center justify-center w-6 h-8 rounded text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing transition-colors"
                                    >
                                      <GripVertical
                                        className="w-4 h-4"
                                        aria-hidden="true"
                                      />
                                    </span>
                                    <label className="inline-flex items-center justify-center w-8 h-8 cursor-pointer rounded-lg hover:bg-sky-200/50 dark:hover:bg-slate-700/60 transition-colors">
                                      <input
                                        type="checkbox"
                                        checked={prog.checked}
                                        onChange={() =>
                                          setConfig((prev) => ({
                                            ...prev,
                                            programs: toggleProgramSelection(
                                              prev.programs,
                                              prog.id
                                            ),
                                          }))
                                        }
                                        aria-label={`${t.colCheck} ${displayName}`}
                                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 align-middle cursor-grab active:cursor-grabbing">
                                  <div className="flex items-center gap-2.5">
                                    <span
                                      aria-hidden="true"
                                      className="emboss-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-base shrink-0 select-none transition-transform group-hover/row:scale-105 group-hover/row:border-sky-400"
                                    >
                                      {prog.iconDataUrl && prog.useFileIcon !== false ? (
                                        <img
                                          src={prog.iconDataUrl}
                                          alt=""
                                          className="w-5 h-5 object-contain"
                                        />
                                      ) : (
                                        prog.emoji || '⚙️'
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900 dark:text-slate-50 group-hover/row:text-blue-700 dark:group-hover/row:text-sky-300 transition-colors">
                                          {displayName}
                                        </span>
                                        {isDone && (
                                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                            {t.completedBadge}
                                          </span>
                                        )}
                                      </div>
                                      {displayDesc && (
                                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-1">
                                          {displayDesc}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 align-middle hidden sm:table-cell text-xs font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                                  {cat
                                    ? getCategoryDisplayName(cat, lang)
                                    : '-'}
                                </td>

                                <td className="py-2.5 px-3 align-middle">
                                  <button
                                    type="button"
                                    onClick={() => startQueueRunner([prog], true)}
                                    title={fullPath}
                                    className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded px-1.5 py-0.5 -mx-1.5 hover:bg-emerald-500/10 transition-colors"
                                  >
                                    <span className="block font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 group-hover:underline">
                                      {normalizeExeRelativePath(prog.exeName)}
                                    </span>
                                    <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                                      {cat?.folderName}\{normalizeExeRelativePath(prog.exeName)}
                                    </span>
                                  </button>
                                </td>

                                <td className="py-2.5 pl-3 pr-4 align-middle text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startQueueRunner([prog], true)
                                      }
                                      aria-label={`${t.runNowBtn} ${displayName}`}
                                      className="emboss-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-800 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap"
                                    >
                                      <Play
                                        className="w-3 h-3"
                                        aria-hidden="true"
                                      />
                                      {t.runNowBtn}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setProgramModalState({
                                          open: true,
                                          editing: prog,
                                          defaultCategoryId: prog.categoryId,
                                        })
                                      }
                                      aria-label={`${t.editBtn} ${displayName}`}
                                      className="emboss-btn p-2 rounded-md text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                                    >
                                      <Pencil
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteProgram(prog.id)
                                      }
                                      aria-label={`${t.deleteBtn} ${displayName}`}
                                      className="emboss-btn p-2 rounded-md text-slate-600 hover:text-red-600 dark:text-slate-300 dark:hover:text-red-400"
                                    >
                                      <Trash2
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Table Footer Summary Bar */}
                    <div className="zone-table-head px-4 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                        <span>
                          {visiblePrograms.length}{t.programsCountUnit} ·{' '}
                          {t.selectedCountLabel}: {selectedPrograms.length}
                          {t.programsCountUnit}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                          ·
                        </span>
                        <span
                          role={dndNotice ? 'status' : undefined}
                          className={
                            dndNotice
                              ? 'text-blue-700 dark:text-sky-300 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {dndNotice || t.dragDropHint}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            startQueueRunner(selectedPrograms, false, true)
                          }
                          disabled={selectedPrograms.length === 0}
                          className="emboss-btn-emerald inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                        >
                          <Terminal className="w-4 h-4" aria-hidden="true" />
                          {t.testRunPreviewBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            startQueueRunner(selectedPrograms, false, false)
                          }
                          disabled={selectedPrograms.length === 0}
                          className="emboss-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                        >
                          <Play className="w-4 h-4" aria-hidden="true" />
                          {t.installSelectedBtn} ({selectedPrograms.length})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'structure' && (
          <StructureView
            lang={lang}
            config={config}
            onAddCategory={() =>
              setCategoryModalState({ open: true, editing: null })
            }
            onEditCategory={(cat) =>
              setCategoryModalState({ open: true, editing: cat })
            }
            onDeleteCategory={handleDeleteCategory}
            onAddProgram={(catId) =>
              setProgramModalState({
                open: true,
                editing: null,
                defaultCategoryId: catId ?? 'all',
              })
            }
            onEditProgram={(prog) =>
              setProgramModalState({
                open: true,
                editing: prog,
                defaultCategoryId: prog.categoryId,
              })
            }
            onDeleteProgram={handleDeleteProgram}
            onResetDefaults={handleResetDefaults}
            onExportJson={handleExportJson}
            onImportJson={handleTriggerImportJson}
          />
        )}

        {activeTab === 'build' && (
          <BuildExeView lang={lang} theme={theme} config={config} />
        )}

        {activeTab === 'help' && (
          <HelpGuideView
            lang={lang}
            onGoToLauncher={() => setActiveTab('launcher')}
            onGoToBuild={() => setActiveTab('build')}
          />
        )}
      </main>

      {/* Modals */}
      {categoryModalState.open && (
        <CategoryModal
          lang={lang}
          initialCategory={categoryModalState.editing}
          nextOrder={categories.length + 1}
          onSave={handleSaveCategory}
          onClose={() => setCategoryModalState({ open: false, editing: null })}
        />
      )}

      {programModalState.open && (
        <ProgramModal
          lang={lang}
          rootFolder={config.rootFolder}
          useSilentArgs={useSilentArgs}
          categories={categories}
          defaultCategoryId={programModalState.defaultCategoryId}
          initialProgram={programModalState.editing}
          onSave={handleSaveProgram}
          onClose={() =>
            setProgramModalState({
              open: false,
              editing: null,
              defaultCategoryId: 'all',
            })
          }
        />
      )}

      {installModal.open && (
        <InstallRunnerModal
          lang={lang}
          isSingleLaunch={installModal.single}
          isDryRun={installModal.dryRun}
          useSilentArgs={useSilentArgs}
          rootFolder={config.rootFolder}
          queue={installModal.queue}
          isRunning={installModal.isRunning}
          runStartedAt={installModal.runStartedAt}
          installDelaySeconds={installDelaySeconds}
          delayRemainingSec={installModal.delayRemainingSec}
          onChangeInstallDelay={handleChangeInstallDelay}
          onRerunQueue={() => {
            const {
              programs: lastProgs,
              single: wasSingle,
              dryRun: wasDryRun,
            } = lastQueueProgramsRef.current;
            startQueueRunner(lastProgs, wasSingle, wasDryRun);
          }}
          onGoToBuild={() => {
            if (runnerTimerRef.current) {
              window.clearTimeout(runnerTimerRef.current);
            }
            setInstallModal((prev) => ({
              ...prev,
              open: false,
              dryRun: false,
              isRunning: false,
              delayRemainingSec: null,
            }));
            setActiveTab('build');
          }}
          onClose={() => {
            if (runnerTimerRef.current) {
              window.clearTimeout(runnerTimerRef.current);
            }
            setInstallModal((prev) => ({
              ...prev,
              open: false,
              dryRun: false,
              isRunning: false,
              delayRemainingSec: null,
            }));
          }}
        />
      )}
    </div>
  );
}
