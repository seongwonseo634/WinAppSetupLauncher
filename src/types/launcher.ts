export type Language = 'ko' | 'en';

export type ThemeMode = 'light' | 'dark';

export type WorkspaceTab = 'launcher' | 'structure' | 'build' | 'help';

export interface CategoryFolder {
  id: string;
  order: number;
  emoji: string;
  folderName: string;
  nameKo: string;
  nameEn: string;
  descriptionKo: string;
  descriptionEn: string;
}

export interface ProgramItem {
  id: string;
  categoryId: string;
  emoji: string;
  nameKo: string;
  nameEn: string;
  exeName: string;
  silentArgs: string;
  descriptionKo: string;
  descriptionEn: string;
  checked: boolean;
  useFileIcon?: boolean;
  iconDataUrl?: string;
  isAutoScanned?: boolean;
}

export interface LauncherConfig {
  rootFolder: string;
  categories: CategoryFolder[];
  programs: ProgramItem[];
}

export type InstallStepStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface InstallQueueItem {
  programId: string;
  emoji: string;
  iconDataUrl?: string;
  nameKo: string;
  nameEn: string;
  exePath: string;
  commandLine: string;
  silentArgs: string;
  status: InstallStepStatus;
  progress?: number;
}

export interface ScannedFileEntry {
  folderName: string;
  fileName: string;
  displayName?: string;
  iconDataUrl?: string;
}
