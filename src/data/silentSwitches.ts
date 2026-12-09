export interface SilentSwitchPreset {
  id: string;
  engineKo: string;
  engineEn: string;
  flag: string;
  flagDisplayKo?: string;
  flagDisplayEn?: string;
  examplesKo: string;
  examplesEn: string;
  tooltipKo: string;
  tooltipEn: string;
}

export const SILENT_SWITCH_PRESETS: SilentSwitchPreset[] = [
  {
    id: 'nsis',
    engineKo: 'Nullsoft (NSIS)',
    engineEn: 'Nullsoft (NSIS)',
    flag: '/S',
    examplesKo: '7-Zip, 반디집, 팟플레이어, 카카오톡',
    examplesEn: '7-Zip, Bandizip, PotPlayer, KakaoTalk',
    tooltipKo:
      'NSIS 설치기는 대소문자를 구분하므로 반드시 대문자 /S를 입력해야 합니다. (소문자 /s는 무시됨)',
    tooltipEn:
      'NSIS installers are case-sensitive and require uppercase /S (lowercase /s is ignored).',
  },
  {
    id: 'inno',
    engineKo: 'Inno Setup',
    engineEn: 'Inno Setup',
    flag: '/VERYSILENT /NORESTART',
    examplesKo: 'VS Code, RocketDock, Uninstall Tool 등',
    examplesEn: 'VS Code, RocketDock, Uninstall Tool, utilities',
    tooltipKo:
      '완전 숨김 설치는 /VERYSILENT, 진행 막대만 표시하려면 /SILENT를 사용하세요. /NORESTART는 자동 재부팅을 방지합니다.',
    tooltipEn:
      'Use /VERYSILENT for fully hidden setup or /SILENT to show progress only. /NORESTART prevents automatic rebooting.',
  },
  {
    id: 'msi',
    engineKo: 'Windows Installer (.msi)',
    engineEn: 'Windows Installer (.msi)',
    flag: '/qn /norestart',
    examplesKo: 'MSI 드라이버 패키지, 기업용 오피스·런타임',
    examplesEn: 'MSI driver packages, enterprise office & runtimes',
    tooltipKo:
      '.msi 파일은 런처가 msiexec.exe로 자동 실행합니다. /qn은 창 없이 설치, /qb는 기본 진행률 바만 표시합니다.',
    tooltipEn:
      '.msi files are launched automatically via msiexec.exe. Use /qn for silent UI or /qb for a minimal progress bar.',
  },
  {
    id: 'silent',
    engineKo: '경량 / 전용 Setup (/silent)',
    engineEn: 'Lightweight / Custom Setup (/silent)',
    flag: '/silent',
    examplesKo: 'StartAllBack 등 경량 단일 설치 파일',
    examplesEn: 'StartAllBack and lightweight standalone setups',
    tooltipKo:
      '간단한 전용 설치기에서 자주 사용합니다. 필요에 따라 관리자 권한이나 설치기별 추가 옵션을 병행하세요.',
    tooltipEn:
      'Used by many lightweight standalone installers. Combine with installer-specific options if supported.',
  },
  {
    id: 'chromium',
    engineKo: 'Chrome / Edge / Whale',
    engineEn: 'Chrome / Edge / Whale',
    flag: '/silent /install',
    examplesKo: 'Google Chrome, Microsoft Edge, 네이버 웨일',
    examplesEn: 'Google Chrome, Microsoft Edge, Naver Whale',
    tooltipKo:
      'Chromium 기반 웹 브라우저 공식 오프라인/온라인 설치 파일의 무인 설치 표준 스위치입니다.',
    tooltipEn:
      'Standard unattended switch for Chromium-based browser offline and online installers.',
  },
  {
    id: 'installshield',
    engineKo: 'InstallShield',
    engineEn: 'InstallShield',
    flag: '/s',
    examplesKo: 'InstallShield 기반 Setup.exe 패키지',
    examplesEn: 'InstallShield-packaged Setup.exe installers',
    tooltipKo:
      '일반 InstallShield는 소문자 /s를 사용합니다. 내부에 MSI를 감싼 패키지라면 /s /v"/qn" 형태가 필요할 수 있습니다.',
    tooltipEn:
      'Standard InstallShield uses lowercase /s. If wrapped around an MSI payload, try /s /v"/qn".',
  },
  {
    id: 'firefox',
    engineKo: 'Mozilla Firefox',
    engineEn: 'Mozilla Firefox',
    flag: '-ms',
    examplesKo: 'Firefox Setup.exe',
    examplesEn: 'Firefox Setup.exe',
    tooltipKo:
      'Mozilla Firefox Windows 설치 실행 파일 전용 무인 설치(-ms) 스위치입니다.',
    tooltipEn:
      'Official Mozilla Firefox Windows installer silent switch (-ms).',
  },
  {
    id: 'wix',
    engineKo: 'WiX / .NET Bootstrapper',
    engineEn: 'WiX / .NET Bootstrapper',
    flag: '/quiet /norestart',
    examplesKo: '.NET 런타임, Visual C++ 재배포 패키지',
    examplesEn: '.NET Runtimes, Visual C++ Redistributables',
    tooltipKo:
      'Microsoft WiX Burn 및 최신 Visual C++ / .NET 설치 프로그램에서 사용하는 무인 설치 옵션입니다.',
    tooltipEn:
      'Standard quiet switch for WiX Burn and modern Microsoft Visual C++ / .NET installers.',
  },
  {
    id: 'portable',
    engineKo: '포터블 / 스크립트 (.cmd·.bat)',
    engineEn: 'Portable / Script (.cmd, .bat)',
    flag: '',
    flagDisplayKo: '비우기 (인자 없음)',
    flagDisplayEn: 'Clear (No flags)',
    examplesKo: 'AcrobatProPortable, MAS_AIO.cmd 등',
    examplesEn: 'AcrobatProPortable, MAS_AIO.cmd, etc.',
    tooltipKo:
      '설치 과정 없이 바로 실행되는 포터블 앱이나 배치 스크립트는 무인 설치 인자를 비워 두어야 정상 동작합니다.',
    tooltipEn:
      'Portable executables and batch scripts launch directly without installation; keep silent flags empty.',
  },
];
