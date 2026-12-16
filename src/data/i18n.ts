import type { Language } from '../types/launcher';

export interface HelpStepCopy {
  stepNumber: string;
  emoji: string;
  title: string;
  summary: string;
  bullets: string[];
  codeHint?: string;
}

export const UI_COPY: Record<
  Language,
  {
    appTitle: string;
    navLauncher: string;
    navStructure: string;
    navBuild: string;
    navHelp: string;
    installSelectedBtn: string;
    heroHeadline: string;
    heroSubtitle: string;
    rootPathLabel: string;
    rootPathPlaceholder: string;
    scanFolderBtn: string;
    scanUnsupported: string;
    scanComplete: string;
    addCategoryBtn: string;
    addProgramBtn: string;
    resetDefaultsBtn: string;
    exportZipBtn: string;
    allCategories: string;
    categoriesTitle: string;
    searchPlaceholder: string;
    selectAllVisible: string;
    deselectAllVisible: string;
    selectedCountLabel: string;
    programsCountUnit: string;
    colCheck: string;
    colProgram: string;
    colFolder: string;
    colExecutable: string;
    colAction: string;
    runNowBtn: string;
    editBtn: string;
    deleteBtn: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyResetBtn: string;
    themeLight: string;
    themeDark: string;
    langKo: string;
    langEn: string;
    silentModeLabel: string;
    silentModeHint: string;
    modalAddCategoryTitle: string;
    modalEditCategoryTitle: string;
    categoryOrderLabel: string;
    categoryEmojiLabel: string;
    categoryFolderLabel: string;
    categoryNameKoLabel: string;
    categoryNameEnLabel: string;
    categoryDescKoLabel: string;
    categoryDescEnLabel: string;
    modalAddProgramTitle: string;
    modalEditProgramTitle: string;
    programCategoryLabel: string;
    programEmojiLabel: string;
    programNameKoLabel: string;
    programNameEnLabel: string;
    programExeLabel: string;
    programArgsLabel: string;
    programDescKoLabel: string;
    programDescEnLabel: string;
    saveBtn: string;
    cancelBtn: string;
    closeBtn: string;
    installModalTitle: string;
    installModalSingleTitle: string;
    installModalSubtitle: string;
    installStatusPending: string;
    installStatusRunning: string;
    installStatusCompleted: string;
    installAllDone: string;
    installNoteWebSandbox: string;
    structureTitle: string;
    structureSubtitle: string;
    structureTreeHeading: string;
    structureCopyBatBtn: string;
    structureCopied: string;
    buildTitle: string;
    buildSubtitle: string;
    buildDownloadZipBtn: string;
    buildDownloadCsBtn: string;
    buildDownloadBatBtn: string;
    buildDownloadPs1Btn: string;
    buildStep1Title: string;
    buildStep1Desc: string;
    buildStep2Title: string;
    buildStep2Desc: string;
    buildStep3Title: string;
    buildStep3Desc: string;
    buildPreviewSourceTitle: string;
    deleteCategoryConfirm: string;
    validationRequired: string;
    completedBadge: string;
    drivePresetPe: string;
    drivePresetD: string;
    drivePresetRelative: string;
    helpTitle: string;
    helpSubtitle: string;
    helpGoLauncherBtn: string;
    helpGoBuildBtn: string;
    helpSteps: HelpStepCopy[];
    helpTipsTitle: string;
    helpTips: { title: string; desc: string }[];
    helpFlagsTitle: string;
    helpFlagsSubtitle: string;
    helpFlagsColTool: string;
    helpFlagsColSwitch: string;
    helpFlagsColNote: string;
    helpFlagsRows: { tool: string; sw: string; note: string }[];
    dragHandleLabel: string;
    dragDropHint: string;
    dragMovedToCategory: string;
    dragReorderedNotice: string;
    dragCategoryReorderedNotice: string;
    installDelayLabel: string;
    installDelayDesc: string;
    installDelayUnit: string;
    installDelayWaiting: string;
    installDelaySingleNote: string;
    installRerunBtn: string;
    installOverallProgressLabel: string;
    helpSysPrepBadge: string;
    helpSysPrepTitle: string;
    helpSysPrepDesc: string;
    helpSysPrepSteps: string[];
    helpSysPrepOpenBtn: string;
    helpSysPrepDownloadBatBtn: string;
    helpSysPrepCmdCopied: string;
    helpSysPrepCommandHint: string;
    switchRefBtn: string;
    switchRefTitle: string;
    switchRefSubtitle: string;
    switchRefApplyBtn: string;
    switchRefAppliedBadge: string;
    switchRefHint: string;
    testRunBtn: string;
    testRunPreviewBtn: string;
    testRunModalTitle: string;
    testRunModalSubtitle: string;
    testRunLogHeading: string;
    testRunDoneBadge: string;
    testRunNoteDryRun: string;
    copyLogBtn: string;
    copiedLogBtn: string;
    extractExeIconBtn: string;
    extractExeIconEmpty: string;
    restoreEmojiBtn: string;
    quickFilterLabel: string;
    installEtaLabel: string;
    installEtaCalculating: string;
    installEtaRemainingSuffix: string;
    installElapsedLabel: string;
    installCompletedInLabel: string;
    exportJsonBtn: string;
    importJsonBtn: string;
    exportJsonNotice: string;
    importJsonSuccess: string;
    importJsonErrorInvalid: string;
    importJsonErrorEmpty: string;
    pcSearchPlaceholder: string;
    pcSearchFolderBtn: string;
    pcSearchScanningLabel: string;
    pcSearchClearBtn: string;
    searchResetBtn: string;
    pcSearchResultsHint: string;
    pcSearchEmptyDropHint: string;
    pcSearchNoMatch: string;
    pcSearchFolderTag: string;
    pcSearchFileTag: string;
    pcSearchAddedNotice: string;
  }
> = {
  ko: {
    appTitle: 'WinAppSetup',
    navLauncher: '프로그램 런처',
    navStructure: '폴더 · 목록 관리',
    navBuild: '.EXE 실행파일 빌드',
    navHelp: '도움말',
    installSelectedBtn: '선택 항목 설치',
    heroHeadline: '윈도우 설치 후 원클릭 통합 런처',
    heroSubtitle:
      'PE, 멀티부팅 또는 보조 드라이브의 설치 폴더를 연결해 필요한 프로그램만 체크하여 일괄 설치하거나 실행 파일을 바로 클릭해 설치합니다.',
    rootPathLabel: '설치 루트 폴더 경로',
    rootPathPlaceholder: 'D:\\Installers',
    scanFolderBtn: '로컬 폴더 스캔',
    scanUnsupported: '현재 브라우저는 로컬 폴더 직접 스캔을 지원하지 않습니다. Chrome 또는 Edge를 사용하세요.',
    scanComplete: '폴더 스캔 완료: 실행 파일 목록이 동기화되었습니다.',
    addCategoryBtn: '서브폴더 추가',
    addProgramBtn: '프로그램 추가',
    resetDefaultsBtn: '기본 목록 초기화',
    exportZipBtn: '.EXE 패키지 다운로드 (.zip)',
    allCategories: '전체 프로그램',
    categoriesTitle: '서브폴더 분류',
    searchPlaceholder: '프로그램명 또는 .exe 파일명 검색...',
    selectAllVisible: '현재 목록 전체 선택',
    deselectAllVisible: '현재 목록 전체 해제',
    selectedCountLabel: '전체 선택된 프로그램 항목',
    programsCountUnit: '개',
    colCheck: '선택',
    colProgram: '프로그램',
    colFolder: '서브폴더',
    colExecutable: '설치 실행 파일',
    colAction: '실행 · 관리',
    runNowBtn: '단독 실행',
    editBtn: '편집',
    deleteBtn: '삭제',
    emptyTitle: '일치하는 설치 프로그램이 없습니다',
    emptyDesc: '검색어를 지우거나 새 프로그램을 추가하여 설치 목록을 구성하세요.',
    emptyResetBtn: '필터 초기화',
    themeLight: '화이트',
    themeDark: '다크',
    langKo: '한글',
    langEn: 'English',
    silentModeLabel: '무인(자동) 설치 인자 적용',
    silentModeHint: '일괄 설치 시 각 프로그램에 지정된 무인 설치 옵션을 함께 전달합니다.',
    modalAddCategoryTitle: '새 서브폴더 추가',
    modalEditCategoryTitle: '서브폴더 편집',
    categoryOrderLabel: '정렬 번호',
    categoryEmojiLabel: '아이콘 이모지',
    categoryFolderLabel: '실제 폴더명 (드라이브 하위 폴더)',
    categoryNameKoLabel: '분류명 (한글)',
    categoryNameEnLabel: '분류명 (영문)',
    categoryDescKoLabel: '설명 (한글)',
    categoryDescEnLabel: '설명 (영문)',
    modalAddProgramTitle: '새 프로그램 추가',
    modalEditProgramTitle: '프로그램 편집',
    programCategoryLabel: '소속 서브폴더',
    programEmojiLabel: '아이콘 이모지',
    programNameKoLabel: '프로그램명 (한글)',
    programNameEnLabel: '프로그램명 (영문)',
    programExeLabel: '실행 파일명 또는 폴더\\실행파일 (.exe / .msi / 폴더)',
    programArgsLabel: '무인 설치 옵션 (선택)',
    programDescKoLabel: '설명 (한글)',
    programDescEnLabel: '설명 (영문)',
    saveBtn: '저장',
    cancelBtn: '취소',
    closeBtn: '닫기',
    installModalTitle: '일괄 설치 실행',
    installModalSingleTitle: '설치 파일 직접 실행',
    installModalSubtitle: '선택한 순서대로 설치 실행 파일을 호출합니다.',
    installStatusPending: '대기 중',
    installStatusRunning: '설치 실행 중',
    installStatusCompleted: '완료',
    installAllDone: '요청한 모든 설치 작업이 완료되었습니다.',
    installNoteWebSandbox:
      '웹 미리보기에서는 실제 PC의 .exe 실행 대신 실행 명령과 순서를 시뮬레이션합니다. 실제 윈도우/PE에서 실행하려면 상단의 [.EXE 실행파일 빌드] 탭에서 WinAppSetupLauncher.exe 패키지를 다운로드하세요.',
    structureTitle: '드라이브 폴더 구조 및 분류 관리',
    structureSubtitle:
      'PE, USB 또는 다른 드라이브에 배치할 설치 폴더 구조를 확인하고 서브폴더와 프로그램을 자유롭게 추가·정리하세요.',
    structureTreeHeading: '디렉터리 트리 미리보기',
    structureCopyBatBtn: '폴더 생성 배치(.bat) 복사',
    structureCopied: '복사됨',
    buildTitle: 'Windows 실행파일(.exe) 빌드 패키지',
    buildSubtitle:
      '현재 구성한 서브폴더, 프로그램 목록, 화이트/다크 테마, 한/영 설정이 그대로 반영된 독립형 Windows 런처 소스 및 1클릭 .EXE 빌더를 다운로드합니다.',
    buildDownloadZipBtn: '전체 .EXE 빌드 패키지 다운로드 (.zip)',
    buildDownloadCsBtn: 'WinAppSetupLauncher.cs',
    buildDownloadBatBtn: 'Build_Launcher_EXE.bat',
    buildDownloadPs1Btn: 'WinAppSetupLauncher.ps1 (PE 무설치 실행)',
    buildStep1Title: '1. 패키지 압축 해제',
    buildStep1Desc:
      '다운로드한 ZIP 파일을 USB, PE 드라이브 또는 보조 드라이브의 설치 루트 폴더에 압축 해제합니다.',
    buildStep2Title: '2. Build_Launcher_EXE.bat 실행',
    buildStep2Desc:
      'Windows 10/11에 기본 내장된 .NET 컴파일러(csc.exe)를 사용해 외부 프로그램 설치 없이 2초 만에 WinAppSetupLauncher.exe를 생성하며 서브폴더도 자동 생성합니다.',
    buildStep3Title: '3. 설치 파일 배치 및 런처 실행',
    buildStep3Desc:
      '생성된 1. 브라우저 ~ 6. 유틸리티 폴더 안에 단일 포터블/설치 .exe 파일 또는 프로그램 폴더(예: 포토샵\\Set-up.exe)를 넣고 WinAppSetupLauncher.exe를 실행하면 자동으로 실행 파일을 찾아 설치합니다.',
    buildPreviewSourceTitle: '생성 파일 미리보기',
    deleteCategoryConfirm: '이 서브폴더와 포함된 프로그램 항목을 삭제하시겠습니까?',
    validationRequired: '필수 항목을 모두 입력하세요.',
    completedBadge: '설치 완료',
    drivePresetPe: 'X:\\ (PE)',
    drivePresetD: 'D:\\',
    drivePresetRelative: '.\\ (상대)',
    helpTitle: '윈도우 설치 후 원클릭 통합 런처 사용 가이드',
    helpSubtitle:
      '윈도우 클린 설치나 PE·멀티부팅 환경에서 여러 프로그램을 한 번에 정리·선택·설치하고 전용 .EXE 실행 파일로 만드는 전체 과정을 단계별로 안내합니다.',
    helpGoLauncherBtn: '런처로 돌아가기',
    helpGoBuildBtn: '.EXE 패키지 빌드 바로가기',
    helpSteps: [
      {
        stepNumber: 'STEP 01',
        emoji: '💾',
        title: '설치 드라이브 및 루트 폴더 경로 지정',
        summary:
          '설치 프로그램이 보관된 USB, PE RAM 드라이브 또는 보조 파티션(예: D:\\Installers)을 상단 경로 입력창에 지정합니다.',
        bullets: [
          '상단 툴바의 빠른 버튼(D:\\, X:\\ (PE), .\\ (상대))으로 상황에 맞는 기본 경로를 즉시 전환할 수 있습니다.',
          '포터블 USB나 멀티부팅 디스크에서는 드라이브 문자가 바뀔 수 있으므로 .\\Installers 상대 경로를 권장합니다.',
        ],
        codeHint: 'D:\\Installers\\1. 브라우저\\ChromeSetup.exe',
      },
      {
        stepNumber: 'STEP 02',
        emoji: '📂',
        title: '로컬 폴더 스캔 또는 서브폴더 · 프로그램 추가',
        summary:
          '기존에 모아둔 설치 파일 폴더를 자동으로 불러오거나, 기본 6개 분류 외에 새로운 서브폴더와 프로그램을 자유롭게 추가합니다.',
        bullets: [
          'Chrome/Edge에서 [로컬 폴더 스캔]을 누르면 실제 PC 폴더 안의 단일 실행 파일(.exe/.msi)은 물론 프로그램 하위 폴더 안의 설치 파일까지 자동으로 읽어 추가합니다.',
          '[서브폴더 추가]로 새 카테고리를 만들고, [프로그램 추가]에서 파일명(Setup.exe), 포터블 파일, 또는 폴더\\파일(예: 포토샵\\Set-up.exe) 경로를 등록할 수 있습니다.',
          '실제 WinAppSetupLauncher.exe 실행 시 단일 파일·포터블·폴더 내 설치 파일을 자동 탐색하므로 폴더 채로 복사해 두어도 정확히 찾아 실행합니다.',
        ],
      },
      {
        stepNumber: 'STEP 03',
        emoji: '☑️',
        title: '체크박스 일괄 설치 또는 파일 클릭 단독 실행',
        summary:
          '설치할 프로그램만 체크한 뒤 [선택 항목 설치] 버튼을 누르거나, 목록의 실행 파일명·[단독 실행] 버튼을 눌러 바로 실행합니다.',
        bullets: [
          '좌측 서브폴더 메뉴에서 분류별로 빠르게 필터링하거나 상단 검색창에서 이름·.exe 파일명으로 찾을 수 있습니다.',
          '[현재 목록 전체 선택] 버튼으로 보고 있는 카테고리만 한 번에 체크/해제할 수 있습니다.',
          '[무인(자동) 설치 인자 적용]을 켜면 각 프로그램에 저장된 자동 설치 스위치(/S, /silent 등)를 함께 전달합니다.',
        ],
      },
      {
        stepNumber: 'STEP 04',
        emoji: '🌓',
        title: '화이트/다크 모드 및 한글/영문 환경 전환',
        summary:
          '작업 환경과 조명 상태에 따라 상단 툴바에서 테마와 언어를 즉시 바꿀 수 있으며 설정이 자동 저장됩니다.',
        bullets: [
          '화이트/다크 모드는 입체감이 살아있는 엠보싱 UI와 영역별 구분 배경색을 유지하면서 높은 가독성을 제공합니다.',
          '설정한 테마, 언어, 커스텀 목록은 내보내는 Windows .EXE 런처에도 그대로 기본값으로 반영됩니다.',
        ],
      },
      {
        stepNumber: 'STEP 05',
        emoji: '⚙️',
        title: '실제 Windows용 .EXE 실행파일 생성 및 사용',
        summary:
          '상단의 [.EXE 실행파일 빌드] 버튼을 눌러 패키지를 내려받은 뒤 Windows PC에서 1클릭 배치 파일로 네이티브 .EXE를 빌드합니다.',
        bullets: [
          'WinAppSetupLauncher_Package.zip을 USB 또는 보조 드라이브에 압축 해제한 뒤 Build_Launcher_EXE.bat를 더블 클릭하세요.',
          'Windows 10/11 기본 내장 .NET 컴파일러(csc.exe)가 자동으로 WinAppSetupLauncher.exe와 Installers 하위 폴더들을 생성합니다.',
          '만약 .NET 컴파일러가 없는 초경량 Windows PE 환경이라면 함께 포함된 WinAppSetupLauncher.ps1을 PowerShell로 바로 실행할 수 있습니다.',
        ],
        codeHint: 'Build_Launcher_EXE.bat  →  WinAppSetupLauncher.exe 생성 및 실행',
      },
    ],
    helpTipsTitle: '실전 활용 팁 (PE · 멀티부팅 환경)',
    helpTips: [
      {
        title: '폴더만 먼저 빠르게 만들고 싶을 때',
        desc: '[폴더 · 목록 관리] 탭의 [폴더 생성 배치(.bat) 복사] 또는 패키지 안의 Create_Folders.bat를 실행하면 6개 이상 서브폴더가 한 번에 생성됩니다.',
      },
      {
        title: '새 .exe 파일이나 프로그램 폴더를 넣었을 때',
        desc: '단일 포터블 .exe는 물론 폴더 내부에 설치 파일(예: 한컴오피스\\Install.exe, 포토샵\\Set-up.exe)이 있는 경우에도 WinAppSetupLauncher.exe가 실행 시 및 설치 시 자동으로 찾아 실행합니다.',
      },
      {
        title: '관리자 권한으로 설치가 필요한 경우',
        desc: '드라이버(EasyDrv)나 오피스 설치 시에는 WinAppSetupLauncher.exe를 마우스 오른쪽 버튼 → [관리자 권한으로 실행]으로 구동하세요.',
      },
    ],
    helpFlagsTitle: '주요 설치기 무인(자동) 설치 스위치 참고표',
    helpFlagsSubtitle:
      '프로그램 추가/편집 시 설치 파일 종류에 맞는 무인 설치 인자를 입력하면 클릭 없는 연속 설치가 가능합니다.',
    helpFlagsColTool: '설치기 유형',
    helpFlagsColSwitch: '대표 무인 옵션',
    helpFlagsColNote: '적용 예시 프로그램',
    helpFlagsRows: [
      { tool: 'NSIS / 일반 Setup', sw: '/S', note: '7-Zip, Bandizip, PotPlayer, KakaoTalk, EasyDrv' },
      { tool: 'Inno Setup', sw: '/VERYSILENT /NORESTART', note: 'VS Code, 그래픽·유틸리티 인스톨러 다수' },
      { tool: 'Mozilla Firefox', sw: '-ms', note: 'Firefox Setup.exe' },
      { tool: 'Windows Installer (.msi)', sw: '/qn /norestart', note: 'MSI 패키지형 드라이버 및 기업용 오피스' },
      { tool: 'Chrome / Edge / Whale', sw: '/silent /install', note: 'Google Chrome, Microsoft Edge, Naver Whale' },
    ],
    dragHandleLabel: '드래그하여 순서 변경 또는 왼쪽 카테고리로 이동',
    dragDropHint: '드래그하여 순서·카테고리 이동',
    dragMovedToCategory: '카테고리로 이동했습니다.',
    dragReorderedNotice: '프로그램 순서가 변경되었습니다.',
    dragCategoryReorderedNotice: '서브폴더 순서가 변경되었습니다.',
    installDelayLabel: '설치 지연 (초)',
    installDelayDesc:
      '여러 프로그램을 연속 설치할 때 각 설치 사이의 정리·대기 시간을 확보하여 설치기 잠금 및 경쟁 조건을 방지합니다.',
    installDelayUnit: '초',
    installDelayWaiting: '다음 설치 전 정리·대기 중',
    installDelaySingleNote:
      '2개 이상 일괄 설치 대기열을 실행할 때 항목 사이에 지연 시간이 적용됩니다.',
    installRerunBtn: '대기열 다시 실행',
    installOverallProgressLabel: '프로그램 설치 진행률',
    helpSysPrepBadge: '시스템 준비',
    helpSysPrepTitle: '대규모 일괄 설치 전 Windows 시스템 복원 지점 생성',
    helpSysPrepDesc:
      '여러 드라이버와 대용량 소프트웨어를 일괄 설치하기 전에는 시스템 설정 변경이나 드라이버 충돌에 대비해 Windows 시스템 복원 지점을 먼저 생성해 두는 것을 권장합니다.',
    helpSysPrepSteps: [
      '아래 [Windows 시스템 속성 열기] 버튼(또는 Win + R → SystemPropertiesProtection.exe)을 통해 시스템 보호 탭을 엽니다.',
      '시스템 드라이브(보통 로컬 디스크 C:)의 보호 설정이 [사용]인지 확인한 뒤 [만들기...] 버튼을 누릅니다.',
      '예: "WinAppSetup 일괄 설치 전" 같은 설명을 입력하고 복원 지점을 생성한 뒤 일괄 설치를 시작하세요.',
    ],
    helpSysPrepOpenBtn: 'Windows 시스템 속성 열기',
    helpSysPrepDownloadBatBtn: '실행 파일 (.bat) 받기',
    helpSysPrepCmdCopied:
      'SystemPropertiesProtection.exe 명령어가 복사되었습니다. Win + R 실행 창에 붙여넣거나 오른쪽 .bat 파일을 실행하면 Windows 시스템 속성(시스템 보호) 창이 바로 열립니다.',
    helpSysPrepCommandHint: 'Win + R  →  SystemPropertiesProtection.exe (또는 sysdm.cpl)',
    switchRefBtn: '스위치 빠른 참조',
    switchRefTitle: '무인 설치 스위치 빠른 참조',
    switchRefSubtitle:
      'Inno Setup, Nullsoft(NSIS), MSI 등 설치기 형식별 대표 스위치를 확인하고 클릭 한 번으로 바로 적용하세요.',
    switchRefApplyBtn: '적용',
    switchRefAppliedBadge: '적용됨',
    switchRefHint:
      '팁: DIE(Detect It Easy) 프로그램으로 .exe를 확인하면 실행 없이 NSIS·Inno Setup 등 설치기 종류를 바로 구분할 수 있습니다.',
    testRunBtn: '테스트 실행',
    testRunPreviewBtn: '테스트 실행 (로그)',
    testRunModalTitle: '테스트 실행 로그 미리보기',
    testRunModalSubtitle:
      '실제 설치 파일을 실행하지 않고 명령줄·매개변수·설치 지연 구성을 검증합니다.',
    testRunLogHeading: '실행 로그 미리보기 (Dry-Run)',
    testRunDoneBadge: '검증 완료',
    testRunNoteDryRun:
      '테스트 실행 모드(Dry-Run)입니다. 시스템 변경 없이 실제 전달될 실행 명령과 무인 자동 설치 매개변수의 유효성을 미리 확인합니다.',
    copyLogBtn: '로그 복사',
    copiedLogBtn: '복사됨',
    extractExeIconBtn: '.EXE 아이콘 추출',
    extractExeIconEmpty: '이 파일에서 추출 가능한 .EXE 아이콘을 찾지 못했습니다.',
    restoreEmojiBtn: '이모지 사용',
    quickFilterLabel: '빠른 카테고리',
    installEtaLabel: '남은 예상 시간',
    installEtaCalculating: '계산 중...',
    installEtaRemainingSuffix: '남음',
    installElapsedLabel: '경과',
    installCompletedInLabel: '총 소요 시간',
    exportJsonBtn: 'JSON 내보내기',
    importJsonBtn: 'JSON 가져오기',
    exportJsonNotice: '전체 런처 구성(카테고리, 프로그램, 경로)을 JSON 백업 파일로 내보냈습니다.',
    importJsonSuccess: 'JSON 구성을 성공적으로 가져왔습니다',
    importJsonErrorInvalid: '올바른 WinAppSetup JSON 구성 파일이 아닙니다. 파일 형식과 구조를 확인하세요.',
    importJsonErrorEmpty: '가져온 JSON 파일에 유효한 카테고리 정보가 없습니다.',
    pcSearchPlaceholder: '내 PC 다운로드/폴더 내 설치 파일·폴더 검색 (예: Chrome, Kakao, 7z)...',
    pcSearchFolderBtn: 'PC 폴더 검색',
    pcSearchScanningLabel: '검색 중...',
    pcSearchClearBtn: '초기화',
    searchResetBtn: '초기화',
    pcSearchResultsHint: '항목을 상단 빠른 카테고리 또는 좌측 서브폴더로 드래그 앤 드롭하세요',
    pcSearchEmptyDropHint: 'PC 폴더를 선택하거나 탐색기에서 설치 폴더·실행 파일을 이곳 또는 카테고리에 드래그 앤 드롭하세요.',
    pcSearchNoMatch: '검색어와 일치하는 PC 설치 폴더나 실행 파일이 없습니다.',
    pcSearchFolderTag: '폴더',
    pcSearchFileTag: '파일',
    pcSearchAddedNotice: '카테고리에 추가했습니다.',
  },
  en: {
    appTitle: 'WinAppSetup',
    navLauncher: 'App Launcher',
    navStructure: 'Folders & Catalog',
    navBuild: 'Build .EXE',
    navHelp: 'Help',
    installSelectedBtn: 'Install Selected',
    heroHeadline: 'Windows Post-Install All-in-One Launcher',
    heroSubtitle:
      'Point to your installer directory on PE, multiboot, or a secondary drive. Check only the apps you need for batch installation, or click any executable directly.',
    rootPathLabel: 'Root Installer Directory',
    rootPathPlaceholder: 'D:\\Installers',
    scanFolderBtn: 'Scan Local Folder',
    scanUnsupported: 'Folder scanning requires Chrome or Edge on desktop.',
    scanComplete: 'Folder scan complete: executables synced.',
    addCategoryBtn: 'Add Subfolder',
    addProgramBtn: 'Add Program',
    resetDefaultsBtn: 'Reset Defaults',
    exportZipBtn: 'Download .EXE Package (.zip)',
    allCategories: 'All Programs',
    categoriesTitle: 'Subfolders',
    searchPlaceholder: 'Search program or .exe filename...',
    selectAllVisible: 'Select All Visible',
    deselectAllVisible: 'Deselect All Visible',
    selectedCountLabel: 'Total Selected Items',
    programsCountUnit: ' items',
    colCheck: 'Select',
    colProgram: 'Program',
    colFolder: 'Subfolder',
    colExecutable: 'Installer Executable',
    colAction: 'Actions',
    runNowBtn: 'Run File',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    emptyTitle: 'No matching installers found',
    emptyDesc: 'Clear your search filter or add a new program to this subfolder.',
    emptyResetBtn: 'Clear Filters',
    themeLight: 'Light',
    themeDark: 'Dark',
    langKo: '한글',
    langEn: 'English',
    silentModeLabel: 'Use silent install flags',
    silentModeHint: 'Appends configured unattended switches during batch installation.',
    modalAddCategoryTitle: 'Add New Subfolder',
    modalEditCategoryTitle: 'Edit Subfolder',
    categoryOrderLabel: 'Order',
    categoryEmojiLabel: 'Emoji Icon',
    categoryFolderLabel: 'Disk Folder Name',
    categoryNameKoLabel: 'Category Name (Korean)',
    categoryNameEnLabel: 'Category Name (English)',
    categoryDescKoLabel: 'Description (Korean)',
    categoryDescEnLabel: 'Description (English)',
    modalAddProgramTitle: 'Add New Program',
    modalEditProgramTitle: 'Edit Program',
    programCategoryLabel: 'Target Subfolder',
    programEmojiLabel: 'Emoji Icon',
    programNameKoLabel: 'Program Name (Korean)',
    programNameEnLabel: 'Program Name (English)',
    programExeLabel: 'Executable or Folder\\Setup (.exe / .msi / Folder)',
    programArgsLabel: 'Silent Flags (Optional)',
    programDescKoLabel: 'Description (Korean)',
    programDescEnLabel: 'Description (English)',
    saveBtn: 'Save',
    cancelBtn: 'Cancel',
    closeBtn: 'Close',
    installModalTitle: 'Batch Installation Runner',
    installModalSingleTitle: 'Direct Executable Launch',
    installModalSubtitle: 'Executing selected installers sequentially.',
    installStatusPending: 'Queued',
    installStatusRunning: 'Installing',
    installStatusCompleted: 'Completed',
    installAllDone: 'All queued installation tasks finished.',
    installNoteWebSandbox:
      'In web preview mode, execution order and command lines are simulated safely. To run actual .exe installers on Windows/PE, download the WinAppSetupLauncher.exe package from the Build .EXE tab.',
    structureTitle: 'Drive Folder Structure & Catalog Manager',
    structureSubtitle:
      'Review the folder layout for PE, USB, or secondary drives and freely add or organize subfolders and installers.',
    structureTreeHeading: 'Directory Tree Preview',
    structureCopyBatBtn: 'Copy Folder Setup (.bat)',
    structureCopied: 'Copied',
    buildTitle: 'Windows Executable (.exe) Build Package',
    buildSubtitle:
      'Download a self-contained Windows native launcher package pre-configured with your subfolders, programs, theme, and language settings.',
    buildDownloadZipBtn: 'Download Complete .EXE Package (.zip)',
    buildDownloadCsBtn: 'WinAppSetupLauncher.cs',
    buildDownloadBatBtn: 'Build_Launcher_EXE.bat',
    buildDownloadPs1Btn: 'WinAppSetupLauncher.ps1 (PE Ready)',
    buildStep1Title: '1. Extract the Package',
    buildStep1Desc:
      'Unzip the downloaded bundle into the root installer directory on your USB, PE drive, or secondary partition.',
    buildStep2Title: '2. Run Build_Launcher_EXE.bat',
    buildStep2Desc:
      'Compiles WinAppSetupLauncher.exe in 2 seconds using Windows built-in .NET compiler (csc.exe) with zero external dependencies and creates all subfolders.',
    buildStep3Title: '3. Drop Installers & Launch',
    buildStep3Desc:
      'Drop standalone/portable .exe files or program folders (e.g. Photoshop\\Set-up.exe) inside 1. Browser through 6. Utilities, then double-click WinAppSetupLauncher.exe to auto-detect and install.',
    buildPreviewSourceTitle: 'Generated Artifact Preview',
    deleteCategoryConfirm: 'Delete this subfolder and all programs inside it?',
    validationRequired: 'Please fill in all required fields.',
    completedBadge: 'Installed',
    drivePresetPe: 'X:\\ (PE)',
    drivePresetD: 'D:\\',
    drivePresetRelative: '.\\',
    helpTitle: 'How to Use Windows Post-Install All-in-One Launcher',
    helpSubtitle:
      'A complete step-by-step guide to organizing your installer drive, selecting apps, customizing folders, and compiling your native WinAppSetupLauncher.exe for Windows or PE.',
    helpGoLauncherBtn: 'Back to Launcher',
    helpGoBuildBtn: 'Go to Build .EXE',
    helpSteps: [
      {
        stepNumber: 'STEP 01',
        emoji: '💾',
        title: 'Set Your Drive & Root Installer Folder',
        summary:
          'Enter the root path where your setup packages live on a USB stick, PE environment, or secondary partition (such as D:\\Installers).',
        bullets: [
          'Use the quick path presets (D:\\, X:\\ (PE), .\\) in the toolbar to switch common Windows & PE locations instantly.',
          'For portable multiboot drives where drive letters change across PCs, keep the relative .\\Installers path.',
        ],
        codeHint: 'D:\\Installers\\1. 브라우저\\ChromeSetup.exe',
      },
      {
        stepNumber: 'STEP 02',
        emoji: '📂',
        title: 'Scan Local Folders or Add Custom Categories & Apps',
        summary:
          'Import existing installers directly from disk or expand beyond the 6 default categories with your own subfolders and executables.',
        bullets: [
          'Click [Scan Local Folder] in Chrome or Edge to detect both direct .exe/.msi files and installer executables inside nested program folders automatically.',
          'Use [Add Subfolder] and [Add Program] to register standalone files, portable apps, or folder paths like Photoshop\\Set-up.exe.',
          'At runtime, WinAppSetupLauncher.exe automatically locates matching executables whether stored directly or inside a dedicated program subfolder.',
        ],
      },
      {
        stepNumber: 'STEP 03',
        emoji: '☑️',
        title: 'Run Batch Checkbox Installs or Single-Click Launch',
        summary:
          'Check only the programs you need and click [Install Selected], or click any executable filename / [Run File] button to launch it immediately.',
        bullets: [
          'Filter quickly using the emoji subfolder sidebar or search by app name and .exe filename.',
          'Toggle [Select All Visible] to check or clear an entire category with a single click.',
          'Enable [Use silent install flags] to pass unattended switches (/S, /silent, etc.) during batch installs.',
        ],
      },
      {
        stepNumber: 'STEP 04',
        emoji: '🌓',
        title: 'Switch Light/Dark Embossed Theme & Korean/English',
        summary:
          'Toggle between tactile Light and Dark embossed modes or Korean and English interfaces anytime from the top control strip.',
        bullets: [
          'Each workspace zone uses tuned surface tints and crisp bevel contrast so labels remain effortless to read in bright offices or dim PE consoles.',
          'Your selected theme, language, and custom catalog are saved locally and bundled into your exported Windows package.',
        ],
      },
      {
        stepNumber: 'STEP 05',
        emoji: '⚙️',
        title: 'Build & Run Native WinAppSetupLauncher.exe on Windows',
        summary:
          'Open the [Build .EXE] tab, download WinAppSetupLauncher_Package.zip, and generate a standalone Windows executable in seconds.',
        bullets: [
          'Extract the ZIP onto your USB or installer drive and double-click Build_Launcher_EXE.bat.',
          'Windows built-in .NET compiler (csc.exe) compiles WinAppSetupLauncher.exe with zero external tools and creates all configured subfolders.',
          'In minimal Windows PE environments without .NET compilation, launch WinAppSetupLauncher.ps1 directly with PowerShell.',
        ],
        codeHint: 'Build_Launcher_EXE.bat  →  Compiles & launches WinAppSetupLauncher.exe',
      },
    ],
    helpTipsTitle: 'Practical Tips for Windows PE & Multiboot',
    helpTips: [
      {
        title: 'Create the Folder Tree in One Click',
        desc: 'Copy Create_Folders.bat from Folders & Catalog (or run it from the ZIP) to generate all subfolder directories automatically.',
      },
      {
        title: 'Auto-Discovery for Single Files & App Folders',
        desc: 'WinAppSetupLauncher.exe automatically scans category subfolders at startup and locates both single portable .exe files and installers nested inside program folders (e.g. Office\\setup.exe).',
      },
      {
        title: 'Run Elevated for Drivers & Office',
        desc: 'Right-click WinAppSetupLauncher.exe and choose Run as Administrator when installing hardware drivers or system-wide Office suites.',
      },
    ],
    helpFlagsTitle: 'Common Silent Install Flags Reference',
    helpFlagsSubtitle:
      'Use these unattended flags when adding custom installers for hands-free batch installation.',
    helpFlagsColTool: 'Installer Type',
    helpFlagsColSwitch: 'Typical Silent Flag',
    helpFlagsColNote: 'Example Apps',
    helpFlagsRows: [
      { tool: 'NSIS / Standard Setup', sw: '/S', note: '7-Zip, Bandizip, PotPlayer, KakaoTalk, EasyDrv' },
      { tool: 'Inno Setup', sw: '/VERYSILENT /NORESTART', note: 'VS Code and many desktop utilities' },
      { tool: 'Mozilla Firefox', sw: '-ms', note: 'Firefox Setup.exe' },
      { tool: 'Windows Installer (.msi)', sw: '/qn /norestart', note: 'MSI driver packages and enterprise suites' },
      { tool: 'Chrome / Edge / Whale', sw: '/silent /install', note: 'Google Chrome, Microsoft Edge, Naver Whale' },
    ],
    dragHandleLabel: 'Drag to reorder or drop onto a subfolder',
    dragDropHint: 'Drag rows to reorder or move categories',
    dragMovedToCategory: 'Moved to category:',
    dragReorderedNotice: 'Program order updated.',
    dragCategoryReorderedNotice: 'Subfolder order updated.',
    installDelayLabel: 'Install Delay (sec)',
    installDelayDesc:
      'Adds a cleanup cooldown between queued installers so Windows Installer locks and background services settle without race conditions.',
    installDelayUnit: 's',
    installDelayWaiting: 'Cleanup wait before next install',
    installDelaySingleNote:
      'Applies between consecutive items whenever 2 or more apps are queued.',
    installRerunBtn: 'Re-run Queue',
    installOverallProgressLabel: 'Installation Progress',
    helpSysPrepBadge: 'SYSTEM PREPARATION',
    helpSysPrepTitle: 'Create a Windows System Restore Point Before Batch Installs',
    helpSysPrepDesc:
      'Before running a large batch installation of hardware drivers, office suites, and system utilities, create a Windows System Restore Point so you can roll back cleanly if any conflict occurs.',
    helpSysPrepSteps: [
      'Click [Open Windows System Properties] below (or press Win + R and run SystemPropertiesProtection.exe) to jump straight to the System Protection tab.',
      'Ensure Protection is enabled for your system drive (usually Local Disk C:), then click [Create...].',
      'Enter a label such as "Before WinAppSetup Batch", wait for confirmation, and then begin your batch install.',
    ],
    helpSysPrepOpenBtn: 'Open Windows System Properties',
    helpSysPrepDownloadBatBtn: 'Download Script (.bat)',
    helpSysPrepCmdCopied:
      'Copied SystemPropertiesProtection.exe to clipboard. Press Win + R and paste, or run the downloaded .bat helper to open Windows System Properties directly.',
    helpSysPrepCommandHint: 'Win + R  →  SystemPropertiesProtection.exe (or sysdm.cpl)',
    switchRefBtn: 'Switch Reference',
    switchRefTitle: 'Silent Switch Quick Reference',
    switchRefSubtitle:
      'Browse common unattended switches for Inno Setup, Nullsoft (NSIS), MSI, and more — click any row to apply.',
    switchRefApplyBtn: 'Apply',
    switchRefAppliedBadge: 'Applied',
    switchRefHint:
      'Tip: Inspect .exe files with DIE (Detect It Easy) to identify NSIS, Inno Setup, etc. without running them.',
    testRunBtn: 'Test Run',
    testRunPreviewBtn: 'Test Run (Log)',
    testRunModalTitle: 'Test Execution Log Preview',
    testRunModalSubtitle:
      'Simulates execution order and validates silent flags without modifying your system.',
    testRunLogHeading: 'Execution Log Preview (Dry-Run)',
    testRunDoneBadge: 'Verified',
    testRunNoteDryRun:
      'Dry-Run Test Mode: verifies the exact command lines, silent switches, and delay sequence without launching any installers.',
    copyLogBtn: 'Copy Log',
    copiedLogBtn: 'Copied',
    extractExeIconBtn: 'Extract .EXE Icon',
    extractExeIconEmpty: 'No embedded .EXE icon was found in the selected file.',
    restoreEmojiBtn: 'Use Emoji',
    quickFilterLabel: 'Quick Filter',
    installEtaLabel: 'Est. Remaining',
    installEtaCalculating: 'Calculating...',
    installEtaRemainingSuffix: 'left',
    installElapsedLabel: 'Elapsed',
    installCompletedInLabel: 'Completed in',
    exportJsonBtn: 'Export JSON',
    importJsonBtn: 'Import JSON',
    exportJsonNotice: 'Exported full launcher configuration (categories, programs, and paths) to JSON.',
    importJsonSuccess: 'Imported launcher configuration from JSON',
    importJsonErrorInvalid: 'Invalid WinAppSetup JSON configuration file. Please check the JSON format.',
    importJsonErrorEmpty: 'The selected JSON file contains no valid categories.',
    pcSearchPlaceholder: 'Search downloaded installers or folders on this PC (e.g. Chrome, 7z)...',
    pcSearchFolderBtn: 'Search PC Folder',
    pcSearchScanningLabel: 'Scanning...',
    pcSearchClearBtn: 'Reset',
    searchResetBtn: 'Reset',
    pcSearchResultsHint: 'Drag items onto Quick Filter pills above or Subfolders on the left',
    pcSearchEmptyDropHint: 'Pick a PC folder (e.g. Downloads) or drop installer folders/files from Explorer here or onto any category.',
    pcSearchNoMatch: 'No matching PC installer folders or files found.',
    pcSearchFolderTag: 'Folder',
    pcSearchFileTag: 'File',
    pcSearchAddedNotice: 'added to category.',
  },
};
