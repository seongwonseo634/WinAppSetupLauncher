import { DEFAULT_LAUNCHER_CONFIG } from '../data/defaultCatalog';
import type {
  CategoryFolder,
  InstallQueueItem,
  Language,
  LauncherConfig,
  ProgramItem,
  ScannedFileEntry,
} from '../types/launcher';

export function sortCategories(categories: CategoryFolder[]): CategoryFolder[] {
  return [...categories].sort((a, b) => a.order - b.order);
}

export function hydrateCatalogEmojis(config: LauncherConfig): LauncherConfig {
  const defaultCatEmoji = new Map(
    DEFAULT_LAUNCHER_CONFIG.categories.map((c) => [c.id, c.emoji])
  );
  const defaultProgEmoji = new Map(
    DEFAULT_LAUNCHER_CONFIG.programs.map((p) => [p.id, p.emoji])
  );

  return {
    ...config,
    categories: config.categories.map((cat) => ({
      ...cat,
      emoji: cat.emoji || defaultCatEmoji.get(cat.id) || '📁',
    })),
    programs: config.programs.map((prog) => ({
      ...prog,
      emoji: prog.emoji || defaultProgEmoji.get(prog.id) || '⚙️',
    })),
  };
}

export function filterPrograms(
  programs: ProgramItem[],
  activeCategoryId: string | 'all',
  searchQuery: string
): ProgramItem[] {
  const q = searchQuery.trim().toLowerCase();
  return programs.filter((prog) => {
    const matchesCat = activeCategoryId === 'all' || prog.categoryId === activeCategoryId;
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      prog.nameKo.toLowerCase().includes(q) ||
      prog.nameEn.toLowerCase().includes(q) ||
      prog.exeName.toLowerCase().includes(q) ||
      prog.descriptionKo.toLowerCase().includes(q) ||
      prog.descriptionEn.toLowerCase().includes(q)
    );
  });
}

export function toggleProgramSelection(
  programs: ProgramItem[],
  programId: string
): ProgramItem[] {
  return programs.map((p) =>
    p.id === programId ? { ...p, checked: !p.checked } : p
  );
}

export function setProgramsSelectionByIds(
  programs: ProgramItem[],
  targetIds: string[],
  checked: boolean
): ProgramItem[] {
  const idSet = new Set(targetIds);
  return programs.map((p) => (idSet.has(p.id) ? { ...p, checked } : p));
}

export function getSelectedPrograms(programs: ProgramItem[]): ProgramItem[] {
  return programs.filter((p) => p.checked);
}

export const EXECUTABLE_EXT_REGEX = /\.(exe|msi|bat|cmd)$/i;

const GENERIC_LAUNCHER_NAMES = new Set([
  'setup',
  'set-up',
  'install',
  'installer',
  'autorun',
  'autoplay',
  'launcher',
  'start',
  'run',
  'portable',
]);

const AVOID_EXE_TOKENS = [
  'unins',
  'uninstall',
  'uninst',
  'cleanup',
  'crashreport',
  'crashpad',
  'updater',
  'vcredist',
  'dotnet',
  'dxsetup',
  'webview',
  'redist',
];

const AVOID_SUBDIR_SEGMENTS = [
  '\\packages\\',
  '\\resources\\',
  '\\redist\\',
  '\\support\\',
  '\\3rdparty\\',
  '\\common\\',
  '\\runtime\\',
  '\\prereq\\',
];

const NOISE_HINT_TOKENS = new Set([
  'setup',
  'install',
  'installer',
  'portable',
  'launcher',
  'autorun',
  'autoplay',
  'exe',
  'msi',
  'bat',
  'cmd',
  'x64',
  'x86',
  'win64',
  'win32',
  '64',
  '32',
  'the',
  'and',
  'for',
  'app',
  'apps',
  'tool',
  'tools',
  'pc',
  '2d',
  '3d',
  'ver',
  'rev',
  'pro',
  'plus',
  'free',
  'home',
  'suite',
  'pack',
  'ltsc',
  'enterprise',
  'standard',
  'viewer',
  'reader',
  'editor',
  'player',
  'designer',
  'browser',
  'driver',
  'drivers',
  'capture',
  'image',
  'video',
  'audio',
  'sound',
  'workstation',
  'blocker',
  'https',
  'google',
  'microsoft',
  'adobe',
  'oracle',
  'autodesk',
  'naver',
  'faststone',
  '뷰어',
  '편집기',
  '설치',
  '파일',
]);

export function normalizeExeRelativePath(exeName: string): string {
  return exeName
    .trim()
    .replace(/\//g, '\\')
    .replace(/^\\+|\\+$/g, '');
}

export function normalizeSearchToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s_\-()\[\].]+/g, '');
}

export function extractProgramHints(parts: string[]): string[] {
  const seen = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    const strippedExt = part.replace(EXECUTABLE_EXT_REGEX, '');
    const whole = normalizeSearchToken(strippedExt);
    if (whole.length >= 2 && !NOISE_HINT_TOKENS.has(whole)) {
      seen.add(whole);
    }
    const pieces = strippedExt.split(/[\s_\-()\[\].\\/,]+/);
    for (const piece of pieces) {
      const tok = normalizeSearchToken(piece);
      if (tok.length >= 2 && !NOISE_HINT_TOKENS.has(tok)) {
        seen.add(tok);
      }
    }
  }
  return Array.from(seen);
}

export function scoreExecutableCandidate(
  relPath: string,
  hints: string[]
): number {
  const normRel = normalizeExeRelativePath(relPath);
  if (!normRel || !EXECUTABLE_EXT_REGEX.test(normRel)) return -10000;

  const lowerRel = '\\' + normRel.toLowerCase();
  const segments = normRel.split('\\');
  const depth = Math.max(0, segments.length - 1);
  const fileName = segments[segments.length - 1];
  const stem = fileName.replace(EXECUTABLE_EXT_REGEX, '');
  const lowerStem = stem.toLowerCase();
  const tokenStem = normalizeSearchToken(stem);
  const extMatch = fileName.match(EXECUTABLE_EXT_REGEX);
  const ext = extMatch ? extMatch[0].toLowerCase() : '';

  let score = 0;

  // Depth preference (files at root of the app folder strongly preferred)
  if (depth === 0) score += 200;
  else if (depth === 1) score += 80;
  else score -= depth * 35;

  // Avoid internal helper / redistributable / uninstaller executables unless explicitly requested
  const hintsAll = hints.join(' ');
  const isUnwanted = AVOID_EXE_TOKENS.some(
    (tok) => lowerStem.includes(tok) && !hintsAll.includes(tok)
  );
  if (isUnwanted) score -= 1000;

  if (AVOID_SUBDIR_SEGMENTS.some((seg) => lowerRel.includes(seg))) {
    score -= 350;
  }

  // Match against program/folder hints
  for (const hint of hints) {
    if (tokenStem === hint) {
      score += 500;
    } else if (
      hint.length >= 3 &&
      (tokenStem.includes(hint) || hint.includes(tokenStem))
    ) {
      score += 320;
    } else if (hint.length === 2 && tokenStem.startsWith(hint)) {
      score += 320;
    }
  }

  // Prefer primary installer / portable entry filenames
  if (GENERIC_LAUNCHER_NAMES.has(lowerStem)) {
    score += 240;
  } else if (
    /(setup|install|inst|portable|launcher|main)/i.test(lowerStem)
  ) {
    score += 140;
  }

  if (ext === '.exe') score += 70;
  else if (ext === '.msi') score += 50;
  else score += 25;

  return score;
}

export function pickBestExecutableFromList(
  candidates: string[],
  hints: string[]
): string | null {
  let bestPath: string | null = null;
  let bestScore = -Infinity;

  for (const cand of candidates) {
    const score = scoreExecutableCandidate(cand, hints);
    if (score > bestScore) {
      bestScore = score;
      bestPath = normalizeExeRelativePath(cand);
    } else if (score === bestScore && bestPath) {
      const cleanCand = normalizeExeRelativePath(cand);
      if (cleanCand.length < bestPath.length) {
        bestPath = cleanCand;
      }
    }
  }

  return bestPath;
}

export function deriveScannedProgramName(
  programFolderName: string | null,
  fileName: string
): string {
  const leaf = normalizeExeRelativePath(fileName).split('\\').pop() || fileName;
  const stem = leaf.replace(EXECUTABLE_EXT_REGEX, '').trim();
  if (programFolderName && programFolderName.trim()) {
    if (!stem || GENERIC_LAUNCHER_NAMES.has(stem.toLowerCase())) {
      return programFolderName.trim();
    }
    return programFolderName.trim();
  }
  return stem || leaf;
}

export function getExeFullPath(
  rootFolder: string,
  category: CategoryFolder | undefined,
  program: ProgramItem
): string {
  const cleanRoot = rootFolder.replace(/[\\/]+$/, '') || '.\\Installers';
  const folder = category ? category.folderName : 'Misc';
  const cleanExe = normalizeExeRelativePath(program.exeName);
  return `${cleanRoot}\\${folder}\\${cleanExe}`;
}

export function buildInstallQueue(
  rootFolder: string,
  categories: CategoryFolder[],
  programsToInstall: ProgramItem[],
  useSilentArgs: boolean
): InstallQueueItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return programsToInstall.map((prog) => {
    const exePath = getExeFullPath(rootFolder, catMap.get(prog.categoryId), prog);
    const args = useSilentArgs && prog.silentArgs.trim() ? ` ${prog.silentArgs.trim()}` : '';
    return {
      programId: prog.id,
      emoji: prog.emoji || '⚙️',
      iconDataUrl: prog.iconDataUrl,
      nameKo: prog.nameKo,
      nameEn: prog.nameEn,
      exePath,
      commandLine: `"${exePath}"${args}`,
      silentArgs: useSilentArgs ? prog.silentArgs.trim() : '',
      status: 'pending',
      progress: 0,
    };
  });
}

export interface SilentParamDiagnostic {
  level: 'ok' | 'info' | 'warn';
  engineGuess: string;
  resolvedCommand: string;
  workingDirectory: string;
  message: string;
}

export function getWorkingDirectoryFromPath(fullPath: string): string {
  const clean = normalizeExeRelativePath(fullPath);
  const lastSlash = clean.lastIndexOf('\\');
  return lastSlash > 0 ? clean.slice(0, lastSlash) : clean || '.\\Installers';
}

export function buildExecutionCommandPreview(
  exePath: string,
  silentArgs: string,
  useSilentArgs: boolean
): string {
  const cleanArgs = useSilentArgs ? silentArgs.trim() : '';
  if (exePath.toLowerCase().endsWith('.msi')) {
    return `msiexec.exe /i "${exePath}"${cleanArgs ? ` ${cleanArgs}` : ''}`;
  }
  return `"${exePath}"${cleanArgs ? ` ${cleanArgs}` : ''}`;
}

export function analyzeSilentParameters(
  exePath: string,
  silentArgs: string,
  useSilentArgs: boolean,
  lang: Language
): SilentParamDiagnostic {
  const trimmedArgs = silentArgs.trim();
  const lowerPath = exePath.toLowerCase();
  const workingDirectory = getWorkingDirectoryFromPath(exePath);
  const resolvedCommand = buildExecutionCommandPreview(exePath, trimmedArgs, useSilentArgs);

  let engineGuess = 'EXE Setup';
  if (lowerPath.endsWith('.msi')) {
    engineGuess = 'Windows Installer (.msi)';
  } else if (lowerPath.endsWith('.cmd') || lowerPath.endsWith('.bat')) {
    engineGuess = lang === 'ko' ? '배치 스크립트 (.cmd/.bat)' : 'Batch Script (.cmd/.bat)';
  } else if (/portable/i.test(lowerPath)) {
    engineGuess = lang === 'ko' ? '포터블 실행 파일' : 'Portable Executable';
  } else if (trimmedArgs === '/S') {
    engineGuess = 'Nullsoft (NSIS)';
  } else if (/\/(very)?silent/i.test(trimmedArgs) && /\/norestart/i.test(trimmedArgs)) {
    engineGuess = 'Inno Setup';
  } else if (/\/silent\s+\/install/i.test(trimmedArgs)) {
    engineGuess = 'Chromium Setup';
  } else if (/\/quiet/i.test(trimmedArgs)) {
    engineGuess = 'WiX / Burn Bootstrapper';
  }

  if (!useSilentArgs) {
    return {
      level: 'info',
      engineGuess,
      resolvedCommand,
      workingDirectory,
      message:
        lang === 'ko'
          ? '무인 설치 옵션 적용이 꺼져 있어 일반 대화형 설치 마법사로 실행됩니다.'
          : 'Silent flags toggle is OFF — installer will launch with interactive wizard UI.',
    };
  }

  if (lowerPath.endsWith('.msi')) {
    if (!trimmedArgs || !/\/q[nbfr]?/i.test(trimmedArgs)) {
      return {
        level: 'warn',
        engineGuess,
        resolvedCommand,
        workingDirectory,
        message:
          lang === 'ko'
            ? '.msi 패키지는 무인 설치를 위해 /qn /norestart 또는 /qb 스위치를 권장합니다.'
            : '.msi installers typically require /qn /norestart or /qb for unattended setup.',
      };
    }
  }

  if (lowerPath.endsWith('.cmd') || lowerPath.endsWith('.bat')) {
    if (trimmedArgs) {
      return {
        level: 'warn',
        engineGuess,
        resolvedCommand,
        workingDirectory,
        message:
          lang === 'ko'
            ? '배치 파일(.cmd/.bat)은 추가 스위치 없이 실행하도록 매개변수를 비우는 것을 권장합니다.'
            : 'Batch scripts (.cmd/.bat) normally run without extra silent flags.',
      };
    }
    return {
      level: 'ok',
      engineGuess,
      resolvedCommand,
      workingDirectory,
      message:
        lang === 'ko'
          ? '스크립트 단독 실행 설정이 정상입니다.'
          : 'Direct batch script invocation validated cleanly.',
    };
  }

  if (/portable/i.test(lowerPath) && trimmedArgs) {
    return {
      level: 'warn',
      engineGuess,
      resolvedCommand,
      workingDirectory,
      message:
        lang === 'ko'
          ? '포터블 앱은 설치 과정이 없으므로 무인 설치 옵션을 비워 두는 것을 권장합니다.'
          : 'Portable executables usually ignore setup flags; leave silent flags empty.',
    };
  }

  if (trimmedArgs === '/s' && !/\/v/i.test(trimmedArgs)) {
    return {
      level: 'warn',
      engineGuess: 'NSIS / InstallShield',
      resolvedCommand,
      workingDirectory,
      message:
        lang === 'ko'
          ? '소문자 /s 감지됨: NSIS 설치기(7-Zip, 팟플레이어, 카카오톡 등)라면 대문자 /S 를 사용해야 합니다. (InstallShield만 /s 사용)'
          : 'Lowercase /s detected: NSIS installers require uppercase /S (only InstallShield uses lowercase /s).',
    };
  }

  if (!trimmedArgs) {
    return {
      level: 'info',
      engineGuess,
      resolvedCommand,
      workingDirectory,
      message:
        lang === 'ko'
          ? '무인 설치 매개변수가 비어 있어 기본 GUI 설치 화면으로 실행됩니다.'
          : 'No silent flags specified — installer will run with default interactive UI.',
    };
  }

  return {
    level: 'ok',
    engineGuess,
    resolvedCommand,
    workingDirectory,
    message:
      lang === 'ko'
        ? `무인 설치 매개변수 구문 검증 완료 (${trimmedArgs})`
        : `Silent install parameters verified (${trimmedArgs})`,
  };
}

export function buildTestRunLogLines(
  rootFolder: string,
  categories: CategoryFolder[],
  programsToTest: ProgramItem[],
  useSilentArgs: boolean,
  delaySeconds: number,
  lang: Language
): string[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const clampedDelay = clampInstallDelaySeconds(delaySeconds);
  const lines: string[] = [];
  lines.push(
    lang === 'ko'
      ? `[DRY-RUN] WinAppSetup 테스트 실행 로그 미리보기 (실제 설치 미실행)`
      : `[DRY-RUN] WinAppSetup Test Run Log Preview (No installers launched)`
  );
  lines.push(
    `[CONFIG] Root="${rootFolder}" | SilentMode=${useSilentArgs ? 'ON' : 'OFF'} | Delay=${clampedDelay}s | Items=${programsToTest.length}`
  );
  lines.push('----------------------------------------------------------------');

  let okCount = 0;
  let warnCount = 0;
  let infoCount = 0;

  programsToTest.forEach((prog, idx) => {
    const exePath = getExeFullPath(rootFolder, catMap.get(prog.categoryId), prog);
    const diag = analyzeSilentParameters(exePath, prog.silentArgs, useSilentArgs, lang);
    const title = lang === 'ko' ? prog.nameKo : prog.nameEn || prog.nameKo;
    if (diag.level === 'ok') okCount++;
    else if (diag.level === 'warn') warnCount++;
    else infoCount++;

    lines.push(`[#${idx + 1}] ${title} (${prog.exeName})`);
    lines.push(`  [ENGINE] ${diag.engineGuess}`);
    lines.push(`  [WORKDIR] ${diag.workingDirectory}`);
    lines.push(`  [CMD] ${diag.resolvedCommand}`);
    const tag = diag.level === 'ok' ? 'PASS' : diag.level === 'warn' ? 'WARN' : 'INFO';
    lines.push(`  [${tag}] ${diag.message}`);

    if (shouldWaitBetweenInstalls(programsToTest.length, idx, clampedDelay)) {
      lines.push(
        lang === 'ko'
          ? `  [WAIT] 다음 항목 전 설치 지연 대기 예정: ${clampedDelay}초`
          : `  [WAIT] Scheduled inter-install cooldown: ${clampedDelay}s`
      );
    }
  });

  lines.push('----------------------------------------------------------------');
  lines.push(
    lang === 'ko'
      ? `[SUMMARY] 총 ${programsToTest.length}개 테스트 완료 — 정상 ${okCount}개 · 안내 ${infoCount}개 · 주의 ${warnCount}개`
      : `[SUMMARY] Tested ${programsToTest.length} item(s) — PASS ${okCount} · INFO ${infoCount} · WARN ${warnCount}`
  );
  return lines;
}

export const DEFAULT_INSTALL_DELAY_SECONDS = 3;
export const MIN_INSTALL_DELAY_SECONDS = 0;
export const MAX_INSTALL_DELAY_SECONDS = 60;

export function clampInstallDelaySeconds(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(
    MAX_INSTALL_DELAY_SECONDS,
    Math.max(MIN_INSTALL_DELAY_SECONDS, Math.round(value))
  );
}

export function shouldWaitBetweenInstalls(
  queueLength: number,
  currentIndex: number,
  delaySeconds: number
): boolean {
  return (
    queueLength > 1 &&
    currentIndex >= 0 &&
    currentIndex < queueLength - 1 &&
    clampInstallDelaySeconds(delaySeconds) > 0
  );
}

export function buildOpenSystemPropertiesBatch(): string {
  return (
    [
      '@echo off',
      'chcp 65001 >nul',
      'echo Opening Windows System Properties (System Protection)...',
      'start "" "%SystemRoot%\\System32\\SystemPropertiesProtection.exe"',
      'if errorlevel 1 start "" control.exe sysdm.cpl,,4',
    ].join('\r\n') + '\r\n'
  );
}

export interface AddCategoryInput {
  order?: number;
  emoji?: string;
  folderName: string;
  nameKo: string;
  nameEn: string;
  descriptionKo?: string;
  descriptionEn?: string;
}

export function addCategory(
  categories: CategoryFolder[],
  input: AddCategoryInput
): CategoryFolder[] {
  const maxOrder = categories.reduce((max, c) => Math.max(max, c.order), 0);
  const order = input.order && input.order > 0 ? input.order : maxOrder + 1;
  const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const folderName = input.folderName.trim() || `${order}. ${input.nameKo.trim()}`;
  const newCat: CategoryFolder = {
    id,
    order,
    emoji: (input.emoji ?? '').trim() || '📁',
    folderName,
    nameKo: input.nameKo.trim(),
    nameEn: input.nameEn.trim() || input.nameKo.trim(),
    descriptionKo: (input.descriptionKo ?? '').trim(),
    descriptionEn: (input.descriptionEn ?? '').trim(),
  };
  return sortCategories([...categories, newCat]);
}

export function updateCategory(
  categories: CategoryFolder[],
  categoryId: string,
  patch: Partial<Omit<CategoryFolder, 'id'>>
): CategoryFolder[] {
  return sortCategories(
    categories.map((c) => (c.id === categoryId ? { ...c, ...patch } : c))
  );
}

export function deleteCategoryAndPrograms(
  categories: CategoryFolder[],
  programs: ProgramItem[],
  categoryId: string
): { categories: CategoryFolder[]; programs: ProgramItem[] } {
  return {
    categories: categories.filter((c) => c.id !== categoryId),
    programs: programs.filter((p) => p.categoryId !== categoryId),
  };
}

export const SUGGESTED_CATEGORY_EMOJIS = [
  '🌐', '🧩', '📄', '🎨', '🖥️', '🧰', '💻', '🛡️',
  '🎮', '📁', '⚙️', '🪟', '🚀', '🎬', '🔊', '💬',
  '🔒', '☁️', '🛠️', '📦', '🧪', '📚', '🔌', '💿',
];

export const SUGGESTED_PROGRAM_EMOJIS = [
  '⚙️', '💻', '🌐', '📝', '🎨', '🗜️', '🎬', '🔊', '🛡️', '📦',
  '🔑', '🪟', '🧹', '🗑️', '🔧', '🛠️', '🧰', '⚡', '🚀', '📸',
  '🖼️', '💬', '📊', '📑', '🦄', '⌨️', '🔌', '🔒', '☁️', '💿',
];

export function suggestEmojiForProgram(name: string, exePath: string): string {
  const combined = `${name} ${exePath}`.toLowerCase();
  if (/unins|uninst|revo|geek|iobit|cleaner|clean/i.test(combined)) return '🧹';
  if (/startallback|explorerpatcher|openshell|winaero|win11|win10|window|tweak/i.test(combined)) return '🪟';
  if (/mas_aio|mas|activation|kms|keygen|serial|crack|patch/i.test(combined)) return '🔑';
  if (/\.(cmd|bat|ps1)$/i.test(combined) || /terminal|powershell|cmd|console|git|wsl/i.test(combined)) return '⌨️';
  if (/7z|zip|rar|bandizip|winrar|alzip|peazip/i.test(combined)) return '🗜️';
  if (/kakao|telegram|discord|slack|line|teams|zoom/i.test(combined)) return '💬';
  if (/potplayer|vlc|kmplayer|gom|mpc|obs|video|media/i.test(combined)) return '🎬';
  if (/fxsound|sound|audio|equalizer|voicemeeter|realtek|spotify/i.test(combined)) return '🔊';
  if (/fscapture|capture|greenshot|sharex|snip|bandicam/i.test(combined)) return '📸';
  if (/fsviewer|viewer|xnview|honeyview|irfan|image|photo/i.test(combined)) return '🖼️';
  if (/photoshop|illustrator|gimp|krita|corel|paint|figma|autocad/i.test(combined)) return '🎨';
  if (/unicorn|adguard|vpn|kaspersky|bitdefender|malware|defender|firewall|security/i.test(combined)) return '🛡️';
  if (/acrobat|pdf|foxit|sumatra|ezpdf|alpdf/i.test(combined)) return '📑';
  if (/hancom|한컴|한글|hwp|word|memo|notepad|note/i.test(combined)) return '📝';
  if (/office|excel|powerpoint|libreoffice/i.test(combined)) return '📊';
  if (/chrome|edge|firefox|whale|brave|opera|vivaldi|browser/i.test(combined)) return '🌐';
  if (/driver|easydrv|drvinstall|nvidia|amd|geforce|intel|3dp/i.test(combined)) return '🧩';
  if (/vmware|virtualbox|vbox|hyper|qemu|sandbox|docker/i.test(combined)) return '🖥️';
  if (/vscode|code|studio|python|node|java|sdk|dev|rust/i.test(combined)) return '💻';
  if (/onedrive|gdrive|dropbox|mega|cloud|rclone/i.test(combined)) return '☁️';
  if (/bitlocker|veracrypt|1password|bitwarden|keepass|lock/i.test(combined)) return '🔒';
  if (/cpuz|gpuz|hwinfo|crystaldisk|benchmark|sysinternals|tool/i.test(combined)) return '🛠️';
  return '📦';
}

export interface AddProgramInput {
  categoryId: string;
  emoji?: string;
  nameKo: string;
  nameEn: string;
  exeName: string;
  silentArgs?: string;
  descriptionKo?: string;
  descriptionEn?: string;
  checked?: boolean;
  useFileIcon?: boolean;
  iconDataUrl?: string;
  isAutoScanned?: boolean;
}

export function addProgram(
  programs: ProgramItem[],
  input: AddProgramInput
): ProgramItem[] {
  const id = `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newProg: ProgramItem = {
    id,
    categoryId: input.categoryId,
    emoji: (input.emoji ?? '').trim() || '⚙️',
    nameKo: input.nameKo.trim(),
    nameEn: input.nameEn.trim() || input.nameKo.trim(),
    exeName: input.exeName.trim(),
    silentArgs: (input.silentArgs ?? '').trim(),
    descriptionKo: (input.descriptionKo ?? '').trim(),
    descriptionEn: (input.descriptionEn ?? '').trim(),
    checked: input.checked ?? true,
    useFileIcon: input.useFileIcon,
    iconDataUrl: input.iconDataUrl,
    isAutoScanned: input.isAutoScanned,
  };
  return [...programs, newProg];
}

export function updateProgram(
  programs: ProgramItem[],
  programId: string,
  patch: Partial<Omit<ProgramItem, 'id'>>
): ProgramItem[] {
  return programs.map((p) => (p.id === programId ? { ...p, ...patch } : p));
}

export function deleteProgram(
  programs: ProgramItem[],
  programId: string
): ProgramItem[] {
  return programs.filter((p) => p.id !== programId);
}

export function reorderProgramRelative(
  programs: ProgramItem[],
  draggedId: string,
  targetId: string,
  position: 'before' | 'after' = 'before'
): ProgramItem[] {
  if (!draggedId || !targetId || draggedId === targetId) return programs;
  const draggedIdx = programs.findIndex((p) => p.id === draggedId);
  const targetOrigIdx = programs.findIndex((p) => p.id === targetId);
  if (draggedIdx < 0 || targetOrigIdx < 0) return programs;

  const draggedItem = programs[draggedIdx];
  const targetItem = programs[targetOrigIdx];
  const updatedItem: ProgramItem =
    draggedItem.categoryId === targetItem.categoryId
      ? draggedItem
      : { ...draggedItem, categoryId: targetItem.categoryId };

  const withoutDragged = programs.filter((p) => p.id !== draggedId);
  const newTargetIdx = withoutDragged.findIndex((p) => p.id === targetId);
  if (newTargetIdx < 0) return programs;

  const insertIdx = position === 'after' ? newTargetIdx + 1 : newTargetIdx;
  return [
    ...withoutDragged.slice(0, insertIdx),
    updatedItem,
    ...withoutDragged.slice(insertIdx),
  ];
}

export function moveProgramToCategory(
  programs: ProgramItem[],
  draggedId: string,
  targetCategoryId: string
): ProgramItem[] {
  if (!draggedId || !targetCategoryId) return programs;
  const draggedIdx = programs.findIndex((p) => p.id === draggedId);
  if (draggedIdx < 0) return programs;

  const draggedItem = programs[draggedIdx];
  if (draggedItem.categoryId === targetCategoryId) return programs;

  const updatedItem: ProgramItem = {
    ...draggedItem,
    categoryId: targetCategoryId,
  };
  const withoutDragged = programs.filter((p) => p.id !== draggedId);

  let lastCatIdx = -1;
  for (let i = 0; i < withoutDragged.length; i++) {
    if (withoutDragged[i].categoryId === targetCategoryId) {
      lastCatIdx = i;
    }
  }

  if (lastCatIdx >= 0) {
    return [
      ...withoutDragged.slice(0, lastCatIdx + 1),
      updatedItem,
      ...withoutDragged.slice(lastCatIdx + 1),
    ];
  }
  return [...withoutDragged, updatedItem];
}

function isAutoScannedProgram(prog: ProgramItem): boolean {
  return Boolean(prog.isAutoScanned || prog.emoji === '💿' || prog.emoji === '📂');
}

function buildScanMatchHints(prog: ProgramItem): string[] {
  const rawHints = extractProgramHints([
    prog.nameKo,
    prog.nameEn,
    normalizeExeRelativePath(prog.exeName),
  ]);
  const combined = normalizeSearchToken(
    `${prog.nameKo} ${prog.nameEn} ${prog.exeName}`
  );
  const hasHancom = combined.includes('hancom') || combined.includes('한컴');
  const filtered = hasHancom
    ? rawHints.filter((h) => h !== 'office')
    : rawHints;
  if (
    combined.includes('pdf') &&
    (combined.includes('뷰어') ||
      combined.includes('편집기') ||
      combined.includes('reader') ||
      combined.includes('editor') ||
      combined.includes('pdfsetup'))
  ) {
    for (const alias of [
      'acrobat',
      'acrobatpro',
      'foxit',
      'sumatrapdf',
      'alpdf',
      'pdfxchange',
      'ezpdf',
    ]) {
      if (!filtered.includes(alias)) filtered.push(alias);
    }
  }
  return filtered;
}

export function mergeScannedEntries(
  categories: CategoryFolder[],
  programs: ProgramItem[],
  entries: ScannedFileEntry[]
): { categories: CategoryFolder[]; programs: ProgramItem[]; addedCount: number } {
  let nextCategories = [...categories];
  let nextPrograms = [...programs];
  let addedCount = 0;

  const scannedKeySet = new Set(
    entries.map(
      (e) =>
        `${e.folderName.trim().toLowerCase()}|${normalizeExeRelativePath(e.fileName).toLowerCase()}`
    )
  );

  // Deduplicate existing auto-scanned rows that share the exact same exeName with a primary entry
  const dedupedPrograms: ProgramItem[] = [];
  for (const prog of nextPrograms) {
    const normExe = normalizeExeRelativePath(prog.exeName).toLowerCase();
    const sameExePeer = nextPrograms.find(
      (other) =>
        other.id !== prog.id &&
        other.categoryId === prog.categoryId &&
        normalizeExeRelativePath(other.exeName).toLowerCase() === normExe
    );
    if (
      sameExePeer &&
      isAutoScannedProgram(prog) &&
      !isAutoScannedProgram(sameExePeer)
    ) {
      continue;
    }
    const alreadyAddedSame = dedupedPrograms.some(
      (kept) =>
        kept.categoryId === prog.categoryId &&
        normalizeExeRelativePath(kept.exeName).toLowerCase() === normExe
    );
    if (alreadyAddedSame && isAutoScannedProgram(prog)) {
      continue;
    }
    dedupedPrograms.push(prog);
  }
  nextPrograms = dedupedPrograms;

  for (const entry of entries) {
    const cleanFolder = entry.folderName.trim();
    const cleanFile = normalizeExeRelativePath(entry.fileName);
    if (!cleanFolder || !cleanFile) continue;

    let category = nextCategories.find(
      (c) =>
        c.folderName.toLowerCase() === cleanFolder.toLowerCase() ||
        c.nameKo.toLowerCase() === cleanFolder.toLowerCase() ||
        c.nameEn.toLowerCase() === cleanFolder.toLowerCase()
    );

    if (!category) {
      const orderMatch = cleanFolder.match(/^(\d+)\s*[._-]\s*(.+)$/);
      const order = orderMatch
        ? Number(orderMatch[1])
        : nextCategories.reduce((m, c) => Math.max(m, c.order), 0) + 1;
      const label = orderMatch ? orderMatch[2].trim() : cleanFolder;
      nextCategories = addCategory(nextCategories, {
        order,
        emoji: '📁',
        folderName: cleanFolder,
        nameKo: label,
        nameEn: label,
        descriptionKo: `${cleanFolder} 폴더에서 스캔됨`,
        descriptionEn: `Scanned from ${cleanFolder}`,
      });
      category = nextCategories.find((c) => c.folderName === cleanFolder)!;
    }

    const existsExact = nextPrograms.some(
      (p) =>
        p.categoryId === category!.id &&
        normalizeExeRelativePath(p.exeName).toLowerCase() ===
          cleanFile.toLowerCase()
    );

    if (!existsExact) {
      const fileSegments = cleanFile.split('\\');
      const progFolderName =
        fileSegments.length > 1 ? fileSegments[0].trim() : '';
      const folderTok = normalizeSearchToken(progFolderName);

      const existingByFolderIdx =
        folderTok.length >= 2
          ? nextPrograms.findIndex((p) => {
              if (p.categoryId !== category!.id) return false;
              const curKey = `${cleanFolder.toLowerCase()}|${normalizeExeRelativePath(p.exeName).toLowerCase()}`;
              if (scannedKeySet.has(curKey)) return false;
              const hints = buildScanMatchHints(p);
              if (
                hints.some(
                  (h) =>
                    folderTok === h ||
                    (h.length >= 3 &&
                      folderTok.length >= 3 &&
                      folderTok.includes(h)) ||
                    (h.length === 2 && folderTok.startsWith(h))
                )
              ) {
                return true;
              }
              const koTok = normalizeSearchToken(p.nameKo);
              const enTok = normalizeSearchToken(p.nameEn);
              return (
                koTok === folderTok ||
                enTok === folderTok ||
                (koTok.length >= 3 && folderTok.includes(koTok)) ||
                (enTok.length >= 3 && folderTok.includes(enTok))
              );
            })
          : -1;

      const leafName = fileSegments[fileSegments.length - 1];
      const leafStemTok = normalizeSearchToken(
        leafName.replace(EXECUTABLE_EXT_REGEX, '')
      );
      const existingByDirectIdx =
        existingByFolderIdx < 0 && fileSegments.length === 1 && leafStemTok.length >= 2
          ? nextPrograms.findIndex((p) => {
              if (p.categoryId !== category!.id) return false;
              const curKey = `${cleanFolder.toLowerCase()}|${normalizeExeRelativePath(p.exeName).toLowerCase()}`;
              if (scannedKeySet.has(curKey)) return false;
              const hints = buildScanMatchHints(p);
              return hints.some(
                (h) =>
                  leafStemTok === h ||
                  (h.length >= 3 &&
                    leafStemTok.length >= 3 &&
                    leafStemTok.includes(h)) ||
                  (h.length === 2 && leafStemTok.startsWith(h))
              );
            })
          : -1;

      const linkIdx =
        existingByFolderIdx >= 0 ? existingByFolderIdx : existingByDirectIdx;

      if (linkIdx >= 0) {
        const existingProg = nextPrograms[linkIdx];
        nextPrograms[linkIdx] = {
          ...existingProg,
          exeName: cleanFile,
          useFileIcon: entry.iconDataUrl ? true : existingProg.useFileIcon,
          iconDataUrl: entry.iconDataUrl ?? existingProg.iconDataUrl,
        };
      } else {
        const baseName =
          entry.displayName?.trim() ||
          deriveScannedProgramName(progFolderName || null, leafName);
        nextPrograms = addProgram(nextPrograms, {
          categoryId: category.id,
          emoji: suggestEmojiForProgram(baseName, cleanFile),
          nameKo: baseName,
          nameEn: baseName,
          exeName: cleanFile,
          silentArgs: '',
          descriptionKo: `${cleanFolder}\\${cleanFile}`,
          descriptionEn: `${cleanFolder}\\${cleanFile}`,
          checked: false,
          useFileIcon: true,
          iconDataUrl: entry.iconDataUrl,
          isAutoScanned: true,
        });
        addedCount++;
      }
    } else if (entry.iconDataUrl) {
      const exactIdx = nextPrograms.findIndex(
        (p) =>
          p.categoryId === category!.id &&
          normalizeExeRelativePath(p.exeName).toLowerCase() ===
            cleanFile.toLowerCase()
      );
      if (exactIdx >= 0 && nextPrograms[exactIdx].useFileIcon !== false) {
        nextPrograms[exactIdx] = {
          ...nextPrograms[exactIdx],
          useFileIcon: true,
          iconDataUrl: entry.iconDataUrl,
        };
      }
    }
  }

  return {
    categories: sortCategories(nextCategories),
    programs: nextPrograms,
    addedCount,
  };
}

export function getCategoryDisplayName(
  category: CategoryFolder,
  lang: Language
): string {
  const icon = category.emoji || '📁';
  return `${icon} ${lang === 'ko' ? category.nameKo : category.nameEn}`;
}
