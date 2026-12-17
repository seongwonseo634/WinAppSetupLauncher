import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAUNCHER_CONFIG } from '../data/defaultCatalog';
import {
  addCategory,
  addOrUpdateProgramFromPcCandidate,
  addProgram,
  analyzeSilentParameters,
  buildInstallQueue,
  buildOpenSystemPropertiesBatch,
  buildTestRunLogLines,
  clampInstallDelaySeconds,
  deleteCategoryAndPrograms,
  deriveScannedProgramName,
  estimateBatchRemainingSeconds,
  extractProgramHints,
  filterPcLocalCandidates,
  filterPrograms,
  formatDurationLabel,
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
  resolveCategoryEnglishName,
  scoreExecutableCandidate,
  serializeLauncherBackupJson,
  setProgramsSelectionByIds,
  shouldWaitBetweenInstalls,
  SUGGESTED_CATEGORY_EMOJIS,
  SUGGESTED_PROGRAM_EMOJIS,
  suggestCategoryEnglishName,
  suggestEmojiForProgram,
  toggleProgramSelection,
  updateCategory,
} from './launcherLogic';
import { extractExeIconDataUrl } from './peIconExtractor';
import { EMOJI_PNG_BASE64 } from '../data/emojiSprites';
import { SILENT_SWITCH_PRESETS } from '../data/silentSwitches';
import { UI_COPY } from '../data/i18n';
import {
  generateBuildExeBatch,
  generateLauncherConfigJson,
  generatePowerShellLauncher,
  generateWinFormsCSharpCode,
} from './windowsExeGenerator';
import { buildZipArchive, crc32 } from './zipBuilder';

test('default catalog includes all 6 categories and 23 requested programs with emojis', () => {
  assert.equal(DEFAULT_LAUNCHER_CONFIG.categories.length, 6);
  assert.equal(DEFAULT_LAUNCHER_CONFIG.programs.length, 23);
  for (const cat of DEFAULT_LAUNCHER_CONFIG.categories) {
    assert.ok(cat.emoji && cat.emoji.trim().length > 0);
  }
  for (const prog of DEFAULT_LAUNCHER_CONFIG.programs) {
    assert.ok(prog.emoji && prog.emoji.trim().length > 0);
  }
});

test('getCategoryDisplayName uses emoji instead of leading subfolder numbers while folderName preserves disk path', () => {
  const browser = DEFAULT_LAUNCHER_CONFIG.categories.find((c) => c.id === 'cat-browser')!;
  assert.equal(browser.folderName, '1. 브라우저');
  assert.equal(getCategoryDisplayName(browser, 'ko'), '🌐 브라우저');
  assert.equal(getCategoryDisplayName(browser, 'en'), '🌐 Browser');
});

test('hydrateCatalogEmojis backfills emojis onto legacy localStorage configs', () => {
  const legacy = {
    rootFolder: DEFAULT_LAUNCHER_CONFIG.rootFolder,
    categories: DEFAULT_LAUNCHER_CONFIG.categories.map(({ emoji: _omit, ...rest }) => rest),
    programs: DEFAULT_LAUNCHER_CONFIG.programs.map(({ emoji: _omit, ...rest }) => rest),
  };
  const hydrated = hydrateCatalogEmojis(legacy as typeof DEFAULT_LAUNCHER_CONFIG);
  assert.equal(hydrated.categories[0].emoji, '🌐');
  assert.equal(hydrated.programs[0].emoji, '🌐');
});

test('filterPrograms filters by category and search query', () => {
  const browserOnly = filterPrograms(DEFAULT_LAUNCHER_CONFIG.programs, 'cat-browser', '');
  assert.equal(browserOnly.length, 4);

  const whaleSearch = filterPrograms(DEFAULT_LAUNCHER_CONFIG.programs, 'all', 'whale');
  assert.equal(whaleSearch.length, 1);
  assert.equal(whaleSearch[0].exeName, 'WhaleSetup.exe');

  const koreanSearch = filterPrograms(DEFAULT_LAUNCHER_CONFIG.programs, 'all', '카카오톡');
  assert.equal(koreanSearch.length, 1);
  assert.equal(koreanSearch[0].exeName, 'KakaoTalk_Setup.exe');
});

test('selection toggling and batch selection work cleanly', () => {
  const initialSelected = getSelectedPrograms(DEFAULT_LAUNCHER_CONFIG.programs);
  assert.ok(initialSelected.length > 0);

  const toggled = toggleProgramSelection(DEFAULT_LAUNCHER_CONFIG.programs, 'prog-chrome');
  const chromeAfter = toggled.find((p) => p.id === 'prog-chrome');
  assert.equal(chromeAfter?.checked, false);

  const allOff = setProgramsSelectionByIds(
    toggled,
    toggled.map((p) => p.id),
    false
  );
  assert.equal(getSelectedPrograms(allOff).length, 0);
});

test('adding and deleting categories and programs updates state and preserves custom emojis', () => {
  const cats = addCategory(DEFAULT_LAUNCHER_CONFIG.categories, {
    emoji: '💻',
    folderName: '7. 개발도구',
    nameKo: '개발도구',
    nameEn: 'Developer Tools',
  });
  assert.equal(cats.length, 7);
  const newCat = cats.find((c) => c.folderName === '7. 개발도구');
  assert.ok(newCat);
  assert.equal(newCat?.emoji, '💻');

  const progs = addProgram(DEFAULT_LAUNCHER_CONFIG.programs, {
    categoryId: newCat!.id,
    emoji: '🚀',
    nameKo: 'VS Code',
    nameEn: 'VS Code',
    exeName: 'VSCodeSetup.exe',
    silentArgs: '/VERYSILENT',
  });
  assert.equal(progs.length, 24);
  assert.equal(progs[progs.length - 1].emoji, '🚀');

  const afterDelete = deleteCategoryAndPrograms(cats, progs, newCat!.id);
  assert.equal(afterDelete.categories.length, 6);
  assert.equal(afterDelete.programs.length, 23);
});

test('buildInstallQueue builds full Windows paths including folder-packaged subpaths and command lines', () => {
  const chrome = DEFAULT_LAUNCHER_CONFIG.programs.find((p) => p.id === 'prog-chrome')!;
  const cat = DEFAULT_LAUNCHER_CONFIG.categories.find((c) => c.id === chrome.categoryId)!;
  assert.equal(
    getExeFullPath('D:\\Installers\\', cat, chrome),
    'D:\\Installers\\1. 브라우저\\ChromeSetup.exe'
  );

  const graphics = DEFAULT_LAUNCHER_CONFIG.categories.find((c) => c.id === 'cat-graphics')!;
  const photoshopFolderProg = {
    ...DEFAULT_LAUNCHER_CONFIG.programs.find((p) => p.id === 'prog-photoshop')!,
    exeName: ' /포토샵/Set-up.exe ',
  };
  assert.equal(
    getExeFullPath('D:\\Installers', graphics, photoshopFolderProg),
    'D:\\Installers\\4. 그래픽\\포토샵\\Set-up.exe'
  );

  const queueSilent = buildInstallQueue(
    'D:\\Installers',
    DEFAULT_LAUNCHER_CONFIG.categories,
    [chrome],
    true
  );
  assert.equal(
    queueSilent[0].commandLine,
    '"D:\\Installers\\1. 브라우저\\ChromeSetup.exe" /silent /install'
  );
  assert.equal(queueSilent[0].progress, 0);

  const queueDirect = buildInstallQueue(
    'D:\\Installers',
    DEFAULT_LAUNCHER_CONFIG.categories,
    [chrome],
    false
  );
  assert.equal(
    queueDirect[0].commandLine,
    '"D:\\Installers\\1. 브라우저\\ChromeSetup.exe"'
  );
  assert.equal(queueDirect[0].progress, 0);
});

test('portable & folder-packaged executable helpers normalize, score, and pick main launchers cleanly', () => {
  assert.equal(normalizeExeRelativePath(' /포토샵/Adobe/Set-up.exe\\ '), '포토샵\\Adobe\\Set-up.exe');

  const psHints = extractProgramHints(['포토샵 (Photoshop)', 'Photoshop_Setup.exe']);
  assert.ok(psHints.includes('photoshop'));
  assert.ok(psHints.includes('포토샵'));

  const pickedPs = pickBestExecutableFromList(
    ['unins000.exe', 'redist\\vcredist_x64.exe', 'packages\\helper.exe', 'Set-up.exe'],
    psHints
  );
  assert.equal(pickedPs, 'Set-up.exe');

  const pickedHancom = pickBestExecutableFromList(
    ['Uninstall.exe', 'support\\CrashReport.exe', 'Install.exe', 'HOfficeViewer.msi'],
    extractProgramHints(['한컴오피스'])
  );
  assert.equal(pickedHancom, 'Install.exe');

  const pickedPortable = pickBestExecutableFromList(
    ['uninst.exe', 'FSCapture.exe'],
    extractProgramHints(['FastStone Capture Portable'])
  );
  assert.equal(pickedPortable, 'FSCapture.exe');
  const picked7z = pickBestExecutableFromList(
    ['unicorn-https-setup.exe', '7z2606-x64.exe'],
    extractProgramHints(['7-Zip (7z)', '7z-x64.exe'])
  );
  assert.equal(picked7z, '7z2606-x64.exe');

  assert.ok(
    scoreExecutableCandidate('Set-up.exe', psHints) >
      scoreExecutableCandidate('redist\\vcredist_x64.exe', psHints)
  );
  assert.equal(deriveScannedProgramName('한컴오피스', 'Install.exe'), '한컴오피스');
  assert.equal(deriveScannedProgramName(null, 'FSCapture_Portable.exe'), 'FSCapture_Portable');
});

test('mergeScannedEntries handles direct files, links matching folder-packaged catalog entries, and adds new nested folders', () => {
  const merged = mergeScannedEntries(
    DEFAULT_LAUNCHER_CONFIG.categories,
    DEFAULT_LAUNCHER_CONFIG.programs,
    [
      { folderName: '1. 브라우저', fileName: 'ChromeSetup.exe' },
      { folderName: '1. 브라우저', fileName: 'BraveSetup.exe' },
      { folderName: '3. 오피스', fileName: '한컴오피스\\Install.exe', displayName: '한컴오피스' },
      { folderName: '4. 그래픽', fileName: 'Photoshop\\Set-up.exe', displayName: 'Photoshop' },
      { folderName: '6. 유틸리티', fileName: 'FastStone Portable\\FSCapture.exe', displayName: 'FastStone Portable' },
      { folderName: '7. 보안', fileName: 'Bitdefender.exe' },
    ]
  );

  assert.equal(merged.addedCount, 3);
  assert.equal(merged.categories.length, 7);
  assert.equal(merged.programs.length, 26);

  const hancom = merged.programs.find((p) => p.id === 'prog-hancom');
  assert.equal(hancom?.exeName, '한컴오피스\\Install.exe');
  const photoshop = merged.programs.find((p) => p.id === 'prog-photoshop');
  assert.equal(photoshop?.exeName, 'Photoshop\\Set-up.exe');
  const faststone = merged.programs.find((p) => p.exeName === 'FastStone Portable\\FSCapture.exe');
  assert.equal(faststone?.nameKo, 'FastStone Portable');

  const directLinked = mergeScannedEntries(
    DEFAULT_LAUNCHER_CONFIG.categories,
    DEFAULT_LAUNCHER_CONFIG.programs,
    [
      { folderName: '6. 유틸리티', fileName: '7z2606-x64.exe' },
      { folderName: '6. 유틸리티', fileName: 'unicorn-https-setup.exe' },
    ]
  );
  assert.equal(directLinked.addedCount, 0);
  assert.equal(directLinked.programs.length, DEFAULT_LAUNCHER_CONFIG.programs.length);
  assert.equal(directLinked.programs.find((p) => p.id === 'prog-7z')?.exeName, '7z2606-x64.exe');
  assert.equal(directLinked.programs.find((p) => p.id === 'prog-unicorn')?.exeName, 'unicorn-https-setup.exe');
  assert.equal(directLinked.programs.find((p) => p.id === 'prog-bandizip')?.exeName, 'Bandizip.exe');
  assert.equal(directLinked.programs.find((p) => p.id === 'prog-fsviewer')?.exeName, 'FSViewerSetup.exe');
});

test('emoji presets, smart auto-emoji suggestions, and Hancom/AcrobatPro deduplication work properly', () => {
  assert.equal(SUGGESTED_CATEGORY_EMOJIS.length, 24);
  assert.equal(SUGGESTED_PROGRAM_EMOJIS.length, 30);
  for (const em of [...SUGGESTED_CATEGORY_EMOJIS, ...SUGGESTED_PROGRAM_EMOJIS]) {
    assert.ok(EMOJI_PNG_BASE64[em] && EMOJI_PNG_BASE64[em].startsWith('iVBOR'), `Missing sprite for ${em}`);
  }

  assert.equal(suggestEmojiForProgram('MAS_AIO', 'MAS_AIO.cmd'), '🔑');
  assert.equal(suggestEmojiForProgram('StartAllBack', 'StartAllBack_setup.exe'), '🪟');
  assert.equal(suggestEmojiForProgram('Uninstall Tool', 'uninstalltool_setup.exe'), '🧹');

  // Replicate user scenario: prog-hancom already points to 한컴 2027 오피스 (EDU)\Install.exe,
  // and a stale auto-scanned duplicate row "📂 한컴 2027 오피스 (EDU)" also exists.
  const programsWithStaleHancom = [
    ...DEFAULT_LAUNCHER_CONFIG.programs.map((p) =>
      p.id === 'prog-hancom'
        ? { ...p, exeName: '한컴 2027 오피스 (EDU)\\Install.exe' }
        : p
    ),
    {
      id: 'prog-dup-hancom',
      categoryId: 'cat-office',
      emoji: '📂',
      nameKo: '한컴 2027 오피스 (EDU)',
      nameEn: '한컴 2027 오피스 (EDU)',
      exeName: '한컴 2027 오피스 (EDU)\\Install.exe',
      silentArgs: '',
      descriptionKo: '3. 오피스\\한컴 2027 오피스 (EDU)\\Install.exe',
      descriptionEn: '3. 오피스\\한컴 2027 오피스 (EDU)\\Install.exe',
      checked: false,
    },
  ];

  const deduped = mergeScannedEntries(
    DEFAULT_LAUNCHER_CONFIG.categories,
    programsWithStaleHancom,
    [
      {
        folderName: '3. 오피스',
        fileName: '한컴 2027 오피스 (EDU)\\Install.exe',
        displayName: '한컴 2027 오피스 (EDU)',
      },
      {
        folderName: '3. 오피스',
        fileName: 'AcrobatPro\\AcrobatProPortable.exe',
        displayName: 'AcrobatPro',
      },
      {
        folderName: '6. 유틸리티',
        fileName: 'MAS_AIO.cmd',
      },
    ]
  );

  assert.equal(deduped.programs.some((p) => p.id === 'prog-dup-hancom'), false);
  assert.equal(
    deduped.programs.filter((p) => p.exeName === '한컴 2027 오피스 (EDU)\\Install.exe').length,
    1
  );
  assert.equal(
    deduped.programs.find((p) => p.id === 'prog-pdf')?.exeName,
    'AcrobatPro\\AcrobatProPortable.exe'
  );
  const mas = deduped.programs.find((p) => p.exeName === 'MAS_AIO.cmd');
  assert.ok(mas);
  assert.equal(mas?.emoji, '🔑');
  assert.equal(mas?.useFileIcon, true);
  assert.equal(mas?.isAutoScanned, true);
});

test('reorderProgramRelative reorders within a category and updates categoryId on cross-category row drop', () => {
  const progs = DEFAULT_LAUNCHER_CONFIG.programs;
  const browsersBefore = filterPrograms(progs, 'cat-browser', '').map((p) => p.id);
  assert.deepEqual(browsersBefore, ['prog-chrome', 'prog-edge', 'prog-firefox', 'prog-whale']);

  // Move firefox before chrome within cat-browser
  const reorderedUp = reorderProgramRelative(progs, 'prog-firefox', 'prog-chrome', 'before');
  assert.deepEqual(
    filterPrograms(reorderedUp, 'cat-browser', '').map((p) => p.id),
    ['prog-firefox', 'prog-chrome', 'prog-edge', 'prog-whale']
  );

  // Move chrome after edge within cat-browser
  const reorderedDown = reorderProgramRelative(reorderedUp, 'prog-chrome', 'prog-edge', 'after');
  assert.deepEqual(
    filterPrograms(reorderedDown, 'cat-browser', '').map((p) => p.id),
    ['prog-firefox', 'prog-edge', 'prog-chrome', 'prog-whale']
  );

  // Cross-category drop: drop whale after hancom (cat-office)
  const crossMoved = reorderProgramRelative(reorderedDown, 'prog-whale', 'prog-hancom', 'after');
  const movedWhale = crossMoved.find((p) => p.id === 'prog-whale');
  assert.equal(movedWhale?.categoryId, 'cat-office');
  assert.equal(filterPrograms(crossMoved, 'cat-browser', '').length, 3);
  const officeIds = filterPrograms(crossMoved, 'cat-office', '').map((p) => p.id);
  assert.equal(officeIds[officeIds.indexOf('prog-hancom') + 1], 'prog-whale');

  // Self-drop or unknown ID leaves array unchanged
  assert.equal(reorderProgramRelative(progs, 'prog-chrome', 'prog-chrome', 'before'), progs);
  assert.equal(reorderProgramRelative(progs, 'non-existent', 'prog-chrome', 'before'), progs);
});

test('reorderCategoryRelative moves subfolders before/after target and renumbers order sequentially', () => {
  const cats = DEFAULT_LAUNCHER_CONFIG.categories;
  // Move last category (cat-utilities) before cat-browser
  const movedUp = reorderCategoryRelative(cats, 'cat-utilities', 'cat-browser', 'before');
  assert.equal(movedUp[0].id, 'cat-utilities');
  assert.equal(movedUp[1].id, 'cat-browser');
  assert.deepEqual(movedUp.map((c) => c.order), movedUp.map((_, idx) => idx + 1));

  // Move cat-browser after cat-office
  const movedDown = reorderCategoryRelative(movedUp, 'cat-browser', 'cat-office', 'after');
  const officeIdx = movedDown.findIndex((c) => c.id === 'cat-office');
  assert.equal(movedDown[officeIdx + 1]?.id, 'cat-browser');
  assert.deepEqual(movedDown.map((c) => c.order), movedDown.map((_, idx) => idx + 1));

  // Self-drop or unknown ID returns unchanged array
  assert.equal(reorderCategoryRelative(cats, 'cat-browser', 'cat-browser', 'before'), cats);
  assert.equal(reorderCategoryRelative(cats, 'cat-missing', 'cat-browser', 'after'), cats);
});

test('moveProgramToCategory moves programs to populated or empty categories and handles same-category no-op', () => {
  const progs = DEFAULT_LAUNCHER_CONFIG.programs;
  // Move prog-whale (cat-browser) to cat-office
  const movedToOffice = moveProgramToCategory(progs, 'prog-whale', 'cat-office');
  assert.equal(movedToOffice.find((p) => p.id === 'prog-whale')?.categoryId, 'cat-office');
  assert.equal(filterPrograms(movedToOffice, 'cat-browser', '').length, 3);
  const officeIds = filterPrograms(movedToOffice, 'cat-office', '').map((p) => p.id);
  assert.equal(officeIds[officeIds.length - 1], 'prog-whale');

  // Same-category move is a no-op
  assert.equal(moveProgramToCategory(movedToOffice, 'prog-whale', 'cat-office'), movedToOffice);

  // Move into an empty category places item cleanly at the end
  const emptyCats = addCategory(DEFAULT_LAUNCHER_CONFIG.categories, {
    emoji: '🧪',
    folderName: '7. 테스트',
    nameKo: '테스트',
    nameEn: 'Test',
  });
  const emptyCat = emptyCats[emptyCats.length - 1];
  const movedToEmpty = moveProgramToCategory(progs, 'prog-7z', emptyCat.id);
  assert.equal(filterPrograms(movedToEmpty, emptyCat.id, '').map((p) => p.id)[0], 'prog-7z');
});

test('install delay helpers clamp bounds and determine inter-install wait cleanly', () => {
  assert.equal(clampInstallDelaySeconds(-5), 0);
  assert.equal(clampInstallDelaySeconds(NaN), 0);
  assert.equal(clampInstallDelaySeconds(3.6), 4);
  assert.equal(clampInstallDelaySeconds(120), 60);

  // Multi-item queue waits after item 0 and 1, not after last item or when delay is 0
  assert.equal(shouldWaitBetweenInstalls(3, 0, 5), true);
  assert.equal(shouldWaitBetweenInstalls(3, 1, 5), true);
  assert.equal(shouldWaitBetweenInstalls(3, 2, 5), false);
  assert.equal(shouldWaitBetweenInstalls(3, 0, 0), false);
  assert.equal(shouldWaitBetweenInstalls(1, 0, 5), false);

  const sysPropBat = buildOpenSystemPropertiesBatch();
  assert.ok(sysPropBat.includes('SystemPropertiesProtection.exe'));
  assert.ok(sysPropBat.includes('sysdm.cpl'));
  assert.equal(/(^|[^\r])\n/.test(sysPropBat), false);
});

test('silent switch reference library covers NSIS, Inno Setup, MSI, and /silent formats cleanly', () => {
  const flags = SILENT_SWITCH_PRESETS.map((p) => p.flag);
  assert.ok(flags.includes('/S'));
  assert.ok(flags.includes('/VERYSILENT /NORESTART'));
  assert.ok(flags.includes('/qn /norestart'));
  assert.ok(flags.includes('/silent'));
  for (const preset of SILENT_SWITCH_PRESETS) {
    assert.ok(preset.engineKo.length > 0 && preset.engineEn.length > 0);
    assert.ok(preset.tooltipKo.length > 0 && preset.tooltipEn.length > 0);
    assert.ok(preset.examplesKo.length > 0 && preset.examplesEn.length > 0);
  }
});

test('Windows .EXE generator and ZIP archive builder produce valid outputs', () => {
  const json = generateLauncherConfigJson(DEFAULT_LAUNCHER_CONFIG, 'dark', 'ko');
  const parsed = JSON.parse(json);
  assert.equal(parsed.defaultTheme, 'dark');
  assert.equal(parsed.categories.length, 6);

  const cs = generateWinFormsCSharpCode(DEFAULT_LAUNCHER_CONFIG, 'light', 'en');
  assert.ok(cs.includes('WinAppSetupLauncher'));
  assert.ok(!cs.includes('WinSetup'));
  assert.ok(cs.includes('ChromeSetup.exe'));
  assert.ok(cs.includes('ColorEmojiStore'));
  assert.ok(cs.includes('DrawEmoji'));
  assert.ok(cs.includes('IconEmoji'));
  assert.ok(cs.includes('LeadingEmoji'));
  assert.ok(cs.includes('RawSprites'));
  assert.ok(cs.includes('EmbossedPanel'));
  assert.ok(cs.includes('EmbossedButton'));
  assert.ok(cs.includes('ThemePalette'));
  assert.ok(cs.includes('HelpViewPanel'));
  assert.ok(cs.includes('NavHelpBtn'));
  assert.ok(cs.includes('LayoutResponsiveControls'));
  assert.ok(cs.includes('AccentStart'));
  assert.ok(cs.includes('EmeraldTop'));
  assert.ok(cs.includes('AccentViolet'));
  assert.ok(cs.includes('AccentEmerald'));
  assert.ok(cs.includes('CardShadow'));
  assert.ok(cs.includes('BorderSoft'));
  assert.ok(cs.includes('AmberBadgeBg'));
  assert.ok(cs.includes('SearchPlaceholderLabel'));
  assert.ok(cs.includes('EmbossedButton : Control, IButtonControl'));
  assert.ok(cs.includes('WrapMode.TileFlipXY'));
  assert.ok(cs.includes('CheckedHoverRow'));
  assert.ok(cs.includes('HoverBorder'));
  assert.ok(cs.includes('AdjustColor'));
  assert.ok(cs.includes('OnControlAdded'));
  assert.ok(cs.includes('CellMouseEnter'));
  assert.ok(cs.includes('HoveredRowIndex'));
  assert.ok(cs.includes('ExeHoverFont'));
  assert.ok(cs.includes('TryResolveExistingExePath'));
  assert.ok(cs.includes('PickBestExecutable'));
  assert.ok(cs.includes('BuildInstallerStartInfo'));
  assert.ok(cs.includes('msiexec.exe'));
  assert.ok(cs.includes('ScanDiskFolders'));
  assert.ok(cs.includes('DetectBestInitialRoot'));
  assert.ok(cs.includes('ResolvedPathCache'));
  assert.ok(cs.includes('AllowDrop'));
  assert.ok(cs.includes('DoDragDrop'));
  assert.ok(cs.includes('ReorderProgramRelative'));
  assert.ok(cs.includes('MoveProgramToCategory'));
  assert.ok(cs.includes('IsDropTarget'));
  assert.ok(cs.includes('InstallDelaySeconds'));
  assert.ok(cs.includes('DelayUpDown'));
  assert.ok(cs.includes('OpenSystemPropertiesDialog'));
  assert.ok(cs.includes('SystemPropertiesProtection.exe'));
  assert.ok(cs.includes('sysdm.cpl'));
  assert.ok(cs.includes('EmbossedProgressBar'));
  assert.ok(cs.includes('InstallQueueEntry'));
  assert.ok(cs.includes('InstallRunnerDialog'));
  assert.ok(cs.includes('RunInstallQueueInModal'));
  assert.ok(cs.includes('UpdateOverallProgressUi'));
  assert.ok(cs.includes('public static ProcessStartInfo BuildInstallerStartInfo'));
  assert.ok(cs.includes('MatchesProgramIdentity'));
  assert.ok(cs.includes('claimByOther'));
  assert.ok(cs.includes('isExeResolved'));
  assert.ok(!cs.includes('AddFolderBtn'));
  assert.ok(!cs.includes('AddProgBtn'));
  assert.ok(cs.includes('AddCategoryBtn'));
  assert.ok(cs.includes('AddProgramBtn'));
  assert.ok(cs.includes('서브폴더 추가'));
  assert.ok(cs.includes('+ 프로그램 추가'));
  assert.ok(cs.includes('ShowCategoryEditDialog(null)'));
  assert.ok(cs.includes('ShowProgramEditDialog(null)'));
  assert.ok(cs.includes('ShowCategoryEditDialog'));
  assert.ok(cs.includes('ShowProgramEditDialog'));
  assert.ok(cs.includes('ShowStyledConfirmDialog'));
  assert.ok(cs.includes('ShowStyledAlertDialog'));
  assert.ok(cs.includes('CreateStyledModalBase'));
  assert.ok(cs.includes('StyledModalForm : Form'));
  assert.ok(cs.includes('DrawMode.OwnerDrawFixed'));
  assert.ok(cs.includes('public bool IsSelected'));
  assert.ok(cs.includes('GetCol4ButtonRects'));
  assert.ok(cs.includes('HoveredActionSub'));
  assert.ok(cs.includes('실행 · 관리'));
  assert.ok(cs.includes('ScanProgBtn'));
  assert.ok(cs.includes('ScanProgramsInRoot'));
  assert.ok(cs.includes('프로그램 스캔'));
  assert.ok(cs.includes('SuffixStripTokens'));
  assert.ok(cs.includes('rootClaimByOther'));
  assert.ok(cs.includes('bestRootHit'));
  assert.ok(cs.includes('IsCategoryFolderName'));
  assert.ok(cs.includes('isCandGenericLeaf'));
  assert.ok(cs.includes('hasHancomCtx'));
  assert.ok(cs.includes('hasPdfViewerCtx'));
  assert.ok(cs.includes('acrobatpro'));
  assert.ok(cs.includes('IsUnwantedHelperExe'));
  assert.ok(cs.includes('toRemoveIds'));
  assert.ok(cs.includes('usedResolvedPaths'));
  assert.ok(cs.includes('TryResolveExistingExePathCore'));
  assert.ok(cs.includes('FileIconStore'));
  assert.ok(cs.includes('SHGetFileInfo'));
  assert.ok(cs.includes('DestroyIcon'));
  assert.ok(cs.includes('UseFileIcon'));
  assert.ok(cs.includes('IsAutoScanned'));
  assert.ok(cs.includes('GuessSmartEmoji'));
  assert.ok(cs.includes('ShouldUseFileIcon'));
  assert.ok(cs.includes('PreferEmojiOnly'));
  assert.ok(cs.includes('DetectInstallerEngineOnDisk'));
  assert.ok(cs.includes('AnalyzeSilentArgsForLog'));
  assert.ok(cs.includes('FormatExecutionCommandLine'));
  assert.ok(cs.includes('FooterTestRunBtn'));
  assert.ok(cs.includes('RunSelectedTestPreview'));
  assert.ok(cs.includes('peTestRunBtn'));
  assert.ok(cs.includes('LogPreviewBox'));
  assert.ok(cs.includes('ToggleLogBtn'));
  assert.ok(cs.includes('CopyLogBtn'));
  assert.ok(cs.includes('IsDryRun'));
  assert.ok(cs.includes('peFileIconBtn'));
  assert.ok(cs.includes('peArgsRefBtn'));
  assert.ok(cs.includes('peQuickButtons'));
  assert.ok(cs.includes('ShowSilentSwitchReferenceDialog'));
  assert.ok(cs.includes('new ToolTip()'));
  assert.ok(cs.includes('/VERYSILENT /NORESTART'));
  assert.ok(cs.includes('/qn /norestart'));
  assert.ok(cs.includes('DIE(Detect It Easy)'));
  assert.ok(!cs.includes('CMD에서'));
  assert.ok(!cs.includes('in CMD to check'));
  assert.ok(UI_COPY.ko.switchRefHint.includes('DIE(Detect It Easy)'));
  assert.ok(UI_COPY.en.switchRefHint.includes('DIE (Detect It Easy)'));
  assert.ok(!UI_COPY.ko.switchRefHint.includes('CMD'));
  assert.ok(!UI_COPY.en.switchRefHint.includes('Command Prompt'));
  assert.ok(cs.includes('QuickFilterLabel'));
  assert.ok(cs.includes('QuickFilterFlowPanel'));
  assert.ok(cs.includes('RefreshQuickFilterPills'));
  assert.ok(cs.includes('SwitchView'));
  assert.strictEqual(UI_COPY.ko.quickFilterLabel, '빠른 카테고리');
  assert.strictEqual(UI_COPY.en.quickFilterLabel, 'Quick Filter');
  assert.ok(cs.includes('OverallEtaLabel'));
  assert.ok(cs.includes('ComputeBatchEtaSeconds'));
  assert.ok(cs.includes('FormatEtaDuration'));
  assert.ok(cs.includes('IsAmber'));
  assert.strictEqual(UI_COPY.ko.installEtaLabel, '남은 예상 시간');
  assert.strictEqual(UI_COPY.en.installEtaLabel, 'Est. Remaining');
  assert.ok(cs.includes('ExportJsonBtn'));
  assert.ok(cs.includes('ImportJsonBtn'));
  assert.ok(cs.includes('ExportConfigToJson'));
  assert.ok(cs.includes('ImportConfigFromJson'));
  assert.ok(cs.includes('BuildConfigPayloadSnapshot'));
  assert.ok(cs.includes('HasHangulText'));
  assert.ok(cs.includes('SuggestCategoryEnglishName'));
  assert.ok(cs.includes('ResolveCategoryEnglishName'));
  assert.ok(cs.includes('GetCatTitle'));
  assert.ok(cs.includes('Security & Certify'));
  assert.ok(cs.includes('EM_SETCUEBANNER'));
  assert.ok(cs.includes('ApplyCueBanner'));
  assert.ok(cs.includes('PcSearchBox'));
  assert.ok(cs.includes('SearchClearBtn'));
  assert.ok(cs.includes('PcResultsList'));
  assert.ok(cs.includes('StartPcSearchAsync'));
  assert.ok(cs.includes('UpdatePcResultsLocalization'));
  assert.ok(cs.includes('private readonly ToolTip UiToolTip = new ToolTip();'));
  assert.ok(cs.includes('ClearReadOnlyAttributes'));
  assert.ok(cs.includes('대상 폴더로 이동'));
  assert.ok(cs.includes('Move to folder'));
  assert.ok(cs.includes('Directory.Delete(cleanSrc, true)'));
  assert.ok(cs.includes('ImportPcPathIntoCategory'));
  assert.ok(cs.includes('PC_IMPORT|'));
  assert.ok(cs.includes('DataFormats.FileDrop'));
  assert.ok(cs.includes('IsDropReady'));
  assert.ok(cs.includes('IsDropSuccess'));
  assert.ok(cs.includes('SetDropVisual'));
  assert.ok(cs.includes('FlashDropSuccess'));
  assert.ok(cs.includes('FlashDropSuccessAt'));
  assert.ok(cs.includes('DropSpringPos'));
  assert.ok(cs.includes('DropSpringVel'));
  assert.ok(cs.includes('DropRippleProgress'));
  assert.ok(cs.includes('RecentlyDroppedScreenPt'));
  assert.ok(cs.includes('UseExternalAnimClock'));
  assert.ok(cs.includes('StepDropAnim'));
  assert.ok(cs.includes('DragAnimTimer'));
  assert.ok(cs.includes('StepAllDragAnimations'));
  assert.ok(cs.includes('PumpDragVisualsNow'));
  assert.ok(cs.includes('PendingSidebarDropFlash'));
  assert.ok(cs.includes('PendingQuickDropFlash'));
  assert.ok(cs.includes('DropAnimTimer'));
  assert.ok(cs.includes('DropScaleAnim'));
  assert.ok(cs.includes('BroadcastPcDragFeedback'));
  assert.ok(cs.includes('DashStyle.Dash'));
  assert.ok(cs.includes('DragGhostForm'));
  assert.ok(cs.includes('0x0084'));
  assert.ok(cs.includes('0x0021'));
  assert.ok(cs.includes('0x00000020'));
  assert.ok(!/class DragGhostForm[\s\S]{0,1200}Enabled\s*=\s*false/.test(cs));
  assert.ok(cs.includes('ShowDragGhost'));
  assert.ok(cs.includes('MoveDragGhostToCursor'));
  assert.ok(cs.includes('HideDragGhost'));
  assert.ok(cs.includes('ReorderDropEdge'));
  assert.ok(cs.includes('ShowDragGrip'));
  assert.ok(cs.includes('ReorderCategoryRelative'));
  assert.ok(cs.includes('ClearSidebarReorderEdges'));
  assert.ok(cs.includes('CAT_REORDER|'));
  assert.ok(cs.includes('MultiSelect = false'));
  assert.ok(cs.includes('현재 목록 전체 해제'));
  assert.ok(cs.includes('Deselect All Visible'));
  assert.ok(cs.includes('전체 선택된 프로그램 항목: {0}개'));
  assert.ok(cs.includes('Total Selected Items: {0}'));
  assert.ok(cs.includes('SelectAllBtn.IsSelected = allVisibleChecked;'));
  assert.ok(cs.includes('SelectedBadgeWell.Width = Math.Max(156'));
  assert.ok(cs.includes('QuickFilterLabel.Width = Math.Max(96'));
  assert.strictEqual(UI_COPY.ko.selectAllVisible, '현재 목록 전체 선택');
  assert.strictEqual(UI_COPY.ko.deselectAllVisible, '현재 목록 전체 해제');
  assert.strictEqual(UI_COPY.ko.selectedCountLabel, '전체 선택된 프로그램 항목');
  assert.strictEqual(UI_COPY.en.selectAllVisible, 'Select All Visible');
  assert.strictEqual(UI_COPY.en.deselectAllVisible, 'Deselect All Visible');
  assert.strictEqual(UI_COPY.en.selectedCountLabel, 'Total Selected Items');
  assert.ok(cs.includes('primaryResolvedById'));
  assert.ok(cs.includes('autoTopSub'));
  assert.ok(!cs.includes('idKw.Contains(idTokLeaf)'));
  assert.ok(!cs.includes('idNormTargetStem.Contains(idTokLeaf)'));
  assert.ok(!cs.includes('kwItem.Contains(tokLeaf)'));
  assert.ok(cs.includes('\\u270f\\ufe0f'));
  assert.ok(cs.includes('\\ud83d\\uddd1\\ufe0f'));
  assert.ok(cs.includes('\\u26a0\\ufe0f'));
  assert.ok(cs.includes('\\ud83c\\udf10')); // globe emoji encoded cleanly for csc.exe
  for (const keyEmoji of ['🌐', '⚙️', '🗂️', '🔍', '❓', '☀️', '🌙', '💾', '📦', '✏️', '🗑️', '⚠️', '🧩', '📄', '🎨', '🖥️', '🧰', '💻', '🛡️', '🎮', '📁', '📝', '🗜️', '🎬', '🔊', '🪟', '🔑', '🧹', '🛠️', '⌨️', '🔒', '☁️', '🔌', '📚', '🧪']) {
    assert.ok(EMOJI_PNG_BASE64[keyEmoji] && EMOJI_PNG_BASE64[keyEmoji].startsWith('iVBOR'));
  }
  // Guard against C# 6+ syntax, CS1540 protected DoubleBuffered initializer, and earlier property-casing mistakes
  assert.ok(!/new\s+Form\b[\s\S]{0,300}DoubleBuffered\s*=/.test(cs));
  assert.ok(!cs.includes('Microsoft.VisualBasic'));
  assert.ok(!cs.includes('cat.id'));
  assert.ok(!cs.includes('?.'));
  assert.ok(!cs.includes('$"'));

  const bat = generateBuildExeBatch(DEFAULT_LAUNCHER_CONFIG);
  assert.ok(bat.includes('csc.exe'));
  assert.ok(bat.includes('/codepage:65001'));
  assert.ok(bat.includes('WinAppSetupLauncher.exe'));
  assert.ok(!bat.includes('WinSetupLauncher'));
  // Windows batch files with chcp 65001 must use CRLF and avoid bare LF or multiline carets
  assert.equal(/(^|[^\r])\n/.test(bat), false);
  assert.equal(bat.includes('^\r\n'), false);
  assert.equal(bat.startsWith('\uFEFF'), false);

  // Verify no C# CS0136 duplicate local variable names in nested scopes
  const scopeStack: Set<string>[] = [new Set()];
  for (const line of cs.split(/\r?\n/)) {
    const opens = (line.match(/\{/g) || []).length;
    const closes = (line.match(/\}/g) || []).length;
    const decls = [
      ...line.matchAll(
        /\b(?:var|string|int|bool|float|Color|Rectangle|Point|EmbossedPanel|EmbossedButton|Label|Panel|TextBox|ComboBox|CheckBox|NumericUpDown|Form)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[=;]/g
      ),
    ];
    for (const m of decls) {
      const varName = m[1];
      for (let s = 0; s < scopeStack.length; s++) {
        assert.equal(
          scopeStack[s].has(varName),
          false,
          `CS0136 duplicate local "${varName}" in line: ${line.trim()}`
        );
      }
      scopeStack[scopeStack.length - 1].add(varName);
    }
    for (let k = 0; k < opens; k++) scopeStack.push(new Set());
    for (let k = 0; k < closes; k++) {
      if (scopeStack.length > 1) scopeStack.pop();
    }
  }

  const ps1 = generatePowerShellLauncher(DEFAULT_LAUNCHER_CONFIG, 'dark', 'ko');
  assert.ok(ps1.includes('WinAppSetupLauncher.ps1'));
  assert.ok(ps1.includes('WinAppSetup Help'));
  assert.ok(!ps1.includes('WinSetupLauncher'));
  assert.ok(ps1.includes('$BtnHelp'));
  assert.ok(ps1.includes('MouseOverBackColor'));
  assert.ok(ps1.includes('[$catEm $catName] $progEm $progName'));
  assert.ok(ps1.includes('Resolve-PowerShellCatName'));
  assert.ok(ps1.includes('Security & Certify'));
  assert.ok(ps1.includes('Resolve-WinAppExe'));
  assert.ok(ps1.includes('Pick-BestExeInFolder'));
  assert.ok(ps1.includes('msiexec.exe'));
  assert.ok(ps1.includes('FromArgb(6, 10, 20)'));
  assert.ok(ps1.includes('FromArgb(139, 92, 246)'));
  assert.ok(ps1.includes('`n2.'));

  const zip = buildZipArchive([
    { name: 'launcher-config.json', content: json },
    { name: 'Build_Launcher_EXE.bat', content: bat },
    { name: 'WinAppSetupLauncher.cs', content: '\uFEFF' + cs },
    { name: 'WinAppSetupLauncher.ps1', content: '\uFEFF' + ps1 },
  ]);
  // PK local file header magic: 0x50, 0x4B, 0x03, 0x04
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('analyzeSilentParameters and buildTestRunLogLines validate MSI, NSIS, scripts, and dry-run log formatting', () => {
  const msiMissing = analyzeSilentParameters('D:\\Installers\\app.msi', '', true, 'ko');
  assert.equal(msiMissing.level, 'warn');
  assert.ok(msiMissing.resolvedCommand.startsWith('msiexec.exe /i "D:\\Installers\\app.msi"'));

  const nsisLowercase = analyzeSilentParameters('D:\\Installers\\7z.exe', '/s', true, 'ko');
  assert.equal(nsisLowercase.level, 'warn');

  const nsisValid = analyzeSilentParameters('D:\\Installers\\7z.exe', '/S', true, 'ko');
  assert.equal(nsisValid.level, 'ok');
  assert.equal(nsisValid.engineGuess, 'Nullsoft (NSIS)');

  const silentOff = analyzeSilentParameters('D:\\Installers\\7z.exe', '/S', false, 'en');
  assert.equal(silentOff.level, 'info');

  const sampleProgs = DEFAULT_LAUNCHER_CONFIG.programs.slice(0, 2);
  const logLines = buildTestRunLogLines(
    'D:\\Installers',
    DEFAULT_LAUNCHER_CONFIG.categories,
    sampleProgs,
    true,
    4,
    'ko'
  );
  const logJoined = logLines.join('\n');
  assert.ok(logJoined.includes('[DRY-RUN]'));
  assert.ok(logJoined.includes('[ENGINE]'));
  assert.ok(logJoined.includes('[WORKDIR]'));
  assert.ok(logJoined.includes('[CMD]'));
  assert.ok(logJoined.includes('[WAIT]'));
  assert.ok(logJoined.includes('4초'));
  assert.ok(logJoined.includes('[SUMMARY]'));
});

test('extractExeIconDataUrl extracts PNG RT_ICON via PE .rsrc headers and rejects non-PE buffers', () => {
  assert.equal(extractExeIconDataUrl(new ArrayBuffer(16)), null);

  // Build minimal valid PE32 binary with 1 .rsrc section at raw offset 0x200, RVA 0x1000
  const buf = new ArrayBuffer(0x500);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // DOS header
  view.setUint16(0, 0x5a4d, true); // 'MZ'
  view.setUint32(0x3c, 0x80, true); // e_lfanew = 0x80

  // PE signature + COFF header
  view.setUint32(0x80, 0x00004550, true); // 'PE\0\0'
  view.setUint16(0x84 + 2, 1, true); // NumberOfSections = 1
  view.setUint16(0x84 + 16, 224, true); // SizeOfOptionalHeader (PE32 = 224)

  // Optional header (starts at 0x98)
  const opt = 0x98;
  view.setUint16(opt, 0x10b, true); // PE32 magic
  view.setUint32(opt + 92, 16, true); // NumberOfRvaAndSizes
  view.setUint32(opt + 96 + 2 * 8, 0x1000, true); // Resource Directory RVA
  view.setUint32(opt + 96 + 2 * 8 + 4, 0x200, true); // Resource Directory Size

  // Section header '.rsrc' at opt + 224 = 0x178
  const sec = opt + 224;
  view.setUint32(sec + 8, 0x200, true); // VirtualSize
  view.setUint32(sec + 12, 0x1000, true); // VirtualAddress
  view.setUint32(sec + 16, 0x200, true); // SizeOfRawData
  view.setUint32(sec + 20, 0x200, true); // PointerToRawData

  // .rsrc layout starting at raw offset 0x200 (RVA 0x1000):
  // 0x00: Root dir (2 entries: type 3 RT_ICON, type 14 RT_GROUP_ICON) = 16 + 16 = 32 bytes
  const rsrc = 0x200;
  view.setUint16(rsrc + 14, 2, true); // idCount = 2
  // Entry 0: ID=3 (RT_ICON) -> dir at rel 0x20
  view.setUint32(rsrc + 16, 3, true);
  view.setUint32(rsrc + 20, 0x80000020, true);
  // Entry 1: ID=14 (RT_GROUP_ICON) -> dir at rel 0x38
  view.setUint32(rsrc + 24, 14, true);
  view.setUint32(rsrc + 28, 0x80000038, true);

  // Rel 0x20: Type 3 Name dir (1 entry: id 1 -> lang dir at rel 0x50)
  view.setUint16(rsrc + 0x20 + 14, 1, true);
  view.setUint32(rsrc + 0x20 + 16, 1, true);
  view.setUint32(rsrc + 0x20 + 20, 0x80000050, true);

  // Rel 0x38: Type 14 Name dir (1 entry: id 101 -> lang dir at rel 0x68)
  view.setUint16(rsrc + 0x38 + 14, 1, true);
  view.setUint32(rsrc + 0x38 + 16, 101, true);
  view.setUint32(rsrc + 0x38 + 20, 0x80000068, true);

  // Rel 0x50: Type 3 Lang dir (1 entry: id 1033 -> leaf at rel 0x80)
  view.setUint16(rsrc + 0x50 + 14, 1, true);
  view.setUint32(rsrc + 0x50 + 16, 1033, true);
  view.setUint32(rsrc + 0x50 + 20, 0x80, true);

  // Rel 0x68: Type 14 Lang dir (1 entry: id 1033 -> leaf at rel 0x90)
  view.setUint16(rsrc + 0x68 + 14, 1, true);
  view.setUint32(rsrc + 0x68 + 16, 1033, true);
  view.setUint32(rsrc + 0x68 + 20, 0x90, true);

  // Rel 0x80: DataEntry for RT_ICON #1 -> RVA 0x1100, size 16 (minimal PNG header bytes)
  view.setUint32(rsrc + 0x80, 0x1100, true);
  view.setUint32(rsrc + 0x84, 16, true);

  // Rel 0x90: DataEntry for RT_GROUP_ICON #101 -> RVA 0x10b0, size 20
  view.setUint32(rsrc + 0x90, 0x10b0, true);
  view.setUint32(rsrc + 0x94, 20, true);

  // Rel 0xb0: GRPICONDIR (6 bytes) + 1 GRPICONDIRENTRY (14 bytes)
  view.setUint16(rsrc + 0xb0 + 2, 1, true); // idType = 1
  view.setUint16(rsrc + 0xb0 + 4, 1, true); // idCount = 1
  view.setUint8(rsrc + 0xb0 + 6, 32); // width = 32
  view.setUint8(rsrc + 0xb0 + 7, 32); // height = 32
  view.setUint16(rsrc + 0xb0 + 10, 1, true); // planes
  view.setUint16(rsrc + 0xb0 + 12, 32, true); // bitCount
  view.setUint32(rsrc + 0xb0 + 14, 16, true); // dwBytesInRes
  view.setUint16(rsrc + 0xb0 + 18, 1, true); // nID = 1

  // Rel 0x100: PNG signature payload
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], rsrc + 0x100);

  const dataUrl = extractExeIconDataUrl(buf);
  assert.ok(dataUrl && dataUrl.startsWith('data:image/png;base64,'));
});

test('estimateBatchRemainingSeconds and formatDurationLabel compute accurate batch ETAs', () => {
  assert.strictEqual(formatDurationLabel(0, 'ko'), '0초');
  assert.strictEqual(formatDurationLabel(45, 'en'), '45s');
  assert.strictEqual(formatDurationLabel(75, 'ko'), '1분 15초');
  assert.strictEqual(formatDurationLabel(75, 'en'), '1m 15s');
  assert.strictEqual(formatDurationLabel(3660, 'ko'), '1시간 1분');
  assert.strictEqual(formatDurationLabel(3600, 'en'), '1h');

  const initialEta = estimateBatchRemainingSeconds({
    queue: [
      { status: 'running', progress: 20 },
      { status: 'pending', progress: 0 },
      { status: 'pending', progress: 0 },
    ],
    elapsedMs: 100,
    installDelaySeconds: 5,
    delayRemainingSec: null,
  });
  // 2 remaining pending gaps * 5s = 10s + ~2.8 work units * 0.7s -> ~12s
  assert.ok(initialEta >= 11 && initialEta <= 14);

  const cooldownEta = estimateBatchRemainingSeconds({
    queue: [
      { status: 'completed', progress: 100 },
      { status: 'pending', progress: 0 },
      { status: 'pending', progress: 0 },
    ],
    elapsedMs: 3200,
    installDelaySeconds: 5,
    delayRemainingSec: 3,
  });
  // 1 completed in ~1.2s active + 2 pending items (~2.4s) + 3s current cooldown + 5s next cooldown
  assert.ok(cooldownEta >= 9 && cooldownEta <= 15);

  const doneEta = estimateBatchRemainingSeconds({
    queue: [
      { status: 'completed', progress: 100 },
      { status: 'completed', progress: 100 },
    ],
    elapsedMs: 4000,
    installDelaySeconds: 3,
    delayRemainingSec: null,
  });
  assert.strictEqual(doneEta, 0);
});

test('serializeLauncherBackupJson and parseLauncherBackupJson support full backup, PascalCase C# payloads, and validation errors', () => {
  const json = serializeLauncherBackupJson(DEFAULT_LAUNCHER_CONFIG, {
    defaultTheme: 'dark',
    defaultLanguage: 'ko',
    installDelaySeconds: 7,
    useSilentArgs: false,
  });

  const roundTrip = parseLauncherBackupJson('\uFEFF' + json);
  assert.strictEqual(roundTrip.ok, true);
  if (roundTrip.ok) {
    assert.strictEqual(roundTrip.config.rootFolder, DEFAULT_LAUNCHER_CONFIG.rootFolder);
    assert.strictEqual(roundTrip.config.categories.length, DEFAULT_LAUNCHER_CONFIG.categories.length);
    assert.strictEqual(roundTrip.config.programs.length, DEFAULT_LAUNCHER_CONFIG.programs.length);
    assert.strictEqual(roundTrip.meta.defaultTheme, 'dark');
    assert.strictEqual(roundTrip.meta.defaultLanguage, 'ko');
    assert.strictEqual(roundTrip.meta.installDelaySeconds, 7);
    assert.strictEqual(roundTrip.meta.useSilentArgs, false);
  }

  // PascalCase exported by WinAppSetupLauncher.exe JavaScriptSerializer
  const csharpPayload = JSON.stringify({
    rootFolder: 'E:\\Toolkit',
    defaultTheme: 'light',
    defaultLanguage: 'en',
    installDelaySeconds: 4,
    categories: [
      {
        Id: 'cat-custom',
        Order: 1,
        Emoji: '🧰',
        FolderName: '1. Tools',
        NameKo: '도구',
        NameEn: 'Tools',
      },
    ],
    programs: [
      {
        Id: 'prog-1',
        CategoryId: 'missing-cat',
        NameKo: 'CustomApp',
        NameEn: 'CustomApp',
        ExeName: 'Sub/Setup.exe',
        SilentArgs: '/S',
        Checked: true,
      },
    ],
  });
  const importedCsharp = parseLauncherBackupJson(csharpPayload);
  assert.strictEqual(importedCsharp.ok, true);
  if (importedCsharp.ok) {
    assert.strictEqual(importedCsharp.config.rootFolder, 'E:\\Toolkit');
    assert.strictEqual(importedCsharp.config.categories[0].id, 'cat-custom');
    assert.strictEqual(importedCsharp.config.programs[0].categoryId, 'cat-custom');
    assert.strictEqual(importedCsharp.config.programs[0].exeName, 'Sub\\Setup.exe');
    assert.strictEqual(importedCsharp.config.programs[0].checked, true);
  }

  const badJson = parseLauncherBackupJson('{not valid json');
  assert.deepStrictEqual(badJson, { ok: false, reason: 'invalid_json' });

  const badSchema = parseLauncherBackupJson(JSON.stringify({ hello: 'world' }));
  assert.deepStrictEqual(badSchema, { ok: false, reason: 'invalid_schema' });

  const emptyCatalog = parseLauncherBackupJson(
    JSON.stringify({ rootFolder: 'D:\\Installers', categories: [], programs: [] })
  );
  assert.deepStrictEqual(emptyCatalog, { ok: false, reason: 'empty_catalog' });
});

test('category English name resolution maps 보안 & 인증 and 인증툴 to Security & Certify consistently', () => {
  assert.strictEqual(suggestCategoryEnglishName('보안 & 인증'), 'Security & Certify');
  assert.strictEqual(suggestCategoryEnglishName('인증툴'), 'Security & Certify');
  assert.strictEqual(resolveCategoryEnglishName('보안 & 인증', '보안 & 인증'), 'Security & Certify');
  assert.strictEqual(resolveCategoryEnglishName('보안 & 인증', '인증툴'), 'Security & Certify');

  const staleCat = {
    id: 'cat-auth',
    order: 7,
    emoji: '🔒',
    folderName: '7. 보안 & 인증',
    nameKo: '보안 & 인증',
    nameEn: '보안 & 인증',
    descriptionKo: '',
    descriptionEn: '',
  };
  assert.strictEqual(getCategoryDisplayName(staleCat, 'ko'), '🔒 보안 & 인증');
  assert.strictEqual(getCategoryDisplayName(staleCat, 'en'), '🔒 Security & Certify');

  const updatedCats = updateCategory([staleCat], 'cat-auth', { nameKo: '보안 & 인증' });
  assert.strictEqual(updatedCats[0].nameEn, 'Security & Certify');

  const scannedAuth = mergeScannedEntries(DEFAULT_LAUNCHER_CONFIG.categories, DEFAULT_LAUNCHER_CONFIG.programs, [
    { folderName: '7. 보안 & 인증', fileName: 'VeraCrypt.exe' },
  ]);
  const addedAuthCat = scannedAuth.categories.find((c) => c.folderName === '7. 보안 & 인증');
  assert.ok(addedAuthCat);
  assert.strictEqual(addedAuthCat?.nameEn, 'Security & Certify');
});

test('PC local search candidate filtering and category drop import work for files and folders', () => {
  const candidates = [
    {
      id: 'pc-1',
      kind: 'dir' as const,
      displayName: 'KakaoTalk_Portable',
      exeRelativePath: 'KakaoTalk_Portable\\KakaoTalk.exe',
      sourceHint: 'Downloads\\KakaoTalk_Portable\\KakaoTalk.exe',
    },
    {
      id: 'pc-2',
      kind: 'file' as const,
      displayName: 'VeraCrypt_Setup',
      exeRelativePath: 'VeraCrypt_Setup_x64.exe',
      sourceHint: 'Downloads\\VeraCrypt_Setup_x64.exe',
    },
  ];

  assert.strictEqual(filterPcLocalCandidates(candidates, '').length, 2);
  assert.strictEqual(filterPcLocalCandidates(candidates, 'veracrypt').length, 1);
  assert.strictEqual(filterPcLocalCandidates(candidates, 'kakao')[0].id, 'pc-1');

  const firstImport = addOrUpdateProgramFromPcCandidate(
    DEFAULT_LAUNCHER_CONFIG.programs,
    candidates[1],
    'cat-utilities'
  );
  assert.strictEqual(firstImport.added, true);
  assert.strictEqual(firstImport.programs.length, DEFAULT_LAUNCHER_CONFIG.programs.length + 1);
  const inserted = firstImport.programs[firstImport.programs.length - 1];
  assert.strictEqual(inserted.categoryId, 'cat-utilities');
  assert.strictEqual(inserted.exeName, 'VeraCrypt_Setup_x64.exe');
  assert.strictEqual(inserted.checked, true);

  const duplicateImport = addOrUpdateProgramFromPcCandidate(
    firstImport.programs,
    candidates[1],
    'cat-utilities'
  );
  assert.strictEqual(duplicateImport.added, false);
  assert.strictEqual(duplicateImport.programs.length, firstImport.programs.length);
});
