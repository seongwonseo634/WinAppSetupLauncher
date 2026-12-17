import { EMOJI_PNG_BASE64 } from '../data/emojiSprites';
import type { Language, LauncherConfig, ThemeMode } from '../types/launcher';
import { sortCategories } from './launcherLogic';

function escapeCSharp(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    const code = value.charCodeAt(i);
    if (ch === '\\') {
      out += '\\\\';
    } else if (ch === '"') {
      out += '\\"';
    } else if (ch === '\r' || ch === '\n') {
      out += ' ';
    } else if (code > 127) {
      out += '\\u' + code.toString(16).padStart(4, '0');
    } else {
      out += ch;
    }
  }
  return out;
}

function escapeBatch(value: string): string {
  return value.replace(/"/g, '');
}

export function generateLauncherConfigJson(
  config: LauncherConfig,
  theme: ThemeMode,
  language: Language
): string {
  return JSON.stringify(
    {
      rootFolder: config.rootFolder,
      defaultTheme: theme,
      defaultLanguage: language,
      categories: sortCategories(config.categories),
      programs: config.programs,
    },
    null,
    2
  );
}

export function generateFolderSetupBatch(config: LauncherConfig): string {
  const categories = sortCategories(config.categories);
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    'setlocal enabledelayedexpansion',
    'set "ROOT=%~dp0Installers"',
    'echo Creating installer directory structure under "%ROOT%"...',
    'if not exist "%ROOT%" mkdir "%ROOT%"',
  ];

  for (const cat of categories) {
    lines.push(`if not exist "%ROOT%\\${escapeBatch(cat.folderName)}" mkdir "%ROOT%\\${escapeBatch(cat.folderName)}"`);
  }

  lines.push('echo Done! Place your .exe/.msi files inside each subfolder.');
  lines.push('pause');
  return lines.join('\r\n');
}

export function generateBuildExeBatch(config: LauncherConfig): string {
  const categories = sortCategories(config.categories);
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    'setlocal',
    'pushd "%~dp0"',
    'echo ============================================================',
    'echo   WinAppSetup Launcher - Native Windows .EXE Builder',
    'echo ============================================================',
    'echo.',
    'if not exist "%~dp0Installers" mkdir "%~dp0Installers"',
    ...categories.map(
      (cat) =>
        `if not exist "%~dp0Installers\\${escapeBatch(cat.folderName)}" mkdir "%~dp0Installers\\${escapeBatch(cat.folderName)}"`
    ),
    'set "CSC=%SystemRoot%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"',
    'if not exist "%CSC%" set "CSC=%SystemRoot%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"',
    'if not exist "%CSC%" (',
    '  echo [ERROR] .NET Framework 4.x csc.exe was not found.',
    '  echo You can still run WinAppSetupLauncher.ps1 directly via PowerShell!',
    '  popd',
    '  pause',
    '  exit /b 1',
    ')',
    'echo Compiling WinAppSetupLauncher.cs -> WinAppSetupLauncher.exe ...',
    '"%CSC%" /nologo /target:winexe /codepage:65001 /utf8output /out:"%~dp0WinAppSetupLauncher.exe" /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll "%~dp0WinAppSetupLauncher.cs"',
    'if errorlevel 1 (',
    '  echo.',
    '  echo [ERROR] Compilation failed. Check the compiler error above.',
    '  popd',
    '  pause',
    '  exit /b 1',
    ')',
    'echo.',
    'echo [SUCCESS] Created "%~dp0WinAppSetupLauncher.exe"',
    'echo Launching WinAppSetupLauncher.exe...',
    'start "" "%~dp0WinAppSetupLauncher.exe"',
    'popd',
  ];
  return lines.join('\r\n') + '\r\n';
}

export function generateWinFormsCSharpCode(
  config: LauncherConfig,
  defaultTheme: ThemeMode,
  defaultLang: Language
): string {
  const categories = sortCategories(config.categories);
  const catInitLines = categories
    .map(
      (c) =>
        `            Categories.Add(new CategoryDef { Id = "${escapeCSharp(c.id)}", Order = ${c.order}, Emoji = "${escapeCSharp(c.emoji || '📁')}", FolderName = "${escapeCSharp(c.folderName)}", NameKo = "${escapeCSharp(c.nameKo)}", NameEn = "${escapeCSharp(c.nameEn)}", DescriptionKo = "${escapeCSharp(c.descriptionKo)}", DescriptionEn = "${escapeCSharp(c.descriptionEn)}" });`
    )
    .join('\r\n');

  const progInitLines = config.programs
    .map(
      (p) =>
        `            Programs.Add(new ProgramDef { Id = "${escapeCSharp(p.id)}", CategoryId = "${escapeCSharp(p.categoryId)}", Emoji = "${escapeCSharp(p.emoji || '⚙️')}", NameKo = "${escapeCSharp(p.nameKo)}", NameEn = "${escapeCSharp(p.nameEn)}", ExeName = "${escapeCSharp(p.exeName)}", SilentArgs = "${escapeCSharp(p.silentArgs)}", DescriptionKo = "${escapeCSharp(p.descriptionKo)}", DescriptionEn = "${escapeCSharp(p.descriptionEn)}", Checked = ${p.checked ? 'true' : 'false'}, UseFileIcon = ${p.useFileIcon ? 'true' : 'false'}, IsAutoScanned = ${p.isAutoScanned ? 'true' : 'false'}, PreferEmojiOnly = ${p.useFileIcon === false ? 'true' : 'false'} });`
    )
    .join('\r\n');

  const emojiInitLines = Object.entries(EMOJI_PNG_BASE64)
    .map(([em, b64]) => `            RawSprites["${escapeCSharp(em)}"] = "${b64}";`)
    .join('\r\n');

  return `// WinAppSetupLauncher.cs — Compile with Windows built-in .NET csc.exe into WinAppSetupLauncher.exe
// Build command: Build_Launcher_EXE.bat
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace WinAppSetupLauncher
{
    public class CategoryDef
    {
        public string Id { get; set; }
        public int Order { get; set; }
        public string Emoji { get; set; }
        public string FolderName { get; set; }
        public string NameKo { get; set; }
        public string NameEn { get; set; }
        public string DescriptionKo { get; set; }
        public string DescriptionEn { get; set; }
    }

    public class ProgramDef
    {
        public string Id { get; set; }
        public string CategoryId { get; set; }
        public string Emoji { get; set; }
        public string NameKo { get; set; }
        public string NameEn { get; set; }
        public string ExeName { get; set; }
        public string SilentArgs { get; set; }
        public string DescriptionKo { get; set; }
        public string DescriptionEn { get; set; }
        public bool Checked { get; set; }
        public bool UseFileIcon { get; set; }
        public bool IsAutoScanned { get; set; }
        public bool PreferEmojiOnly { get; set; }
    }

    public class ConfigPayload
    {
        public string schema { get; set; }
        public string exportedAt { get; set; }
        public string rootFolder { get; set; }
        public string defaultTheme { get; set; }
        public string defaultLanguage { get; set; }
        public int installDelaySeconds { get; set; }
        public bool? useSilentArgs { get; set; }
        public List<CategoryDef> categories { get; set; }
        public List<ProgramDef> programs { get; set; }
    }

    public class PcFoundEntry
    {
        public string Kind { get; set; }
        public string DisplayName { get; set; }
        public string FullPath { get; set; }
        public string MainExePath { get; set; }
    }

    public class ThemePalette
    {
        public Color Canvas;
        public Color Header;
        public Color Toolbar;
        public Color Sidebar;
        public Color Surface;
        public Color TableHead;
        public Color Well;
        public Color InputBg;
        public Color Border;
        public Color BorderSoft;
        public Color CardShadow;
        public Color TopHighlight;
        public Color BottomBevel;
        public Color BtnTop;
        public Color BtnBottom;
        public Color BtnHoverTop;
        public Color BtnHoverBottom;
        public Color BtnBorder;
        public Color PrimaryTop;
        public Color PrimaryBottom;
        public Color PrimaryBorder;
        public Color HelpTop;
        public Color HelpBottom;
        public Color HelpBorder;
        public Color HelpFg;
        public Color HelpActiveTop;
        public Color HelpActiveBottom;
        public Color HelpActiveBorder;
        public Color EmeraldTop;
        public Color EmeraldBottom;
        public Color EmeraldBorder;
        public Color FgPrimary;
        public Color FgSecondary;
        public Color AccentBlue;
        public Color AccentEmerald;
        public Color AccentViolet;
        public Color AccentAmber;
        public Color AmberBadgeBg;
        public Color AmberBadgeBorder;
        public Color EmeraldBadgeBg;
        public Color EmeraldBadgeBorder;
        public Color IconTileBg;
        public Color IconTileBorder;
        public Color CheckedRow;
        public Color CheckedHoverRow;
        public Color HoverRow;
        public Color HoverBorder;
        public Color TintSky;
        public Color TintIndigo;
        public Color TintEmerald;
        public Color TintAmber;

        public static ThemePalette Create(bool isDark)
        {
            if (isDark)
            {
                return new ThemePalette
                {
                    Canvas = Color.FromArgb(6, 10, 20),
                    Header = Color.FromArgb(16, 25, 45),
                    Toolbar = Color.FromArgb(11, 18, 34),
                    Sidebar = Color.FromArgb(16, 25, 45),
                    Surface = Color.FromArgb(16, 25, 45),
                    TableHead = Color.FromArgb(11, 18, 34),
                    Well = Color.FromArgb(8, 14, 26),
                    InputBg = Color.FromArgb(8, 14, 26),
                    Border = Color.FromArgb(38, 51, 77),
                    BorderSoft = Color.FromArgb(30, 41, 59),
                    CardShadow = Color.FromArgb(70, 0, 0, 0),
                    TopHighlight = Color.FromArgb(24, 255, 255, 255),
                    BottomBevel = Color.FromArgb(110, 0, 0, 0),
                    BtnTop = Color.FromArgb(30, 41, 59),
                    BtnBottom = Color.FromArgb(20, 30, 51),
                    BtnHoverTop = Color.FromArgb(42, 60, 88),
                    BtnHoverBottom = Color.FromArgb(28, 43, 72),
                    BtnBorder = Color.FromArgb(51, 65, 85),
                    PrimaryTop = Color.FromArgb(6, 182, 212),
                    PrimaryBottom = Color.FromArgb(37, 99, 235),
                    PrimaryBorder = Color.FromArgb(14, 165, 233),
                    HelpTop = Color.FromArgb(139, 92, 246),
                    HelpBottom = Color.FromArgb(236, 72, 153),
                    HelpBorder = Color.FromArgb(124, 58, 237),
                    HelpFg = Color.White,
                    HelpActiveTop = Color.FromArgb(109, 40, 217),
                    HelpActiveBottom = Color.FromArgb(219, 39, 119),
                    HelpActiveBorder = Color.FromArgb(244, 114, 182),
                    EmeraldTop = Color.FromArgb(16, 185, 129),
                    EmeraldBottom = Color.FromArgb(5, 150, 105),
                    EmeraldBorder = Color.FromArgb(4, 120, 87),
                    FgPrimary = Color.FromArgb(248, 250, 252),
                    FgSecondary = Color.FromArgb(148, 163, 184),
                    AccentBlue = Color.FromArgb(56, 189, 248),
                    AccentEmerald = Color.FromArgb(52, 211, 153),
                    AccentViolet = Color.FromArgb(167, 139, 250),
                    AccentAmber = Color.FromArgb(251, 191, 36),
                    AmberBadgeBg = Color.FromArgb(38, 26, 18),
                    AmberBadgeBorder = Color.FromArgb(120, 75, 28),
                    EmeraldBadgeBg = Color.FromArgb(13, 38, 34),
                    EmeraldBadgeBorder = Color.FromArgb(20, 83, 66),
                    IconTileBg = Color.FromArgb(21, 32, 56),
                    IconTileBorder = Color.FromArgb(42, 58, 92),
                    CheckedRow = Color.FromArgb(19, 34, 61),
                    CheckedHoverRow = Color.FromArgb(26, 47, 84),
                    HoverRow = Color.FromArgb(22, 35, 62),
                    HoverBorder = Color.FromArgb(56, 189, 248),
                    TintSky = Color.FromArgb(14, 31, 56),
                    TintIndigo = Color.FromArgb(19, 27, 54),
                    TintEmerald = Color.FromArgb(13, 38, 34),
                    TintAmber = Color.FromArgb(36, 25, 20)
                };
            }
            return new ThemePalette
            {
                Canvas = Color.FromArgb(238, 242, 247),
                Header = Color.FromArgb(255, 255, 255),
                Toolbar = Color.FromArgb(248, 250, 252),
                Sidebar = Color.FromArgb(255, 255, 255),
                Surface = Color.FromArgb(255, 255, 255),
                TableHead = Color.FromArgb(241, 245, 249),
                Well = Color.FromArgb(248, 250, 252),
                InputBg = Color.FromArgb(248, 250, 252),
                Border = Color.FromArgb(203, 213, 225),
                BorderSoft = Color.FromArgb(226, 232, 240),
                CardShadow = Color.FromArgb(14, 15, 23, 42),
                TopHighlight = Color.FromArgb(220, 255, 255, 255),
                BottomBevel = Color.FromArgb(24, 15, 23, 42),
                BtnTop = Color.FromArgb(255, 255, 255),
                BtnBottom = Color.FromArgb(248, 250, 252),
                BtnHoverTop = Color.FromArgb(255, 255, 255),
                BtnHoverBottom = Color.FromArgb(224, 242, 254),
                BtnBorder = Color.FromArgb(203, 213, 225),
                PrimaryTop = Color.FromArgb(14, 165, 233),
                PrimaryBottom = Color.FromArgb(37, 99, 235),
                PrimaryBorder = Color.FromArgb(2, 132, 199),
                HelpTop = Color.FromArgb(139, 92, 246),
                HelpBottom = Color.FromArgb(236, 72, 153),
                HelpBorder = Color.FromArgb(124, 58, 237),
                HelpFg = Color.White,
                HelpActiveTop = Color.FromArgb(109, 40, 217),
                HelpActiveBottom = Color.FromArgb(219, 39, 119),
                HelpActiveBorder = Color.FromArgb(219, 39, 119),
                EmeraldTop = Color.FromArgb(16, 185, 129),
                EmeraldBottom = Color.FromArgb(5, 150, 105),
                EmeraldBorder = Color.FromArgb(4, 120, 87),
                FgPrimary = Color.FromArgb(15, 23, 42),
                FgSecondary = Color.FromArgb(71, 85, 105),
                AccentBlue = Color.FromArgb(2, 132, 199),
                AccentEmerald = Color.FromArgb(5, 150, 105),
                AccentViolet = Color.FromArgb(79, 70, 229),
                AccentAmber = Color.FromArgb(180, 83, 9),
                AmberBadgeBg = Color.FromArgb(255, 251, 235),
                AmberBadgeBorder = Color.FromArgb(253, 230, 138),
                EmeraldBadgeBg = Color.FromArgb(236, 253, 245),
                EmeraldBadgeBorder = Color.FromArgb(167, 243, 208),
                IconTileBg = Color.FromArgb(241, 245, 249),
                IconTileBorder = Color.FromArgb(226, 232, 240),
                CheckedRow = Color.FromArgb(240, 249, 255),
                CheckedHoverRow = Color.FromArgb(224, 242, 254),
                HoverRow = Color.FromArgb(241, 245, 249),
                HoverBorder = Color.FromArgb(96, 165, 250),
                TintSky = Color.FromArgb(240, 249, 255),
                TintIndigo = Color.FromArgb(245, 243, 255),
                TintEmerald = Color.FromArgb(236, 253, 245),
                TintAmber = Color.FromArgb(255, 251, 235)
            };
        }
    }

    public static class GdiHelper
    {
        public static Color AdjustColor(Color c, int delta)
        {
            int r = Math.Max(0, Math.Min(255, c.R + delta));
            int g = Math.Max(0, Math.Min(255, c.G + delta));
            int b = Math.Max(0, Math.Min(255, c.B + delta));
            return Color.FromArgb(c.A, r, g, b);
        }

        public static GraphicsPath RoundedRect(Rectangle bounds, int radius)
        {
            var path = new GraphicsPath();
            if (bounds.Width <= 1 || bounds.Height <= 1)
            {
                path.AddRectangle(bounds);
                return path;
            }
            int d = Math.Min(radius * 2, Math.Min(bounds.Width, bounds.Height));
            if (d <= 0)
            {
                path.AddRectangle(bounds);
                return path;
            }
            path.AddArc(bounds.X, bounds.Y, d, d, 180, 90);
            path.AddArc(bounds.Right - d, bounds.Y, d, d, 270, 90);
            path.AddArc(bounds.Right - d, bounds.Bottom - d, d, d, 0, 90);
            path.AddArc(bounds.X, bounds.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    public static class ColorEmojiStore
    {
        private static readonly object SyncLock = new object();
        private static readonly Dictionary<string, string> RawSprites = new Dictionary<string, string>(StringComparer.Ordinal);
        private static readonly Dictionary<string, Image> Cache = new Dictionary<string, Image>(StringComparer.Ordinal);

        static ColorEmojiStore()
        {
${emojiInitLines}
        }

        public static Image GetImage(string emoji)
        {
            if (string.IsNullOrEmpty(emoji)) return null;
            lock (SyncLock)
            {
                Image cached;
                if (Cache.TryGetValue(emoji, out cached)) return cached;

                string normalized = emoji.Replace("\\ufe0f", "");
                if (normalized != emoji && Cache.TryGetValue(normalized, out cached)) return cached;

                string b64 = null;
                if (!RawSprites.TryGetValue(emoji, out b64) && normalized != emoji)
                {
                    RawSprites.TryGetValue(normalized, out b64);
                }
                if (string.IsNullOrEmpty(b64) && !emoji.EndsWith("\\ufe0f"))
                {
                    RawSprites.TryGetValue(emoji + "\\ufe0f", out b64);
                }
                if (string.IsNullOrEmpty(b64)) return null;

                try
                {
                    byte[] rawBytes = Convert.FromBase64String(b64);
                    using (var ms = new MemoryStream(rawBytes))
                    using (var tmpImg = Image.FromStream(ms))
                    {
                        var bmp = new Bitmap(tmpImg);
                        Cache[emoji] = bmp;
                        return bmp;
                    }
                }
                catch
                {
                    return null;
                }
            }
        }

        public static void DrawEmoji(Graphics g, string emoji, Rectangle bounds, Font fallbackFont, Color fallbackColor)
        {
            if (g == null || string.IsNullOrEmpty(emoji) || bounds.Width < 2 || bounds.Height < 2) return;
            Image img = GetImage(emoji);
            if (img != null)
            {
                var prevInterp = g.InterpolationMode;
                var prevComp = g.CompositingQuality;
                var prevOffset = g.PixelOffsetMode;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(img, bounds);
                g.InterpolationMode = prevInterp;
                g.CompositingQuality = prevComp;
                g.PixelOffsetMode = prevOffset;
                return;
            }
            if (fallbackFont != null)
            {
                TextRenderer.DrawText(
                    g,
                    emoji,
                    fallbackFont,
                    bounds,
                    fallbackColor,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix
                );
            }
        }
    }

    public static class FileIconStore
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct SHFILEINFO
        {
            public IntPtr hIcon;
            public int iIcon;
            public uint dwAttributes;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string szDisplayName;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)]
            public string szTypeName;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        private static extern IntPtr SHGetFileInfo(string pszPath, uint dwFileAttributes, ref SHFILEINFO psfi, uint cbFileInfo, uint uFlags);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool DestroyIcon(IntPtr hIcon);

        private const uint SHGFI_ICON = 0x000000100;
        private const uint SHGFI_LARGEICON = 0x000000000;

        private static readonly object FiSyncLock = new object();
        private static readonly Dictionary<string, Image> FiCache = new Dictionary<string, Image>(StringComparer.OrdinalIgnoreCase);

        public static Image GetFileIcon(string fullPath)
        {
            if (string.IsNullOrEmpty(fullPath)) return null;
            string fiTrimPath = fullPath.Trim();
            if (!File.Exists(fiTrimPath)) return null;

            lock (FiSyncLock)
            {
                Image fiCached;
                if (FiCache.TryGetValue(fiTrimPath, out fiCached))
                {
                    return fiCached;
                }

                Bitmap fiBmp = null;
                try
                {
                    var shfi = new SHFILEINFO();
                    IntPtr fiRes = SHGetFileInfo(fiTrimPath, 0, ref shfi, (uint)Marshal.SizeOf(typeof(SHFILEINFO)), SHGFI_ICON | SHGFI_LARGEICON);
                    if (fiRes != IntPtr.Zero && shfi.hIcon != IntPtr.Zero)
                    {
                        try
                        {
                            using (Icon tmpShellIco = Icon.FromHandle(shfi.hIcon))
                            {
                                fiBmp = new Bitmap(tmpShellIco.ToBitmap());
                            }
                        }
                        finally
                        {
                            DestroyIcon(shfi.hIcon);
                        }
                    }
                    else if (shfi.hIcon != IntPtr.Zero)
                    {
                        DestroyIcon(shfi.hIcon);
                    }
                }
                catch { }

                if (fiBmp == null)
                {
                    try
                    {
                        using (Icon assocIco = Icon.ExtractAssociatedIcon(fiTrimPath))
                        {
                            if (assocIco != null)
                            {
                                fiBmp = new Bitmap(assocIco.ToBitmap());
                            }
                        }
                    }
                    catch { }
                }

                FiCache[fiTrimPath] = fiBmp;
                return fiBmp;
            }
        }

        public static void DrawImageFit(Graphics g, Image img, Rectangle bounds)
        {
            if (g == null || img == null || bounds.Width < 2 || bounds.Height < 2) return;
            var fiPrevInterp = g.InterpolationMode;
            var fiPrevComp = g.CompositingQuality;
            var fiPrevOffset = g.PixelOffsetMode;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.CompositingQuality = CompositingQuality.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(img, bounds);
            g.InterpolationMode = fiPrevInterp;
            g.CompositingQuality = fiPrevComp;
            g.PixelOffsetMode = fiPrevOffset;
        }
    }

    public class EmbossedPanel : Panel
    {
        public ThemePalette Palette;
        public Color ZoneColor;
        public Color CustomBorder;
        public Color AccentStart;
        public Color AccentEnd;
        public bool IsWell;
        public bool EnableHover = true;
        public int Radius = 10;
        public string IconEmoji = "";
        public Image IconBitmap;
        public int IconSize = 26;
        public string LeadingEmoji = "";

        private bool IsHovered;

        public EmbossedPanel()
        {
            SetStyle(
                ControlStyles.AllPaintingInWmPaint |
                ControlStyles.UserPaint |
                ControlStyles.OptimizedDoubleBuffer |
                ControlStyles.ResizeRedraw,
                true
            );
        }

        private void SetHoverState(bool hovered)
        {
            if (!EnableHover) hovered = false;
            if (IsHovered != hovered)
            {
                IsHovered = hovered;
                Invalidate();
            }
        }

        private void UpdateHoverFromCursor()
        {
            if (!EnableHover || !IsHandleCreated) return;
            Point pt = PointToClient(Control.MousePosition);
            SetHoverState(ClientRectangle.Contains(pt));
        }

        private void HookControlHover(Control ctrl)
        {
            ctrl.MouseEnter += (s, e) => SetHoverState(true);
            ctrl.MouseLeave += (s, e) => UpdateHoverFromCursor();
            ctrl.ControlAdded += (s, ce) => HookControlHover(ce.Control);
            foreach (Control child in ctrl.Controls)
            {
                HookControlHover(child);
            }
        }

        protected override void OnControlAdded(ControlEventArgs e)
        {
            base.OnControlAdded(e);
            if (e.Control != null)
            {
                HookControlHover(e.Control);
            }
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            SetHoverState(true);
            base.OnMouseEnter(e);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            UpdateHoverFromCursor();
            base.OnMouseLeave(e);
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            Color outerBg = Parent != null ? Parent.BackColor : (Palette != null ? Palette.Canvas : BackColor);
            using (var bg = new SolidBrush(outerBg))
            {
                e.Graphics.FillRectangle(bg, ClientRectangle);
            }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Color outerPanelBg = Parent != null ? Parent.BackColor : (Palette != null ? Palette.Canvas : BackColor);
            using (var bgClear = new SolidBrush(outerPanelBg))
            {
                e.Graphics.FillRectangle(bgClear, ClientRectangle);
            }
            if (Palette == null || ClientRectangle.Width < 4 || ClientRectangle.Height < 4)
            {
                base.OnPaint(e);
                return;
            }
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            bool hoverActive = EnableHover && IsHovered;
            Rectangle rect = new Rectangle(0, 0, ClientRectangle.Width - 2, ClientRectangle.Height - 2);
            Color fill = ZoneColor.IsEmpty ? (IsWell ? Palette.Well : Palette.Surface) : ZoneColor;
            Color stroke = CustomBorder.IsEmpty ? Palette.Border : CustomBorder;
            float strokeWidth = 1f;
            if (hoverActive)
            {
                stroke = IsWell ? Palette.AccentBlue : Palette.HoverBorder;
                strokeWidth = 1.4f;
            }

            using (var path = GdiHelper.RoundedRect(rect, Radius))
            {
                if (!IsWell)
                {
                    int shadowOffset = hoverActive ? 3 : 2;
                    int shadowAlpha = hoverActive ? Math.Min(255, Palette.CardShadow.A + 22) : Palette.CardShadow.A;
                    Color shadowCol = Color.FromArgb(shadowAlpha, Palette.CardShadow);
                    Rectangle shadowRect = new Rectangle(1, shadowOffset, rect.Width, Math.Max(2, rect.Height - (hoverActive ? 1 : 0)));
                    using (var spath = GdiHelper.RoundedRect(shadowRect, Radius))
                    using (var sb = new SolidBrush(shadowCol))
                    {
                        e.Graphics.FillPath(sb, spath);
                    }
                }

                using (var fb = new SolidBrush(fill))
                {
                    e.Graphics.FillPath(fb, path);
                }

                if (!IsWell && !AccentStart.IsEmpty && !AccentEnd.IsEmpty && rect.Width > 6)
                {
                    e.Graphics.SetClip(path);
                    Rectangle barRect = new Rectangle(rect.X, rect.Y, rect.Width, hoverActive ? 4 : 3);
                    Rectangle barGradRect = new Rectangle(rect.X - 1, rect.Y, rect.Width + 2, hoverActive ? 4 : 3);
                    using (var accentBrush = new LinearGradientBrush(barGradRect, AccentStart, AccentEnd, LinearGradientMode.Horizontal))
                    {
                        accentBrush.WrapMode = WrapMode.TileFlipXY;
                        e.Graphics.FillRectangle(accentBrush, barRect);
                    }
                    e.Graphics.ResetClip();
                }

                using (var bp = new Pen(stroke, strokeWidth))
                {
                    e.Graphics.DrawPath(bp, path);
                }

                int lineEnd = Math.Max(rect.Left + Radius, rect.Right - Radius);
                if (IsWell && CustomBorder.IsEmpty && !hoverActive)
                {
                    using (var innerShadow = new Pen(Color.FromArgb(18, 15, 23, 42), 1f))
                    {
                        e.Graphics.DrawLine(innerShadow, rect.Left + Radius, rect.Top + 1, lineEnd, rect.Top + 1);
                    }
                    using (var bottomLit = new Pen(Palette.TopHighlight, 1f))
                    {
                        e.Graphics.DrawLine(bottomLit, rect.Left + Radius, rect.Bottom - 1, lineEnd, rect.Bottom - 1);
                    }
                }
                else if (!IsWell)
                {
                    if (AccentStart.IsEmpty)
                    {
                        using (var topLit = new Pen(Palette.TopHighlight, 1f))
                        {
                            e.Graphics.DrawLine(topLit, rect.Left + Radius, rect.Top + 1, lineEnd, rect.Top + 1);
                        }
                    }
                    using (var botShade = new Pen(Palette.BottomBevel, 1f))
                    {
                        e.Graphics.DrawLine(botShade, rect.Left + Radius, rect.Bottom - 1, lineEnd, rect.Bottom - 1);
                    }
                }
            }

            if (IconBitmap != null)
            {
                int bmpPx = Math.Max(12, Math.Min(IconSize + 2, Math.Min(rect.Width - 6, rect.Height - 6)));
                Rectangle centerBmpRect = new Rectangle(rect.Left + (rect.Width - bmpPx) / 2, rect.Top + (rect.Height - bmpPx) / 2, bmpPx, bmpPx);
                FileIconStore.DrawImageFit(e.Graphics, IconBitmap, centerBmpRect);
            }
            else if (!string.IsNullOrEmpty(IconEmoji))
            {
                int iconPx = Math.Max(12, Math.Min(IconSize, Math.Min(rect.Width - 6, rect.Height - 6)));
                Rectangle centerIconRect = new Rectangle(rect.Left + (rect.Width - iconPx) / 2, rect.Top + (rect.Height - iconPx) / 2, iconPx, iconPx);
                ColorEmojiStore.DrawEmoji(e.Graphics, IconEmoji, centerIconRect, null, Palette.FgPrimary);
            }
            if (!string.IsNullOrEmpty(LeadingEmoji))
            {
                int leadPx = 15;
                Rectangle leadRect = new Rectangle(rect.Left + 10, rect.Top + (rect.Height - leadPx) / 2, leadPx, leadPx);
                ColorEmojiStore.DrawEmoji(e.Graphics, LeadingEmoji, leadRect, null, Palette.FgSecondary);
            }
        }
    }

    public class EmbossedButton : Control, IButtonControl
    {
        public ThemePalette Palette;
        public int Variant; // 0 = Standard, 1 = Primary, 2 = Help, 3 = HelpActive, 4 = Emerald, 5 = SidebarCard, 6 = ActiveTab
        public string BadgeText = "";
        public string IconEmoji = "";
        public int IconSize = 16;
        public bool AlignLeftText;
        public int Radius = 8;
        public bool IsDropTarget;
        public bool IsDropReady;
        public bool IsDropSuccess;
        public bool IsSelected;
        public bool UseExternalAnimClock;
        public bool ShowDragGrip;
        public int ReorderDropEdge; // 0 = none, 1 = top insertion line, 2 = bottom insertion line
        public DialogResult DialogResult { get; set; }

        private bool IsHovered;
        private bool IsPressed;
        private float DropScaleAnim = 0f;
        private float DropPulsePhase = 0f;
        private float DropSpringPos = 0f;
        private float DropSpringVel = 0f;
        private float DropRippleProgress = 0f;
        private Point DropRippleOrigin = Point.Empty;
        private int DropSuccessTicks = 0;
        private System.Windows.Forms.Timer DropAnimTimer;

        public bool HasActiveDropAnim
        {
            get
            {
                return IsDropTarget || IsDropReady || IsDropSuccess || DropScaleAnim > 0.01f || DropRippleProgress > 0f || Math.Abs(DropSpringPos) > 0.008f || Math.Abs(DropSpringVel) > 0.008f;
            }
        }

        public EmbossedButton()
        {
            SetStyle(
                ControlStyles.AllPaintingInWmPaint |
                ControlStyles.UserPaint |
                ControlStyles.OptimizedDoubleBuffer |
                ControlStyles.ResizeRedraw |
                ControlStyles.Selectable,
                true
            );
            Cursor = Cursors.Hand;
        }

        private void EnsureDropAnimTimer()
        {
            if (UseExternalAnimClock) return;
            if (DropAnimTimer == null)
            {
                DropAnimTimer = new System.Windows.Forms.Timer();
                DropAnimTimer.Interval = 24;
                DropAnimTimer.Tick += OnDropAnimTick;
            }
            if (!DropAnimTimer.Enabled)
            {
                DropAnimTimer.Start();
            }
        }

        private void OnDropAnimTick(object sender, EventArgs e)
        {
            if (!StepDropAnim(true))
            {
                if (DropAnimTimer != null) DropAnimTimer.Stop();
            }
        }

        public bool StepDropAnim(bool invalidateNow)
        {
            if (IsDisposed)
            {
                if (DropAnimTimer != null) DropAnimTimer.Stop();
                return false;
            }
            if (DropSuccessTicks > 0)
            {
                DropSuccessTicks--;
                if (DropSuccessTicks == 0)
                {
                    IsDropSuccess = false;
                }
            }
            float targetScale = (IsDropTarget || IsDropSuccess) ? 1.0f : (IsDropReady ? 0.55f : 0f);
            DropScaleAnim += (targetScale - DropScaleAnim) * 0.25f;
            if (Math.Abs(targetScale - DropScaleAnim) < 0.015f)
            {
                DropScaleAnim = targetScale;
            }
            if (IsDropSuccess || Math.Abs(DropSpringPos) > 0.008f || Math.Abs(DropSpringVel) > 0.008f)
            {
                float springForce = -0.24f * DropSpringPos;
                DropSpringVel = (DropSpringVel + springForce) * 0.80f;
                DropSpringPos += DropSpringVel;
                if (Math.Abs(DropSpringPos) <= 0.008f && Math.Abs(DropSpringVel) <= 0.008f)
                {
                    DropSpringPos = 0f;
                    DropSpringVel = 0f;
                }
            }
            if (DropRippleProgress > 0f)
            {
                DropRippleProgress += 0.046f;
                if (DropRippleProgress >= 1.0f)
                {
                    DropRippleProgress = 0f;
                }
            }
            DropPulsePhase += 0.26f;
            if (DropPulsePhase > 6.283185f) DropPulsePhase -= 6.283185f;
            if (invalidateNow)
            {
                Invalidate();
            }

            if (!HasActiveDropAnim)
            {
                DropScaleAnim = 0f;
                return false;
            }
            return true;
        }

        public void SetDropVisual(bool ready, bool active)
        {
            bool changed = (IsDropReady != ready || IsDropTarget != active);
            IsDropReady = ready;
            IsDropTarget = active;
            if (ready || active || IsDropSuccess || DropScaleAnim > 0.01f || DropRippleProgress > 0f)
            {
                EnsureDropAnimTimer();
            }
            if (changed)
            {
                Invalidate();
            }
        }

        public void FlashDropSuccess()
        {
            FlashDropSuccessAt(Point.Empty);
        }

        public void FlashDropSuccessAt(Point clientOrigin)
        {
            IsDropReady = false;
            IsDropTarget = false;
            IsDropSuccess = true;
            DropSuccessTicks = 30;
            DropScaleAnim = 0.25f;
            DropSpringPos = -0.78f;
            DropSpringVel = 0.50f;
            DropRippleProgress = 0.02f;
            DropRippleOrigin = (!clientOrigin.IsEmpty && ClientRectangle.Contains(clientOrigin)) ? clientOrigin : Point.Empty;
            EnsureDropAnimTimer();
            Invalidate();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing && DropAnimTimer != null)
            {
                DropAnimTimer.Stop();
                DropAnimTimer.Dispose();
                DropAnimTimer = null;
            }
            base.Dispose(disposing);
        }

        protected override Size DefaultSize
        {
            get { return new Size(88, 32); }
        }

        public void NotifyDefault(bool value) { }

        public void PerformClick()
        {
            if (Enabled && Visible)
            {
                OnClick(EventArgs.Empty);
                Form parentForm = FindForm();
                if (parentForm != null && DialogResult != DialogResult.None)
                {
                    parentForm.DialogResult = DialogResult;
                }
            }
        }

        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (Enabled && (e.KeyCode == Keys.Space || e.KeyCode == Keys.Enter))
            {
                PerformClick();
                e.Handled = true;
            }
            base.OnKeyDown(e);
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            IsHovered = true;
            Invalidate();
            base.OnMouseEnter(e);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            IsHovered = false;
            IsPressed = false;
            Invalidate();
            base.OnMouseLeave(e);
        }

        protected override void OnMouseDown(MouseEventArgs mevent)
        {
            if (mevent.Button == MouseButtons.Left)
            {
                IsPressed = true;
                Invalidate();
            }
            base.OnMouseDown(mevent);
        }

        protected override void OnMouseUp(MouseEventArgs mevent)
        {
            bool wasPressed = IsPressed;
            IsPressed = false;
            Invalidate();
            base.OnMouseUp(mevent);
            if (wasPressed && Enabled && mevent.Button == MouseButtons.Left && ClientRectangle.Contains(mevent.Location))
            {
                Form parentForm = FindForm();
                if (parentForm != null && DialogResult != DialogResult.None)
                {
                    parentForm.DialogResult = DialogResult;
                }
            }
        }

        protected override void OnPaintBackground(PaintEventArgs pevent)
        {
            Color outerBg = Parent != null ? Parent.BackColor : (Palette != null ? Palette.Canvas : BackColor);
            using (var bg = new SolidBrush(outerBg))
            {
                pevent.Graphics.FillRectangle(bg, ClientRectangle);
            }
        }

        protected override void OnPaint(PaintEventArgs pevent)
        {
            Color outerBtnBg = Parent != null ? Parent.BackColor : (Palette != null ? Palette.Canvas : BackColor);
            using (var clearBg = new SolidBrush(outerBtnBg))
            {
                pevent.Graphics.FillRectangle(clearBg, ClientRectangle);
            }

            if (Palette == null || ClientRectangle.Width < 4 || ClientRectangle.Height < 4)
            {
                return;
            }

            pevent.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            int yOffset = (IsPressed && Enabled) ? 2 : ((IsHovered && Enabled) ? 0 : 1);
            double pulseWave = 0.5 + 0.5 * Math.Sin(DropPulsePhase);
            double springExpand = DropSpringPos * 3.8;
            int scaleExpand = (int)Math.Round(DropScaleAnim * (2.6 + (IsDropTarget ? 1.2 * pulseWave : 0.35)) + springExpand);
            int baseInset = AllowDrop ? 4 : 2;
            int insetX = Math.Max(0, Math.Min(baseInset + 3, baseInset - scaleExpand));
            int insetY = Math.Max(0, Math.Min(baseInset + 2, baseInset - scaleExpand));
            Rectangle rect = new Rectangle(
                insetX,
                Math.Max(0, yOffset + insetY - 1),
                Math.Max(8, ClientRectangle.Width - insetX * 2 - 1),
                Math.Max(8, ClientRectangle.Height - insetY * 2 - 2)
            );

            if (Variant == 6)
            {
                if (IsHovered && Enabled)
                {
                    Rectangle pillRect = new Rectangle(2, 2, Math.Max(12, ClientRectangle.Width - 5), Math.Max(12, ClientRectangle.Height - 7));
                    using (var pillPath = GdiHelper.RoundedRect(pillRect, 8))
                    using (var pillFill = new SolidBrush(Palette.TintSky))
                    using (var pillBorder = new Pen(Palette.BorderSoft, 1f))
                    {
                        pevent.Graphics.FillPath(pillFill, pillPath);
                        pevent.Graphics.DrawPath(pillBorder, pillPath);
                    }
                }
                Rectangle tabRect = new Rectangle(0, 0, ClientRectangle.Width, ClientRectangle.Height - 3);
                TextRenderer.DrawText(
                    pevent.Graphics,
                    Text,
                    Font,
                    tabRect,
                    (IsHovered && Enabled) ? Palette.AccentBlue : Palette.AccentEmerald,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix
                );
                int barH = (IsHovered && Enabled) ? 3 : 2;
                int barPad = (IsHovered && Enabled) ? 6 : 10;
                Rectangle accentBarRect = new Rectangle(barPad, ClientRectangle.Height - barH - 1, Math.Max(16, ClientRectangle.Width - barPad * 2), barH);
                Rectangle accentGradRect = new Rectangle(accentBarRect.X - 1, accentBarRect.Y, accentBarRect.Width + 2, barH);
                using (var accentBarBrush = new LinearGradientBrush(accentGradRect, Palette.AccentEmerald, Palette.AccentBlue, LinearGradientMode.Horizontal))
                {
                    accentBarBrush.WrapMode = WrapMode.TileFlipXY;
                    pevent.Graphics.FillRectangle(accentBarBrush, accentBarRect);
                }
                return;
            }

            Color topCol = Palette.BtnTop;
            Color botCol = Palette.BtnBottom;
            Color borderCol = Palette.BtnBorder;
            Color fgCol = Palette.FgPrimary;
            Color topBev = Palette.TopHighlight;
            Color botBev = Palette.BottomBevel;
            LinearGradientMode gradMode = LinearGradientMode.Vertical;

            if (Variant == 1)
            {
                topCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.PrimaryTop, 18) : Palette.PrimaryTop;
                botCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.PrimaryBottom, 18) : Palette.PrimaryBottom;
                borderCol = (IsHovered && Enabled) ? Color.FromArgb(125, 211, 252) : Palette.PrimaryBorder;
                fgCol = Color.White;
                topBev = Color.FromArgb(85, 255, 255, 255);
                botBev = Color.FromArgb(24, 15, 23, 42);
                gradMode = LinearGradientMode.ForwardDiagonal;
            }
            else if (Variant == 2)
            {
                topCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.HelpTop, 18) : Palette.HelpTop;
                botCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.HelpBottom, 18) : Palette.HelpBottom;
                borderCol = (IsHovered && Enabled) ? Color.FromArgb(244, 114, 182) : Palette.HelpBorder;
                fgCol = Palette.HelpFg;
                topBev = Color.FromArgb(90, 255, 255, 255);
                botBev = Color.FromArgb(24, 88, 28, 135);
                gradMode = LinearGradientMode.ForwardDiagonal;
            }
            else if (Variant == 3)
            {
                topCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.HelpActiveTop, 18) : Palette.HelpActiveTop;
                botCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.HelpActiveBottom, 18) : Palette.HelpActiveBottom;
                borderCol = (IsHovered && Enabled) ? Color.FromArgb(249, 168, 212) : Palette.HelpActiveBorder;
                fgCol = Color.White;
                topBev = Color.FromArgb(90, 255, 255, 255);
                botBev = Color.FromArgb(30, 88, 28, 135);
                gradMode = LinearGradientMode.ForwardDiagonal;
            }
            else if (Variant == 4)
            {
                topCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.EmeraldTop, 18) : Palette.EmeraldTop;
                botCol = (IsHovered && Enabled) ? GdiHelper.AdjustColor(Palette.EmeraldBottom, 18) : Palette.EmeraldBottom;
                borderCol = (IsHovered && Enabled) ? Color.FromArgb(52, 211, 153) : Palette.EmeraldBorder;
                fgCol = Color.White;
                topBev = Color.FromArgb(85, 255, 255, 255);
                botBev = Color.FromArgb(24, 6, 78, 59);
                gradMode = LinearGradientMode.ForwardDiagonal;
            }
            else if (Variant == 5)
            {
                topCol = IsDropTarget ? Palette.TintSky : ((IsHovered && Enabled) ? Palette.BtnHoverTop : Palette.Well);
                botCol = IsDropTarget ? Palette.TintSky : ((IsHovered && Enabled) ? Palette.BtnHoverBottom : Palette.BtnBottom);
                borderCol = IsDropTarget ? Palette.AccentBlue : ((IsHovered && Enabled) ? Palette.HoverBorder : Palette.BorderSoft);
                if (IsDropTarget || (IsHovered && Enabled)) fgCol = Palette.AccentBlue;
            }
            else if (Variant == 7)
            {
                bool dngDark = (Palette.Canvas.R < 100);
                topCol = (IsHovered && Enabled)
                    ? (dngDark ? Color.FromArgb(90, 29, 44) : Color.FromArgb(254, 226, 226))
                    : (dngDark ? Color.FromArgb(56, 22, 33) : Color.FromArgb(255, 241, 242));
                botCol = (IsHovered && Enabled)
                    ? (dngDark ? Color.FromArgb(68, 20, 34) : Color.FromArgb(254, 205, 211))
                    : (dngDark ? Color.FromArgb(40, 16, 26) : Color.FromArgb(254, 226, 226));
                borderCol = (IsHovered && Enabled)
                    ? Color.FromArgb(248, 113, 113)
                    : (dngDark ? Color.FromArgb(159, 58, 76) : Color.FromArgb(252, 165, 165));
                fgCol = dngDark ? Color.FromArgb(252, 165, 165) : Color.FromArgb(220, 38, 38);
            }
            else if (IsHovered && Enabled)
            {
                topCol = Palette.BtnHoverTop;
                botCol = Palette.BtnHoverBottom;
                borderCol = Palette.HoverBorder;
                fgCol = Palette.AccentBlue;
            }

            if (IsSelected && Variant == 0)
            {
                borderCol = Palette.AccentBlue;
                if (!IsHovered)
                {
                    topCol = Palette.TintSky;
                    botCol = Palette.BtnBottom;
                }
            }

            if (IsDropSuccess)
            {
                topCol = Palette.EmeraldTop;
                botCol = Palette.EmeraldBottom;
                borderCol = Palette.AccentEmerald;
                fgCol = Color.White;
            }
            else if (IsDropTarget)
            {
                bool dndTargetDark = (Palette.Canvas.R < 100);
                topCol = dndTargetDark ? GdiHelper.AdjustColor(Palette.TintSky, 24) : Palette.TintSky;
                botCol = dndTargetDark ? Palette.TintSky : GdiHelper.AdjustColor(Palette.TintSky, -14);
                borderCol = Palette.AccentBlue;
                fgCol = Palette.AccentBlue;
            }
            else if (IsDropReady)
            {
                borderCol = Palette.AccentBlue;
            }

            if (!Enabled)
            {
                fgCol = Palette.FgSecondary;
            }

            using (var path = GdiHelper.RoundedRect(rect, Radius))
            {
                if (!IsPressed)
                {
                    int shadowY = (IsHovered && Enabled) ? rect.Y + 2 : rect.Y + 1;
                    int shadowAlpha = (IsHovered && Enabled) ? Math.Min(255, Palette.CardShadow.A + 28) : Palette.CardShadow.A;
                    Rectangle shadowRect = new Rectangle(rect.X, shadowY, rect.Width, rect.Height);
                    using (var spath = GdiHelper.RoundedRect(shadowRect, Radius))
                    using (var sb = new SolidBrush(Color.FromArgb(shadowAlpha, Palette.CardShadow)))
                    {
                        pevent.Graphics.FillPath(sb, spath);
                    }
                }

                Rectangle gradRect = new Rectangle(rect.X - 1, rect.Y - 1, rect.Width + 2, rect.Height + 2);
                Color gradStart = IsPressed ? botCol : topCol;
                Color gradEnd = IsPressed ? topCol : botCol;
                using (var grad = new LinearGradientBrush(gradRect, gradStart, gradEnd, gradMode))
                {
                    grad.WrapMode = WrapMode.TileFlipXY;
                    pevent.Graphics.FillPath(grad, path);
                }

                if (DropRippleProgress > 0f && DropRippleProgress < 1f)
                {
                    GraphicsState gRippleState = pevent.Graphics.Save();
                    try
                    {
                        pevent.Graphics.SetClip(path, CombineMode.Intersect);
                        float ripCx = DropRippleOrigin.IsEmpty
                            ? (rect.X + rect.Width * 0.5f)
                            : Math.Max(rect.Left, Math.Min(rect.Right, DropRippleOrigin.X));
                        float ripCy = DropRippleOrigin.IsEmpty
                            ? (rect.Y + rect.Height * 0.5f)
                            : Math.Max(rect.Top, Math.Min(rect.Bottom, DropRippleOrigin.Y));
                        float ripMaxR = (float)Math.Sqrt(rect.Width * rect.Width + rect.Height * rect.Height) * 0.92f;
                        float rpInv = 1f - DropRippleProgress;
                        float rpEase = 1f - rpInv * rpInv * rpInv;
                        float ripR1 = Math.Max(4f, ripMaxR * rpEase);
                        int ripAlpha1 = Math.Max(0, Math.Min(255, (int)(175 * rpInv)));
                        if (ripAlpha1 > 4)
                        {
                            using (var ripFillBrush = new SolidBrush(Color.FromArgb((int)(ripAlpha1 * 0.42f), Color.White)))
                            {
                                pevent.Graphics.FillEllipse(ripFillBrush, ripCx - ripR1, ripCy - ripR1, ripR1 * 2f, ripR1 * 2f);
                            }
                            using (var ripRingPen1 = new Pen(Color.FromArgb(ripAlpha1, Color.FromArgb(167, 243, 208)), 2.2f))
                            {
                                pevent.Graphics.DrawEllipse(ripRingPen1, ripCx - ripR1, ripCy - ripR1, ripR1 * 2f, ripR1 * 2f);
                            }
                        }
                        if (DropRippleProgress > 0.16f)
                        {
                            float rp2 = (DropRippleProgress - 0.16f) / 0.84f;
                            float rp2Inv = 1f - rp2;
                            float rp2Ease = 1f - rp2Inv * rp2Inv;
                            float ripR2 = Math.Max(3f, ripMaxR * 0.85f * rp2Ease);
                            int ripAlpha2 = Math.Max(0, Math.Min(255, (int)(145 * rp2Inv)));
                            if (ripAlpha2 > 4)
                            {
                                using (var ripRingPen2 = new Pen(Color.FromArgb(ripAlpha2, Color.White), 1.6f))
                                {
                                    pevent.Graphics.DrawEllipse(ripRingPen2, ripCx - ripR2, ripCy - ripR2, ripR2 * 2f, ripR2 * 2f);
                                }
                            }
                        }
                    }
                    finally
                    {
                        pevent.Graphics.Restore(gRippleState);
                    }
                }

                if (IsDropTarget || IsDropSuccess)
                {
                    int pulseAlpha = IsDropSuccess ? 235 : (int)(135 + 115 * pulseWave);
                    Color pulseCol = IsDropSuccess ? Palette.AccentEmerald : Palette.AccentBlue;
                    using (var glowBrush = new SolidBrush(Color.FromArgb((int)(pulseAlpha * 0.26f), pulseCol)))
                    {
                        pevent.Graphics.FillPath(glowBrush, path);
                    }
                    using (var glowPen = new Pen(Color.FromArgb(pulseAlpha, pulseCol), 2.5f))
                    {
                        pevent.Graphics.DrawPath(glowPen, path);
                    }
                }
                else if (IsDropReady)
                {
                    int readyFillAlpha = (int)(18 + 46 * pulseWave);
                    int readyBorderAlpha = (int)(85 + 165 * pulseWave);
                    using (var readyFillBrush = new SolidBrush(Color.FromArgb(readyFillAlpha, Palette.AccentBlue)))
                    {
                        pevent.Graphics.FillPath(readyFillBrush, path);
                    }
                    using (var readyPen = new Pen(Color.FromArgb(readyBorderAlpha, Palette.AccentBlue), 2.0f))
                    {
                        readyPen.DashStyle = DashStyle.Dash;
                        pevent.Graphics.DrawPath(readyPen, path);
                    }
                }
                else
                {
                    using (var borderPen = new Pen(borderCol, (IsSelected || (IsHovered && Enabled)) ? 1.8f : 1f))
                    {
                        pevent.Graphics.DrawPath(borderPen, path);
                    }
                }

                if (!IsPressed)
                {
                    int bevelEnd = Math.Max(rect.Left + Radius, rect.Right - Radius);
                    using (var topPen = new Pen(topBev, 1f))
                    {
                        pevent.Graphics.DrawLine(topPen, rect.Left + Radius, rect.Top + 1, bevelEnd, rect.Top + 1);
                    }
                    using (var botPen = new Pen(botBev, 1f))
                    {
                        pevent.Graphics.DrawLine(botPen, rect.Left + Radius, rect.Bottom - 1, bevelEnd, rect.Bottom - 1);
                    }
                }
            }

            if (DropRippleProgress > 0f && DropRippleProgress < 0.82f)
            {
                float outerNorm = DropRippleProgress / 0.82f;
                int outerGrow = Math.Max(1, (int)Math.Round(outerNorm * 3.6f));
                int outerAlpha = Math.Max(0, Math.Min(255, (int)(205 * (1f - outerNorm))));
                Rectangle outerRipRect = new Rectangle(
                    Math.Max(0, rect.X - outerGrow),
                    Math.Max(0, rect.Y - outerGrow),
                    Math.Min(ClientRectangle.Width - 1 - Math.Max(0, rect.X - outerGrow), rect.Width + outerGrow * 2),
                    Math.Min(ClientRectangle.Height - 1 - Math.Max(0, rect.Y - outerGrow), rect.Height + outerGrow * 2)
                );
                if (outerAlpha > 4 && outerRipRect.Width > 8 && outerRipRect.Height > 8)
                {
                    using (var outerRipPath = GdiHelper.RoundedRect(outerRipRect, Radius + outerGrow))
                    using (var outerRipPen = new Pen(Color.FromArgb(outerAlpha, Palette.AccentEmerald), 2.0f))
                    {
                        pevent.Graphics.DrawPath(outerRipPen, outerRipPath);
                    }
                }
            }

            if (AlignLeftText)
            {
                int badgeReserve = string.IsNullOrEmpty(BadgeText) ? 10 : 38;
                int textStartX = rect.X + 10;
                if (ShowDragGrip)
                {
                    Color sbGripCol = (Variant == 1 || IsDropSuccess) ? Color.FromArgb(215, 255, 255, 255) : Color.FromArgb(145, fgCol);
                    int sbGripMidY = rect.Y + (rect.Height / 2);
                    using (var sbGripBrush = new SolidBrush(sbGripCol))
                    {
                        for (int sgRow = -1; sgRow <= 1; sgRow++)
                        {
                            int sgy = sbGripMidY + sgRow * 4 - 1;
                            pevent.Graphics.FillRectangle(sbGripBrush, rect.X + 6, sgy, 2, 2);
                            pevent.Graphics.FillRectangle(sbGripBrush, rect.X + 10, sgy, 2, 2);
                        }
                    }
                    textStartX += 7;
                }
                if (!string.IsNullOrEmpty(IconEmoji))
                {
                    int emSz = Math.Max(12, Math.Min(IconSize, rect.Height - 8));
                    Rectangle btnEmRect = new Rectangle(textStartX, rect.Y + (rect.Height - emSz) / 2, emSz, emSz);
                    ColorEmojiStore.DrawEmoji(pevent.Graphics, IconEmoji, btnEmRect, Font, fgCol);
                    textStartX += emSz + 7;
                }
                Rectangle textRect = new Rectangle(textStartX, rect.Y, Math.Max(10, rect.Right - textStartX - badgeReserve), rect.Height);
                TextRenderer.DrawText(
                    pevent.Graphics,
                    Text,
                    Font,
                    textRect,
                    fgCol,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix
                );

                if (!string.IsNullOrEmpty(BadgeText))
                {
                    Rectangle badgeRect = new Rectangle(rect.Right - 36, rect.Y, 28, rect.Height);
                    Color badgeCol = (Variant == 1 || IsDropSuccess) ? Color.FromArgb(224, 242, 254) : ((IsHovered && Enabled) ? Palette.AccentBlue : Palette.FgSecondary);
                    TextRenderer.DrawText(
                        pevent.Graphics,
                        BadgeText,
                        Font,
                        badgeRect,
                        badgeCol,
                        TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix
                    );
                }
            }
            else
            {
                if (!string.IsNullOrEmpty(IconEmoji))
                {
                    int centerEmSz = Math.Max(12, Math.Min(IconSize, rect.Height - 8));
                    if (string.IsNullOrEmpty(Text))
                    {
                        Rectangle iconOnlyRect = new Rectangle(rect.X + (rect.Width - centerEmSz) / 2, rect.Y + (rect.Height - centerEmSz) / 2, centerEmSz, centerEmSz);
                        ColorEmojiStore.DrawEmoji(pevent.Graphics, IconEmoji, iconOnlyRect, Font, fgCol);
                    }
                    else
                    {
                        Size measuredSz = TextRenderer.MeasureText(
                            pevent.Graphics,
                            Text,
                            Font,
                            new Size(Math.Max(10, rect.Width - 8), rect.Height),
                            TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine
                        );
                        int gapPx = 2;
                        int totalContentW = Math.Min(rect.Width - 8, centerEmSz + gapPx + measuredSz.Width);
                        int startX = rect.X + Math.Max(4, (rect.Width - totalContentW) / 2);
                        Rectangle centerEmRect = new Rectangle(startX, rect.Y + (rect.Height - centerEmSz) / 2, centerEmSz, centerEmSz);
                        ColorEmojiStore.DrawEmoji(pevent.Graphics, IconEmoji, centerEmRect, Font, fgCol);
                        Rectangle iconTextRect = new Rectangle(startX + centerEmSz + gapPx, rect.Y, Math.Max(10, rect.Right - (startX + centerEmSz + gapPx) - 2), rect.Height);
                        TextRenderer.DrawText(
                            pevent.Graphics,
                            Text,
                            Font,
                            iconTextRect,
                            fgCol,
                            TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix
                        );
                    }
                }
                else
                {
                    Rectangle textRect = new Rectangle(rect.X + 4, rect.Y, Math.Max(10, rect.Width - 8), rect.Height);
                    TextRenderer.DrawText(
                        pevent.Graphics,
                        Text,
                        Font,
                        textRect,
                        fgCol,
                        TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix
                    );
                }
            }

            if (ReorderDropEdge == 1 || ReorderDropEdge == 2)
            {
                int edgeLineY = (ReorderDropEdge == 1) ? 2 : Math.Max(3, ClientRectangle.Height - 3);
                using (var edgePen = new Pen(Palette.AccentBlue, 3f))
                {
                    pevent.Graphics.DrawLine(edgePen, 4, edgeLineY, Math.Max(8, ClientRectangle.Width - 5), edgeLineY);
                }
                using (var edgeCapBrush = new SolidBrush(Palette.AccentBlue))
                {
                    pevent.Graphics.FillEllipse(edgeCapBrush, 2, edgeLineY - 3, 6, 6);
                    pevent.Graphics.FillEllipse(edgeCapBrush, Math.Max(6, ClientRectangle.Width - 9), edgeLineY - 3, 6, 6);
                }
            }
        }
    }

    public class EmbossedProgressBar : Control
    {
        public ThemePalette Palette;
        public bool IsEmerald;
        public bool IsAmber;
        public bool IsError;
        public bool IsIndeterminate;
        public int Radius = 5;
        private int _maximum = 100;
        private int _value = 0;
        private int _pulsePhase = 0;

        public int Maximum
        {
            get { return _maximum; }
            set
            {
                _maximum = Math.Max(1, value);
                if (_value > _maximum) _value = _maximum;
                Invalidate();
            }
        }

        public int Value
        {
            get { return _value; }
            set
            {
                _value = Math.Max(0, Math.Min(_maximum, value));
                Invalidate();
            }
        }

        public int PulsePhase
        {
            get { return _pulsePhase; }
            set
            {
                _pulsePhase = value;
                Invalidate();
            }
        }

        public EmbossedProgressBar()
        {
            SetStyle(
                ControlStyles.AllPaintingInWmPaint |
                ControlStyles.UserPaint |
                ControlStyles.OptimizedDoubleBuffer |
                ControlStyles.ResizeRedraw,
                true
            );
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Color epbOuterBg = Parent != null ? Parent.BackColor : (Palette != null ? Palette.Canvas : BackColor);
            using (var epbBgBrush = new SolidBrush(epbOuterBg))
            {
                e.Graphics.FillRectangle(epbBgBrush, ClientRectangle);
            }
            if (ClientRectangle.Width < 6 || ClientRectangle.Height < 4) return;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

            Rectangle epbRect = new Rectangle(0, 0, ClientRectangle.Width - 1, ClientRectangle.Height - 1);
            Color epbWellFill = Palette != null ? Palette.Well : Color.FromArgb(241, 245, 249);
            Color epbWellBorder = Palette != null ? Palette.BorderSoft : Color.FromArgb(203, 213, 225);

            using (var epbWellPath = GdiHelper.RoundedRect(epbRect, Radius))
            {
                using (var epbWellBrush = new SolidBrush(epbWellFill))
                {
                    e.Graphics.FillPath(epbWellBrush, epbWellPath);
                }

                float epbRatio = _maximum > 0 ? Math.Max(0f, Math.Min(1f, (float)_value / (float)_maximum)) : 0f;
                int epbFillW = (int)Math.Round(epbRect.Width * epbRatio);
                if (epbRatio > 0f && epbFillW < 6) epbFillW = Math.Min(epbRect.Width, 6);

                if (epbFillW > 0)
                {
                    e.Graphics.SetClip(epbWellPath);
                    Rectangle epbFillRect = new Rectangle(epbRect.Left, epbRect.Top, epbFillW, epbRect.Height);
                    Color epbTopCol = IsError
                        ? Color.FromArgb(244, 63, 94)
                        : (IsEmerald
                            ? (Palette != null ? Palette.EmeraldTop : Color.FromArgb(16, 185, 129))
                            : (IsAmber
                                ? Color.FromArgb(245, 158, 11)
                                : (Palette != null ? Palette.PrimaryTop : Color.FromArgb(14, 165, 233))));
                    Color epbBotCol = IsError
                        ? Color.FromArgb(225, 29, 72)
                        : (IsEmerald
                            ? (Palette != null ? Palette.EmeraldBottom : Color.FromArgb(5, 150, 105))
                            : (IsAmber
                                ? Color.FromArgb(217, 119, 6)
                                : (Palette != null ? Palette.PrimaryBottom : Color.FromArgb(37, 99, 235))));
                    using (var epbFillBrush = new LinearGradientBrush(
                        new Rectangle(epbFillRect.X - 1, epbFillRect.Y, Math.Max(4, epbFillRect.Width + 2), epbFillRect.Height),
                        epbTopCol,
                        epbBotCol,
                        LinearGradientMode.Horizontal))
                    {
                        epbFillBrush.WrapMode = WrapMode.TileFlipXY;
                        using (var epbFillPath = GdiHelper.RoundedRect(epbFillRect, Radius))
                        {
                            e.Graphics.FillPath(epbFillBrush, epbFillPath);
                        }
                    }

                    if (IsIndeterminate && _value > 0 && epbFillW > 12)
                    {
                        using (var epbFillClipPath = GdiHelper.RoundedRect(epbFillRect, Radius))
                        {
                            e.Graphics.SetClip(epbFillClipPath);
                            int epbStripeStep = 14;
                            int epbStripeShift = (_pulsePhase / 2) % epbStripeStep;
                            using (var epbStripePen = new Pen(Color.FromArgb(52, 255, 255, 255), 5f))
                            {
                                for (int epbSx = epbFillRect.Left - epbFillRect.Height - epbStripeStep + epbStripeShift; epbSx < epbFillRect.Right + epbFillRect.Height; epbSx += epbStripeStep)
                                {
                                    e.Graphics.DrawLine(
                                        epbStripePen,
                                        epbSx,
                                        epbFillRect.Bottom + 2,
                                        epbSx + epbFillRect.Height + 4,
                                        epbFillRect.Top - 2
                                    );
                                }
                            }
                            if (epbFillW > 20)
                            {
                                float epbShimmerPos = (_pulsePhase % 100) / 100f;
                                int epbShimmerX = epbFillRect.Left + (int)Math.Round((epbFillW + 32) * epbShimmerPos) - 32;
                                Rectangle epbShimmerRect = new Rectangle(epbShimmerX, epbFillRect.Top, 36, epbFillRect.Height);
                                using (var epbShimmerBrush = new LinearGradientBrush(
                                    epbShimmerRect,
                                    Color.FromArgb(0, 255, 255, 255),
                                    Color.FromArgb(105, 255, 255, 255),
                                    LinearGradientMode.Horizontal))
                                {
                                    epbShimmerBrush.WrapMode = WrapMode.TileFlipXY;
                                    e.Graphics.FillRectangle(epbShimmerBrush, Rectangle.Intersect(epbFillRect, epbShimmerRect));
                                }
                            }
                        }
                    }
                    e.Graphics.ResetClip();
                }

                using (var epbWellPen = new Pen(epbWellBorder, 1f))
                {
                    e.Graphics.DrawPath(epbWellPen, epbWellPath);
                }
            }
        }
    }

    public class InstallQueueEntry
    {
        public ProgramDef Program { get; set; }
        public string ResolvedPath { get; set; }
        public string SilentArgs { get; set; }
        public bool UseSilentMode { get; set; }
        public string DisplayName { get; set; }
        public string CommandLine { get; set; }
        public string Emoji { get; set; }
        public Image IconBitmap { get; set; }
        public string Status { get; set; }
        public int ProgressPercent { get; set; }
    }

    public class InstallRunnerDialog : Form
    {
        private readonly List<InstallQueueEntry> Entries;
        private readonly ThemePalette DlgPalette;
        private readonly bool DlgIsKorean;
        private readonly bool IsSingleLaunch;
        private readonly bool IsDryRun;
        private readonly int DelaySeconds;

        private readonly Font DlgEmojiFont = new Font("Segoe UI Emoji", 12.5f, FontStyle.Regular);
        private readonly Font DlgTitleFont = new Font("Malgun Gothic", 11.5f, FontStyle.Bold);
        private readonly Font DlgRowTitleFont = new Font("Malgun Gothic", 9.5f, FontStyle.Bold);
        private readonly Font DlgMonoFont = new Font("Consolas", 8.4f, FontStyle.Regular);
        private readonly Font DlgSmallBoldFont = new Font("Malgun Gothic", 8.5f, FontStyle.Bold);

        private Panel DlgHeaderPanel;
        private Label DlgHeaderTitle;
        private Label DlgHeaderSub;
        private EmbossedPanel OverallCard;
        private Label OverallCaptionLabel;
        private Label OverallValueLabel;
        private EmbossedProgressBar OverallBar;
        private Label DelayStatusLabel;
        private Label OverallEtaLabel;
        private Panel EntriesHostPanel;
        private Panel LogHostPanel;
        private EmbossedPanel LogCard;
        private Label LogCaptionLabel;
        private TextBox LogPreviewBox;
        private Panel DlgFooterPanel;
        private Label DlgFooterSummaryLabel;
        private EmbossedButton ToggleLogBtn;
        private EmbossedButton CopyLogBtn;
        private EmbossedButton CloseDlgBtn;
        private System.Windows.Forms.Timer RunnerPulseTimer;

        private readonly List<EmbossedPanel> RowCards = new List<EmbossedPanel>();
        private readonly List<EmbossedProgressBar> RowBars = new List<EmbossedProgressBar>();
        private readonly List<Label> RowBadgeLabels = new List<Label>();
        private readonly StringBuilder LogLinesBuffer = new StringBuilder();
        private int ActiveQueueIdx = -1;
        private int PulseTickCounter = 0;
        private bool IsClosingRequested = false;
        private bool IsBatchFinished = false;
        private int CooldownRemainSec = 0;
        private DateTime RunStartedAtUtc = DateTime.UtcNow;

        public int InstalledCount { get; private set; }
        public int WarnCount { get; private set; }
        public List<string> MissingNames { get; private set; }

        public InstallRunnerDialog(
            List<InstallQueueEntry> entries,
            ThemePalette palette,
            bool isKorean,
            bool isSingleLaunch,
            int delaySeconds)
            : this(entries, palette, isKorean, isSingleLaunch, delaySeconds, false)
        {
        }

        public InstallRunnerDialog(
            List<InstallQueueEntry> entries,
            ThemePalette palette,
            bool isKorean,
            bool isSingleLaunch,
            int delaySeconds,
            bool isDryRun)
        {
            Entries = entries ?? new List<InstallQueueEntry>();
            DlgPalette = palette;
            DlgIsKorean = isKorean;
            IsSingleLaunch = isSingleLaunch;
            IsDryRun = isDryRun;
            DelaySeconds = Math.Max(0, delaySeconds);
            MissingNames = new List<string>();

            if (IsDryRun)
            {
                Text = isKorean ? "WinAppSetup - 테스트 실행 (로그 미리보기)" : "WinAppSetup - Test Run (Log Preview)";
            }
            else
            {
                Text = isSingleLaunch
                    ? (isKorean ? "WinAppSetup - 설치 파일 직접 실행" : "WinAppSetup - Single Installer Launch")
                    : (isKorean ? "WinAppSetup - 일괄 설치 실행" : "WinAppSetup - Batch Installer Runner");
            }
            int baseH = IsDryRun ? 540 : (isSingleLaunch ? 348 : 290);
            int targetH = IsDryRun
                ? Math.Min(700, Math.Max(540, 440 + Math.Min(Entries.Count, 3) * 82))
                : (isSingleLaunch ? 348 : Math.Min(600, Math.Max(420, baseH + Entries.Count * 82)));
            Size = new Size(740, targetH);
            MinimumSize = new Size(620, IsDryRun ? 480 : 320);
            StartPosition = FormStartPosition.CenterParent;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            DoubleBuffered = true;
            BackColor = DlgPalette.Canvas;
            ForeColor = DlgPalette.FgPrimary;
            Font = new Font("Malgun Gothic", 9.5f);

            BuildDialogUi();

            RunnerPulseTimer = new System.Windows.Forms.Timer { Interval = 50 };
            RunnerPulseTimer.Tick += OnPulseTick;

            Shown += async (s, e) => await ExecuteQueueAsync();
            FormClosing += (s, e) =>
            {
                IsClosingRequested = true;
                if (RunnerPulseTimer != null)
                {
                    RunnerPulseTimer.Stop();
                    RunnerPulseTimer.Dispose();
                    RunnerPulseTimer = null;
                }
            };
        }

        private void AppendRunLog(string lineText)
        {
            if (string.IsNullOrEmpty(lineText)) return;
            LogLinesBuffer.AppendLine(lineText);
            if (LogPreviewBox != null && !LogPreviewBox.IsDisposed)
            {
                LogPreviewBox.Text = LogLinesBuffer.ToString();
                LogPreviewBox.SelectionStart = LogPreviewBox.TextLength;
                LogPreviewBox.ScrollToCaret();
            }
        }

        private void BuildDialogUi()
        {
            DlgHeaderPanel = new Panel { Dock = DockStyle.Top, Height = 64, BackColor = DlgPalette.Header };
            DlgHeaderPanel.Paint += (s, e) =>
            {
                Rectangle dlgHdrTopRect = new Rectangle(0, 0, DlgHeaderPanel.ClientRectangle.Width, 3);
                Rectangle dlgHdrGradRect = new Rectangle(-1, 0, Math.Max(10, DlgHeaderPanel.ClientRectangle.Width + 2), 3);
                using (var dlgHdrGrad = new LinearGradientBrush(dlgHdrGradRect, IsDryRun ? DlgPalette.AccentViolet : DlgPalette.AccentBlue, DlgPalette.AccentEmerald, LinearGradientMode.Horizontal))
                {
                    dlgHdrGrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillRectangle(dlgHdrGrad, dlgHdrTopRect);
                }
                using (var dlgTopSep = new Pen(DlgPalette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(dlgTopSep, 0, DlgHeaderPanel.ClientRectangle.Height - 1, DlgHeaderPanel.ClientRectangle.Width, DlgHeaderPanel.ClientRectangle.Height - 1);
                }
                Rectangle dlgHeroEmojiRect = new Rectangle(18, 19, 26, 26);
                if (IsSingleLaunch && Entries.Count > 0 && Entries[0].IconBitmap != null)
                {
                    FileIconStore.DrawImageFit(e.Graphics, Entries[0].IconBitmap, dlgHeroEmojiRect);
                }
                else
                {
                    string dlgHeroEm = IsDryRun
                        ? "\\ud83e\\uddea"
                        : (IsSingleLaunch
                            ? (Entries.Count > 0 && !string.IsNullOrEmpty(Entries[0].Emoji) ? Entries[0].Emoji : "\\u2699\\ufe0f")
                            : "\\ud83d\\udce6");
                    ColorEmojiStore.DrawEmoji(e.Graphics, dlgHeroEm, dlgHeroEmojiRect, DlgEmojiFont, DlgPalette.AccentBlue);
                }
            };

            DlgHeaderTitle = new Label
            {
                Left = 52,
                Top = 12,
                Width = 640,
                Height = 22,
                Font = DlgTitleFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgPrimary,
                Text = IsDryRun
                    ? (DlgIsKorean ? "테스트 실행 · 무인 설치 로그 미리보기 (Dry-Run)" : "Test Run · Silent Switch Log Preview (Dry-Run)")
                    : (IsSingleLaunch
                        ? (DlgIsKorean ? "설치 파일 직접 실행" : "Single Installer Launch")
                        : (DlgIsKorean ? "일괄 설치 실행" : "Batch Installer Runner"))
            };
            DlgHeaderSub = new Label
            {
                Left = 52,
                Top = 36,
                Width = 640,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgSecondary,
                Text = IsDryRun
                    ? (DlgIsKorean
                        ? string.Format("실제 설치를 실행하지 않고 {0}개 항목의 명령줄·설치기 엔진·무인 스위치를 사전 검증합니다.", Entries.Count)
                        : string.Format("Inspecting {0} item(s): command lines, installer engines, and silent flags without executing.", Entries.Count))
                    : (DlgIsKorean
                        ? string.Format("총 {0}개 프로그램 실행 상태 및 설치 진행률", Entries.Count)
                        : string.Format("Running {0} installer(s) and tracking live progress", Entries.Count))
            };
            DlgHeaderPanel.Controls.AddRange(new Control[] { DlgHeaderTitle, DlgHeaderSub });

            var overallHost = new Panel { Dock = DockStyle.Top, Height = 96, Padding = new Padding(16, 12, 16, 6), BackColor = DlgPalette.Canvas };
            OverallCard = new EmbossedPanel
            {
                Dock = DockStyle.Fill,
                Palette = DlgPalette,
                ZoneColor = DlgPalette.Surface,
                AccentStart = IsDryRun ? DlgPalette.AccentViolet : DlgPalette.AccentBlue,
                AccentEnd = DlgPalette.AccentEmerald,
                Radius = 11
            };
            OverallCaptionLabel = new Label
            {
                Left = 14,
                Top = 11,
                Width = 300,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.FgPrimary,
                Text = IsDryRun
                    ? (DlgIsKorean ? "매개변수 테스트 시뮬레이션 진행률" : "Dry-Run Simulation Progress")
                    : (DlgIsKorean ? "프로그램 설치 진행률" : "Installation Progress")
            };
            OverallValueLabel = new Label
            {
                Left = 440,
                Top = 11,
                Width = 238,
                Height = 18,
                TextAlign = ContentAlignment.MiddleRight,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.AccentBlue,
                Text = string.Format("0 / {0} (0%)", Entries.Count)
            };
            OverallBar = new EmbossedProgressBar
            {
                Left = 14,
                Top = 33,
                Width = 664,
                Height = 15,
                Radius = 6,
                Maximum = 100,
                Value = 0,
                Palette = DlgPalette
            };
            DelayStatusLabel = new Label
            {
                Left = 14,
                Top = 53,
                Width = 376,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.AccentAmber,
                Text = IsDryRun
                    ? (DlgIsKorean ? "테스트 로그 시뮬레이션 준비 중..." : "Preparing dry-run log simulation...")
                    : (DlgIsKorean ? "실행 준비 중..." : "Preparing installer queue...")
            };
            OverallEtaLabel = new Label
            {
                Left = 396,
                Top = 53,
                Width = 282,
                Height = 18,
                TextAlign = ContentAlignment.MiddleRight,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.FgSecondary,
                Text = DlgIsKorean ? "남은 예상 시간: 계산 중..." : "Est. remaining: Calculating..."
            };
            OverallCard.Controls.AddRange(new Control[] { OverallCaptionLabel, OverallValueLabel, OverallBar, DelayStatusLabel, OverallEtaLabel });
            overallHost.Controls.Add(OverallCard);

            EntriesHostPanel = new Panel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                Padding = new Padding(16, 4, 16, 8),
                BackColor = DlgPalette.Canvas
            };

            int cardY = 4;
            int cardW = 676;
            for (int rowIdx = 0; rowIdx < Entries.Count; rowIdx++)
            {
                InstallQueueEntry entryItem = Entries[rowIdx];
                var rowCard = new EmbossedPanel
                {
                    Left = 16,
                    Top = cardY,
                    Width = cardW,
                    Height = 76,
                    Palette = DlgPalette,
                    ZoneColor = DlgPalette.Surface,
                    Radius = 10
                };
                var rowIconBox = new EmbossedPanel
                {
                    Left = 12,
                    Top = 12,
                    Width = 36,
                    Height = 36,
                    IsWell = true,
                    Radius = 9,
                    Palette = DlgPalette,
                    ZoneColor = DlgPalette.IconTileBg,
                    CustomBorder = DlgPalette.IconTileBorder,
                    IconEmoji = string.IsNullOrEmpty(entryItem.Emoji) ? "\\u2699\\ufe0f" : entryItem.Emoji,
                    IconBitmap = entryItem.IconBitmap,
                    IconSize = 20
                };
                var rowNameLbl = new Label
                {
                    Left = 58,
                    Top = 10,
                    Width = 420,
                    Height = 20,
                    Font = DlgRowTitleFont,
                    BackColor = DlgPalette.Surface,
                    ForeColor = DlgPalette.FgPrimary,
                    Text = entryItem.DisplayName
                };
                var rowCmdLbl = new Label
                {
                    Left = 58,
                    Top = 31,
                    Width = 470,
                    Height = 17,
                    Font = DlgMonoFont,
                    BackColor = DlgPalette.Surface,
                    ForeColor = DlgPalette.FgSecondary,
                    Text = entryItem.CommandLine
                };
                var rowBadgeLbl = new Label
                {
                    Left = 496,
                    Top = 11,
                    Width = 164,
                    Height = 20,
                    TextAlign = ContentAlignment.MiddleRight,
                    Font = DlgSmallBoldFont,
                    BackColor = DlgPalette.Surface,
                    ForeColor = DlgPalette.FgSecondary,
                    Text = DlgIsKorean ? "대기 중" : "Queued"
                };
                var rowProgBar = new EmbossedProgressBar
                {
                    Left = 12,
                    Top = 55,
                    Width = cardW - 26,
                    Height = 9,
                    Radius = 4,
                    Maximum = 100,
                    Value = 0,
                    Palette = DlgPalette
                };

                rowCard.Controls.AddRange(new Control[] { rowIconBox, rowNameLbl, rowCmdLbl, rowBadgeLbl, rowProgBar });
                EntriesHostPanel.Controls.Add(rowCard);
                RowCards.Add(rowCard);
                RowBars.Add(rowProgBar);
                RowBadgeLabels.Add(rowBadgeLbl);
                cardY += 84;
            }

            LogHostPanel = new Panel
            {
                Dock = DockStyle.Bottom,
                Height = 204,
                Padding = new Padding(16, 4, 16, 10),
                BackColor = DlgPalette.Canvas,
                Visible = IsDryRun
            };
            LogCard = new EmbossedPanel
            {
                Dock = DockStyle.Fill,
                Palette = DlgPalette,
                ZoneColor = Color.FromArgb(15, 23, 42),
                CustomBorder = DlgPalette.Border,
                Radius = 10
            };
            LogCaptionLabel = new Label
            {
                Left = 12,
                Top = 8,
                Width = 650,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = Color.FromArgb(15, 23, 42),
                ForeColor = Color.FromArgb(125, 211, 252),
                Text = IsDryRun
                    ? (DlgIsKorean ? "테스트 실행 로그 미리보기 (실제 설치 파일은 실행되지 않음)" : "Test Execution Log Preview (No files executed)")
                    : (DlgIsKorean ? "실행 명령 로그" : "Execution Command Log")
            };
            LogPreviewBox = new TextBox
            {
                Left = 12,
                Top = 30,
                Width = 668,
                Height = 148,
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Both,
                WordWrap = false,
                BorderStyle = BorderStyle.None,
                BackColor = Color.FromArgb(15, 23, 42),
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = DlgMonoFont
            };
            LogCard.Controls.AddRange(new Control[] { LogCaptionLabel, LogPreviewBox });
            LogHostPanel.Controls.Add(LogCard);

            DlgFooterPanel = new Panel { Dock = DockStyle.Bottom, Height = 56, BackColor = DlgPalette.Header };
            DlgFooterPanel.Paint += (s, e) =>
            {
                using (var dlgBotSep = new Pen(DlgPalette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(dlgBotSep, 0, 0, DlgFooterPanel.ClientRectangle.Width, 0);
                }
            };
            DlgFooterSummaryLabel = new Label
            {
                Left = 18,
                Top = 18,
                Width = 350,
                Height = 20,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgSecondary,
                Text = IsDryRun
                    ? (DlgIsKorean ? "테스트 실행 중에는 실제 설치가 진행되지 않습니다." : "Dry-run mode does not launch installers.")
                    : (DlgIsKorean ? "설치가 완료되면 자동으로 상태가 갱신됩니다." : "Status updates automatically as installers run.")
            };
            ToggleLogBtn = new EmbossedButton
            {
                Left = 378,
                Top = 11,
                Width = 104,
                Height = 34,
                Radius = 8,
                Variant = 0,
                Font = DlgSmallBoldFont,
                Palette = DlgPalette,
                Text = LogHostPanel.Visible ? (DlgIsKorean ? "로그 숨기기" : "Hide Log") : (DlgIsKorean ? "로그 보기" : "Show Log")
            };
            ToggleLogBtn.Click += (s, e) =>
            {
                LogHostPanel.Visible = !LogHostPanel.Visible;
                ToggleLogBtn.Text = LogHostPanel.Visible
                    ? (DlgIsKorean ? "로그 숨기기" : "Hide Log")
                    : (DlgIsKorean ? "로그 보기" : "Show Log");
                if (LogHostPanel.Visible && Height < 480)
                {
                    Height = 520;
                }
            };
            CopyLogBtn = new EmbossedButton
            {
                Left = 490,
                Top = 11,
                Width = 104,
                Height = 34,
                Radius = 8,
                Variant = 0,
                Font = DlgSmallBoldFont,
                Palette = DlgPalette,
                Text = DlgIsKorean ? "로그 복사" : "Copy Log"
            };
            CopyLogBtn.Click += (s, e) =>
            {
                try
                {
                    string copyTxt = LogLinesBuffer.ToString();
                    if (!string.IsNullOrEmpty(copyTxt))
                    {
                        Clipboard.SetText(copyTxt);
                        CopyLogBtn.Text = DlgIsKorean ? "복사 완료" : "Copied";
                    }
                }
                catch { }
            };
            CloseDlgBtn = new EmbossedButton
            {
                Left = 602,
                Top = 11,
                Width = 102,
                Height = 34,
                Radius = 8,
                Variant = 0,
                Font = DlgSmallBoldFont,
                Palette = DlgPalette,
                DialogResult = DialogResult.OK,
                Text = DlgIsKorean ? "닫기" : "Close"
            };
            DlgFooterPanel.Controls.AddRange(new Control[] { DlgFooterSummaryLabel, ToggleLogBtn, CopyLogBtn, CloseDlgBtn });
            AcceptButton = CloseDlgBtn;
            CancelButton = CloseDlgBtn;

            Controls.Add(EntriesHostPanel);
            Controls.Add(LogHostPanel);
            Controls.Add(overallHost);
            Controls.Add(DlgFooterPanel);
            Controls.Add(DlgHeaderPanel);
        }

        private void OnPulseTick(object sender, EventArgs e)
        {
            PulseTickCounter++;
            if (ActiveQueueIdx >= 0 && ActiveQueueIdx < Entries.Count)
            {
                InstallQueueEntry activeEntry = Entries[ActiveQueueIdx];
                if (activeEntry.Status == "running")
                {
                    int curPct = activeEntry.ProgressPercent;
                    if (curPct < 52) curPct += 4;
                    else if (curPct < 78) curPct += 2;
                    else if (curPct < 92 && (PulseTickCounter % 2 == 0)) curPct += 1;
                    activeEntry.ProgressPercent = Math.Min(92, curPct);

                    if (ActiveQueueIdx < RowBars.Count)
                    {
                        EmbossedProgressBar activeBar = RowBars[ActiveQueueIdx];
                        activeBar.Value = activeEntry.ProgressPercent;
                        activeBar.PulsePhase = PulseTickCounter * 4;
                    }
                    if (ActiveQueueIdx < RowBadgeLabels.Count)
                    {
                        Label activeBadge = RowBadgeLabels[ActiveQueueIdx];
                        activeBadge.Text = IsDryRun
                            ? (DlgIsKorean
                                ? string.Format("검증 중... {0}%", activeEntry.ProgressPercent)
                                : string.Format("Checking... {0}%", activeEntry.ProgressPercent))
                            : (DlgIsKorean
                                ? string.Format("설치 중... {0}%", activeEntry.ProgressPercent)
                                : string.Format("Running... {0}%", activeEntry.ProgressPercent));
                    }
                }
            }
            if (!IsBatchFinished)
            {
                OverallBar.PulsePhase = PulseTickCounter * 4;
                if (PulseTickCounter % 4 == 0)
                {
                    UpdateOverallProgressUi();
                }
            }
        }

        private static string FormatEtaDuration(int etaSec, bool isKor)
        {
            int safeEta = Math.Max(0, etaSec);
            int etaH = safeEta / 3600;
            int etaM = (safeEta % 3600) / 60;
            int etaS = safeEta % 60;
            if (isKor)
            {
                if (etaH > 0) return etaM > 0 ? string.Format("{0}시간 {1}분", etaH, etaM) : string.Format("{0}시간", etaH);
                if (etaM > 0) return etaS > 0 ? string.Format("{0}분 {1}초", etaM, etaS) : string.Format("{0}분", etaM);
                return string.Format("{0}초", etaS);
            }
            if (etaH > 0) return etaM > 0 ? string.Format("{0}h {1}m", etaH, etaM) : string.Format("{0}h", etaH);
            if (etaM > 0) return etaS > 0 ? string.Format("{0}m {1}s", etaM, etaS) : string.Format("{0}m", etaM);
            return string.Format("{0}s", etaS);
        }

        private int ComputeBatchEtaSeconds()
        {
            if (Entries.Count == 0) return 0;
            int etaDone = 0;
            int etaPending = 0;
            int etaRunPct = -1;
            for (int etaIdx = 0; etaIdx < Entries.Count; etaIdx++)
            {
                InstallQueueEntry etaEntry = Entries[etaIdx];
                if (etaEntry.Status == "completed" || etaEntry.Status == "error") etaDone++;
                else if (etaEntry.Status == "running") etaRunPct = Math.Max(0, Math.Min(98, etaEntry.ProgressPercent));
                else etaPending++;
            }
            bool etaWaiting = CooldownRemainSec > 0;
            if (etaDone >= Entries.Count && !etaWaiting) return 0;

            double elapsedMsTotal = Math.Max(0.0, (DateTime.UtcNow - RunStartedAtUtc).TotalMilliseconds);
            int remDelaySec = etaWaiting
                ? CooldownRemainSec + Math.Max(0, etaPending - 1) * DelaySeconds
                : etaPending * DelaySeconds;
            int fullGaps = etaWaiting
                ? Math.Max(0, etaDone - 1)
                : (etaRunPct >= 0 ? etaDone : Math.Max(0, etaDone - 1));
            int partWait = etaWaiting ? Math.Max(0, DelaySeconds - CooldownRemainSec) : 0;
            double activeElapsedMs = Math.Max(0.0, elapsedMsTotal - (fullGaps * DelaySeconds + partWait) * 1000.0);

            double runFrac = etaRunPct >= 0 ? Math.Min(0.95, Math.Max(0.05, etaRunPct / 100.0)) : 0.0;
            double doneUnits = etaDone + runFrac;
            double remUnits = etaPending + (etaRunPct >= 0 ? 1.0 - runFrac : 0.0);

            double msPerUnit = IsDryRun ? 220.0 : 4000.0;
            if (etaDone >= 1 && activeElapsedMs >= 200.0)
            {
                msPerUnit = activeElapsedMs / Math.Max((double)etaDone, doneUnits);
            }
            else if (doneUnits >= 0.45 && activeElapsedMs >= 300.0)
            {
                msPerUnit = activeElapsedMs / doneUnits;
            }
            double totalRemSec = (remUnits * msPerUnit) / 1000.0 + remDelaySec;
            if (totalRemSec <= 0.0) return 0;
            return Math.Max(1, (int)Math.Ceiling(totalRemSec));
        }

        private void UpdateOverallProgressUi()
        {
            if (Entries.Count == 0)
            {
                OverallBar.Value = 100;
                OverallValueLabel.Text = "0 / 0 (100%)";
                OverallEtaLabel.Text = DlgIsKorean ? "완료" : "Done";
                return;
            }
            int doneTotal = 0;
            int sumProg = 0;
            for (int kIdx = 0; kIdx < Entries.Count; kIdx++)
            {
                InstallQueueEntry qItem = Entries[kIdx];
                if (qItem.Status == "completed" || qItem.Status == "error")
                {
                    doneTotal++;
                    sumProg += 100;
                }
                else
                {
                    sumProg += Math.Max(0, Math.Min(100, qItem.ProgressPercent));
                }
            }
            int pctTotal = (int)Math.Round(sumProg / (double)Entries.Count);
            OverallBar.Value = Math.Max(0, Math.Min(100, pctTotal));
            OverallValueLabel.Text = string.Format("{0} / {1} ({2}%)", doneTotal, Entries.Count, pctTotal);

            int elapsedWholeSec = Math.Max(0, (int)Math.Floor((DateTime.UtcNow - RunStartedAtUtc).TotalSeconds));
            if (IsBatchFinished)
            {
                OverallEtaLabel.ForeColor = DlgPalette.AccentEmerald;
                OverallEtaLabel.Text = DlgIsKorean
                    ? string.Format("총 소요 시간: {0}", FormatEtaDuration(elapsedWholeSec, true))
                    : string.Format("Completed in: {0}", FormatEtaDuration(elapsedWholeSec, false));
            }
            else
            {
                int etaSec = ComputeBatchEtaSeconds();
                OverallEtaLabel.ForeColor = CooldownRemainSec > 0 ? DlgPalette.AccentAmber : DlgPalette.AccentBlue;
                OverallEtaLabel.Text = DlgIsKorean
                    ? string.Format("남은 예상 시간: {0} 남음 · 경과 {1}", FormatEtaDuration(etaSec, true), FormatEtaDuration(elapsedWholeSec, true))
                    : string.Format("Est. remaining: {0} left · Elapsed {1}", FormatEtaDuration(etaSec, false), FormatEtaDuration(elapsedWholeSec, false));
            }
        }

        private async Task ExecuteQueueAsync()
        {
            RunStartedAtUtc = DateTime.UtcNow;
            IsBatchFinished = false;
            CooldownRemainSec = 0;
            if (RunnerPulseTimer != null) RunnerPulseTimer.Start();

            AppendRunLog(string.Format(
                "[{0}] mode={1} | count={2} | delay={3}s",
                IsDryRun ? "DRY-RUN" : "EXEC-LOG",
                IsDryRun ? "PREVIEW_ONLY" : "LIVE_INSTALL",
                Entries.Count,
                DelaySeconds
            ));

            for (int qIdx = 0; qIdx < Entries.Count; qIdx++)
            {
                if (IsClosingRequested) break;

                InstallQueueEntry qEntry = Entries[qIdx];
                ActiveQueueIdx = qIdx;
                qEntry.Status = "running";
                qEntry.ProgressPercent = 25;

                RowCards[qIdx].CustomBorder = IsDryRun ? DlgPalette.AccentViolet : DlgPalette.AccentBlue;
                RowCards[qIdx].Invalidate();
                RowBars[qIdx].IsIndeterminate = true;
                RowBars[qIdx].Value = 25;
                RowBadgeLabels[qIdx].ForeColor = IsDryRun ? DlgPalette.AccentViolet : DlgPalette.AccentBlue;
                RowBadgeLabels[qIdx].Text = IsDryRun
                    ? (DlgIsKorean ? "검증 중... 25%" : "Checking... 25%")
                    : (DlgIsKorean ? "설치 중... 25%" : "Running... 25%");
                OverallBar.IsIndeterminate = true;
                DelayStatusLabel.ForeColor = IsDryRun ? DlgPalette.AccentViolet : DlgPalette.AccentBlue;
                DelayStatusLabel.Text = (IsDryRun
                    ? (DlgIsKorean ? "매개변수·파일 검증 중: " : "Inspecting item: ")
                    : (DlgIsKorean ? "설치 진행 중: " : "Installing: ")) + qEntry.DisplayName;
                UpdateOverallProgressUi();

                string execCandidatePath = !string.IsNullOrEmpty(qEntry.ResolvedPath) ? qEntry.ResolvedPath : "";
                bool filePresentOnDisk = !string.IsNullOrEmpty(execCandidatePath) && File.Exists(execCandidatePath);
                string execArgsText = qEntry.SilentArgs ?? "";
                string engId = "unknown";
                string engLabel = LauncherForm.DetectInstallerEngineOnDisk(execCandidatePath, DlgIsKorean, out engId);
                string workDirStr = !string.IsNullOrEmpty(execCandidatePath) ? (Path.GetDirectoryName(execCandidatePath) ?? "") : "";
                string formattedCmdPreview = LauncherForm.FormatExecutionCommandLine(execCandidatePath, qEntry.CommandLine, execArgsText);
                bool diagIsWarn = false;
                string diagMsg = LauncherForm.AnalyzeSilentArgsForLog(execCandidatePath, engId, execArgsText, qEntry.UseSilentMode, DlgIsKorean, out diagIsWarn);

                AppendRunLog("");
                AppendRunLog(string.Format("[{0}/{1}] {2}", qIdx + 1, Entries.Count, qEntry.DisplayName));
                AppendRunLog(string.Format("  [ENGINE]  {0}", engLabel));
                AppendRunLog(string.Format("  [WORKDIR] {0}", string.IsNullOrEmpty(workDirStr) ? "(unresolved)" : workDirStr));
                AppendRunLog(string.Format("  [CMD]     {0}", formattedCmdPreview));
                AppendRunLog(string.Format("  [{0}]   {1}", diagIsWarn ? "WARN" : "PASS", diagMsg));

                if (IsDryRun)
                {
                    await Task.Run(() => System.Threading.Thread.Sleep(140));
                    if (IsClosingRequested) return;
                    if (!filePresentOnDisk)
                    {
                        qEntry.Status = "error";
                        qEntry.ProgressPercent = 100;
                        RowBars[qIdx].IsIndeterminate = false;
                        RowBars[qIdx].IsError = true;
                        RowBars[qIdx].Value = 100;
                        RowCards[qIdx].CustomBorder = Color.FromArgb(244, 63, 94);
                        RowCards[qIdx].Invalidate();
                        RowBadgeLabels[qIdx].ForeColor = Color.FromArgb(244, 63, 94);
                        RowBadgeLabels[qIdx].Text = DlgIsKorean ? "파일 미발견" : "Missing";
                        MissingNames.Add(qEntry.DisplayName);
                        AppendRunLog(DlgIsKorean
                            ? "  [CHECK]   현재 루트 경로에서 설치 파일을 찾지 못했습니다."
                            : "  [CHECK]   Target installer file was not found under current root path.");
                    }
                    else
                    {
                        if (diagIsWarn) WarnCount++;
                        qEntry.Status = "completed";
                        qEntry.ProgressPercent = 100;
                        InstalledCount++;
                        RowBars[qIdx].IsIndeterminate = false;
                        RowBars[qIdx].IsEmerald = !diagIsWarn;
                        RowBars[qIdx].Value = 100;
                        RowCards[qIdx].CustomBorder = diagIsWarn ? DlgPalette.AccentAmber : DlgPalette.AccentEmerald;
                        RowCards[qIdx].Invalidate();
                        RowBadgeLabels[qIdx].ForeColor = diagIsWarn ? DlgPalette.AccentAmber : DlgPalette.AccentEmerald;
                        RowBadgeLabels[qIdx].Text = diagIsWarn
                            ? (DlgIsKorean ? "주의 (로그 확인)" : "Warn")
                            : (DlgIsKorean ? "검증 통과" : "OK");
                        AppendRunLog(DlgIsKorean
                            ? "  [DRY-RUN] 실제 프로세스를 실행하지 않고 시뮬레이션 완료."
                            : "  [DRY-RUN] Simulated without spawning process.");
                    }
                }
                else if (!filePresentOnDisk)
                {
                    qEntry.Status = "error";
                    qEntry.ProgressPercent = 100;
                    RowBars[qIdx].IsIndeterminate = false;
                    RowBars[qIdx].IsError = true;
                    RowBars[qIdx].Value = 100;
                    RowCards[qIdx].CustomBorder = Color.FromArgb(244, 63, 94);
                    RowCards[qIdx].Invalidate();
                    RowBadgeLabels[qIdx].ForeColor = Color.FromArgb(244, 63, 94);
                    RowBadgeLabels[qIdx].Text = DlgIsKorean ? "파일 미발견" : "Missing";
                    MissingNames.Add(qEntry.DisplayName);
                    AppendRunLog(DlgIsKorean ? "  [ERROR]   파일 미발견으로 실행 생략됨." : "  [ERROR]   Skipped because file was not found.");
                }
                else
                {
                    string execFullPath = qEntry.ResolvedPath;
                    try
                    {
                        await Task.Run(() =>
                        {
                            var spawnPsi = LauncherForm.BuildInstallerStartInfo(execFullPath, execArgsText);
                            var spawnProc = Process.Start(spawnPsi);
                            if (spawnProc != null) spawnProc.WaitForExit();
                        });
                        if (IsClosingRequested) return;
                        qEntry.Status = "completed";
                        qEntry.ProgressPercent = 100;
                        InstalledCount++;
                        RowBars[qIdx].IsIndeterminate = false;
                        RowBars[qIdx].IsEmerald = true;
                        RowBars[qIdx].Value = 100;
                        RowCards[qIdx].CustomBorder = DlgPalette.AccentEmerald;
                        RowCards[qIdx].Invalidate();
                        RowBadgeLabels[qIdx].ForeColor = DlgPalette.AccentEmerald;
                        RowBadgeLabels[qIdx].Text = DlgIsKorean ? "완료" : "Done";
                        AppendRunLog(DlgIsKorean ? "  [DONE]    프로세스 종료 확인." : "  [DONE]    Process exited.");
                    }
                    catch (Exception runEx)
                    {
                        if (IsClosingRequested) return;
                        qEntry.Status = "error";
                        qEntry.ProgressPercent = 100;
                        RowBars[qIdx].IsIndeterminate = false;
                        RowBars[qIdx].IsError = true;
                        RowBars[qIdx].Value = 100;
                        RowCards[qIdx].CustomBorder = Color.FromArgb(244, 63, 94);
                        RowCards[qIdx].Invalidate();
                        RowBadgeLabels[qIdx].ForeColor = Color.FromArgb(244, 63, 94);
                        RowBadgeLabels[qIdx].Text = DlgIsKorean ? "실행 오류" : "Error";
                        MissingNames.Add(qEntry.DisplayName);
                        AppendRunLog("  [ERROR]   " + runEx.Message);
                    }
                }

                ActiveQueueIdx = -1;
                CooldownRemainSec = 0;
                OverallBar.IsAmber = false;
                OverallBar.IsIndeterminate = true;
                UpdateOverallProgressUi();

                if (!IsClosingRequested && qIdx < Entries.Count - 1 && DelaySeconds > 0)
                {
                    OverallBar.IsIndeterminate = true;
                    OverallBar.IsAmber = true;
                    AppendRunLog(DlgIsKorean
                        ? string.Format("  [WAIT]    다음 설치 전 지연 대기: {0}초", DelaySeconds)
                        : string.Format("  [WAIT]    Inter-install delay: {0}s", DelaySeconds));
                    if (IsDryRun)
                    {
                        CooldownRemainSec = DelaySeconds;
                        DelayStatusLabel.ForeColor = DlgPalette.AccentAmber;
                        DelayStatusLabel.Text = DlgIsKorean
                            ? string.Format("설치 지연 {0}초 대기 시뮬레이션", DelaySeconds)
                            : string.Format("Simulating {0}s inter-install delay", DelaySeconds);
                        UpdateOverallProgressUi();
                        await Task.Run(() => System.Threading.Thread.Sleep(150));
                        CooldownRemainSec = 0;
                    }
                    else
                    {
                        for (int wSec = DelaySeconds; wSec > 0; wSec--)
                        {
                            if (IsClosingRequested) break;
                            CooldownRemainSec = wSec;
                            DelayStatusLabel.ForeColor = DlgPalette.AccentAmber;
                            DelayStatusLabel.Text = DlgIsKorean
                                ? string.Format("다음 설치 전 정리 대기 중... ({0}초)", wSec)
                                : string.Format("Cleanup wait before next install... ({0}s)", wSec);
                            UpdateOverallProgressUi();
                            await Task.Run(() => System.Threading.Thread.Sleep(1000));
                        }
                        CooldownRemainSec = 0;
                    }
                    OverallBar.IsAmber = false;
                }
            }

            IsBatchFinished = true;
            CooldownRemainSec = 0;
            if (RunnerPulseTimer != null)
            {
                RunnerPulseTimer.Stop();
            }
            if (IsClosingRequested) return;

            OverallBar.IsAmber = false;
            OverallBar.IsIndeterminate = false;
            OverallBar.IsEmerald = (MissingNames.Count == 0 && WarnCount == 0);
            OverallBar.IsError = (MissingNames.Count > 0 && InstalledCount == 0);
            UpdateOverallProgressUi();

            AppendRunLog("");
            AppendRunLog(string.Format(
                "[SUMMARY] passed={0} | warn={1} | missing_or_error={2}",
                InstalledCount,
                WarnCount,
                MissingNames.Count
            ));

            if (IsDryRun)
            {
                if (MissingNames.Count == 0 && WarnCount == 0)
                {
                    DelayStatusLabel.ForeColor = DlgPalette.AccentEmerald;
                    DelayStatusLabel.Text = DlgIsKorean
                        ? string.Format("테스트 검증 완료 ({0}개 정상, 실제 설치 미실행)", InstalledCount)
                        : string.Format("Dry-run passed ({0} OK, no changes applied)", InstalledCount);
                }
                else
                {
                    DelayStatusLabel.ForeColor = DlgPalette.AccentAmber;
                    DelayStatusLabel.Text = DlgIsKorean
                        ? string.Format("테스트 완료: 통과 {0}개 · 주의 {1}개 · 미발견 {2}개", InstalledCount, WarnCount, MissingNames.Count)
                        : string.Format("Dry-run: {0} OK · {1} Warn · {2} Missing", InstalledCount, WarnCount, MissingNames.Count);
                }
                DlgFooterSummaryLabel.ForeColor = DelayStatusLabel.ForeColor;
                DlgFooterSummaryLabel.Text = DelayStatusLabel.Text;
            }
            else if (MissingNames.Count == 0)
            {
                DelayStatusLabel.ForeColor = DlgPalette.AccentEmerald;
                DelayStatusLabel.Text = DlgIsKorean
                    ? string.Format("설치 완료 ({0}개)", InstalledCount)
                    : string.Format("Completed ({0})", InstalledCount);
                DlgFooterSummaryLabel.ForeColor = DlgPalette.AccentEmerald;
                DlgFooterSummaryLabel.Text = DelayStatusLabel.Text;
            }
            else
            {
                DelayStatusLabel.ForeColor = DlgPalette.AccentAmber;
                DelayStatusLabel.Text = DlgIsKorean
                    ? string.Format("실행 완료: {0}개 / 오류·미발견: {1}개 ({2})", InstalledCount, MissingNames.Count, string.Join(", ", MissingNames.ToArray()))
                    : string.Format("Launched: {0} / Missing·Error: {1} ({2})", InstalledCount, MissingNames.Count, string.Join(", ", MissingNames.ToArray()));
                DlgFooterSummaryLabel.ForeColor = DlgPalette.AccentAmber;
                DlgFooterSummaryLabel.Text = DelayStatusLabel.Text;
            }
        }
    }

    public class DragGhostForm : Form
    {
        private ThemePalette GhostPalette;
        private string GhostTitle = "";
        private string GhostSubtitle = "";
        private string GhostBadge = "";
        private string GhostEmoji = "";
        private Image GhostIcon = null;
        private readonly Font GhostTitleFont = new Font("Malgun Gothic", 9.5f, FontStyle.Bold);
        private readonly Font GhostSubFont = new Font("Malgun Gothic", 8.2f, FontStyle.Regular);
        private readonly Font GhostEmojiFont = new Font("Segoe UI Emoji", 13f, FontStyle.Regular);

        protected override bool ShowWithoutActivation
        {
            get { return true; }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= 0x08000000 | 0x00000080 | 0x00000020 | 0x00080000;
                return cp;
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x0084)
            {
                m.Result = new IntPtr(-1);
                return;
            }
            if (m.Msg == 0x0021)
            {
                m.Result = new IntPtr(3);
                return;
            }
            base.WndProc(ref m);
        }

        public DragGhostForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            Opacity = 0.86;
            DoubleBuffered = true;
            Size = new Size(320, 54);
        }

        public void SetPreview(ThemePalette pal, string title, string subtitle, string badge, string emoji, Image iconBmp)
        {
            GhostPalette = pal;
            GhostTitle = title ?? "";
            GhostSubtitle = subtitle ?? "";
            GhostBadge = badge ?? "";
            GhostEmoji = emoji ?? "";
            GhostIcon = iconBmp;

            int titleMeasure = TextRenderer.MeasureText(GhostTitle, GhostTitleFont, new Size(300, 24), TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine).Width;
            int subMeasure = string.IsNullOrEmpty(GhostSubtitle)
                ? 0
                : TextRenderer.MeasureText(GhostSubtitle, GhostSubFont, new Size(300, 20), TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine).Width;
            int badgeExtra = string.IsNullOrEmpty(GhostBadge)
                ? 16
                : (TextRenderer.MeasureText(GhostBadge, GhostSubFont, new Size(160, 20), TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine).Width + 32);
            int targetW = Math.Max(220, Math.Min(440, 62 + Math.Max(titleMeasure, subMeasure) + badgeExtra));
            int targetH = string.IsNullOrEmpty(GhostSubtitle) ? 44 : 54;
            if (Size.Width != targetW || Size.Height != targetH)
            {
                Size = new Size(targetW, targetH);
            }
            Invalidate();
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            ThemePalette gp = GhostPalette ?? ThemePalette.Create(false);
            using (var bgBrush = new SolidBrush(gp.Surface))
            {
                e.Graphics.FillRectangle(bgBrush, ClientRectangle);
            }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            ThemePalette gp = GhostPalette ?? ThemePalette.Create(false);
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle gCard = new Rectangle(0, 0, Math.Max(10, ClientRectangle.Width - 1), Math.Max(10, ClientRectangle.Height - 1));
            using (var gPath = GdiHelper.RoundedRect(gCard, 10))
            {
                using (var gFill = new SolidBrush(gp.TintSky))
                {
                    e.Graphics.FillPath(gFill, gPath);
                }
                using (var gPen = new Pen(gp.AccentBlue, 1.8f))
                {
                    e.Graphics.DrawPath(gPen, gPath);
                }
            }

            int iconBoxSz = string.IsNullOrEmpty(GhostSubtitle) ? 28 : 34;
            Rectangle gIconBox = new Rectangle(10, (ClientRectangle.Height - iconBoxSz) / 2, iconBoxSz, iconBoxSz);
            using (var giPath = GdiHelper.RoundedRect(gIconBox, 8))
            using (var giFill = new SolidBrush(gp.IconTileBg))
            using (var giBorder = new Pen(gp.IconTileBorder, 1f))
            {
                e.Graphics.FillPath(giFill, giPath);
                e.Graphics.DrawPath(giBorder, giPath);
            }

            if (GhostIcon != null)
            {
                Rectangle gBmpRect = new Rectangle(gIconBox.Left + 5, gIconBox.Top + 5, iconBoxSz - 10, iconBoxSz - 10);
                FileIconStore.DrawImageFit(e.Graphics, GhostIcon, gBmpRect);
            }
            else if (!string.IsNullOrEmpty(GhostEmoji))
            {
                Rectangle gEmRect = new Rectangle(gIconBox.Left + 5, gIconBox.Top + 5, iconBoxSz - 10, iconBoxSz - 10);
                ColorEmojiStore.DrawEmoji(e.Graphics, GhostEmoji, gEmRect, GhostEmojiFont, gp.FgPrimary);
            }

            int badgeReserveW = 10;
            if (!string.IsNullOrEmpty(GhostBadge))
            {
                int bdgTxtW = TextRenderer.MeasureText(GhostBadge, GhostSubFont, new Size(150, 20), TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine).Width;
                int bdgW = Math.Max(34, Math.Min(140, bdgTxtW + 14));
                Rectangle bdgRect = new Rectangle(ClientRectangle.Width - bdgW - 10, (ClientRectangle.Height - 22) / 2, bdgW, 22);
                using (var bdgPath = GdiHelper.RoundedRect(bdgRect, 6))
                using (var bdgFill = new SolidBrush(gp.Well))
                using (var bdgBorder = new Pen(gp.BorderSoft, 1f))
                {
                    e.Graphics.FillPath(bdgFill, bdgPath);
                    e.Graphics.DrawPath(bdgBorder, bdgPath);
                }
                TextRenderer.DrawText(e.Graphics, GhostBadge, GhostSubFont, bdgRect, gp.AccentViolet, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                badgeReserveW = bdgW + 18;
            }

            int txtLeft = gIconBox.Right + 10;
            int txtW = Math.Max(30, ClientRectangle.Width - txtLeft - badgeReserveW);
            if (string.IsNullOrEmpty(GhostSubtitle))
            {
                Rectangle gTitleRect = new Rectangle(txtLeft, 6, txtW, ClientRectangle.Height - 12);
                TextRenderer.DrawText(e.Graphics, GhostTitle, GhostTitleFont, gTitleRect, gp.FgPrimary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
            }
            else
            {
                Rectangle gTitleRect = new Rectangle(txtLeft, 7, txtW, 20);
                TextRenderer.DrawText(e.Graphics, GhostTitle, GhostTitleFont, gTitleRect, gp.FgPrimary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                Rectangle gSubRect = new Rectangle(txtLeft, 28, txtW, 18);
                TextRenderer.DrawText(e.Graphics, GhostSubtitle, GhostSubFont, gSubRect, gp.FgSecondary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                try { GhostTitleFont.Dispose(); } catch { }
                try { GhostSubFont.Dispose(); } catch { }
                try { GhostEmojiFont.Dispose(); } catch { }
            }
            base.Dispose(disposing);
        }
    }

    public class LauncherForm : Form
    {
        private readonly List<CategoryDef> Categories = new List<CategoryDef>();
        private readonly List<ProgramDef> Programs = new List<ProgramDef>();
        private string BaseInstallerDir;
        private string ActiveCategoryId = "all";
        private string SearchQuery = "";
        private bool IsDark = ${defaultTheme === 'dark' ? 'true' : 'false'};
        private bool IsKorean = ${defaultLang === 'ko' ? 'true' : 'false'};
        private bool IsHelpView;
        private ThemePalette Palette;

        private Panel HeaderPanel;
        private Label TitleLabel;
        private EmbossedButton NavLauncherBtn;
        private EmbossedButton NavHelpBtn;
        private EmbossedButton ExportJsonBtn;
        private EmbossedButton ImportJsonBtn;
        private EmbossedButton HeaderInstallBtn;
        private bool InitialUseSilentArgs = true;

        private Panel ToolbarPanel;
        private Label PathLabel;
        private EmbossedPanel PathWell;
        private TextBox PathBox;
        private EmbossedButton PresetDBtn;
        private EmbossedButton PresetPeBtn;
        private EmbossedButton PresetRelBtn;
        private EmbossedButton BrowseBtn;
        private EmbossedButton ScanBtn;
        private EmbossedButton ScanProgBtn;
        private EmbossedButton AddCategoryBtn;
        private EmbossedButton AddProgramBtn;
        private EmbossedButton LangBtn;
        private EmbossedButton ThemeBtn;
        private Label QuickFilterLabel;
        private FlowLayoutPanel QuickFilterFlowPanel;

        private Panel MainHostPanel;
        private Panel LauncherViewPanel;
        private EmbossedPanel SidebarOuter;
        private Label SidebarTitleLabel;
        private EmbossedPanel SidebarCountWell;
        private Label SidebarCountLabel;
        private Panel SidebarScrollPanel;
        private readonly List<EmbossedButton> CategoryButtons = new List<EmbossedButton>();
        private readonly List<EmbossedButton> QuickFilterCategoryButtons = new List<EmbossedButton>();
        private string RecentlyDroppedCategoryId = "";
        private DateTime RecentlyDroppedUntilUtc = DateTime.MinValue;
        private Point RecentlyDroppedScreenPt = Point.Empty;
        private bool RecentlyDroppedFromQuick = false;
        private bool PendingSidebarDropFlash = false;
        private bool PendingQuickDropFlash = false;
        private System.Windows.Forms.Timer DragAnimTimer;
        private bool IsDragBroadcastActive = false;
        private bool IsInInternalDoDragDrop = false;
        private int ExternalDragIdleTicks = 0;
        private int LastDragPumpTick = 0;

        private Panel ContentAreaPanel;
        private EmbossedPanel FilterBarPanel;
        private EmbossedPanel SearchWell;
        private TextBox SearchBox;
        private Label SearchPlaceholderLabel;
        private EmbossedButton SearchClearBtn;
        private EmbossedButton SelectAllBtn;
        private EmbossedPanel SelectedBadgeWell;
        private Label SelectedCountLabel;
        private EmbossedPanel PcSearchPanel;
        private EmbossedPanel PcSearchWell;
        private TextBox PcSearchBox;
        private Label PcSearchPlaceholderLabel;
        private EmbossedButton PcScopeBtn;
        private EmbossedButton PcPickDirBtn;
        private EmbossedButton PcSearchBtn;
        private CheckBox PcCopyCheck;
        private EmbossedButton PcClearBtn;
        private Panel PcResultsSpacer;
        private EmbossedPanel PcResultsPanel;
        private Label PcResultsHintLabel;
        private EmbossedButton PcResultsCloseBtn;
        private ListView PcResultsList;
        private ImageList PcResultsIcons;
        private readonly List<PcFoundEntry> PcFoundItems = new List<PcFoundEntry>();
        private int PcSearchScopeMode = 0;
        private string PcCustomSearchDir = "";
        private string PcLastSearchQuery = "";
        private int PcSearchTicket = 0;
        private bool PcSearchBusy = false;
        private readonly ToolTip UiToolTip = new ToolTip();
        private EmbossedPanel GridOuterPanel;
        private DataGridView ProgramGrid;

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, string lParam);
        private const int EM_SETCUEBANNER = 0x1501;

        private Panel HelpViewPanel;
        private Panel HelpScrollHost;

        private Panel FooterPanel;
        private CheckBox SilentCheck;
        private EmbossedProgressBar InstallBar;
        private Label DelayLabel;
        private NumericUpDown DelayUpDown;
        private Label StatusLabel;
        private EmbossedButton FooterTestRunBtn;
        private EmbossedButton FooterInstallBtn;
        private int InstallDelaySeconds = 3;

        private int HoveredRowIndex = -1;
        private int HoveredColIndex = -1;
        private int HoveredActionSub = -1; // -1: none, 0: run, 1: edit, 2: delete
        private string DragSourceProgId = null;
        private string ActiveDraggingProgId = null;
        private Point DragStartMousePos = Point.Empty;
        private string DragSourceCatId = null;
        private Point CatDragStartMousePos = Point.Empty;
        private DragGhostForm ActiveDragGhost = null;
        private int DragTargetRowIndex = -1;
        private bool DragInsertAfter = false;
        private readonly Dictionary<string, string> ResolvedPathCache = new Dictionary<string, string>(StringComparer.Ordinal);
        private static readonly string[] ValidExeExtensions = new string[] { ".exe", ".msi", ".bat", ".cmd" };
        private static readonly string[] GenericEntryNames = new string[] { "setup", "set-up", "install", "installer", "autorun", "autoplay", "launcher", "start", "run", "portable" };
        private static readonly string[] AvoidFileTokens = new string[] { "cleanup", "crashreport", "crashpad", "updater", "vcredist", "dotnet", "dxsetup", "webview", "redist" };
        private static readonly string[] AvoidSubdirTokens = new string[] { "\\\\packages\\\\", "\\\\resources\\\\", "\\\\redist\\\\", "\\\\support\\\\", "\\\\3rdparty\\\\", "\\\\common\\\\", "\\\\runtime\\\\", "\\\\prereq\\\\" };
        private static readonly string[] NoiseHintTokens = new string[] { "setup", "install", "installer", "portable", "launcher", "autorun", "autoplay", "exe", "msi", "bat", "cmd", "x64", "x86", "win64", "win32", "64", "32", "the", "and", "for", "app", "apps", "tool", "tools", "pc", "2d", "3d", "ver", "rev", "pro", "plus", "free", "home", "suite", "pack", "ltsc", "enterprise", "standard", "viewer", "reader", "editor", "player", "designer", "browser", "driver", "drivers", "capture", "image", "video", "audio", "sound", "workstation", "blocker", "https", "google", "microsoft", "adobe", "oracle", "autodesk", "naver", "faststone", "뷰어", "편집기", "설치", "파일" };

        private readonly Font EmojiFont = new Font("Segoe UI Emoji", 13.5f, FontStyle.Regular);
        private readonly Font BoldUiFont = new Font("Malgun Gothic", 9.5f, FontStyle.Bold);
        private readonly Font ExeHoverFont = new Font("Malgun Gothic", 9.5f, FontStyle.Bold | FontStyle.Underline);
        private readonly Font SubUiFont = new Font("Malgun Gothic", 8.2f, FontStyle.Regular);

        public LauncherForm()
        {
            Text = "WinAppSetup Launcher";
            Size = new Size(1300, 820);
            MinimumSize = new Size(1120, 700);
            StartPosition = FormStartPosition.CenterScreen;
            UiToolTip.AutoPopDelay = 9000;
            UiToolTip.InitialDelay = 250;
            UiToolTip.ReshowDelay = 120;
            UiToolTip.ShowAlways = true;
            DragAnimTimer = new System.Windows.Forms.Timer { Interval = 24 };
            DragAnimTimer.Tick += (s, e) => StepAllDragAnimations(false);
            this.FormClosed += (s, e) =>
            {
                HideDragGhost();
                try { UiToolTip.Dispose(); } catch { }
                try
                {
                    if (DragAnimTimer != null)
                    {
                        DragAnimTimer.Stop();
                        DragAnimTimer.Dispose();
                    }
                }
                catch { }
            };
            Font = new Font("Malgun Gothic", 9.5f);
            DoubleBuffered = true;

            BaseInstallerDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Installers");
            LoadCatalog();
            Palette = ThemePalette.Create(IsDark);
            BuildUi();
            ScanDiskFolders(true);
            ApplyThemeAndLanguage();
            RefreshCategories();
            RefreshGrid();
            RebuildHelpView();
        }

        private void LoadCatalog()
        {
            string cfgPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "launcher-config.json");
            if (File.Exists(cfgPath))
            {
                try
                {
                    var js = new JavaScriptSerializer();
                    var data = js.Deserialize<ConfigPayload>(File.ReadAllText(cfgPath, Encoding.UTF8));
                    if (data != null && data.categories != null && data.programs != null)
                    {
                        foreach (var c in data.categories.OrderBy(x => x.Order))
                        {
                            if (string.IsNullOrEmpty(c.Emoji)) c.Emoji = "\\ud83d\\udcc1";
                            c.NameEn = ResolveCategoryEnglishName(c.NameKo, c.NameEn);
                            Categories.Add(c);
                        }
                        foreach (var p in data.programs)
                        {
                            if (string.IsNullOrEmpty(p.Emoji)) p.Emoji = "\\u2699\\ufe0f";
                            Programs.Add(p);
                        }
                        if (!string.IsNullOrWhiteSpace(data.defaultTheme))
                            IsDark = data.defaultTheme == "dark";
                        if (!string.IsNullOrWhiteSpace(data.defaultLanguage))
                            IsKorean = data.defaultLanguage == "ko";
                        if (data.installDelaySeconds >= 0 && data.installDelaySeconds <= 60)
                            InstallDelaySeconds = data.installDelaySeconds;
                        if (data.useSilentArgs.HasValue)
                            InitialUseSilentArgs = data.useSilentArgs.Value;
                        BaseInstallerDir = DetectBestInitialRoot(data.rootFolder);
                        return;
                    }
                }
                catch { }
            }

${catInitLines}
${progInitLines}
            BaseInstallerDir = DetectBestInitialRoot("${escapeCSharp(config.rootFolder || '.\\\\Installers')}");
        }

        private ConfigPayload BuildConfigPayloadSnapshot()
        {
            return new ConfigPayload
            {
                schema = "winappsetup-config-v1",
                exportedAt = DateTime.UtcNow.ToString("o"),
                rootFolder = BaseInstallerDir,
                defaultTheme = IsDark ? "dark" : "light",
                defaultLanguage = IsKorean ? "ko" : "en",
                installDelaySeconds = InstallDelaySeconds,
                useSilentArgs = (SilentCheck != null) ? SilentCheck.Checked : InitialUseSilentArgs,
                categories = Categories.OrderBy(c => c.Order).ToList(),
                programs = Programs
            };
        }

        private void SaveCatalog()
        {
            try
            {
                string cfgPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "launcher-config.json");
                var payload = BuildConfigPayloadSnapshot();
                var js = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
                File.WriteAllText(cfgPath, js.Serialize(payload), Encoding.UTF8);
            }
            catch { }
        }

        private void ExportConfigToJson()
        {
            using (var expDlg = new SaveFileDialog())
            {
                expDlg.Title = IsKorean ? "런처 구성 JSON 백업 내보내기" : "Export Launcher Config JSON";
                expDlg.Filter = IsKorean ? "JSON 구성 파일 (*.json)|*.json|모든 파일 (*.*)|*.*" : "JSON config files (*.json)|*.json|All files (*.*)|*.*";
                expDlg.DefaultExt = "json";
                expDlg.FileName = "WinAppSetup_Backup_" + DateTime.Now.ToString("yyyy-MM-dd") + ".json";
                if (expDlg.ShowDialog(this) != DialogResult.OK) return;

                try
                {
                    var expPayload = BuildConfigPayloadSnapshot();
                    var expJs = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
                    File.WriteAllText(expDlg.FileName, expJs.Serialize(expPayload), Encoding.UTF8);
                    string expMsg = IsKorean
                        ? string.Format("전체 구성(서브폴더 {0}개, 프로그램 {1}개)을 JSON 파일로 저장했습니다.\\r\\n{2}", Categories.Count, Programs.Count, expDlg.FileName)
                        : string.Format("Exported {0} subfolder(s) and {1} program(s) to:\\r\\n{2}", Categories.Count, Programs.Count, expDlg.FileName);
                    if (StatusLabel != null)
                    {
                        StatusLabel.ForeColor = Palette.AccentEmerald;
                        StatusLabel.Text = IsKorean ? "JSON 구성 내보내기 완료" : "JSON config exported";
                    }
                    ShowStyledAlertDialog(this, IsKorean ? "JSON 내보내기 완료" : "JSON Export Complete", expMsg);
                }
                catch (Exception expEx)
                {
                    ShowStyledAlertDialog(this, IsKorean ? "내보내기 오류" : "Export Error", expEx.Message);
                }
            }
        }

        private void ImportConfigFromJson()
        {
            using (var impDlg = new OpenFileDialog())
            {
                impDlg.Title = IsKorean ? "런처 구성 JSON 백업 가져오기" : "Import Launcher Config JSON";
                impDlg.Filter = IsKorean ? "JSON 구성 파일 (*.json)|*.json|모든 파일 (*.*)|*.*" : "JSON config files (*.json)|*.json|All files (*.*)|*.*";
                if (impDlg.ShowDialog(this) != DialogResult.OK) return;

                try
                {
                    string impRawText = File.ReadAllText(impDlg.FileName, Encoding.UTF8).TrimStart('\\uFEFF').Trim();
                    var impJs = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
                    var impData = impJs.Deserialize<ConfigPayload>(impRawText);
                    if (impData == null || impData.categories == null || impData.programs == null || impData.categories.Count == 0)
                    {
                        ShowStyledAlertDialog(
                            this,
                            IsKorean ? "가져오기 실패" : "Import Failed",
                            IsKorean
                                ? "올바른 WinAppSetup JSON 구성 파일이 아닙니다. categories 및 programs 항목을 확인하세요."
                                : "Invalid WinAppSetup JSON config file. Expected categories and programs arrays."
                        );
                        return;
                    }

                    var impCats = new List<CategoryDef>();
                    var impCatIds = new HashSet<string>(StringComparer.Ordinal);
                    int impOrd = 1;
                    foreach (var impCat in impData.categories.OrderBy(x => x.Order))
                    {
                        if (impCat == null) continue;
                        string impCid = string.IsNullOrWhiteSpace(impCat.Id) ? ("cat-imp-" + impOrd) : impCat.Id.Trim();
                        while (impCatIds.Contains(impCid)) impCid = impCid + "-" + impOrd;
                        impCatIds.Add(impCid);

                        string impCFolder = string.IsNullOrWhiteSpace(impCat.FolderName)
                            ? (impOrd + ". " + (string.IsNullOrWhiteSpace(impCat.NameKo) ? (impCat.NameEn ?? "Folder") : impCat.NameKo))
                            : impCat.FolderName.Trim();
                        string impCatKo = string.IsNullOrWhiteSpace(impCat.NameKo) ? (string.IsNullOrWhiteSpace(impCat.NameEn) ? impCFolder : impCat.NameEn) : impCat.NameKo.Trim();
                        string impCatEn = ResolveCategoryEnglishName(impCatKo, impCat.NameEn);
                        impCats.Add(new CategoryDef
                        {
                            Id = impCid,
                            Order = impCat.Order > 0 ? impCat.Order : impOrd,
                            Emoji = string.IsNullOrWhiteSpace(impCat.Emoji) ? "\\ud83d\\udcc1" : impCat.Emoji.Trim(),
                            FolderName = impCFolder,
                            NameKo = impCatKo,
                            NameEn = impCatEn,
                            DescriptionKo = impCat.DescriptionKo ?? "",
                            DescriptionEn = impCat.DescriptionEn ?? ""
                        });
                        impOrd++;
                    }

                    if (impCats.Count == 0)
                    {
                        ShowStyledAlertDialog(
                            this,
                            IsKorean ? "가져오기 실패" : "Import Failed",
                            IsKorean ? "가져온 JSON에 유효한 카테고리가 없습니다." : "The JSON file contains no valid categories."
                        );
                        return;
                    }

                    string impFallbackCatId = impCats[0].Id;
                    var impProgs = new List<ProgramDef>();
                    var impProgIds = new HashSet<string>(StringComparer.Ordinal);
                    int impPIdx = 1;
                    foreach (var impProg in impData.programs)
                    {
                        if (impProg == null) continue;
                        string impExe = NormalizeRelPath(impProg.ExeName ?? "");
                        if (string.IsNullOrWhiteSpace(impExe) && string.IsNullOrWhiteSpace(impProg.NameKo) && string.IsNullOrWhiteSpace(impProg.NameEn))
                        {
                            continue;
                        }
                        string impPid = string.IsNullOrWhiteSpace(impProg.Id) ? ("prog-imp-" + impPIdx) : impProg.Id.Trim();
                        while (impProgIds.Contains(impPid)) impPid = impPid + "-" + impPIdx;
                        impProgIds.Add(impPid);

                        string impTargetCat = (!string.IsNullOrWhiteSpace(impProg.CategoryId) && impCatIds.Contains(impProg.CategoryId.Trim()))
                            ? impProg.CategoryId.Trim()
                            : impFallbackCatId;

                        impProgs.Add(new ProgramDef
                        {
                            Id = impPid,
                            CategoryId = impTargetCat,
                            Emoji = string.IsNullOrWhiteSpace(impProg.Emoji) ? "\\u2699\\ufe0f" : impProg.Emoji.Trim(),
                            NameKo = string.IsNullOrWhiteSpace(impProg.NameKo) ? (string.IsNullOrWhiteSpace(impProg.NameEn) ? impExe : impProg.NameEn) : impProg.NameKo.Trim(),
                            NameEn = string.IsNullOrWhiteSpace(impProg.NameEn) ? (string.IsNullOrWhiteSpace(impProg.NameKo) ? impExe : impProg.NameKo) : impProg.NameEn.Trim(),
                            ExeName = impExe,
                            SilentArgs = (impProg.SilentArgs ?? "").Trim(),
                            DescriptionKo = impProg.DescriptionKo ?? "",
                            DescriptionEn = impProg.DescriptionEn ?? "",
                            Checked = impProg.Checked,
                            UseFileIcon = impProg.UseFileIcon,
                            IsAutoScanned = impProg.IsAutoScanned,
                            PreferEmojiOnly = impProg.PreferEmojiOnly
                        });
                        impPIdx++;
                    }

                    Categories.Clear();
                    Categories.AddRange(impCats);
                    Programs.Clear();
                    Programs.AddRange(impProgs);
                    ActiveCategoryId = "all";
                    ResolvedPathCache.Clear();

                    if (!string.IsNullOrWhiteSpace(impData.rootFolder))
                    {
                        BaseInstallerDir = DetectBestInitialRoot(impData.rootFolder.Trim());
                        if (PathBox != null) PathBox.Text = BaseInstallerDir;
                    }
                    if (!string.IsNullOrWhiteSpace(impData.defaultTheme))
                        IsDark = impData.defaultTheme == "dark";
                    if (!string.IsNullOrWhiteSpace(impData.defaultLanguage))
                        IsKorean = impData.defaultLanguage == "ko";
                    if (impData.installDelaySeconds >= 0 && impData.installDelaySeconds <= 60)
                    {
                        InstallDelaySeconds = impData.installDelaySeconds;
                        if (DelayUpDown != null) DelayUpDown.Value = InstallDelaySeconds;
                    }
                    if (impData.useSilentArgs.HasValue && SilentCheck != null)
                    {
                        SilentCheck.Checked = impData.useSilentArgs.Value;
                    }

                    SaveCatalog();
                    ApplyThemeAndLanguage();
                    ScanDiskFolders(true);
                    RefreshCategories();
                    RefreshGrid();
                    RebuildHelpView();

                    string impOkMsg = IsKorean
                        ? string.Format("JSON 구성 가져오기 완료: 서브폴더 {0}개, 프로그램 {1}개가 적용되었습니다.", Categories.Count, Programs.Count)
                        : string.Format("Imported {0} subfolder(s) and {1} program(s) from JSON.", Categories.Count, Programs.Count);
                    if (StatusLabel != null)
                    {
                        StatusLabel.ForeColor = Palette.AccentEmerald;
                        StatusLabel.Text = impOkMsg;
                    }
                    ShowStyledAlertDialog(this, IsKorean ? "JSON 가져오기 완료" : "JSON Import Complete", impOkMsg);
                }
                catch (Exception impEx)
                {
                    ShowStyledAlertDialog(
                        this,
                        IsKorean ? "가져오기 오류" : "Import Error",
                        (IsKorean ? "JSON 파일을 읽는 중 오류가 발생했습니다: " : "Failed to parse JSON config: ") + impEx.Message
                    );
                }
            }
        }

        private static bool HasHangulText(string text)
        {
            if (string.IsNullOrEmpty(text)) return false;
            for (int hi = 0; hi < text.Length; hi++)
            {
                int ch = (int)text[hi];
                if ((ch >= 0xAC00 && ch <= 0xD7A3) || (ch >= 0x3131 && ch <= 0x318E)) return true;
            }
            return false;
        }

        private static string SuggestCategoryEnglishName(string nameKo, string currentEn)
        {
            string koClean = StripOrderPrefix(nameKo ?? "").Trim();
            string koCompact = koClean.Replace(" ", "");
            if ((koCompact.Contains("보안") && koCompact.Contains("인증")) || koCompact.Contains("인증툴") || koCompact.Contains("인증"))
                return "Security & Certify";
            if (koCompact.Contains("보안")) return "Security";
            if (koCompact.Contains("브라우저")) return "Browser";
            if (koCompact.Contains("드라이버")) return "Drivers";
            if (koCompact.Contains("오피스")) return "Office";
            if (koCompact.Contains("그래픽")) return "Graphics";
            if (koCompact.Contains("가상머신")) return "Virtual Machine";
            if (koCompact.Contains("유틸리티")) return "Utilities";
            if (koCompact.Contains("개발도구") || koCompact.Contains("개발")) return "Developer Tools";
            if (koCompact.Contains("시스템")) return "System Tools";
            if (koCompact.Contains("미디어")) return "Media";
            if (koCompact.Contains("백업")) return "Backup";
            if (koCompact.Contains("네트워크")) return "Network";

            string enClean = (currentEn ?? "").Trim();
            if (!string.IsNullOrEmpty(enClean) && !HasHangulText(enClean)) return enClean;
            return koClean;
        }

        private static string ResolveCategoryEnglishName(string nameKo, string nameEn)
        {
            string ko = (nameKo ?? "").Trim();
            string en = (nameEn ?? "").Trim();
            if (!string.IsNullOrEmpty(en) && !HasHangulText(en) && !string.Equals(en, ko, StringComparison.OrdinalIgnoreCase))
            {
                return en;
            }
            string suggested = SuggestCategoryEnglishName(ko, en);
            if (!string.IsNullOrEmpty(suggested)) return suggested;
            return !string.IsNullOrEmpty(en) ? en : ko;
        }

        private string GetCatTitle(CategoryDef c)
        {
            if (c == null) return "";
            if (IsKorean) return string.IsNullOrEmpty(c.NameKo) ? (c.NameEn ?? "") : c.NameKo;
            return ResolveCategoryEnglishName(c.NameKo, c.NameEn);
        }

        private string GetCategoryLabel(CategoryDef c)
        {
            string em = string.IsNullOrEmpty(c.Emoji) ? "\\ud83d\\udcc1" : c.Emoji;
            return em + " " + GetCatTitle(c);
        }

        private static void ApplyCueBanner(TextBox tb, string cueText)
        {
            if (tb != null && tb.IsHandleCreated)
            {
                SendMessage(tb.Handle, EM_SETCUEBANNER, new IntPtr(1), cueText ?? "");
            }
        }

        private void BuildUi()
        {
            // Header Zone
            HeaderPanel = new Panel { Dock = DockStyle.Top, Height = 66, Padding = new Padding(18, 14, 18, 12) };
            HeaderPanel.Paint += (s, e) =>
            {
                if (Palette == null || HeaderPanel.ClientRectangle.Width < 10) return;
                Rectangle bar = new Rectangle(0, 0, HeaderPanel.ClientRectangle.Width, 3);
                Rectangle barGrad = new Rectangle(-1, 0, HeaderPanel.ClientRectangle.Width + 2, 3);
                using (var br = new LinearGradientBrush(barGrad, Palette.AccentViolet, Palette.AccentEmerald, LinearGradientMode.Horizontal))
                {
                    br.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillRectangle(br, bar);
                }
                using (var botLine = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(botLine, 0, HeaderPanel.ClientRectangle.Height - 1, HeaderPanel.ClientRectangle.Width, HeaderPanel.ClientRectangle.Height - 1);
                }
            };
            TitleLabel = new Label
            {
                Left = 18,
                Top = 19,
                Width = 304,
                Height = 28,
                Cursor = Cursors.Hand,
                Font = new Font("Malgun Gothic", 13.5f, FontStyle.Bold)
            };
            TitleLabel.MouseEnter += (s, e) => TitleLabel.ForeColor = Palette.AccentBlue;
            TitleLabel.MouseLeave += (s, e) => TitleLabel.ForeColor = Palette.FgPrimary;
            TitleLabel.Click += (s, e) => SwitchView(false);

            NavLauncherBtn = new EmbossedButton { Left = 330, Top = 15, Width = 132, Height = 36, Variant = 6, Font = BoldUiFont };
            NavLauncherBtn.Click += (s, e) => SwitchView(false);

            NavHelpBtn = new EmbossedButton { Left = 472, Top = 15, Width = 114, Height = 36, Variant = 2, Font = BoldUiFont, Radius = 9 };
            NavHelpBtn.Click += (s, e) => SwitchView(true);

            ExportJsonBtn = new EmbossedButton { Left = 594, Top = 15, Width = 120, Height = 36, Variant = 0, Font = BoldUiFont, Radius = 9, IconEmoji = "\\ud83d\\udcbe", IconSize = 14 };
            ExportJsonBtn.Click += (s, e) => ExportConfigToJson();

            ImportJsonBtn = new EmbossedButton { Left = 720, Top = 15, Width = 120, Height = 36, Variant = 0, Font = BoldUiFont, Radius = 9, IconEmoji = "\\ud83d\\udcc2", IconSize = 14 };
            ImportJsonBtn.Click += (s, e) => ImportConfigFromJson();

            HeaderInstallBtn = new EmbossedButton
            {
                Width = 214,
                Height = 38,
                Top = 14,
                Left = 1054,
                Variant = 1,
                Font = BoldUiFont,
                Radius = 9
            };
            HeaderInstallBtn.Click += (s, e) => RunSelectedInstallers();

            HeaderPanel.Controls.AddRange(new Control[] { TitleLabel, NavLauncherBtn, NavHelpBtn, ExportJsonBtn, ImportJsonBtn, HeaderInstallBtn });

            // Toolbar Zone
            ToolbarPanel = new Panel { Dock = DockStyle.Top, Height = 96 };
            ToolbarPanel.Paint += (s, e) =>
            {
                if (Palette == null || ToolbarPanel.ClientRectangle.Width < 10) return;
                if (!IsHelpView)
                {
                    using (var qfDivPen = new Pen(Palette.BorderSoft, 1f))
                    {
                        e.Graphics.DrawLine(qfDivPen, 16, 51, Math.Max(20, ToolbarPanel.ClientRectangle.Width - 16), 51);
                    }
                }
                using (var botLine = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(botLine, 0, ToolbarPanel.ClientRectangle.Height - 1, ToolbarPanel.ClientRectangle.Width, ToolbarPanel.ClientRectangle.Height - 1);
                }
            };
            PathLabel = new Label { Left = 16, Top = 18, Width = 66, Height = 20, Font = new Font("Malgun Gothic", 8.5f, FontStyle.Bold) };

            PathWell = new EmbossedPanel { Left = 86, Top = 11, Width = 216, Height = 32, IsWell = true, Radius = 8 };
            PathBox = new TextBox { Left = 10, Top = 7, Width = 196, BorderStyle = BorderStyle.None, Text = BaseInstallerDir, Font = new Font("Consolas", 9f) };
            PathBox.TextChanged += (s, e) =>
            {
                BaseInstallerDir = PathBox.Text;
                UpdatePresetStyles();
                RefreshResolvedPathsCache();
                if (ProgramGrid != null) ProgramGrid.Invalidate();
            };
            PathWell.Controls.Add(PathBox);

            PresetDBtn = new EmbossedButton { Left = 308, Top = 11, Width = 42, Height = 32, Radius = 7 };
            PresetDBtn.Click += (s, e) => SetRootPreset("D:\\\\Installers");

            PresetPeBtn = new EmbossedButton { Left = 354, Top = 11, Width = 70, Height = 32, Radius = 7 };
            PresetPeBtn.Click += (s, e) => SetRootPreset("X:\\\\Installers");

            PresetRelBtn = new EmbossedButton { Left = 428, Top = 11, Width = 44, Height = 32, Radius = 7 };
            PresetRelBtn.Click += (s, e) => SetRootPreset(".\\\\Installers");

            BrowseBtn = new EmbossedButton { Left = 478, Top = 11, Width = 86, Height = 32, Radius = 8 };
            BrowseBtn.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog())
                {
                    if (dlg.ShowDialog() == DialogResult.OK)
                    {
                        BaseInstallerDir = dlg.SelectedPath;
                        PathBox.Text = BaseInstallerDir;
                        ScanDiskFolders(false);
                    }
                }
            };

            ScanBtn = new EmbossedButton { Left = 570, Top = 11, Width = 80, Height = 32, Radius = 8, Variant = 4, Font = BoldUiFont };
            ScanBtn.Click += (s, e) => ScanDiskFolders(false);

            ScanProgBtn = new EmbossedButton { Left = 656, Top = 11, Width = 116, Height = 32, Radius = 8, Variant = 1, IconEmoji = "\\ud83d\\udd0d", IconSize = 14, Font = BoldUiFont };
            ScanProgBtn.Click += (s, e) => ScanProgramsInRoot();

            AddCategoryBtn = new EmbossedButton { Left = 778, Top = 11, Width = 120, Height = 32, Radius = 8, Variant = 0, IconEmoji = "\\ud83d\\udcc1", IconSize = 14, Font = BoldUiFont };
            AddCategoryBtn.Click += (s, e) => ShowCategoryEditDialog(null);

            AddProgramBtn = new EmbossedButton { Left = 904, Top = 11, Width = 118, Height = 32, Radius = 8, Variant = 0, Font = BoldUiFont };
            AddProgramBtn.Click += (s, e) => ShowProgramEditDialog(null);

            LangBtn = new EmbossedButton { Left = 1076, Top = 11, Width = 96, Height = 32, Radius = 8 };
            LangBtn.Click += (s, e) =>
            {
                IsKorean = !IsKorean;
                ApplyThemeAndLanguage();
                RefreshCategories();
                RefreshGrid();
                RebuildHelpView();
                SaveCatalog();
            };

            ThemeBtn = new EmbossedButton { Left = 1178, Top = 11, Width = 96, Height = 32, Radius = 8 };
            ThemeBtn.Click += (s, e) =>
            {
                IsDark = !IsDark;
                ApplyThemeAndLanguage();
                RefreshCategories();
                RefreshGrid();
                RebuildHelpView();
                SaveCatalog();
            };

            QuickFilterLabel = new Label
            {
                Left = 16,
                Top = 62,
                Width = 108,
                Height = 22,
                TextAlign = ContentAlignment.MiddleLeft,
                Font = new Font("Malgun Gothic", 8.3f, FontStyle.Bold)
            };
            QuickFilterFlowPanel = new FlowLayoutPanel
            {
                Left = 128,
                Top = 55,
                Width = 1150,
                Height = 36,
                WrapContents = false,
                AutoScroll = false,
                Padding = new Padding(0),
                Margin = new Padding(0)
            };

            ToolbarPanel.Controls.AddRange(new Control[]
            {
                PathLabel, PathWell, PresetDBtn, PresetPeBtn, PresetRelBtn,
                BrowseBtn, ScanBtn, ScanProgBtn, AddCategoryBtn, AddProgramBtn, LangBtn, ThemeBtn,
                QuickFilterLabel, QuickFilterFlowPanel
            });

            // Footer Zone
            FooterPanel = new Panel { Dock = DockStyle.Bottom, Height = 56 };
            FooterPanel.Paint += (s, e) =>
            {
                if (Palette == null || FooterPanel.ClientRectangle.Width < 10) return;
                using (var topBorderPen = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(topBorderPen, 0, 0, FooterPanel.ClientRectangle.Width, 0);
                }
            };
            InstallBar = new EmbossedProgressBar { Left = 18, Top = 19, Width = 240, Height = 16, Radius = 5, Maximum = 100, Value = 0 };
            DelayLabel = new Label { Left = 272, Top = 19, Width = 96, Height = 20, Font = new Font("Malgun Gothic", 8.5f, FontStyle.Bold) };
            DelayUpDown = new NumericUpDown
            {
                Left = 370,
                Top = 16,
                Width = 54,
                Height = 24,
                Minimum = 0,
                Maximum = 60,
                Value = Math.Max(0, Math.Min(60, InstallDelaySeconds)),
                Font = new Font("Consolas", 9f, FontStyle.Bold)
            };
            DelayUpDown.ValueChanged += (s, e) =>
            {
                InstallDelaySeconds = (int)DelayUpDown.Value;
                SaveCatalog();
            };
            StatusLabel = new Label { Left = 436, Top = 19, Width = 440, Height = 20 };
            FooterTestRunBtn = new EmbossedButton
            {
                Width = 152,
                Height = 36,
                Top = 10,
                Left = 894,
                Variant = 0,
                Font = BoldUiFont,
                Radius = 9,
                IconEmoji = "\\ud83e\\uddea",
                IconSize = 14
            };
            FooterTestRunBtn.Click += (s, e) => RunSelectedTestPreview();
            FooterInstallBtn = new EmbossedButton
            {
                Width = 214,
                Height = 36,
                Top = 10,
                Left = 1054,
                Variant = 1,
                Font = BoldUiFont,
                Radius = 9
            };
            FooterInstallBtn.Click += (s, e) => RunSelectedInstallers();
            FooterPanel.Controls.AddRange(new Control[] { InstallBar, DelayLabel, DelayUpDown, StatusLabel, FooterTestRunBtn, FooterInstallBtn });

            // Main Workspace
            MainHostPanel = new Panel { Dock = DockStyle.Fill, Padding = new Padding(16) };
            LauncherViewPanel = new Panel { Dock = DockStyle.Fill };

            // Sidebar Zone
            SidebarOuter = new EmbossedPanel { Dock = DockStyle.Left, Width = 256, Padding = new Padding(14, 16, 14, 14), Radius = 14 };
            var sidebarHeader = new Panel { Dock = DockStyle.Top, Height = 34 };
            SidebarTitleLabel = new Label { Left = 2, Top = 6, Width = 172, Height = 20, Font = new Font("Malgun Gothic", 8.5f, FontStyle.Bold) };
            SidebarCountWell = new EmbossedPanel { Left = 186, Top = 3, Width = 40, Height = 24, IsWell = true, Radius = 7 };
            SidebarCountLabel = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Consolas", 8.5f, FontStyle.Bold) };
            SidebarCountWell.Controls.Add(SidebarCountLabel);
            sidebarHeader.Controls.AddRange(new Control[] { SidebarTitleLabel, SidebarCountWell });

            SidebarScrollPanel = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(0, 6, 0, 0) };
            SidebarOuter.Controls.Add(SidebarScrollPanel);
            SidebarOuter.Controls.Add(sidebarHeader);

            var sidebarSpacer = new Panel { Dock = DockStyle.Left, Width = 14 };

            // Content Area
            ContentAreaPanel = new Panel { Dock = DockStyle.Fill };
            FilterBarPanel = new EmbossedPanel { Dock = DockStyle.Top, Height = 62, Padding = new Padding(14, 14, 14, 12), Radius = 14 };
            SearchWell = new EmbossedPanel { Left = 14, Top = 14, Width = 360, Height = 36, IsWell = true, Radius = 9, LeadingEmoji = "\\ud83d\\udd0d", Cursor = Cursors.IBeam };
            SearchBox = new TextBox { Left = 32, Top = 9, Width = 318, Height = 20, BorderStyle = BorderStyle.None, Cursor = Cursors.IBeam, Font = new Font("Malgun Gothic", 9.5f) };
            SearchPlaceholderLabel = new Label
            {
                Left = 32,
                Top = 9,
                Width = 318,
                Height = 18,
                Font = new Font("Malgun Gothic", 9f),
                Cursor = Cursors.IBeam
            };
            SearchWell.Click += (s, e) => SearchBox.Focus();
            SearchPlaceholderLabel.Click += (s, e) => SearchBox.Focus();
            SearchBox.HandleCreated += (s, e) => ApplyCueBanner(SearchBox, IsKorean ? "프로그램명 또는 .exe 파일명 검색..." : "Search program or .exe...");
            SearchBox.Enter += (s, e) => { SearchPlaceholderLabel.Visible = false; };
            SearchBox.Leave += (s, e) => { SearchPlaceholderLabel.Visible = string.IsNullOrEmpty(SearchBox.Text); };
            SearchBox.TextChanged += (s, e) =>
            {
                SearchQuery = SearchBox.Text ?? "";
                SearchPlaceholderLabel.Visible = !SearchBox.Focused && string.IsNullOrEmpty(SearchQuery);
                RefreshGrid();
            };
            SearchWell.Controls.Add(SearchBox);
            SearchWell.Controls.Add(SearchPlaceholderLabel);
            SearchPlaceholderLabel.BringToFront();

            SearchClearBtn = new EmbossedButton
            {
                Top = 15,
                Left = 402,
                Width = 62,
                Height = 34,
                Radius = 8,
                Font = SubUiFont
            };
            SearchClearBtn.Click += (s, e) =>
            {
                SearchBox.Text = "";
                SearchQuery = "";
                SearchPlaceholderLabel.Visible = !SearchBox.Focused;
                RefreshGrid();
            };

            SilentCheck = new CheckBox { Left = 472, Top = 21, Width = 204, Height = 22, Checked = InitialUseSilentArgs, Cursor = Cursors.Hand, Font = new Font("Malgun Gothic", 8.8f, FontStyle.Bold) };
            SilentCheck.MouseEnter += (s, e) => SilentCheck.ForeColor = Palette.AccentBlue;
            SilentCheck.MouseLeave += (s, e) => SilentCheck.ForeColor = Palette.FgPrimary;

            SelectAllBtn = new EmbossedButton
            {
                Width = 158,
                Height = 36,
                Top = 14,
                Left = 684,
                Radius = 9
            };
            SelectAllBtn.Click += (s, e) => ToggleSelectAllVisible();

            SelectedBadgeWell = new EmbossedPanel
            {
                Width = 108,
                Height = 34,
                Top = 15,
                Left = 852,
                IsWell = true,
                Radius = 8
            };
            SelectedCountLabel = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Malgun Gothic", 8.5f, FontStyle.Bold) };
            SelectedBadgeWell.Controls.Add(SelectedCountLabel);

            FilterBarPanel.Controls.AddRange(new Control[] { SearchWell, SearchClearBtn, SilentCheck, SelectAllBtn, SelectedBadgeWell });

            var pcTopSpacer = new Panel { Dock = DockStyle.Top, Height = 8 };

            PcSearchPanel = new EmbossedPanel { Dock = DockStyle.Top, Height = 50, Padding = new Padding(14, 7, 14, 7), Radius = 12 };
            PcSearchWell = new EmbossedPanel { Left = 14, Top = 8, Width = 360, Height = 34, IsWell = true, Radius = 9, LeadingEmoji = "\\ud83d\\udcbb", Cursor = Cursors.IBeam };
            PcSearchBox = new TextBox { Left = 32, Top = 8, Width = 318, Height = 20, BorderStyle = BorderStyle.None, Cursor = Cursors.IBeam, Font = new Font("Malgun Gothic", 9.2f) };
            PcSearchPlaceholderLabel = new Label
            {
                Left = 32,
                Top = 8,
                Width = 318,
                Height = 18,
                Font = new Font("Malgun Gothic", 8.7f),
                Cursor = Cursors.IBeam
            };
            PcSearchWell.Click += (s, e) => PcSearchBox.Focus();
            PcSearchPlaceholderLabel.Click += (s, e) => PcSearchBox.Focus();
            PcSearchBox.HandleCreated += (s, e) => ApplyCueBanner(PcSearchBox, IsKorean ? "내 PC 다운로드/폴더 검색 후 퀵필터·서브폴더로 드래그..." : "Search PC downloads/folders, drag to Quick Filter or Subfolder...");
            PcSearchBox.Enter += (s, e) => { PcSearchPlaceholderLabel.Visible = false; };
            PcSearchBox.Leave += (s, e) => { PcSearchPlaceholderLabel.Visible = string.IsNullOrEmpty(PcSearchBox.Text); };
            PcSearchBox.TextChanged += (s, e) => { PcSearchPlaceholderLabel.Visible = !PcSearchBox.Focused && string.IsNullOrEmpty(PcSearchBox.Text); };
            PcSearchBox.KeyDown += (s, e) =>
            {
                if (e.KeyCode == Keys.Enter)
                {
                    e.Handled = true;
                    e.SuppressKeyPress = true;
                    StartPcSearchAsync();
                }
            };
            PcSearchWell.Controls.Add(PcSearchBox);
            PcSearchWell.Controls.Add(PcSearchPlaceholderLabel);
            PcSearchPlaceholderLabel.BringToFront();

            PcScopeBtn = new EmbossedButton { Left = 382, Top = 9, Width = 126, Height = 32, Radius = 8, IconEmoji = "\\ud83d\\udcc2", IconSize = 13 };
            PcScopeBtn.Click += (s, e) =>
            {
                PcSearchScopeMode = (PcSearchScopeMode + 1) % 3;
                if (PcSearchScopeMode == 2 && string.IsNullOrEmpty(PcCustomSearchDir))
                {
                    PickCustomPcSearchFolder();
                }
                UpdatePcScopeButtonLabel();
            };

            PcPickDirBtn = new EmbossedButton { Left = 514, Top = 9, Width = 84, Height = 32, Radius = 8 };
            PcPickDirBtn.Click += (s, e) =>
            {
                if (PickCustomPcSearchFolder())
                {
                    StartPcSearchAsync();
                }
            };

            PcSearchBtn = new EmbossedButton { Left = 604, Top = 9, Width = 86, Height = 32, Radius = 8, Variant = 1, Font = BoldUiFont };
            PcSearchBtn.Click += (s, e) => StartPcSearchAsync();

            PcCopyCheck = new CheckBox { Left = 668, Top = 14, Width = 142, Height = 22, Checked = false, Cursor = Cursors.Hand, Font = SubUiFont };
            PcClearBtn = new EmbossedButton { Left = 818, Top = 9, Width = 62, Height = 32, Radius = 8, Font = SubUiFont, Visible = true };
            PcClearBtn.Click += (s, e) => ClearPcSearchResults();

            PcSearchPanel.Controls.AddRange(new Control[] { PcSearchWell, PcScopeBtn, PcPickDirBtn, PcSearchBtn, PcCopyCheck, PcClearBtn });

            PcResultsSpacer = new Panel { Dock = DockStyle.Top, Height = 8, Visible = false };
            PcResultsPanel = new EmbossedPanel { Dock = DockStyle.Top, Height = 136, Padding = new Padding(12, 8, 12, 10), Radius = 12, Visible = false };
            var pcResHeader = new Panel { Dock = DockStyle.Top, Height = 26 };
            PcResultsHintLabel = new Label { Left = 0, Top = 3, Width = 760, Height = 20, Font = SubUiFont };
            PcResultsCloseBtn = new EmbossedButton { Left = 780, Top = 0, Width = 26, Height = 24, Radius = 6, Text = "×" };
            PcResultsCloseBtn.Click += (s, e) => ClearPcSearchResults();
            pcResHeader.Controls.AddRange(new Control[] { PcResultsHintLabel, PcResultsCloseBtn });
            pcResHeader.Resize += (s, e) =>
            {
                PcResultsCloseBtn.Left = Math.Max(120, pcResHeader.ClientSize.Width - PcResultsCloseBtn.Width);
                PcResultsHintLabel.Width = Math.Max(80, PcResultsCloseBtn.Left - 8);
            };

            PcResultsIcons = new ImageList { ImageSize = new Size(18, 18), ColorDepth = ColorDepth.Depth32Bit };
            PcResultsList = new ListView
            {
                Dock = DockStyle.Fill,
                View = View.Details,
                FullRowSelect = true,
                HeaderStyle = ColumnHeaderStyle.None,
                BorderStyle = BorderStyle.None,
                MultiSelect = false,
                SmallImageList = PcResultsIcons,
                Font = SubUiFont
            };
            PcResultsList.Columns.Add("Item", 240);
            PcResultsList.Columns.Add("Type", 78);
            PcResultsList.Columns.Add("Path", 480);
            PcResultsList.GiveFeedback += (s, e) => PumpDragVisualsNow();
            PcResultsList.ItemDrag += (s, e) =>
            {
                var dragLvItem = e.Item as ListViewItem;
                if (dragLvItem == null) return;
                var dragPcEntry = dragLvItem.Tag as PcFoundEntry;
                if (dragPcEntry == null) return;
                string pcDragPayload = "PC_IMPORT|" + dragPcEntry.Kind + "|" + dragPcEntry.FullPath;
                IsInInternalDoDragDrop = true;
                BroadcastPcDragFeedback(true);
                ShowDragGhostForPcEntry(dragPcEntry, dragLvItem);
                try
                {
                    PcResultsList.DoDragDrop(pcDragPayload, DragDropEffects.Copy);
                }
                finally
                {
                    IsInInternalDoDragDrop = false;
                    BroadcastPcDragFeedback(false);
                    HideDragGhost();
                }
            };
            PcResultsList.DoubleClick += (s, e) =>
            {
                if (PcResultsList.SelectedItems.Count == 0) return;
                var dblEntry = PcResultsList.SelectedItems[0].Tag as PcFoundEntry;
                if (dblEntry == null) return;
                CategoryDef targetDblCat = Categories.FirstOrDefault(c => c.Id == ActiveCategoryId) ?? Categories.OrderBy(c => c.Order).FirstOrDefault();
                if (targetDblCat != null)
                {
                    RecentlyDroppedCategoryId = targetDblCat.Id;
                    RecentlyDroppedScreenPt = Point.Empty;
                    RecentlyDroppedFromQuick = false;
                    RecentlyDroppedUntilUtc = DateTime.UtcNow.AddSeconds(4);
                    PendingSidebarDropFlash = true;
                    PendingQuickDropFlash = true;
                    if (!ImportPcPathIntoCategory(dblEntry.FullPath, targetDblCat))
                    {
                        PendingSidebarDropFlash = false;
                        PendingQuickDropFlash = false;
                    }
                }
            };
            PcResultsPanel.Controls.Add(PcResultsList);
            PcResultsPanel.Controls.Add(pcResHeader);

            var filterSpacer = new Panel { Dock = DockStyle.Top, Height = 10 };

            GridOuterPanel = new EmbossedPanel { Dock = DockStyle.Fill, Padding = new Padding(2, 5, 3, 10), Radius = 14 };
            ProgramGrid = new DataGridView
            {
                Dock = DockStyle.Fill,
                AllowDrop = true,
                MultiSelect = false,
                AllowUserToAddRows = false,
                AllowUserToDeleteRows = false,
                AllowUserToResizeRows = false,
                RowHeadersVisible = false,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect,
                BorderStyle = BorderStyle.None,
                CellBorderStyle = DataGridViewCellBorderStyle.None,
                ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.None,
                ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing,
                ColumnHeadersHeight = 40
            };
            ProgramGrid.RowTemplate.Height = 60;
            typeof(DataGridView).InvokeMember(
                "DoubleBuffered",
                BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.SetProperty,
                null,
                ProgramGrid,
                new object[] { true }
            );
            ProgramGrid.CellPainting += ProgramGrid_CellPainting;
            ProgramGrid.CellMouseEnter += (s, e) =>
            {
                int prevRow = HoveredRowIndex;
                int prevCol = HoveredColIndex;
                int prevSub = HoveredActionSub;
                HoveredRowIndex = e.RowIndex;
                HoveredColIndex = e.ColumnIndex;
                int nextEnterSub = -1;
                if (e.RowIndex >= 0 && e.ColumnIndex == 4)
                {
                    Point entPt = ProgramGrid.PointToClient(Control.MousePosition);
                    Rectangle entCell = ProgramGrid.GetCellDisplayRectangle(4, e.RowIndex, false);
                    Rectangle entRunR, entEditR, entDelR;
                    GetCol4ButtonRects(entCell, out entRunR, out entEditR, out entDelR);
                    if (entRunR.Contains(entPt)) nextEnterSub = 0;
                    else if (entEditR.Contains(entPt)) nextEnterSub = 1;
                    else if (entDelR.Contains(entPt)) nextEnterSub = 2;
                }
                HoveredActionSub = nextEnterSub;
                ProgramGrid.Cursor = (e.RowIndex >= 0 && (e.ColumnIndex == 0 || e.ColumnIndex == 3 || (e.ColumnIndex == 4 && HoveredActionSub >= 0)))
                    ? Cursors.Hand
                    : Cursors.Default;
                if (prevRow != HoveredRowIndex)
                {
                    if (prevRow >= 0 && prevRow < ProgramGrid.Rows.Count) ProgramGrid.InvalidateRow(prevRow);
                    if (HoveredRowIndex >= 0 && HoveredRowIndex < ProgramGrid.Rows.Count) ProgramGrid.InvalidateRow(HoveredRowIndex);
                    if (prevRow == -1 || HoveredRowIndex == -1) ProgramGrid.Invalidate();
                }
                else if ((prevCol != HoveredColIndex || prevSub != HoveredActionSub) && HoveredRowIndex >= 0 && HoveredRowIndex < ProgramGrid.Rows.Count)
                {
                    ProgramGrid.InvalidateRow(HoveredRowIndex);
                }
                else if (HoveredRowIndex == -1 && prevCol != HoveredColIndex)
                {
                    ProgramGrid.Invalidate();
                }
            };
            ProgramGrid.MouseLeave += (s, e) =>
            {
                int prevLeaveRow = HoveredRowIndex;
                HoveredRowIndex = -1;
                HoveredColIndex = -1;
                HoveredActionSub = -1;
                ProgramGrid.Cursor = Cursors.Default;
                if (prevLeaveRow >= 0 && prevLeaveRow < ProgramGrid.Rows.Count)
                {
                    ProgramGrid.InvalidateRow(prevLeaveRow);
                }
                else if (prevLeaveRow == -1)
                {
                    ProgramGrid.Invalidate();
                }
            };
            ProgramGrid.CellClick += (s, e) =>
            {
                if (e.RowIndex < 0) return;
                var rowId = ProgramGrid.Rows[e.RowIndex].Tag as string;
                var targetProg = Programs.FirstOrDefault(p => p.Id == rowId);
                if (targetProg == null) return;
                if (e.ColumnIndex == 0)
                {
                    Rectangle clkCell0 = ProgramGrid.GetCellDisplayRectangle(0, e.RowIndex, false);
                    Point clkPt0 = ProgramGrid.PointToClient(Control.MousePosition);
                    int cbLeft0 = clkCell0.Left + Math.Max(18, (clkCell0.Width - 18) / 2 + 6);
                    if (clkPt0.X >= cbLeft0 - 4)
                    {
                        targetProg.Checked = !targetProg.Checked;
                        UpdateSelectionCounts();
                        ProgramGrid.InvalidateRow(e.RowIndex);
                    }
                }
                else if (e.ColumnIndex == 3)
                {
                    LaunchSingle(targetProg);
                }
                else if (e.ColumnIndex == 4)
                {
                    Rectangle clkCellRect = ProgramGrid.GetCellDisplayRectangle(4, e.RowIndex, false);
                    Point clkClientPt = ProgramGrid.PointToClient(Control.MousePosition);
                    Rectangle clkRunR, clkEditR, clkDelR;
                    GetCol4ButtonRects(clkCellRect, out clkRunR, out clkEditR, out clkDelR);
                    if (clkRunR.Contains(clkClientPt))
                    {
                        LaunchSingle(targetProg);
                    }
                    else if (clkEditR.Contains(clkClientPt))
                    {
                        ShowProgramEditDialog(targetProg);
                    }
                    else if (clkDelR.Contains(clkClientPt))
                    {
                        string delProgName = IsKorean ? targetProg.NameKo : (string.IsNullOrEmpty(targetProg.NameEn) ? targetProg.NameKo : targetProg.NameEn);
                        string delProgPrompt = IsKorean
                            ? string.Format("'{0}' 프로그램을 목록에서 삭제하시겠습니까?", delProgName)
                            : string.Format("Remove '{0}' from the launcher list?", delProgName);
                        if (ShowStyledConfirmDialog(this, IsKorean ? "프로그램 삭제" : "Delete Program", delProgPrompt, IsKorean ? "삭제" : "Delete", true))
                        {
                            Programs.Remove(targetProg);
                            RefreshResolvedPathsCache();
                            SaveCatalog();
                            RefreshCategories();
                            RefreshGrid();
                            if (StatusLabel != null)
                            {
                                StatusLabel.Text = IsKorean
                                    ? string.Format("'{0}' 프로그램이 삭제되었습니다.", delProgName)
                                    : string.Format("Removed '{0}'.", delProgName);
                            }
                        }
                    }
                }
                ProgramGrid.ClearSelection();
            };
            ProgramGrid.CellMouseDown += (s, e) =>
            {
                if (e.RowIndex >= 0 && e.Button == MouseButtons.Left && e.ColumnIndex >= 0 && e.ColumnIndex <= 3)
                {
                    if (e.ColumnIndex == 0)
                    {
                        Rectangle mdCell0 = ProgramGrid.GetCellDisplayRectangle(0, e.RowIndex, false);
                        Point mdPt0 = ProgramGrid.PointToClient(Control.MousePosition);
                        int mdCbLeft = mdCell0.Left + Math.Max(18, (mdCell0.Width - 18) / 2 + 6);
                        if (mdPt0.X < mdCbLeft - 2)
                        {
                            DragSourceProgId = ProgramGrid.Rows[e.RowIndex].Tag as string;
                            DragStartMousePos = Control.MousePosition;
                        }
                        else
                        {
                            DragSourceProgId = null;
                        }
                    }
                    else
                    {
                        DragSourceProgId = ProgramGrid.Rows[e.RowIndex].Tag as string;
                        DragStartMousePos = Control.MousePosition;
                    }
                }
                else
                {
                    DragSourceProgId = null;
                }
            };
            ProgramGrid.GiveFeedback += (s, e) => PumpDragVisualsNow();
            ProgramGrid.MouseMove += (s, e) =>
            {
                if (!string.IsNullOrEmpty(DragSourceProgId) && (Control.MouseButtons & MouseButtons.Left) == MouseButtons.Left)
                {
                    Point curScreenPt = Control.MousePosition;
                    if (Math.Abs(curScreenPt.X - DragStartMousePos.X) >= 6 || Math.Abs(curScreenPt.Y - DragStartMousePos.Y) >= 6)
                    {
                        string payloadId = DragSourceProgId;
                        DragSourceProgId = null;
                        ActiveDraggingProgId = payloadId;
                        IsInInternalDoDragDrop = true;
                        BroadcastPcDragFeedback(true);
                        ShowDragGhostForProgram(payloadId);
                        ProgramGrid.Invalidate();
                        try
                        {
                            ProgramGrid.DoDragDrop(payloadId, DragDropEffects.Move);
                        }
                        finally
                        {
                            IsInInternalDoDragDrop = false;
                            BroadcastPcDragFeedback(false);
                            HideDragGhost();
                            ActiveDraggingProgId = null;
                            DragTargetRowIndex = -1;
                            DragInsertAfter = false;
                            ProgramGrid.Invalidate();
                        }
                    }
                    return;
                }
                DataGridView.HitTestInfo mmHit = ProgramGrid.HitTest(e.X, e.Y);
                int mmSub = -1;
                if (mmHit.RowIndex >= 0 && mmHit.ColumnIndex == 4)
                {
                    Rectangle mmCellRect = ProgramGrid.GetCellDisplayRectangle(4, mmHit.RowIndex, false);
                    Rectangle mmRunR, mmEditR, mmDelR;
                    GetCol4ButtonRects(mmCellRect, out mmRunR, out mmEditR, out mmDelR);
                    if (mmRunR.Contains(e.Location)) mmSub = 0;
                    else if (mmEditR.Contains(e.Location)) mmSub = 1;
                    else if (mmDelR.Contains(e.Location)) mmSub = 2;
                }
                bool mmCol0Grip = false;
                if (mmHit.RowIndex >= 0 && mmHit.ColumnIndex == 0)
                {
                    Rectangle mmCell0 = ProgramGrid.GetCellDisplayRectangle(0, mmHit.RowIndex, false);
                    int mmCbLeft = mmCell0.Left + Math.Max(18, (mmCell0.Width - 18) / 2 + 6);
                    if (e.X < mmCbLeft - 2) mmCol0Grip = true;
                }
                if (mmSub != HoveredActionSub || mmHit.RowIndex != HoveredRowIndex || mmHit.ColumnIndex != HoveredColIndex)
                {
                    int mmOldRow = HoveredRowIndex;
                    HoveredRowIndex = mmHit.RowIndex;
                    HoveredColIndex = mmHit.ColumnIndex;
                    HoveredActionSub = mmSub;
                    if (mmOldRow >= 0 && mmOldRow < ProgramGrid.Rows.Count && mmOldRow != HoveredRowIndex)
                    {
                        ProgramGrid.InvalidateRow(mmOldRow);
                    }
                    if (HoveredRowIndex >= 0 && HoveredRowIndex < ProgramGrid.Rows.Count)
                    {
                        ProgramGrid.InvalidateRow(HoveredRowIndex);
                    }
                }
                if (mmHit.RowIndex >= 0)
                {
                    if (mmHit.ColumnIndex == 0)
                        ProgramGrid.Cursor = mmCol0Grip ? Cursors.SizeAll : Cursors.Hand;
                    else if (mmHit.ColumnIndex == 3 || (mmHit.ColumnIndex == 4 && mmSub >= 0))
                        ProgramGrid.Cursor = Cursors.Hand;
                    else
                        ProgramGrid.Cursor = Cursors.Default;
                }
                else
                {
                    ProgramGrid.Cursor = Cursors.Default;
                }
            };
            ProgramGrid.MouseUp += (s, e) =>
            {
                DragSourceProgId = null;
            };
            ProgramGrid.DragOver += (s, e) =>
            {
                MoveDragGhostToCursor();
                if (!e.Data.GetDataPresent(typeof(string)))
                {
                    e.Effect = DragDropEffects.None;
                    return;
                }
                string overId = e.Data.GetData(typeof(string)) as string;
                if (string.IsNullOrEmpty(overId) ||
                    overId.StartsWith("PC_IMPORT|", StringComparison.Ordinal) ||
                    overId.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                {
                    e.Effect = DragDropEffects.None;
                    return;
                }
                e.Effect = DragDropEffects.Move;
                Point gridClientPt = ProgramGrid.PointToClient(new Point(e.X, e.Y));
                DataGridView.HitTestInfo dndHit = ProgramGrid.HitTest(gridClientPt.X, gridClientPt.Y);
                int nextTargetRow = dndHit.RowIndex;
                bool nextAfter = false;
                if (nextTargetRow >= 0 && nextTargetRow < ProgramGrid.Rows.Count)
                {
                    Rectangle rowDisplayRect = ProgramGrid.GetRowDisplayRectangle(nextTargetRow, false);
                    nextAfter = gridClientPt.Y >= rowDisplayRect.Top + (rowDisplayRect.Height / 2);
                }
                if (nextTargetRow != DragTargetRowIndex || nextAfter != DragInsertAfter)
                {
                    DragTargetRowIndex = nextTargetRow;
                    DragInsertAfter = nextAfter;
                    ProgramGrid.Invalidate();
                }
                PumpDragVisualsNow();
            };
            ProgramGrid.DragLeave += (s, e) =>
            {
                if (DragTargetRowIndex != -1)
                {
                    DragTargetRowIndex = -1;
                    DragInsertAfter = false;
                    ProgramGrid.Invalidate();
                }
            };
            ProgramGrid.DragDrop += (s, e) =>
            {
                DragTargetRowIndex = -1;
                DragInsertAfter = false;
                if (!e.Data.GetDataPresent(typeof(string))) return;
                string dropSrcId = e.Data.GetData(typeof(string)) as string;
                if (string.IsNullOrEmpty(dropSrcId) ||
                    dropSrcId.StartsWith("PC_IMPORT|", StringComparison.Ordinal) ||
                    dropSrcId.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                {
                    ProgramGrid.Invalidate();
                    return;
                }
                Point dropClientPt = ProgramGrid.PointToClient(new Point(e.X, e.Y));
                DataGridView.HitTestInfo dropHit = ProgramGrid.HitTest(dropClientPt.X, dropClientPt.Y);
                if (dropHit.RowIndex < 0 || dropHit.RowIndex >= ProgramGrid.Rows.Count)
                {
                    ProgramGrid.Invalidate();
                    return;
                }
                string dropTgtId = ProgramGrid.Rows[dropHit.RowIndex].Tag as string;
                Rectangle dropRowRect = ProgramGrid.GetRowDisplayRectangle(dropHit.RowIndex, false);
                bool dropAfter = dropClientPt.Y >= dropRowRect.Top + (dropRowRect.Height / 2);
                if (ReorderProgramRelative(dropSrcId, dropTgtId, dropAfter))
                {
                    SaveCatalog();
                    RefreshCategories();
                    RefreshGrid();
                    if (StatusLabel != null)
                    {
                        StatusLabel.Text = IsKorean
                            ? "프로그램 순서가 변경되었습니다."
                            : "Program order updated.";
                    }
                }
                else
                {
                    ProgramGrid.Invalidate();
                }
            };
            GridOuterPanel.Controls.Add(ProgramGrid);

            ContentAreaPanel.Controls.Add(GridOuterPanel);
            ContentAreaPanel.Controls.Add(filterSpacer);
            ContentAreaPanel.Controls.Add(PcResultsPanel);
            ContentAreaPanel.Controls.Add(PcResultsSpacer);
            ContentAreaPanel.Controls.Add(PcSearchPanel);
            ContentAreaPanel.Controls.Add(pcTopSpacer);
            ContentAreaPanel.Controls.Add(FilterBarPanel);

            LauncherViewPanel.Controls.Add(ContentAreaPanel);
            LauncherViewPanel.Controls.Add(sidebarSpacer);
            LauncherViewPanel.Controls.Add(SidebarOuter);

            // Help Guide View
            HelpViewPanel = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Visible = false };
            HelpScrollHost = new Panel { Left = 0, Top = 0, Width = 960, Height = 100 };
            HelpViewPanel.Controls.Add(HelpScrollHost);
            HelpViewPanel.Resize += (s, e) => LayoutHelpCards();

            MainHostPanel.Controls.Add(LauncherViewPanel);
            MainHostPanel.Controls.Add(HelpViewPanel);

            Controls.Add(MainHostPanel);
            Controls.Add(FooterPanel);
            Controls.Add(ToolbarPanel);
            Controls.Add(HeaderPanel);

            Resize += (s, e) => LayoutResponsiveControls();
            Shown += (s, e) => LayoutResponsiveControls();
            LayoutResponsiveControls();
        }

        private void LayoutResponsiveControls()
        {
            if (HeaderPanel != null && HeaderInstallBtn != null)
            {
                HeaderInstallBtn.Left = Math.Max(850, HeaderPanel.ClientSize.Width - HeaderInstallBtn.Width - 18);
            }
            if (ToolbarPanel != null && ThemeBtn != null && LangBtn != null)
            {
                ThemeBtn.Width = 96;
                LangBtn.Width = 96;
                ThemeBtn.Left = Math.Max(990, ToolbarPanel.ClientSize.Width - ThemeBtn.Width - 16);
                LangBtn.Left = ThemeBtn.Left - LangBtn.Width - 6;

                if (PathLabel != null && PathWell != null && PathBox != null && PresetDBtn != null && PresetPeBtn != null && PresetRelBtn != null && BrowseBtn != null && ScanBtn != null && ScanProgBtn != null && AddCategoryBtn != null && AddProgramBtn != null)
                {
                    PathLabel.Left = 16;
                    PathLabel.Width = 62;
                    PathWell.Left = 82;
                    PresetDBtn.Width = 38;
                    PresetPeBtn.Width = 64;
                    PresetRelBtn.Width = 38;
                    BrowseBtn.Width = 80;
                    ScanBtn.Width = 80;
                    ScanProgBtn.Width = 116;
                    AddCategoryBtn.Width = 120;
                    AddProgramBtn.Width = 118;

                    int tbLeftMax = LangBtn.Left - 10;
                    int tbFixedTail = 6 + PresetDBtn.Width + 4 + PresetPeBtn.Width + 4 + PresetRelBtn.Width + 6 + BrowseBtn.Width + 6 + ScanBtn.Width + 6 + ScanProgBtn.Width + 6 + AddCategoryBtn.Width + 6 + AddProgramBtn.Width;
                    int tbPathW = Math.Max(112, Math.Min(216, tbLeftMax - PathWell.Left - tbFixedTail));
                    PathWell.Width = tbPathW;
                    PathBox.Width = Math.Max(92, tbPathW - 20);

                    int tbX = PathWell.Left + PathWell.Width + 6;
                    PresetDBtn.Left = tbX; tbX += PresetDBtn.Width + 4;
                    PresetPeBtn.Left = tbX; tbX += PresetPeBtn.Width + 4;
                    PresetRelBtn.Left = tbX; tbX += PresetRelBtn.Width + 6;
                    BrowseBtn.Left = tbX; tbX += BrowseBtn.Width + 6;
                    ScanBtn.Left = tbX; tbX += ScanBtn.Width + 6;
                    ScanProgBtn.Left = tbX; tbX += ScanProgBtn.Width + 6;
                    AddCategoryBtn.Left = tbX; tbX += AddCategoryBtn.Width + 6;
                    AddProgramBtn.Left = tbX;
                }
                if (QuickFilterFlowPanel != null)
                {
                    if (QuickFilterLabel != null)
                    {
                        Size qfLblSz = TextRenderer.MeasureText(QuickFilterLabel.Text ?? "", QuickFilterLabel.Font);
                        QuickFilterLabel.Width = Math.Max(96, Math.Min(140, qfLblSz.Width + 12));
                        QuickFilterFlowPanel.Left = QuickFilterLabel.Left + QuickFilterLabel.Width + 8;
                    }
                    QuickFilterFlowPanel.Width = Math.Max(300, ToolbarPanel.ClientSize.Width - QuickFilterFlowPanel.Left - 16);
                }
            }
            if (FooterPanel != null && FooterInstallBtn != null && StatusLabel != null)
            {
                FooterInstallBtn.Left = Math.Max(610, FooterPanel.ClientSize.Width - FooterInstallBtn.Width - 18);
                if (FooterTestRunBtn != null)
                {
                    FooterTestRunBtn.Left = FooterInstallBtn.Left - FooterTestRunBtn.Width - 8;
                    StatusLabel.Width = Math.Max(80, FooterTestRunBtn.Left - StatusLabel.Left - 14);
                }
                else
                {
                    StatusLabel.Width = Math.Max(100, FooterInstallBtn.Left - StatusLabel.Left - 14);
                }
            }
            if (FilterBarPanel != null && SelectedBadgeWell != null && SelectedCountLabel != null && SelectAllBtn != null && SilentCheck != null && SearchWell != null && SearchClearBtn != null)
            {
                int fbW = FilterBarPanel.ClientSize.Width;
                if (fbW > 120)
                {
                    Size badgeTextSz = TextRenderer.MeasureText(SelectedCountLabel.Text ?? "", SelectedCountLabel.Font);
                    SelectedBadgeWell.Width = Math.Max(156, Math.Min(260, badgeTextSz.Width + 22));

                    Size selBtnTextSz = TextRenderer.MeasureText(SelectAllBtn.Text ?? "", SelectAllBtn.Font);
                    SelectAllBtn.Width = Math.Max(152, Math.Min(210, selBtnTextSz.Width + 26));

                    Size silentChkSz = TextRenderer.MeasureText(SilentCheck.Text ?? "", SilentCheck.Font);
                    SilentCheck.Width = Math.Max(156, Math.Min(210, silentChkSz.Width + 28));

                    SelectedBadgeWell.Left = Math.Max(420, fbW - SelectedBadgeWell.Width - 14);
                    SelectAllBtn.Left = SelectedBadgeWell.Left - SelectAllBtn.Width - 10;
                    SilentCheck.Left = SelectAllBtn.Left - SilentCheck.Width - 8;
                    int searchMax = Math.Max(110, SilentCheck.Left - SearchClearBtn.Width - 32);
                    SearchWell.Width = Math.Min(350, searchMax);
                    SearchClearBtn.Left = SearchWell.Left + SearchWell.Width + 6;
                    SearchBox.Width = Math.Max(70, SearchWell.Width - 42);
                    if (SearchPlaceholderLabel != null)
                    {
                        SearchPlaceholderLabel.Width = SearchBox.Width;
                    }
                }
            }
            if (PcSearchPanel != null && PcSearchWell != null && PcScopeBtn != null && PcPickDirBtn != null && PcSearchBtn != null && PcCopyCheck != null && PcClearBtn != null)
            {
                int pcRightEdge = PcSearchPanel.ClientSize.Width - 14;
                PcClearBtn.Left = Math.Max(640, pcRightEdge - PcClearBtn.Width);
                pcRightEdge = PcClearBtn.Left - 8;
                PcCopyCheck.Left = Math.Max(500, pcRightEdge - PcCopyCheck.Width);
                PcSearchBtn.Left = PcCopyCheck.Left - PcSearchBtn.Width - 8;
                PcPickDirBtn.Left = PcSearchBtn.Left - PcPickDirBtn.Width - 6;
                PcScopeBtn.Left = PcPickDirBtn.Left - PcScopeBtn.Width - 6;
                int pcSearchW = Math.Max(140, PcScopeBtn.Left - PcSearchWell.Left - 8);
                PcSearchWell.Width = pcSearchW;
                PcSearchBox.Width = Math.Max(90, pcSearchW - 42);
                if (PcSearchPlaceholderLabel != null)
                {
                    PcSearchPlaceholderLabel.Width = PcSearchBox.Width;
                }
            }
            if (PcResultsList != null && PcResultsList.Columns.Count >= 3)
            {
                int lvW = Math.Max(400, PcResultsList.ClientSize.Width - 20);
                PcResultsList.Columns[0].Width = Math.Max(140, (int)(lvW * 0.28));
                PcResultsList.Columns[1].Width = 74;
                PcResultsList.Columns[2].Width = Math.Max(160, lvW - PcResultsList.Columns[0].Width - PcResultsList.Columns[1].Width);
            }
        }

        private void SwitchView(bool showHelp)
        {
            IsHelpView = showHelp;
            LauncherViewPanel.Visible = !showHelp;
            HelpViewPanel.Visible = showHelp;
            if (ToolbarPanel != null)
            {
                ToolbarPanel.Height = showHelp ? 54 : 94;
                if (QuickFilterLabel != null) QuickFilterLabel.Visible = !showHelp;
                if (QuickFilterFlowPanel != null) QuickFilterFlowPanel.Visible = !showHelp;
                ToolbarPanel.Invalidate();
            }
            NavLauncherBtn.Variant = showHelp ? 0 : 6;
            NavHelpBtn.Variant = showHelp ? 3 : 2;
            NavLauncherBtn.Invalidate();
            NavHelpBtn.Invalidate();
            if (showHelp)
            {
                RebuildHelpView();
            }
        }

        private void SetRootPreset(string preset)
        {
            BaseInstallerDir = preset;
            PathBox.Text = preset;
            UpdatePresetStyles();
        }

        private void UpdatePresetStyles()
        {
            string norm = (BaseInstallerDir ?? "").Trim().TrimEnd('\\\\');
            PresetDBtn.Variant = norm.Equals("D:\\\\Installers", StringComparison.OrdinalIgnoreCase) ? 1 : 0;
            PresetPeBtn.Variant = norm.Equals("X:\\\\Installers", StringComparison.OrdinalIgnoreCase) ? 1 : 0;
            PresetRelBtn.Variant = norm.Equals(".\\\\Installers", StringComparison.OrdinalIgnoreCase) ? 1 : 0;
            PresetDBtn.Invalidate();
            PresetPeBtn.Invalidate();
            PresetRelBtn.Invalidate();
        }

        private void ToggleSelectAllVisible()
        {
            var visible = GetVisiblePrograms();
            if (visible.Count == 0) return;
            bool allChecked = visible.All(p => p.Checked);
            foreach (var p in visible) p.Checked = !allChecked;
            RefreshGrid();
        }

        private List<ProgramDef> GetVisiblePrograms()
        {
            string q = (SearchQuery ?? "").Trim().ToLowerInvariant();
            IEnumerable<ProgramDef> query = Programs;
            if (ActiveCategoryId != "all")
            {
                query = query.Where(p => p.CategoryId == ActiveCategoryId);
            }
            if (!string.IsNullOrEmpty(q))
            {
                query = query.Where(p =>
                    (p.NameKo ?? "").ToLowerInvariant().Contains(q) ||
                    (p.NameEn ?? "").ToLowerInvariant().Contains(q) ||
                    (p.ExeName ?? "").ToLowerInvariant().Contains(q)
                );
            }
            return query.ToList();
        }

        private void ProgramGrid_CellPainting(object sender, DataGridViewCellPaintingEventArgs e)
        {
            if (e.RowIndex == -1 && e.ColumnIndex >= 0)
            {
                e.Handled = true;
                bool isHdrHover = (HoveredRowIndex == -1 && HoveredColIndex == e.ColumnIndex);
                using (var hdrBg = new SolidBrush(isHdrHover ? Palette.HoverRow : Palette.TableHead))
                {
                    e.Graphics.FillRectangle(hdrBg, e.CellBounds);
                }
                using (var hdrPen = new Pen(isHdrHover ? Palette.HoverBorder : Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(hdrPen, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }
                TextFormatFlags hdrFlags = (e.ColumnIndex == 0 || e.ColumnIndex == 4)
                    ? (TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix)
                    : (TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
                int padX = (e.ColumnIndex == 0 || e.ColumnIndex == 4) ? 0 : 10;
                Rectangle hdrRect = new Rectangle(e.CellBounds.Left + padX, e.CellBounds.Top, Math.Max(10, e.CellBounds.Width - padX * 2), e.CellBounds.Height);
                string hdrText = Convert.ToString(e.FormattedValue ?? "");
                TextRenderer.DrawText(e.Graphics, hdrText, BoldUiFont, hdrRect, isHdrHover ? Palette.FgPrimary : Palette.FgSecondary, hdrFlags);
                return;
            }

            if (e.RowIndex < 0) return;
            var id = ProgramGrid.Rows[e.RowIndex].Tag as string;
            var prog = Programs.FirstOrDefault(p => p.Id == id);
            if (prog == null) return;

            bool isRowBeingDragged = !string.IsNullOrEmpty(ActiveDraggingProgId) && ActiveDraggingProgId == id;
            bool isChecked = prog.Checked;
            bool isRowHovered = (e.RowIndex == HoveredRowIndex);
            Color baseRowBg = isChecked
                ? (isRowHovered ? Palette.CheckedHoverRow : Palette.CheckedRow)
                : (isRowHovered ? Palette.HoverRow : Palette.Surface);
            Color rowBg = isRowBeingDragged ? Palette.TintSky : baseRowBg;

            if (e.ColumnIndex == 0)
            {
                e.Handled = true;
                using (var bg0 = new SolidBrush(rowBg))
                {
                    e.Graphics.FillRectangle(bg0, e.CellBounds);
                }
                using (var sep0 = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(sep0, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                int gripDotX = e.CellBounds.Left + 5;
                int gripMidY = e.CellBounds.Top + (e.CellBounds.Height / 2);
                Color gripCol = (isRowHovered && HoveredColIndex == 0) ? Palette.AccentBlue : Palette.FgSecondary;
                using (var gripBrush = new SolidBrush(Color.FromArgb(165, gripCol)))
                {
                    for (int gRow = -1; gRow <= 1; gRow++)
                    {
                        int gy = gripMidY + gRow * 5 - 1;
                        e.Graphics.FillRectangle(gripBrush, gripDotX, gy, 2, 2);
                        e.Graphics.FillRectangle(gripBrush, gripDotX + 4, gy, 2, 2);
                    }
                }
                bool isCbHover = isRowHovered && HoveredColIndex == 0;
                int cbSize = 18;
                Rectangle cbRect = new Rectangle(
                    e.CellBounds.Left + Math.Max(18, (e.CellBounds.Width - cbSize) / 2 + 6),
                    e.CellBounds.Top + (e.CellBounds.Height - cbSize) / 2,
                    cbSize,
                    cbSize
                );
                using (var cbPath = GdiHelper.RoundedRect(cbRect, 4))
                {
                    Color cbFillColor = isChecked ? Color.FromArgb(37, 99, 235) : (isCbHover ? Palette.TintSky : (IsDark ? Palette.InputBg : Color.White));
                    Color cbStrokeColor = isCbHover ? Palette.AccentBlue : (isChecked ? Color.FromArgb(37, 99, 235) : Palette.Border);
                    using (var cbFill = new SolidBrush(cbFillColor))
                    using (var cbPen = new Pen(cbStrokeColor, isCbHover ? 1.8f : 1.3f))
                    {
                        e.Graphics.FillPath(cbFill, cbPath);
                        e.Graphics.DrawPath(cbPen, cbPath);
                    }
                    if (isChecked)
                    {
                        using (var chkPen = new Pen(Color.White, 2f))
                        {
                            chkPen.StartCap = LineCap.Round;
                            chkPen.EndCap = LineCap.Round;
                            e.Graphics.DrawLine(chkPen, cbRect.Left + 4, cbRect.Top + 9, cbRect.Left + 7, cbRect.Top + 13);
                            e.Graphics.DrawLine(chkPen, cbRect.Left + 7, cbRect.Top + 13, cbRect.Left + 14, cbRect.Top + 5);
                        }
                    }
                }
            }
            else if (e.ColumnIndex == 1)
            {
                e.Handled = true;
                using (var bg1 = new SolidBrush(rowBg))
                {
                    e.Graphics.FillRectangle(bg1, e.CellBounds);
                }
                using (var sep1 = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(sep1, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }

                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                Rectangle iconBox = new Rectangle(e.CellBounds.Left + 10, e.CellBounds.Top + 11, 38, 38);
                Color tileBg = isRowHovered ? Palette.TintSky : Palette.IconTileBg;
                Color tileBorder = isRowHovered ? Palette.HoverBorder : Palette.IconTileBorder;
                using (var ipath = GdiHelper.RoundedRect(iconBox, 10))
                using (var igrad = new SolidBrush(tileBg))
                using (var iborder = new Pen(tileBorder, isRowHovered ? 1.3f : 1f))
                {
                    e.Graphics.FillPath(igrad, ipath);
                    e.Graphics.DrawPath(iborder, ipath);
                }
                string gridResolvedExe = null;
                ResolvedPathCache.TryGetValue(prog.Id, out gridResolvedExe);
                Image gridFileBmp = ShouldUseFileIcon(prog, gridResolvedExe) ? FileIconStore.GetFileIcon(gridResolvedExe) : null;
                if (gridFileBmp != null)
                {
                    Rectangle progFileRect = new Rectangle(iconBox.Left + 6, iconBox.Top + 6, 26, 26);
                    FileIconStore.DrawImageFit(e.Graphics, gridFileBmp, progFileRect);
                }
                else
                {
                    string em = string.IsNullOrEmpty(prog.Emoji) ? "\\u2699\\ufe0f" : prog.Emoji;
                    Rectangle progIconRect = new Rectangle(iconBox.Left + 7, iconBox.Top + 7, 24, 24);
                    ColorEmojiStore.DrawEmoji(e.Graphics, em, progIconRect, EmojiFont, Palette.FgPrimary);
                }

                string title = IsKorean ? prog.NameKo : (string.IsNullOrEmpty(prog.NameEn) ? prog.NameKo : prog.NameEn);
                string desc = IsKorean ? prog.DescriptionKo : (string.IsNullOrEmpty(prog.DescriptionEn) ? prog.DescriptionKo : prog.DescriptionEn);
                Rectangle titleRect = new Rectangle(iconBox.Right + 12, e.CellBounds.Top + 10, Math.Max(20, e.CellBounds.Width - 68), 20);
                Color nameColor = isRowHovered ? Palette.AccentBlue : Palette.FgPrimary;
                TextRenderer.DrawText(e.Graphics, title, BoldUiFont, titleRect, nameColor, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);

                if (!string.IsNullOrEmpty(desc))
                {
                    Rectangle descRect = new Rectangle(iconBox.Right + 12, e.CellBounds.Top + 32, Math.Max(20, e.CellBounds.Width - 68), 18);
                    TextRenderer.DrawText(e.Graphics, desc, SubUiFont, descRect, Palette.FgSecondary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                }
            }
            else if (e.ColumnIndex == 2)
            {
                e.Handled = true;
                using (var bg2 = new SolidBrush(rowBg))
                {
                    e.Graphics.FillRectangle(bg2, e.CellBounds);
                }
                using (var sep2 = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(sep2, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }
                var cat2 = Categories.FirstOrDefault(c => c.Id == prog.CategoryId);
                if (cat2 != null)
                {
                    string catEm2 = string.IsNullOrEmpty(cat2.Emoji) ? "\\ud83d\\udcc1" : cat2.Emoji;
                    string catName2 = GetCatTitle(cat2);
                    Rectangle catIconRect2 = new Rectangle(e.CellBounds.Left + 10, e.CellBounds.Top + (e.CellBounds.Height - 16) / 2, 16, 16);
                    ColorEmojiStore.DrawEmoji(e.Graphics, catEm2, catIconRect2, BoldUiFont, Palette.AccentViolet);
                    Rectangle catTextRect2 = new Rectangle(e.CellBounds.Left + 31, e.CellBounds.Top + 4, Math.Max(20, e.CellBounds.Width - 37), e.CellBounds.Height - 8);
                    TextRenderer.DrawText(e.Graphics, catName2, BoldUiFont, catTextRect2, Palette.AccentViolet, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                }
                else
                {
                    Rectangle catRect = new Rectangle(e.CellBounds.Left + 10, e.CellBounds.Top + 4, Math.Max(20, e.CellBounds.Width - 16), e.CellBounds.Height - 8);
                    TextRenderer.DrawText(e.Graphics, "-", BoldUiFont, catRect, Palette.AccentViolet, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                }
            }
            else if (e.ColumnIndex == 3)
            {
                e.Handled = true;
                using (var bg3 = new SolidBrush(rowBg))
                {
                    e.Graphics.FillRectangle(bg3, e.CellBounds);
                }
                using (var sep3 = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(sep3, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }
                bool isExeHover = isRowHovered && HoveredColIndex == 3;
                var cat3 = Categories.FirstOrDefault(c => c.Id == prog.CategoryId);
                string shownRel = NormalizeRelPath(prog.ExeName);
                string subPath = (cat3 != null ? cat3.FolderName + "\\\\" : "") + shownRel;
                string resolvedFull = null;
                bool isExeResolved = false;
                if (ResolvedPathCache.TryGetValue(prog.Id, out resolvedFull) && !string.IsNullOrEmpty(resolvedFull))
                {
                    isExeResolved = true;
                    string catDirFound = cat3 != null ? FindCategoryDirInAnyRoot(cat3) : null;
                    string catDirPrefix = string.IsNullOrEmpty(catDirFound) ? "" : catDirFound.TrimEnd('\\\\') + "\\\\";
                    if (!string.IsNullOrEmpty(catDirPrefix) && resolvedFull.StartsWith(catDirPrefix, StringComparison.OrdinalIgnoreCase))
                    {
                        shownRel = GetRelativeSubPath(catDirFound, resolvedFull);
                        subPath = (cat3 != null ? cat3.FolderName + "\\\\" : "") + shownRel;
                    }
                    else
                    {
                        shownRel = Path.GetFileName(resolvedFull);
                        subPath = resolvedFull;
                    }
                }
                Rectangle exeRect = new Rectangle(e.CellBounds.Left + 10, e.CellBounds.Top + 10, Math.Max(20, e.CellBounds.Width - 16), 20);
                Rectangle subRect = new Rectangle(e.CellBounds.Left + 10, e.CellBounds.Top + 32, Math.Max(20, e.CellBounds.Width - 16), 18);
                Color exeFgColor = isExeHover ? Palette.AccentBlue : (isExeResolved ? Palette.AccentEmerald : Palette.FgSecondary);
                TextRenderer.DrawText(e.Graphics, shownRel, isExeHover ? ExeHoverFont : BoldUiFont, exeRect, exeFgColor, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                TextRenderer.DrawText(e.Graphics, subPath, SubUiFont, subRect, Palette.FgSecondary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
            }
            else if (e.ColumnIndex == 4)
            {
                e.Handled = true;
                using (var bg4 = new SolidBrush(rowBg))
                {
                    e.Graphics.FillRectangle(bg4, e.CellBounds);
                }
                using (var sep4 = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(sep4, e.CellBounds.Left, e.CellBounds.Bottom - 1, e.CellBounds.Right, e.CellBounds.Bottom - 1);
                }
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

                Rectangle c4RunBase, c4EditBase, c4DelBase;
                GetCol4ButtonRects(e.CellBounds, out c4RunBase, out c4EditBase, out c4DelBase);

                bool isRunSubHover = isRowHovered && HoveredColIndex == 4 && HoveredActionSub == 0;
                bool isEditSubHover = isRowHovered && HoveredColIndex == 4 && HoveredActionSub == 1;
                bool isDelSubHover = isRowHovered && HoveredColIndex == 4 && HoveredActionSub == 2;

                // 1) Run button
                Rectangle btnRect = new Rectangle(c4RunBase.X, c4RunBase.Y + (isRunSubHover ? -1 : 0), c4RunBase.Width, c4RunBase.Height);
                if (isRunSubHover)
                {
                    Rectangle runShadowRect = new Rectangle(btnRect.X, btnRect.Y + 2, btnRect.Width, btnRect.Height);
                    using (var rspath = GdiHelper.RoundedRect(runShadowRect, 8))
                    using (var rsb = new SolidBrush(Palette.CardShadow))
                    {
                        e.Graphics.FillPath(rsb, rspath);
                    }
                }
                Rectangle btnGradRect = new Rectangle(btnRect.X - 1, btnRect.Y - 1, btnRect.Width + 2, btnRect.Height + 2);
                Color runBgTop = isRunSubHover ? Palette.BtnHoverTop : Palette.BtnTop;
                Color runBgBot = isRunSubHover ? Palette.BtnHoverBottom : Palette.BtnBottom;
                Color runBorderCol = isRunSubHover ? Palette.HoverBorder : Palette.BtnBorder;
                Color runFgCol = isRunSubHover ? Palette.AccentBlue : Palette.FgPrimary;
                using (var bpath = GdiHelper.RoundedRect(btnRect, 8))
                using (var bgrad = new LinearGradientBrush(btnGradRect, runBgTop, runBgBot, LinearGradientMode.Vertical))
                using (var bpen = new Pen(runBorderCol, isRunSubHover ? 1.3f : 1f))
                {
                    bgrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillPath(bgrad, bpath);
                    e.Graphics.DrawPath(bpen, bpath);
                }
                string runText = IsKorean ? "\\u25b7 단독 실행" : "\\u25b7 Run";
                TextRenderer.DrawText(e.Graphics, runText, BoldUiFont, btnRect, runFgCol, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);

                // 2) Edit button (pencil emoji)
                Rectangle editBtnDraw = new Rectangle(c4EditBase.X, c4EditBase.Y + (isEditSubHover ? -1 : 0), c4EditBase.Width, c4EditBase.Height);
                if (isEditSubHover)
                {
                    Rectangle edShadowRect = new Rectangle(editBtnDraw.X, editBtnDraw.Y + 2, editBtnDraw.Width, editBtnDraw.Height);
                    using (var edsp = GdiHelper.RoundedRect(edShadowRect, 8))
                    using (var edsb = new SolidBrush(Palette.CardShadow))
                    {
                        e.Graphics.FillPath(edsb, edsp);
                    }
                }
                Rectangle editGradRect = new Rectangle(editBtnDraw.X - 1, editBtnDraw.Y - 1, editBtnDraw.Width + 2, editBtnDraw.Height + 2);
                using (var edPath = GdiHelper.RoundedRect(editBtnDraw, 8))
                using (var edGrad = new LinearGradientBrush(editGradRect, isEditSubHover ? Palette.BtnHoverTop : Palette.BtnTop, isEditSubHover ? Palette.BtnHoverBottom : Palette.BtnBottom, LinearGradientMode.Vertical))
                using (var edPen = new Pen(isEditSubHover ? Palette.HoverBorder : Palette.BtnBorder, isEditSubHover ? 1.3f : 1f))
                {
                    edGrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillPath(edGrad, edPath);
                    e.Graphics.DrawPath(edPen, edPath);
                }
                Rectangle editEmRect = new Rectangle(editBtnDraw.X + (editBtnDraw.Width - 16) / 2, editBtnDraw.Y + (editBtnDraw.Height - 16) / 2, 16, 16);
                ColorEmojiStore.DrawEmoji(e.Graphics, "\\u270f\\ufe0f", editEmRect, BoldUiFont, isEditSubHover ? Palette.AccentBlue : Palette.FgPrimary);

                // 3) Delete button (trash emoji)
                Rectangle delBtnDraw = new Rectangle(c4DelBase.X, c4DelBase.Y + (isDelSubHover ? -1 : 0), c4DelBase.Width, c4DelBase.Height);
                if (isDelSubHover)
                {
                    Rectangle dlShadowRect = new Rectangle(delBtnDraw.X, delBtnDraw.Y + 2, delBtnDraw.Width, delBtnDraw.Height);
                    using (var dlsp = GdiHelper.RoundedRect(dlShadowRect, 8))
                    using (var dlsb = new SolidBrush(Palette.CardShadow))
                    {
                        e.Graphics.FillPath(dlsb, dlsp);
                    }
                }
                Rectangle delGradRect = new Rectangle(delBtnDraw.X - 1, delBtnDraw.Y - 1, delBtnDraw.Width + 2, delBtnDraw.Height + 2);
                Color delTopCol = isDelSubHover ? (IsDark ? Color.FromArgb(62, 24, 34) : Color.FromArgb(255, 241, 242)) : Palette.BtnTop;
                Color delBotCol = isDelSubHover ? (IsDark ? Color.FromArgb(44, 18, 28) : Color.FromArgb(254, 226, 226)) : Palette.BtnBottom;
                Color delBorderCol = isDelSubHover ? Color.FromArgb(248, 113, 113) : Palette.BtnBorder;
                using (var dlPath = GdiHelper.RoundedRect(delBtnDraw, 8))
                using (var dlGrad = new LinearGradientBrush(delGradRect, delTopCol, delBotCol, LinearGradientMode.Vertical))
                using (var dlPen = new Pen(delBorderCol, isDelSubHover ? 1.3f : 1f))
                {
                    dlGrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillPath(dlGrad, dlPath);
                    e.Graphics.DrawPath(dlPen, dlPath);
                }
                Rectangle delEmRect = new Rectangle(delBtnDraw.X + (delBtnDraw.Width - 16) / 2, delBtnDraw.Y + (delBtnDraw.Height - 16) / 2, 16, 16);
                ColorEmojiStore.DrawEmoji(e.Graphics, "\\ud83d\\uddd1\\ufe0f", delEmRect, BoldUiFont, isDelSubHover ? Color.FromArgb(248, 113, 113) : Palette.FgPrimary);
            }

            if (e.RowIndex >= 0 && e.RowIndex == DragTargetRowIndex)
            {
                int dropLineY = DragInsertAfter ? (e.CellBounds.Bottom - 2) : (e.CellBounds.Top + 1);
                using (var dropLinePen = new Pen(Palette.AccentBlue, 3f))
                {
                    e.Graphics.DrawLine(dropLinePen, e.CellBounds.Left, dropLineY, e.CellBounds.Right, dropLineY);
                }
            }
        }

        private void ApplyThemeAndLanguage()
        {
            Palette = ThemePalette.Create(IsDark);

            BackColor = Palette.Canvas;
            ForeColor = Palette.FgPrimary;
            HeaderPanel.BackColor = Palette.Header;
            ToolbarPanel.BackColor = Palette.Toolbar;
            FooterPanel.BackColor = Palette.Header;
            MainHostPanel.BackColor = Palette.Canvas;
            LauncherViewPanel.BackColor = Palette.Canvas;
            ContentAreaPanel.BackColor = Palette.Canvas;
            HelpViewPanel.BackColor = Palette.Canvas;
            HelpScrollHost.BackColor = Palette.Canvas;

            TitleLabel.BackColor = Palette.Header;
            TitleLabel.ForeColor = Palette.FgPrimary;
            PathLabel.BackColor = Palette.Toolbar;
            PathLabel.ForeColor = Palette.FgSecondary;
            if (QuickFilterLabel != null)
            {
                QuickFilterLabel.BackColor = Palette.Toolbar;
                QuickFilterLabel.ForeColor = Palette.FgSecondary;
                QuickFilterLabel.Text = IsKorean ? "빠른 카테고리" : "Quick Filter";
            }
            if (QuickFilterFlowPanel != null)
            {
                QuickFilterFlowPanel.BackColor = Palette.Toolbar;
            }
            SilentCheck.BackColor = Palette.Surface;
            SilentCheck.ForeColor = Palette.FgPrimary;
            DelayLabel.BackColor = Palette.Header;
            DelayLabel.ForeColor = Palette.FgSecondary;
            DelayUpDown.BackColor = Palette.InputBg;
            DelayUpDown.ForeColor = Palette.FgPrimary;
            StatusLabel.BackColor = Palette.Header;
            StatusLabel.ForeColor = Palette.AccentBlue;
            InstallBar.Palette = Palette;
            InstallBar.Invalidate();

            PathWell.Palette = Palette;
            PathWell.ZoneColor = Palette.InputBg;
            PathWell.CustomBorder = Palette.Border;
            PathBox.BackColor = Palette.InputBg;
            PathBox.ForeColor = Palette.FgPrimary;

            SidebarOuter.Palette = Palette;
            SidebarOuter.ZoneColor = Palette.Sidebar;
            SidebarOuter.AccentStart = Palette.AccentViolet;
            SidebarOuter.AccentEnd = Palette.AccentBlue;
            SidebarTitleLabel.BackColor = Palette.Sidebar;
            SidebarTitleLabel.ForeColor = Palette.AccentViolet;
            SidebarCountWell.Palette = Palette;
            SidebarCountWell.ZoneColor = Palette.EmeraldBadgeBg;
            SidebarCountWell.CustomBorder = Palette.EmeraldBadgeBorder;
            SidebarCountLabel.BackColor = Palette.EmeraldBadgeBg;
            SidebarCountLabel.ForeColor = Palette.AccentEmerald;
            SidebarScrollPanel.BackColor = Palette.Sidebar;

            FilterBarPanel.Palette = Palette;
            FilterBarPanel.ZoneColor = Palette.Surface;
            FilterBarPanel.AccentStart = Palette.AccentAmber;
            FilterBarPanel.AccentEnd = Palette.AccentViolet;
            SearchWell.Palette = Palette;
            SearchWell.ZoneColor = Palette.InputBg;
            SearchWell.CustomBorder = Palette.BorderSoft;
            string mainCue = IsKorean ? "프로그램명 또는 .exe 파일명 검색..." : "Search program or .exe...";
            SearchBox.BackColor = Palette.InputBg;
            SearchBox.ForeColor = Palette.FgPrimary;
            SearchPlaceholderLabel.BackColor = Palette.InputBg;
            SearchPlaceholderLabel.ForeColor = Palette.FgSecondary;
            SearchPlaceholderLabel.Text = mainCue;
            SearchPlaceholderLabel.Visible = !SearchBox.Focused && string.IsNullOrEmpty(SearchBox.Text);
            ApplyCueBanner(SearchBox, mainCue);
            if (SearchClearBtn != null)
            {
                SearchClearBtn.Text = IsKorean ? "초기화" : "Reset";
            }

            if (PcSearchPanel != null)
            {
                string pcCue = IsKorean
                    ? "내 PC 다운로드/폴더 검색 후 퀵필터·서브폴더로 드래그..."
                    : "Search PC downloads/folders, drag to Quick Filter or Subfolder...";
                PcSearchPanel.Palette = Palette;
                PcSearchPanel.ZoneColor = Palette.Surface;
                PcSearchPanel.AccentStart = Palette.AccentBlue;
                PcSearchPanel.AccentEnd = Palette.AccentEmerald;
                PcSearchWell.Palette = Palette;
                PcSearchWell.ZoneColor = Palette.InputBg;
                PcSearchWell.CustomBorder = Palette.BorderSoft;
                PcSearchBox.BackColor = Palette.InputBg;
                PcSearchBox.ForeColor = Palette.FgPrimary;
                PcSearchPlaceholderLabel.BackColor = Palette.InputBg;
                PcSearchPlaceholderLabel.ForeColor = Palette.FgSecondary;
                PcSearchPlaceholderLabel.Text = pcCue;
                PcSearchPlaceholderLabel.Visible = !PcSearchBox.Focused && string.IsNullOrEmpty(PcSearchBox.Text);
                ApplyCueBanner(PcSearchBox, pcCue);
                UpdatePcScopeButtonLabel();
                PcPickDirBtn.Text = IsKorean ? "폴더..." : "Folder...";
                PcSearchBtn.Text = PcSearchBusy ? (IsKorean ? "검색 중..." : "Searching...") : (IsKorean ? "PC 검색" : "Search PC");
                PcClearBtn.Text = IsKorean ? "초기화" : "Reset";
                PcCopyCheck.BackColor = Palette.Surface;
                PcCopyCheck.ForeColor = Palette.FgSecondary;
                PcCopyCheck.Text = IsKorean ? "대상 폴더로 이동" : "Move to folder";
                if (UiToolTip != null)
                {
                    UiToolTip.SetToolTip(
                        PcCopyCheck,
                        IsKorean
                            ? "체크 시 선택한 서브폴더로 이동하며 원본 파일·폴더는 삭제됩니다."
                            : "When checked, moves the file/folder to the target subfolder and deletes the original."
                    );
                }
                PcResultsPanel.Palette = Palette;
                PcResultsPanel.ZoneColor = Palette.Surface;
                PcResultsPanel.AccentStart = Palette.AccentBlue;
                PcResultsPanel.AccentEnd = Palette.AccentEmerald;
                PcResultsHintLabel.BackColor = Palette.Surface;
                PcResultsHintLabel.ForeColor = Palette.AccentBlue;
                PcResultsList.BackColor = Palette.InputBg;
                PcResultsList.ForeColor = Palette.FgPrimary;
                UpdatePcResultsLocalization();
            }

            SelectedBadgeWell.Palette = Palette;
            SelectedBadgeWell.ZoneColor = Palette.AmberBadgeBg;
            SelectedBadgeWell.CustomBorder = Palette.AmberBadgeBorder;
            SelectedCountLabel.BackColor = Palette.AmberBadgeBg;
            SelectedCountLabel.ForeColor = Palette.AccentAmber;

            GridOuterPanel.Palette = Palette;
            GridOuterPanel.ZoneColor = Palette.Surface;
            GridOuterPanel.AccentStart = Palette.AccentEmerald;
            GridOuterPanel.AccentEnd = Palette.AccentBlue;
            ProgramGrid.BackgroundColor = Palette.Surface;
            ProgramGrid.DefaultCellStyle.BackColor = Palette.Surface;
            ProgramGrid.DefaultCellStyle.ForeColor = Palette.FgPrimary;
            ProgramGrid.DefaultCellStyle.SelectionBackColor = Palette.CheckedRow;
            ProgramGrid.DefaultCellStyle.SelectionForeColor = Palette.FgPrimary;
            ProgramGrid.GridColor = Palette.BorderSoft;
            ProgramGrid.EnableHeadersVisualStyles = false;
            ProgramGrid.ColumnHeadersDefaultCellStyle.BackColor = Palette.TableHead;
            ProgramGrid.ColumnHeadersDefaultCellStyle.ForeColor = Palette.FgSecondary;
            ProgramGrid.ColumnHeadersDefaultCellStyle.SelectionBackColor = Palette.TableHead;
            ProgramGrid.ColumnHeadersDefaultCellStyle.SelectionForeColor = Palette.FgSecondary;
            ProgramGrid.ColumnHeadersDefaultCellStyle.Font = BoldUiFont;

            EmbossedButton[] allBtns = new EmbossedButton[]
            {
                NavLauncherBtn, NavHelpBtn, ExportJsonBtn, ImportJsonBtn, HeaderInstallBtn, PresetDBtn, PresetPeBtn, PresetRelBtn,
                BrowseBtn, ScanBtn, ScanProgBtn, AddCategoryBtn, AddProgramBtn, LangBtn, ThemeBtn, SearchClearBtn, SelectAllBtn,
                PcScopeBtn, PcPickDirBtn, PcSearchBtn, PcClearBtn, PcResultsCloseBtn, FooterTestRunBtn, FooterInstallBtn
            };
            foreach (var b in allBtns)
            {
                b.Palette = Palette;
                b.Invalidate();
            }

            NavLauncherBtn.Variant = IsHelpView ? 0 : 6;
            NavHelpBtn.Variant = IsHelpView ? 3 : 2;
            UpdatePresetStyles();

            TitleLabel.Text = IsKorean ? "WinAppSetup 통합 설치 런처" : "WinAppSetup All-in-One Launcher";
            NavLauncherBtn.Text = IsKorean ? "프로그램 런처" : "App Launcher";
            NavHelpBtn.IconEmoji = "\\u2753";
            NavHelpBtn.IconSize = 15;
            NavHelpBtn.Text = IsKorean ? "도움말" : "Help";
            ExportJsonBtn.IconEmoji = "\\ud83d\\udcbe";
            ExportJsonBtn.IconSize = 14;
            ExportJsonBtn.Text = IsKorean ? "JSON 내보내기" : "Export JSON";
            ImportJsonBtn.IconEmoji = "\\ud83d\\udcc2";
            ImportJsonBtn.IconSize = 14;
            ImportJsonBtn.Text = IsKorean ? "JSON 가져오기" : "Import JSON";
            PathLabel.Text = IsKorean ? "루트 경로" : "Root Path";
            PresetDBtn.Text = "D:\\\\";
            PresetPeBtn.Text = "X:\\\\ (PE)";
            PresetRelBtn.Text = ".\\\\";
            BrowseBtn.Text = IsKorean ? "폴더 찾기..." : "Browse...";
            ScanBtn.Text = IsKorean ? "폴더 스캔" : "Scan Disk";
            ScanProgBtn.Text = IsKorean ? "프로그램 스캔" : "Scan Programs";
            AddCategoryBtn.IconEmoji = "\\ud83d\\udcc1";
            AddCategoryBtn.IconSize = 14;
            AddCategoryBtn.Text = IsKorean ? "서브폴더 추가" : "+ Subfolder";
            AddProgramBtn.Text = IsKorean ? "+ 프로그램 추가" : "+ Add Program";
            LangBtn.IconEmoji = "\\ud83c\\udf10";
            LangBtn.IconSize = 15;
            LangBtn.Text = IsKorean ? "English" : "한국어";
            ThemeBtn.IconEmoji = IsDark ? "\\u2600\\ufe0f" : "\\ud83c\\udf19";
            ThemeBtn.IconSize = 15;
            ThemeBtn.Text = IsDark ? (IsKorean ? "화이트" : "Light") : (IsKorean ? "다크" : "Dark");
            SidebarTitleLabel.Text = IsKorean ? "서브폴더 분류" : "Subfolders";
            SilentCheck.Text = IsKorean ? "무인(자동) 설치 인자 적용" : "Use silent install flags";
            DelayLabel.Text = IsKorean ? "설치 지연 (초)" : "Delay (sec)";
            FooterTestRunBtn.IconEmoji = "\\ud83e\\uddea";
            FooterTestRunBtn.IconSize = 14;
            FooterTestRunBtn.Text = IsKorean ? "테스트 실행 (로그)" : "Test Run (Log)";

            UpdateSelectionCounts();
            Invalidate(true);
        }

        private void UpdateSelectionCounts()
        {
            int sel = Programs.Count(p => p.Checked);
            var visibleProgs = GetVisiblePrograms();
            bool allVisibleChecked = visibleProgs.Count > 0 && visibleProgs.All(p => p.Checked);
            string installText = IsKorean
                ? string.Format("\\u25b6 선택 항목 설치 ({0})", sel)
                : string.Format("\\u25b6 Install Selected ({0})", sel);
            HeaderInstallBtn.Text = installText;
            FooterInstallBtn.Text = installText;
            if (SelectAllBtn != null)
            {
                SelectAllBtn.Text = allVisibleChecked
                    ? (IsKorean ? "현재 목록 전체 해제" : "Deselect All Visible")
                    : (IsKorean ? "현재 목록 전체 선택" : "Select All Visible");
                SelectAllBtn.IsSelected = allVisibleChecked;
                SelectAllBtn.Enabled = visibleProgs.Count > 0;
                SelectAllBtn.Invalidate();
            }
            SelectedCountLabel.Text = IsKorean
                ? string.Format("전체 선택된 프로그램 항목: {0}개", sel)
                : string.Format("Total Selected Items: {0}", sel);
            if (SelectedBadgeWell != null)
            {
                SelectedBadgeWell.Invalidate();
            }
            SidebarCountLabel.Text = Categories.Count.ToString();
            HeaderInstallBtn.Invalidate();
            FooterInstallBtn.Invalidate();
            if (FilterBarPanel != null && FilterBarPanel.ClientSize.Width > 120)
            {
                LayoutResponsiveControls();
            }
        }

        private void ShowDragGhost(string title, string subtitle, string badge, string emoji, Image iconBmp)
        {
            if (IsDisposed) return;
            if (ActiveDragGhost == null || ActiveDragGhost.IsDisposed)
            {
                ActiveDragGhost = new DragGhostForm();
            }
            ActiveDragGhost.SetPreview(Palette, title, subtitle, badge, emoji, iconBmp);
            Point curPt = Control.MousePosition;
            ActiveDragGhost.Location = new Point(curPt.X + 14, curPt.Y + 16);
            if (!ActiveDragGhost.Enabled)
            {
                ActiveDragGhost.Enabled = true;
            }
            if (!ActiveDragGhost.Visible)
            {
                ActiveDragGhost.Show(this);
            }
            ActiveDragGhost.Update();
        }

        private void ShowDragGhostForProgram(string progId)
        {
            var gProg = Programs.FirstOrDefault(p => p.Id == progId);
            if (gProg == null) return;
            var gCat = Categories.FirstOrDefault(c => c.Id == gProg.CategoryId);
            string gTitle = IsKorean ? gProg.NameKo : (string.IsNullOrEmpty(gProg.NameEn) ? gProg.NameKo : gProg.NameEn);
            string gSub = NormalizeRelPath(gProg.ExeName);
            string gBadge = gCat != null ? GetCatTitle(gCat) : "";
            string gResolved = null;
            ResolvedPathCache.TryGetValue(gProg.Id, out gResolved);
            Image gBmp = ShouldUseFileIcon(gProg, gResolved) ? FileIconStore.GetFileIcon(gResolved) : null;
            string gEm = string.IsNullOrEmpty(gProg.Emoji) ? "\\u2699\\ufe0f" : gProg.Emoji;
            ShowDragGhost(gTitle, gSub, gBadge, gEm, gBmp);
        }

        private void ShowDragGhostForPcEntry(PcFoundEntry pcEntry, ListViewItem lvItem)
        {
            if (pcEntry == null) return;
            string pcTitle = pcEntry.DisplayName ?? "";
            string pcSub = pcEntry.FullPath ?? "";
            string pcBadge = pcEntry.Kind == "dir"
                ? (IsKorean ? "폴더" : "Folder")
                : (IsKorean ? "파일" : "File");
            Image pcBmp = null;
            if (lvItem != null && lvItem.ImageIndex >= 0 && PcResultsIcons != null && lvItem.ImageIndex < PcResultsIcons.Images.Count)
            {
                pcBmp = PcResultsIcons.Images[lvItem.ImageIndex];
            }
            string pcEm = pcEntry.Kind == "dir" ? "\\ud83d\\udcc2" : "\\ud83d\\udcbf";
            ShowDragGhost(pcTitle, pcSub, pcBadge, pcEm, pcBmp);
        }

        private void ShowDragGhostForCategory(CategoryDef catDef, int itemCount)
        {
            if (catDef == null) return;
            string cTitle = GetCatTitle(catDef);
            string cSub = catDef.FolderName ?? "";
            string cBadge = string.Format("{0}", itemCount);
            string cEm = string.IsNullOrEmpty(catDef.Emoji) ? "\\ud83d\\udcc1" : catDef.Emoji;
            ShowDragGhost(cTitle, cSub, cBadge, cEm, null);
        }

        private void MoveDragGhostToCursor()
        {
            if (ActiveDragGhost != null && !ActiveDragGhost.IsDisposed && ActiveDragGhost.Visible)
            {
                Point curPt = Control.MousePosition;
                Point targetPt = new Point(curPt.X + 14, curPt.Y + 16);
                if (ActiveDragGhost.Location != targetPt)
                {
                    ActiveDragGhost.Location = targetPt;
                }
            }
        }

        private void HideDragGhost()
        {
            if (ActiveDragGhost != null)
            {
                try
                {
                    if (!ActiveDragGhost.IsDisposed)
                    {
                        ActiveDragGhost.Hide();
                        ActiveDragGhost.Dispose();
                    }
                }
                catch { }
                ActiveDragGhost = null;
            }
        }

        private void ClearSidebarReorderEdges()
        {
            for (int clrIdx = 0; clrIdx < CategoryButtons.Count; clrIdx++)
            {
                EmbossedButton clrBtn = CategoryButtons[clrIdx];
                if (clrBtn != null && !clrBtn.IsDisposed && clrBtn.ReorderDropEdge != 0)
                {
                    clrBtn.ReorderDropEdge = 0;
                    clrBtn.Invalidate();
                }
            }
        }

        private void EnsureDragAnimTimerRunning()
        {
            if (DragAnimTimer != null && !DragAnimTimer.Enabled)
            {
                DragAnimTimer.Start();
            }
        }

        private void PumpDragVisualsNow()
        {
            MoveDragGhostToCursor();
            int nowTick = Environment.TickCount;
            if (unchecked(nowTick - LastDragPumpTick) >= 24)
            {
                LastDragPumpTick = nowTick;
                StepAllDragAnimations(true);
            }
        }

        private void StepAllDragAnimations(bool forceUpdate)
        {
            if (IsDisposed) return;
            MoveDragGhostToCursor();
            bool anyActive = false;

            if (IsDragBroadcastActive && !IsInInternalDoDragDrop)
            {
                if ((Control.MouseButtons & MouseButtons.Left) == 0)
                {
                    ExternalDragIdleTicks++;
                    if (ExternalDragIdleTicks >= 5)
                    {
                        ExternalDragIdleTicks = 0;
                        BroadcastPcDragFeedback(false);
                        HideDragGhost();
                    }
                }
                else
                {
                    ExternalDragIdleTicks = 0;
                }
            }

            for (int sbIdx = 0; sbIdx < CategoryButtons.Count; sbIdx++)
            {
                EmbossedButton sbBtn = CategoryButtons[sbIdx];
                if (sbBtn != null && !sbBtn.IsDisposed && sbBtn.AllowDrop)
                {
                    if (sbBtn.StepDropAnim(true))
                    {
                        anyActive = true;
                        if (forceUpdate && sbBtn.IsHandleCreated) sbBtn.Update();
                    }
                }
            }
            for (int qfStepIdx = 0; qfStepIdx < QuickFilterCategoryButtons.Count; qfStepIdx++)
            {
                EmbossedButton qfStepBtn = QuickFilterCategoryButtons[qfStepIdx];
                if (qfStepBtn != null && !qfStepBtn.IsDisposed && qfStepBtn.AllowDrop)
                {
                    if (qfStepBtn.StepDropAnim(true))
                    {
                        anyActive = true;
                        if (forceUpdate && qfStepBtn.IsHandleCreated) qfStepBtn.Update();
                    }
                }
            }

            if (!anyActive && !IsDragBroadcastActive && DragAnimTimer != null && DragAnimTimer.Enabled)
            {
                DragAnimTimer.Stop();
            }
        }

        private void RefreshCategories()
        {
            SidebarScrollPanel.SuspendLayout();
            CategoryButtons.Clear();
            while (SidebarScrollPanel.Controls.Count > 0)
            {
                Control oldSbCtrl = SidebarScrollPanel.Controls[0];
                SidebarScrollPanel.Controls.RemoveAt(0);
                oldSbCtrl.Dispose();
            }

            int y = 2;
            int w = Math.Max(180, SidebarScrollPanel.ClientSize.Width - 6);

            var allBtn = new EmbossedButton
            {
                Left = 2,
                Top = y,
                Width = w,
                Height = 40,
                Radius = 9,
                Palette = Palette,
                AlignLeftText = true,
                BadgeText = Programs.Count.ToString(),
                IconEmoji = "\\ud83d\\uddc2\\ufe0f",
                IconSize = 16,
                Text = IsKorean ? "전체 프로그램" : "All Programs",
                Variant = ActiveCategoryId == "all" ? 1 : 5,
                Font = BoldUiFont
            };
            allBtn.Click += (s, e) =>
            {
                ActiveCategoryId = "all";
                RefreshCategories();
                RefreshGrid();
            };
            SidebarScrollPanel.Controls.Add(allBtn);
            CategoryButtons.Add(allBtn);
            y += 46;

            EmbossedButton pendingDropSbBtn = null;

            foreach (var cat in Categories.OrderBy(x => x.Order))
            {
                CategoryDef catItemRef = cat;
                string catId = cat.Id;
                int cnt = Programs.Count(p => p.CategoryId == catId);
                string catEmBtn = string.IsNullOrEmpty(cat.Emoji) ? "\\ud83d\\udcc1" : cat.Emoji;
                string catNameBtn = GetCatTitle(cat);
                int catMainW = Math.Max(136, w - 42);
                var btn = new EmbossedButton
                {
                    Left = 0,
                    Top = y - 1,
                    Width = catMainW + 4,
                    Height = 40,
                    Radius = 9,
                    Palette = Palette,
                    AlignLeftText = true,
                    ShowDragGrip = true,
                    UseExternalAnimClock = true,
                    BadgeText = cnt.ToString(),
                    IconEmoji = catEmBtn,
                    IconSize = 16,
                    Text = catNameBtn,
                    Variant = ActiveCategoryId == catId ? 1 : 5,
                    Font = ActiveCategoryId == catId ? BoldUiFont : Font,
                    Tag = catId
                };
                btn.Click += (s, e) =>
                {
                    ActiveCategoryId = catId;
                    RefreshCategories();
                    RefreshGrid();
                };
                btn.MouseDown += (s, e) =>
                {
                    if (e.Button == MouseButtons.Left)
                    {
                        DragSourceCatId = catId;
                        CatDragStartMousePos = Control.MousePosition;
                    }
                };
                btn.MouseUp += (s, e) =>
                {
                    DragSourceCatId = null;
                };
                btn.GiveFeedback += (s, e) => PumpDragVisualsNow();
                btn.MouseMove += (s, e) =>
                {
                    if (DragSourceCatId == catId && (Control.MouseButtons & MouseButtons.Left) == MouseButtons.Left)
                    {
                        Point sbCurPt = Control.MousePosition;
                        if (Math.Abs(sbCurPt.X - CatDragStartMousePos.X) >= 6 || Math.Abs(sbCurPt.Y - CatDragStartMousePos.Y) >= 6)
                        {
                            DragSourceCatId = null;
                            IsInInternalDoDragDrop = true;
                            ShowDragGhostForCategory(catItemRef, cnt);
                            try
                            {
                                btn.DoDragDrop("CAT_REORDER|" + catId, DragDropEffects.Move);
                            }
                            finally
                            {
                                IsInInternalDoDragDrop = false;
                                HideDragGhost();
                                ClearSidebarReorderEdges();
                            }
                        }
                    }
                };
                btn.AllowDrop = true;
                if (PendingSidebarDropFlash && !string.IsNullOrEmpty(RecentlyDroppedCategoryId) && RecentlyDroppedCategoryId == catId && DateTime.UtcNow < RecentlyDroppedUntilUtc)
                {
                    pendingDropSbBtn = btn;
                }
                btn.DragEnter += (s, e) =>
                {
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        e.Effect = DragDropEffects.Copy;
                        if (!IsDragBroadcastActive) BroadcastPcDragFeedback(true);
                        btn.SetDropVisual(true, true);
                        EnsureDragAnimTimerRunning();
                    }
                    else if (e.Data.GetDataPresent(typeof(string)))
                    {
                        string entStr = e.Data.GetData(typeof(string)) as string;
                        if (!string.IsNullOrEmpty(entStr) && entStr.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                        {
                            string entSrcCatId = entStr.Substring("CAT_REORDER|".Length);
                            if (entSrcCatId == catId)
                            {
                                e.Effect = DragDropEffects.None;
                                ClearSidebarReorderEdges();
                                return;
                            }
                            Point sbEntPt = btn.PointToClient(new Point(e.X, e.Y));
                            int sbEntEdge = sbEntPt.Y >= (btn.Height / 2) ? 2 : 1;
                            for (int sbLoopI = 0; sbLoopI < CategoryButtons.Count; sbLoopI++)
                            {
                                EmbossedButton sbLoopB = CategoryButtons[sbLoopI];
                                if (sbLoopB != null && !sbLoopB.IsDisposed && sbLoopB.ShowDragGrip)
                                {
                                    int nextEdge = (sbLoopB == btn) ? sbEntEdge : 0;
                                    if (sbLoopB.ReorderDropEdge != nextEdge)
                                    {
                                        sbLoopB.ReorderDropEdge = nextEdge;
                                        sbLoopB.Invalidate();
                                    }
                                }
                            }
                            e.Effect = DragDropEffects.Move;
                            PumpDragVisualsNow();
                            return;
                        }
                        e.Effect = (!string.IsNullOrEmpty(entStr) && entStr.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                            ? DragDropEffects.Copy
                            : DragDropEffects.Move;
                        if (!IsDragBroadcastActive) BroadcastPcDragFeedback(true);
                        btn.SetDropVisual(true, true);
                        EnsureDragAnimTimerRunning();
                    }
                    else
                    {
                        e.Effect = DragDropEffects.None;
                    }
                };
                btn.DragOver += (s, e) =>
                {
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        e.Effect = DragDropEffects.Copy;
                    }
                    else if (e.Data.GetDataPresent(typeof(string)))
                    {
                        string ovStr = e.Data.GetData(typeof(string)) as string;
                        if (!string.IsNullOrEmpty(ovStr) && ovStr.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                        {
                            string ovSrcCatId = ovStr.Substring("CAT_REORDER|".Length);
                            if (ovSrcCatId == catId)
                            {
                                e.Effect = DragDropEffects.None;
                                ClearSidebarReorderEdges();
                                PumpDragVisualsNow();
                                return;
                            }
                            Point sbOvPt = btn.PointToClient(new Point(e.X, e.Y));
                            int sbOvEdge = sbOvPt.Y >= (btn.Height / 2) ? 2 : 1;
                            for (int sbOvI = 0; sbOvI < CategoryButtons.Count; sbOvI++)
                            {
                                EmbossedButton sbOvB = CategoryButtons[sbOvI];
                                if (sbOvB != null && !sbOvB.IsDisposed && sbOvB.ShowDragGrip)
                                {
                                    int nextOvEdge = (sbOvB == btn) ? sbOvEdge : 0;
                                    if (sbOvB.ReorderDropEdge != nextOvEdge)
                                    {
                                        sbOvB.ReorderDropEdge = nextOvEdge;
                                        sbOvB.Invalidate();
                                    }
                                }
                            }
                            e.Effect = DragDropEffects.Move;
                            PumpDragVisualsNow();
                            return;
                        }
                        e.Effect = (!string.IsNullOrEmpty(ovStr) && ovStr.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                            ? DragDropEffects.Copy
                            : DragDropEffects.Move;
                    }
                    else
                    {
                        e.Effect = DragDropEffects.None;
                    }
                    PumpDragVisualsNow();
                };
                btn.DragLeave += (s, e) =>
                {
                    if (btn.ReorderDropEdge != 0)
                    {
                        btn.ReorderDropEdge = 0;
                        btn.Invalidate();
                    }
                    btn.SetDropVisual(IsDragBroadcastActive || btn.IsDropReady, false);
                };
                btn.DragDrop += (s, e) =>
                {
                    BroadcastPcDragFeedback(false);
                    ClearSidebarReorderEdges();
                    RecentlyDroppedCategoryId = catId;
                    RecentlyDroppedUntilUtc = DateTime.UtcNow.AddSeconds(4);
                    RecentlyDroppedScreenPt = new Point(e.X, e.Y);
                    RecentlyDroppedFromQuick = false;
                    PendingSidebarDropFlash = true;
                    PendingQuickDropFlash = true;
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        var dropPaths = e.Data.GetData(DataFormats.FileDrop) as string[];
                        bool anyFileImported = false;
                        if (dropPaths != null)
                        {
                            for (int dpi = 0; dpi < dropPaths.Length; dpi++)
                            {
                                if (ImportPcPathIntoCategory(dropPaths[dpi], catItemRef))
                                {
                                    anyFileImported = true;
                                }
                            }
                        }
                        if (!anyFileImported)
                        {
                            PendingSidebarDropFlash = false;
                            PendingQuickDropFlash = false;
                        }
                        return;
                    }
                    if (!e.Data.GetDataPresent(typeof(string)))
                    {
                        PendingSidebarDropFlash = false;
                        PendingQuickDropFlash = false;
                        return;
                    }
                    string catDropSrcId = e.Data.GetData(typeof(string)) as string;
                    if (!string.IsNullOrEmpty(catDropSrcId) && catDropSrcId.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                    {
                        string srcReorderCatId = catDropSrcId.Substring("CAT_REORDER|".Length);
                        Point sbDropPt = btn.PointToClient(new Point(e.X, e.Y));
                        bool catDropAfter = sbDropPt.Y >= (btn.Height / 2);
                        PendingQuickDropFlash = false;
                        if (ReorderCategoryRelative(srcReorderCatId, catId, catDropAfter))
                        {
                            RecentlyDroppedCategoryId = srcReorderCatId;
                            SaveCatalog();
                            RefreshCategories();
                            RefreshGrid();
                            if (StatusLabel != null)
                            {
                                StatusLabel.Text = IsKorean
                                    ? "서브폴더 순서가 변경되었습니다."
                                    : "Subfolder order updated.";
                            }
                        }
                        else
                        {
                            PendingSidebarDropFlash = false;
                        }
                        return;
                    }
                    if (!string.IsNullOrEmpty(catDropSrcId) && catDropSrcId.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                    {
                        string[] pcParts = catDropSrcId.Split(new char[] { '|' }, 3);
                        if (pcParts.Length != 3 || !ImportPcPathIntoCategory(pcParts[2], catItemRef))
                        {
                            PendingSidebarDropFlash = false;
                            PendingQuickDropFlash = false;
                        }
                        return;
                    }
                    if (MoveProgramToCategory(catDropSrcId, catId))
                    {
                        SaveCatalog();
                        RefreshCategories();
                        RefreshGrid();
                        if (StatusLabel != null)
                        {
                            StatusLabel.Text = IsKorean
                                ? string.Format("'{0}' 카테고리로 이동되었습니다.", catNameBtn)
                                : string.Format("Moved to '{0}'.", catNameBtn);
                        }
                    }
                    else
                    {
                        PendingSidebarDropFlash = false;
                        PendingQuickDropFlash = false;
                    }
                };
                var sbCatEditBtn = new EmbossedButton
                {
                    Left = catMainW + 8,
                    Top = y,
                    Width = 36,
                    Height = 38,
                    Radius = 9,
                    Palette = Palette,
                    Variant = 0,
                    IconEmoji = "\\u270f\\ufe0f",
                    IconSize = 15,
                    Text = ""
                };
                sbCatEditBtn.Click += (s, e) => ShowCategoryEditDialog(catItemRef);
                SidebarScrollPanel.Controls.Add(btn);
                SidebarScrollPanel.Controls.Add(sbCatEditBtn);
                CategoryButtons.Add(btn);
                CategoryButtons.Add(sbCatEditBtn);
                y += 44;
            }
            SidebarScrollPanel.ResumeLayout();

            if (pendingDropSbBtn != null)
            {
                PendingSidebarDropFlash = false;
                Point sbDropOrigin = (!RecentlyDroppedFromQuick && SidebarScrollPanel.IsHandleCreated && !RecentlyDroppedScreenPt.IsEmpty)
                    ? pendingDropSbBtn.PointToClient(RecentlyDroppedScreenPt)
                    : Point.Empty;
                pendingDropSbBtn.FlashDropSuccessAt(sbDropOrigin);
                EnsureDragAnimTimerRunning();
            }

            SidebarCountLabel.Text = Categories.Count.ToString();
            RefreshQuickFilterPills();
        }

        private void BroadcastPcDragFeedback(bool ready)
        {
            IsDragBroadcastActive = ready;
            ExternalDragIdleTicks = 0;
            for (int cbIdx = 0; cbIdx < CategoryButtons.Count; cbIdx++)
            {
                EmbossedButton cbBtn = CategoryButtons[cbIdx];
                if (cbBtn != null && !cbBtn.IsDisposed && cbBtn.AllowDrop)
                {
                    cbBtn.SetDropVisual(ready, false);
                }
            }
            for (int qfIdx = 0; qfIdx < QuickFilterCategoryButtons.Count; qfIdx++)
            {
                EmbossedButton qfTargetBtn = QuickFilterCategoryButtons[qfIdx];
                if (qfTargetBtn != null && !qfTargetBtn.IsDisposed && qfTargetBtn.AllowDrop)
                {
                    qfTargetBtn.SetDropVisual(ready, false);
                }
            }
            if (ready)
            {
                EnsureDragAnimTimerRunning();
            }
        }

        private void RefreshQuickFilterPills()
        {
            if (QuickFilterFlowPanel == null || Palette == null) return;
            QuickFilterFlowPanel.SuspendLayout();
            QuickFilterCategoryButtons.Clear();
            while (QuickFilterFlowPanel.Controls.Count > 0)
            {
                Control qfOldCtrl = QuickFilterFlowPanel.Controls[0];
                QuickFilterFlowPanel.Controls.RemoveAt(0);
                qfOldCtrl.Dispose();
            }

            string qfAllText = (IsKorean ? "전체 프로그램" : "All") + " (" + Programs.Count + ")";
            int qfAllW = Math.Max(92, TextRenderer.MeasureText(qfAllText, BoldUiFont).Width + 36);
            var qfAllBtn = new EmbossedButton
            {
                Width = qfAllW,
                Height = 32,
                Margin = new Padding(0, 2, 6, 0),
                Radius = 13,
                Palette = Palette,
                IconEmoji = "\\ud83d\\uddc2\\ufe0f",
                IconSize = 13,
                Text = qfAllText,
                Variant = ActiveCategoryId == "all" ? 1 : 0,
                Font = ActiveCategoryId == "all" ? BoldUiFont : SubUiFont
            };
            qfAllBtn.Click += (s, e) =>
            {
                ActiveCategoryId = "all";
                RefreshCategories();
                RefreshGrid();
            };
            QuickFilterFlowPanel.Controls.Add(qfAllBtn);

            EmbossedButton pendingDropQfBtn = null;

            foreach (var qfCat in Categories.OrderBy(x => x.Order))
            {
                string qfCatId = qfCat.Id;
                int qfCnt = Programs.Count(p => p.CategoryId == qfCatId);
                string qfEm = string.IsNullOrEmpty(qfCat.Emoji) ? "\\ud83d\\udcc1" : qfCat.Emoji;
                string qfName = GetCatTitle(qfCat);
                string qfPillText = string.Format("{0} ({1})", qfName, qfCnt);
                int qfPillW = Math.Max(82, TextRenderer.MeasureText(qfPillText, BoldUiFont).Width + 40);
                bool qfSelected = (ActiveCategoryId == qfCatId);
                CategoryDef qfCatRef = qfCat;

                var qfBtn = new EmbossedButton
                {
                    Width = qfPillW,
                    Height = 32,
                    Margin = new Padding(0, 2, 6, 0),
                    Radius = 13,
                    Palette = Palette,
                    UseExternalAnimClock = true,
                    IconEmoji = qfEm,
                    IconSize = 13,
                    Text = qfPillText,
                    Variant = qfSelected ? 1 : 0,
                    Font = qfSelected ? BoldUiFont : SubUiFont
                };
                qfBtn.Click += (s, e) =>
                {
                    ActiveCategoryId = qfCatId;
                    RefreshCategories();
                    RefreshGrid();
                };
                qfBtn.AllowDrop = true;
                if (PendingQuickDropFlash && !string.IsNullOrEmpty(RecentlyDroppedCategoryId) && RecentlyDroppedCategoryId == qfCatId && DateTime.UtcNow < RecentlyDroppedUntilUtc)
                {
                    pendingDropQfBtn = qfBtn;
                }
                qfBtn.DragEnter += (s, e) =>
                {
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        e.Effect = DragDropEffects.Copy;
                        if (!IsDragBroadcastActive) BroadcastPcDragFeedback(true);
                        qfBtn.SetDropVisual(true, true);
                        EnsureDragAnimTimerRunning();
                    }
                    else if (e.Data.GetDataPresent(typeof(string)))
                    {
                        string qfEntStr = e.Data.GetData(typeof(string)) as string;
                        if (!string.IsNullOrEmpty(qfEntStr) && qfEntStr.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                        {
                            e.Effect = DragDropEffects.None;
                            return;
                        }
                        e.Effect = (!string.IsNullOrEmpty(qfEntStr) && qfEntStr.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                            ? DragDropEffects.Copy
                            : DragDropEffects.Move;
                        if (!IsDragBroadcastActive) BroadcastPcDragFeedback(true);
                        qfBtn.SetDropVisual(true, true);
                        EnsureDragAnimTimerRunning();
                    }
                    else
                    {
                        e.Effect = DragDropEffects.None;
                    }
                };
                qfBtn.DragOver += (s, e) =>
                {
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        e.Effect = DragDropEffects.Copy;
                    }
                    else if (e.Data.GetDataPresent(typeof(string)))
                    {
                        string qfOvStr = e.Data.GetData(typeof(string)) as string;
                        if (!string.IsNullOrEmpty(qfOvStr) && qfOvStr.StartsWith("CAT_REORDER|", StringComparison.Ordinal))
                        {
                            e.Effect = DragDropEffects.None;
                            PumpDragVisualsNow();
                            return;
                        }
                        e.Effect = (!string.IsNullOrEmpty(qfOvStr) && qfOvStr.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                            ? DragDropEffects.Copy
                            : DragDropEffects.Move;
                    }
                    else
                    {
                        e.Effect = DragDropEffects.None;
                    }
                    PumpDragVisualsNow();
                };
                qfBtn.DragLeave += (s, e) =>
                {
                    qfBtn.SetDropVisual(IsDragBroadcastActive || qfBtn.IsDropReady, false);
                };
                qfBtn.DragDrop += (s, e) =>
                {
                    BroadcastPcDragFeedback(false);
                    RecentlyDroppedCategoryId = qfCatId;
                    RecentlyDroppedUntilUtc = DateTime.UtcNow.AddSeconds(4);
                    RecentlyDroppedScreenPt = new Point(e.X, e.Y);
                    RecentlyDroppedFromQuick = true;
                    PendingSidebarDropFlash = true;
                    PendingQuickDropFlash = true;
                    if (e.Data.GetDataPresent(DataFormats.FileDrop))
                    {
                        var qfDropPaths = e.Data.GetData(DataFormats.FileDrop) as string[];
                        bool qfAnyImported = false;
                        if (qfDropPaths != null)
                        {
                            for (int qpi = 0; qpi < qfDropPaths.Length; qpi++)
                            {
                                if (ImportPcPathIntoCategory(qfDropPaths[qpi], qfCatRef))
                                {
                                    qfAnyImported = true;
                                }
                            }
                        }
                        if (!qfAnyImported)
                        {
                            PendingSidebarDropFlash = false;
                            PendingQuickDropFlash = false;
                        }
                        return;
                    }
                    if (!e.Data.GetDataPresent(typeof(string)))
                    {
                        PendingSidebarDropFlash = false;
                        PendingQuickDropFlash = false;
                        return;
                    }
                    string qfDropSrcId = e.Data.GetData(typeof(string)) as string;
                    if (!string.IsNullOrEmpty(qfDropSrcId) && qfDropSrcId.StartsWith("PC_IMPORT|", StringComparison.Ordinal))
                    {
                        string[] qfPcParts = qfDropSrcId.Split(new char[] { '|' }, 3);
                        if (qfPcParts.Length != 3 || !ImportPcPathIntoCategory(qfPcParts[2], qfCatRef))
                        {
                            PendingSidebarDropFlash = false;
                            PendingQuickDropFlash = false;
                        }
                        return;
                    }
                    if (MoveProgramToCategory(qfDropSrcId, qfCatId))
                    {
                        SaveCatalog();
                        RefreshCategories();
                        RefreshGrid();
                        if (StatusLabel != null)
                        {
                            StatusLabel.Text = IsKorean
                                ? string.Format("'{0}' 카테고리로 이동되었습니다.", qfName)
                                : string.Format("Moved to '{0}'.", qfName);
                        }
                    }
                    else
                    {
                        PendingSidebarDropFlash = false;
                        PendingQuickDropFlash = false;
                    }
                };
                QuickFilterFlowPanel.Controls.Add(qfBtn);
                QuickFilterCategoryButtons.Add(qfBtn);
            }
            QuickFilterFlowPanel.ResumeLayout();

            if (pendingDropQfBtn != null)
            {
                PendingQuickDropFlash = false;
                Point qfDropOrigin = (RecentlyDroppedFromQuick && QuickFilterFlowPanel.IsHandleCreated && !RecentlyDroppedScreenPt.IsEmpty)
                    ? pendingDropQfBtn.PointToClient(RecentlyDroppedScreenPt)
                    : Point.Empty;
                pendingDropQfBtn.FlashDropSuccessAt(qfDropOrigin);
                EnsureDragAnimTimerRunning();
            }
        }

        private void GetCol4ButtonRects(Rectangle cellBounds, out Rectangle runRect, out Rectangle editRect, out Rectangle delRect)
        {
            int c4BtnH = 32;
            int c4EditW = 32;
            int c4DelW = 32;
            int c4Gap = 6;
            int c4AvailW = Math.Max(140, cellBounds.Width - 16);
            int c4RunW = Math.Min(98, Math.Max(70, c4AvailW - c4EditW - c4DelW - c4Gap * 2));
            int c4TotalW = c4RunW + c4Gap + c4EditW + c4Gap + c4DelW;
            int c4StartX = cellBounds.Left + Math.Max(4, (cellBounds.Width - c4TotalW) / 2);
            int c4TopY = cellBounds.Top + (cellBounds.Height - c4BtnH) / 2;
            runRect = new Rectangle(c4StartX, c4TopY, c4RunW, c4BtnH);
            editRect = new Rectangle(runRect.Right + c4Gap, c4TopY, c4EditW, c4BtnH);
            delRect = new Rectangle(editRect.Right + c4Gap, c4TopY, c4DelW, c4BtnH);
        }

        private void RefreshGrid()
        {
            RefreshResolvedPathsCache();
            HoveredRowIndex = -1;
            HoveredColIndex = -1;
            HoveredActionSub = -1;
            ProgramGrid.Columns.Clear();
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "선택" : "Use", ReadOnly = true, FillWeight = 7 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "프로그램" : "Program", ReadOnly = true, FillWeight = 32 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "서브폴더" : "Subfolder", ReadOnly = true, FillWeight = 16 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "설치 실행 파일" : "Executable", ReadOnly = true, FillWeight = 23 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "실행 · 관리" : "Actions", ReadOnly = true, FillWeight = 22 });

            var visible = GetVisiblePrograms();
            foreach (var p in visible)
            {
                var cat = Categories.FirstOrDefault(c => c.Id == p.CategoryId);
                string folderLabel = cat != null ? GetCategoryLabel(cat) : "-";
                int idx = ProgramGrid.Rows.Add("", IsKorean ? p.NameKo : p.NameEn, folderLabel, p.ExeName, "");
                ProgramGrid.Rows[idx].Tag = p.Id;
                ProgramGrid.Rows[idx].DefaultCellStyle.BackColor = p.Checked ? Palette.CheckedRow : Palette.Surface;
                ProgramGrid.Rows[idx].DefaultCellStyle.ForeColor = Palette.FgPrimary;
            }
            if (ProgramGrid.Rows.Count > 0)
            {
                ProgramGrid.ClearSelection();
            }
            UpdateSelectionCounts();
        }

        private void RebuildHelpView()
        {
            HelpScrollHost.Controls.Clear();
            int cardW = Math.Max(680, HelpViewPanel.ClientSize.Width - 28);
            HelpScrollHost.Width = cardW + 8;

            int y = 0;

            // Header Banner Card
            var banner = new EmbossedPanel { Left = 0, Top = y, Width = cardW, Height = 100, Palette = Palette, ZoneColor = Palette.Surface, AccentStart = Palette.AccentViolet, AccentEnd = Palette.AccentEmerald, Radius = 12 };
            var hTitle = new Label
            {
                Left = 22,
                Top = 20,
                Width = cardW - 240,
                Height = 28,
                BackColor = Palette.Surface,
                ForeColor = Palette.FgPrimary,
                Font = new Font("Malgun Gothic", 14f, FontStyle.Bold),
                Text = IsKorean ? "윈도우 설치 후 원클릭 통합 런처 사용 가이드" : "How to Use Windows Post-Install All-in-One Launcher"
            };
            var hSub = new Label
            {
                Left = 22,
                Top = 52,
                Width = cardW - 240,
                Height = 36,
                BackColor = Palette.Surface,
                ForeColor = Palette.FgSecondary,
                Text = IsKorean
                    ? "PE·멀티부팅·보조 드라이브 환경에서 설치 폴더를 연결하고 원하는 프로그램만 선택해 일괄 또는 단독 설치하는 단계별 사용법입니다."
                    : "Step-by-step guide to connecting your installer drive, organizing subfolders, and running batch or single installations in Windows & PE."
            };
            var backBtn = new EmbossedButton
            {
                Left = cardW - 196,
                Top = 30,
                Width = 174,
                Height = 38,
                Palette = Palette,
                Variant = 1,
                Font = BoldUiFont,
                Text = IsKorean ? "\\u25b6 런처로 돌아가기" : "\\u25b6 Back to Launcher"
            };
            backBtn.Click += (s, e) => SwitchView(false);
            banner.Controls.AddRange(new Control[] { hTitle, hSub, backBtn });
            HelpScrollHost.Controls.Add(banner);
            y += banner.Height + 14;

            // System Preparation Card (Restore Point + Open System Properties Dialog)
            var sysPrepCard = new EmbossedPanel { Left = 0, Top = y, Width = cardW, Height = 148, Palette = Palette, ZoneColor = Palette.TintEmerald, AccentStart = Palette.AccentEmerald, AccentEnd = Palette.AccentBlue, Radius = 12 };
            var sysPrepIconTile = new EmbossedPanel { Left = 18, Top = 20, Width = 46, Height = 46, Palette = Palette, ZoneColor = Palette.Surface, Radius = 10, IconEmoji = "\\u2699\\ufe0f", IconSize = 26 };
            var sysPrepTitle = new Label
            {
                Left = 78,
                Top = 18,
                Width = cardW - 102,
                Height = 24,
                BackColor = Palette.TintEmerald,
                ForeColor = Palette.FgPrimary,
                Font = new Font("Malgun Gothic", 10.5f, FontStyle.Bold),
                Text = IsKorean ? "시스템 준비 · 대규모 일괄 설치 전 Windows 복원 지점 생성 권장" : "System Preparation · Create a Windows Restore Point Before Batch Installs"
            };
            var sysPrepDesc = new Label
            {
                Left = 78,
                Top = 46,
                Width = cardW - 102,
                Height = 36,
                BackColor = Palette.TintEmerald,
                ForeColor = Palette.FgSecondary,
                Text = IsKorean
                    ? "드라이버와 대용량 프로그램을 일괄 설치하기 전에는 예기치 않은 시스템 변경에 대비해 Windows 시스템 속성 → [시스템 보호]에서 복원 지점을 먼저 생성해 두세요."
                    : "Before running a large batch install of drivers and suites, open Windows System Properties -> System Protection and create a restore point so you can roll back cleanly if needed."
            };
            var openSysPropBtn = new EmbossedButton
            {
                Left = 78,
                Top = 92,
                Width = 248,
                Height = 36,
                Palette = Palette,
                Variant = 4,
                Font = BoldUiFont,
                Text = IsKorean ? "Windows 시스템 속성 열기 (sysdm.cpl)" : "Open Windows System Properties"
            };
            openSysPropBtn.Click += (s, e) => OpenSystemPropertiesDialog();
            var sysPrepHintWell = new EmbossedPanel { Left = 338, Top = 96, Width = Math.Max(180, cardW - 362), Height = 28, Palette = Palette, ZoneColor = Palette.Well, IsWell = true, Radius = 6 };
            var sysPrepHintLbl = new Label
            {
                Left = 10,
                Top = 5,
                Width = Math.Max(160, sysPrepHintWell.Width - 20),
                Height = 18,
                BackColor = Palette.Well,
                ForeColor = Palette.AccentEmerald,
                Font = new Font("Consolas", 8.5f),
                Text = "Win + R  ->  SystemPropertiesProtection.exe / sysdm.cpl"
            };
            sysPrepHintWell.Controls.Add(sysPrepHintLbl);
            sysPrepCard.Controls.AddRange(new Control[] { sysPrepIconTile, sysPrepTitle, sysPrepDesc, openSysPropBtn, sysPrepHintWell });
            HelpScrollHost.Controls.Add(sysPrepCard);
            y += sysPrepCard.Height + 14;

            // 5 Step Cards with Zone Tints & Top Accent Bars
            string[][] stepsKo = new string[][]
            {
                new string[] { "\\ud83d\\udcbe", "STEP 01 · 설치 드라이브 및 루트 폴더 경로 지정", "상단 루트 경로 입력창이나 빠른 버튼(D:\\\\, X:\\\\ (PE), .\\\\)으로 설치 파일이 있는 폴더를 지정합니다. USB·멀티부팅에서는 .\\\\Installers 상대 경로를 권장합니다.", "예시 경로: D:\\\\Installers\\\\1. 브라우저\\\\ChromeSetup.exe" },
                new string[] { "\\ud83d\\udcc2", "STEP 02 · 폴더 스캔과 프로그램 스캔 활용하기", "[폴더 스캔]은 루트 경로 안의 서브폴더 구조(1. 브라우저 등)와 새 설치 파일/폴더를 찾아 목록에 자동 등록합니다. [프로그램 스캔]은 루트 폴더 및 하위 폴더의 실제 실행 파일을 대조해 존재 여부를 확인하고 파일명을 초록색으로 표시합니다.", "팁: 폴더로 묶여 있는 설치/포터블 프로그램이나 루트 폴더에 바로 둔 파일도 자동으로 찾아 실행합니다." },
                new string[] { "\\u2611\\ufe0f", "STEP 03 · 체크박스 일괄 설치 또는 단독 실행", "좌측 이모지 서브폴더와 상단 검색창으로 프로그램을 빠르게 찾은 뒤 체크박스를 선택하고 [선택 항목 설치]를 누르거나, 파일명 / [단독 실행]을 클릭해 즉시 실행합니다.", "무인(자동) 설치 인자 적용 체크 시 /S, /silent 등 자동 옵션이 함께 전달됩니다." },
                new string[] { "\\u26a1", "STEP 04 · 무인(자동) 설치 옵션 및 PE 환경 활용", "7-Zip(/S), Firefox(-ms), Chrome(/silent /install) 등 각 설치 파일에 맞는 스위치를 활용하면 여러 프로그램을 다음(Next) 클릭 없이 연속 설치할 수 있습니다.", "PE 환경에서는 X:\\\\ (PE) 또는 실행 파일 기준 상대 경로(.\\\\)를 사용하세요." },
                new string[] { "\\ud83d\\udce6", "STEP 05 · 설정 자동 저장 및 휴대용 USB 배포", "테마(화이트/다크), 언어(한글/English), 추가한 폴더·프로그램 정보는 같은 폴더의 launcher-config.json에 자동 저장되어 USB를 다른 PC에 꽂아도 그대로 유지됩니다.", "파일 구성: WinAppSetupLauncher.exe + launcher-config.json + Installers\\\\" }
            };

            string[][] stepsEn = new string[][]
            {
                new string[] { "\\ud83d\\udcbe", "STEP 01 · Set Drive & Root Installer Folder", "Enter your installer root path or click D:\\\\, X:\\\\ (PE), or .\\\\ presets in the toolbar. For portable USB multiboot drives, relative .\\\\Installers is recommended.", "Example: D:\\\\Installers\\\\1. 브라우저\\\\ChromeSetup.exe" },
                new string[] { "\\ud83d\\udcc2", "STEP 02 · Folder Scan vs Program Scan", "[Scan Disk] discovers category subfolders and new installer files/folders under the root path and adds them to the catalog. [Scan Programs] matches existing list entries against executables in the root folder and subfolders, highlighting found files in green.", "Note: Executables placed directly in the root folder or inside nested subfolders are automatically resolved." },
                new string[] { "\\u2611\\ufe0f", "STEP 03 · Batch Checkbox Install or Single-Click Run", "Filter via the emoji sidebar or search bar, check the apps you want, and click [Install Selected] — or click any executable / [Run] button to launch immediately.", "Use [Select All Visible] to toggle an entire filtered category with one click." },
                new string[] { "\\u26a1", "STEP 04 · Silent Install Flags & Windows PE Tips", "Enable silent flags to automatically pass switches like /S, -ms, or /silent /install so multiple installers complete back-to-back without prompts.", "In Windows PE, switch to X:\\\\ (PE) or relative (.\\\\) depending on where your USB mounts." },
                new string[] { "\\ud83d\\udce6", "STEP 05 · Auto-Saved Portable Configuration", "Theme (Light/Dark), language (KO/EN), and custom entries automatically persist to launcher-config.json beside WinAppSetupLauncher.exe.", "Portable bundle: WinAppSetupLauncher.exe + launcher-config.json + Installers\\\\" }
            };

            string[][] steps = IsKorean ? stepsKo : stepsEn;
            Color[] tints = new Color[] { Palette.TintSky, Palette.TintIndigo, Palette.TintEmerald, Palette.TintAmber, Palette.TintSky };
            Color[] accentsA = new Color[] { Palette.AccentBlue, Palette.AccentViolet, Palette.AccentEmerald, Palette.AccentAmber, Palette.AccentBlue };
            Color[] accentsB = new Color[] { Palette.AccentEmerald, Palette.AccentBlue, Palette.AccentBlue, Palette.AccentViolet, Palette.AccentViolet };

            for (int i = 0; i < steps.Length; i++)
            {
                var st = steps[i];
                Color zone = tints[i % tints.Length];
                Color acA = accentsA[i % accentsA.Length];
                Color acB = accentsB[i % accentsB.Length];
                var card = new EmbossedPanel { Left = 0, Top = y, Width = cardW, Height = 132, Palette = Palette, ZoneColor = zone, AccentStart = acA, AccentEnd = acB, Radius = 12 };

                var iconTile = new EmbossedPanel { Left = 18, Top = 20, Width = 46, Height = 46, Palette = Palette, ZoneColor = Palette.Surface, Radius = 10, IconEmoji = st[0], IconSize = 26 };

                var sTitle = new Label
                {
                    Left = 78,
                    Top = 20,
                    Width = cardW - 102,
                    Height = 24,
                    BackColor = zone,
                    ForeColor = Palette.FgPrimary,
                    Font = new Font("Malgun Gothic", 10.5f, FontStyle.Bold),
                    Text = st[1]
                };
                var sDesc = new Label
                {
                    Left = 78,
                    Top = 48,
                    Width = cardW - 102,
                    Height = 36,
                    BackColor = zone,
                    ForeColor = Palette.FgSecondary,
                    Text = st[2]
                };
                var hintWell = new EmbossedPanel { Left = 78, Top = 88, Width = cardW - 102, Height = 28, Palette = Palette, ZoneColor = Palette.Well, IsWell = true, Radius = 6 };
                var hintLbl = new Label
                {
                    Left = 10,
                    Top = 5,
                    Width = cardW - 124,
                    Height = 18,
                    BackColor = Palette.Well,
                    ForeColor = Palette.AccentEmerald,
                    Font = new Font("Consolas", 8.5f),
                    Text = st[3]
                };
                hintWell.Controls.Add(hintLbl);

                card.Controls.AddRange(new Control[] { iconTile, sTitle, sDesc, hintWell });
                HelpScrollHost.Controls.Add(card);
                y += card.Height + 12;
            }

            HelpScrollHost.Height = y + 12;
        }

        private void LayoutHelpCards()
        {
            if (IsHelpView)
            {
                RebuildHelpView();
            }
        }

        private static bool HasExecutableExt(string filePath)
        {
            string extVal = (Path.GetExtension(filePath) ?? "").ToLowerInvariant();
            for (int idxExt = 0; idxExt < ValidExeExtensions.Length; idxExt++)
            {
                if (extVal == ValidExeExtensions[idxExt]) return true;
            }
            return false;
        }

        private static string NormalizeRelPath(string rawPath)
        {
            return (rawPath ?? "").Trim().Replace('/', '\\\\').TrimStart('\\\\').TrimEnd('\\\\');
        }

        private static string NormalizeToken(string rawVal)
        {
            if (string.IsNullOrEmpty(rawVal)) return "";
            var sbTok = new StringBuilder();
            foreach (char chTok in rawVal.ToLowerInvariant())
            {
                if (char.IsLetterOrDigit(chTok)) sbTok.Append(chTok);
            }
            return sbTok.ToString();
        }

        private static string StripOrderPrefix(string folderStr)
        {
            string trimmedFolder = (folderStr ?? "").Trim();
            int posIdx = 0;
            while (posIdx < trimmedFolder.Length && char.IsDigit(trimmedFolder[posIdx])) posIdx++;
            if (posIdx > 0 && posIdx < trimmedFolder.Length)
            {
                char sepCh = trimmedFolder[posIdx];
                if (sepCh == '.' || sepCh == '_' || sepCh == '-')
                {
                    return trimmedFolder.Substring(posIdx + 1).Trim();
                }
            }
            return trimmedFolder;
        }

        private static bool IsGenericEntryName(string stemNoExt)
        {
            string lowerStem = (stemNoExt ?? "").Trim().ToLowerInvariant();
            for (int gIdx = 0; gIdx < GenericEntryNames.Length; gIdx++)
            {
                if (lowerStem == GenericEntryNames[gIdx]) return true;
            }
            return false;
        }

        private static bool IsUnwantedHelperExe(string leafNoExt, string allKeywordsText)
        {
            string lowerLeaf = (leafNoExt ?? "").Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(lowerLeaf)) return false;
            string lowerKw = (allKeywordsText ?? "").ToLowerInvariant();

            for (int uIdx = 0; uIdx < AvoidFileTokens.Length; uIdx++)
            {
                string uTok = AvoidFileTokens[uIdx];
                if (lowerLeaf.Contains(uTok) && !lowerKw.Contains(uTok)) return true;
            }

            if (!lowerKw.Contains("unins") && !lowerKw.Contains("uninstall") && !lowerKw.Contains("uninst"))
            {
                bool looksLikeAppOrInstaller =
                    lowerLeaf.Contains("setup") ||
                    lowerLeaf.Contains("install") ||
                    lowerLeaf.Contains("portable") ||
                    lowerLeaf.Contains("tool") ||
                    lowerLeaf.Contains("revo") ||
                    lowerLeaf.Contains("geek") ||
                    lowerLeaf.Contains("iobit") ||
                    lowerLeaf.Contains("bulk");
                if (!looksLikeAppOrInstaller)
                {
                    if (lowerLeaf == "uninstall" || lowerLeaf == "uninst" || lowerLeaf == "uninstaller") return true;
                    if (lowerLeaf.StartsWith("unins") && (lowerLeaf.Length == 5 || char.IsDigit(lowerLeaf[5]))) return true;
                    if (lowerLeaf.StartsWith("uninstall_") || lowerLeaf.StartsWith("uninstall-") ||
                        lowerLeaf.EndsWith("_uninstall") || lowerLeaf.EndsWith("-uninstall") ||
                        lowerLeaf.EndsWith("_uninst") || lowerLeaf.EndsWith("-uninst") ||
                        lowerLeaf.EndsWith("uninstall"))
                    {
                        return true;
                    }
                }
            }
            return false;
        }

        private static bool IsAutoScannedItem(ProgramDef progItem)
        {
            return progItem != null && (progItem.IsAutoScanned || progItem.Emoji == "\\ud83d\\udcbf" || progItem.Emoji == "\\ud83d\\udcc2");
        }

        private static bool ShouldUseFileIcon(ProgramDef progItem, string resolvedFullPath)
        {
            if (progItem == null || string.IsNullOrEmpty(resolvedFullPath) || !File.Exists(resolvedFullPath)) return false;
            if (progItem.PreferEmojiOnly && !progItem.UseFileIcon) return false;
            return true;
        }

        private static string GuessSmartEmoji(string titleVal, string relExeVal)
        {
            string gseAll = ((titleVal ?? "") + " " + (relExeVal ?? "")).ToLowerInvariant();
            if (gseAll.Contains("unins") || gseAll.Contains("uninst") || gseAll.Contains("revo") || gseAll.Contains("geek") || gseAll.Contains("iobit") || gseAll.Contains("cleaner")) return "\\ud83e\\uddf9";
            if (gseAll.Contains("startallback") || gseAll.Contains("explorerpatcher") || gseAll.Contains("openshell") || gseAll.Contains("winaero") || gseAll.Contains("tweak")) return "\\ud83e\\ude9f";
            if (gseAll.Contains("mas_aio") || gseAll.Contains("activation") || gseAll.Contains("kms") || gseAll.Contains("keygen") || gseAll.Contains("patch")) return "\\ud83d\\udd11";
            if (gseAll.EndsWith(".cmd") || gseAll.EndsWith(".bat") || gseAll.EndsWith(".ps1") || gseAll.Contains(".cmd ") || gseAll.Contains(".bat ") || gseAll.Contains("terminal") || gseAll.Contains("powershell") || gseAll.Contains("console")) return "\\u2328\\ufe0f";
            if (gseAll.Contains("7z") || gseAll.Contains("zip") || gseAll.Contains("rar") || gseAll.Contains("bandizip") || gseAll.Contains("peazip")) return "\\ud83d\\udddc\\ufe0f";
            if (gseAll.Contains("kakao") || gseAll.Contains("telegram") || gseAll.Contains("discord") || gseAll.Contains("slack") || gseAll.Contains("zoom")) return "\\ud83d\\udcac";
            if (gseAll.Contains("potplayer") || gseAll.Contains("vlc") || gseAll.Contains("kmplayer") || gseAll.Contains("obs") || gseAll.Contains("video") || gseAll.Contains("media")) return "\\ud83c\\udfac";
            if (gseAll.Contains("fxsound") || gseAll.Contains("sound") || gseAll.Contains("audio") || gseAll.Contains("equalizer") || gseAll.Contains("realtek")) return "\\ud83d\\udd0a";
            if (gseAll.Contains("fscapture") || gseAll.Contains("capture") || gseAll.Contains("greenshot") || gseAll.Contains("sharex") || gseAll.Contains("snip")) return "\\ud83d\\udcf8";
            if (gseAll.Contains("fsviewer") || gseAll.Contains("viewer") || gseAll.Contains("honeyview") || gseAll.Contains("xnview") || gseAll.Contains("irfan")) return "\\ud83d\\uddbc\\ufe0f";
            if (gseAll.Contains("photoshop") || gseAll.Contains("illustrator") || gseAll.Contains("corel") || gseAll.Contains("gimp") || gseAll.Contains("autocad")) return "\\ud83c\\udfa8";
            if (gseAll.Contains("unicorn") || gseAll.Contains("adguard") || gseAll.Contains("vpn") || gseAll.Contains("bitdefender") || gseAll.Contains("kaspersky") || gseAll.Contains("malware") || gseAll.Contains("firewall")) return "\\ud83d\\udee1\\ufe0f";
            if (gseAll.Contains("acrobat") || gseAll.Contains("pdf") || gseAll.Contains("foxit") || gseAll.Contains("sumatra") || gseAll.Contains("ezpdf")) return "\\ud83d\\udcd1";
            if (gseAll.Contains("hancom") || gseAll.Contains("한컴") || gseAll.Contains("한글") || gseAll.Contains("hwp") || gseAll.Contains("notepad")) return "\\ud83d\\udcdd";
            if (gseAll.Contains("office") || gseAll.Contains("excel") || gseAll.Contains("powerpoint") || gseAll.Contains("word")) return "\\ud83d\\udcca";
            if (gseAll.Contains("chrome") || gseAll.Contains("edge") || gseAll.Contains("firefox") || gseAll.Contains("whale") || gseAll.Contains("brave")) return "\\ud83c\\udf10";
            if (gseAll.Contains("driver") || gseAll.Contains("easydrv") || gseAll.Contains("drvinstall") || gseAll.Contains("nvidia") || gseAll.Contains("geforce")) return "\\ud83e\\udde9";
            if (gseAll.Contains("vmware") || gseAll.Contains("virtualbox") || gseAll.Contains("vbox") || gseAll.Contains("hyper") || gseAll.Contains("sandbox")) return "\\ud83d\\udda5\\ufe0f";
            if (gseAll.Contains("vscode") || gseAll.Contains("python") || gseAll.Contains("node") || gseAll.Contains("studio") || gseAll.Contains("git")) return "\\ud83d\\udcbb";
            if (gseAll.Contains("onedrive") || gseAll.Contains("dropbox") || gseAll.Contains("gdrive") || gseAll.Contains("cloud")) return "\\u2601\\ufe0f";
            if (gseAll.Contains("bitlocker") || gseAll.Contains("veracrypt") || gseAll.Contains("bitwarden") || gseAll.Contains("keepass") || gseAll.Contains("1password")) return "\\ud83d\\udd12";
            if (gseAll.Contains("cpuz") || gseAll.Contains("gpuz") || gseAll.Contains("hwinfo") || gseAll.Contains("crystaldisk") || gseAll.Contains("tool")) return "\\ud83d\\udee0\\ufe0f";
            return "\\ud83d\\udce6";
        }

        private static readonly string[] SuffixStripTokens = new string[] { "installer", "portable", "install", "setup", "win64", "win32", "x64", "x86", "64", "32" };

        private static List<string> BuildKeywords(params string[] inputs)
        {
            var kwList = new List<string>();
            var kwSet = new HashSet<string>(StringComparer.Ordinal);
            bool hasHancomCtx = false;
            bool hasPdfViewerCtx = false;
            foreach (string hcChk in inputs)
            {
                if (string.IsNullOrWhiteSpace(hcChk)) continue;
                string hcTok = NormalizeToken(hcChk);
                if (hcTok.Contains("hancom") || hcTok.Contains("한컴"))
                {
                    hasHancomCtx = true;
                }
                if (hcTok.Contains("pdf") && (hcTok.Contains("뷰어") || hcTok.Contains("편집기") || hcTok.Contains("reader") || hcTok.Contains("editor") || hcTok == "pdfsetup"))
                {
                    hasPdfViewerCtx = true;
                }
            }
            foreach (string inpRaw in inputs)
            {
                if (string.IsNullOrWhiteSpace(inpRaw)) continue;
                string cleanInp = HasExecutableExt(inpRaw) ? Path.GetFileNameWithoutExtension(inpRaw) : inpRaw;
                string wholeKw = NormalizeToken(cleanInp);
                string strippedKw = wholeKw;
                bool stripChanged = true;
                while (stripChanged && strippedKw.Length >= 5)
                {
                    stripChanged = false;
                    for (int sIdx = 0; sIdx < SuffixStripTokens.Length; sIdx++)
                    {
                        string sufStr = SuffixStripTokens[sIdx];
                        if (strippedKw.Length - sufStr.Length >= 4 && strippedKw.EndsWith(sufStr, StringComparison.Ordinal))
                        {
                            strippedKw = strippedKw.Substring(0, strippedKw.Length - sufStr.Length);
                            stripChanged = true;
                            break;
                        }
                    }
                }
                if (strippedKw.Length >= 4 && !NoiseHintTokens.Contains(strippedKw) && !(hasHancomCtx && strippedKw == "office") && kwSet.Add(strippedKw))
                {
                    kwList.Add(strippedKw);
                }
                if (wholeKw.Length >= 2 && wholeKw == strippedKw && !NoiseHintTokens.Contains(wholeKw) && !(hasHancomCtx && wholeKw == "office") && kwSet.Add(wholeKw))
                {
                    kwList.Add(wholeKw);
                }
                string[] partsArr = cleanInp.Split(new char[] { ' ', '_', '-', '(', ')', '[', ']', '.', '/', '\\\\', ',' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (string pieceRaw in partsArr)
                {
                    string pieceTok = NormalizeToken(pieceRaw);
                    if (pieceTok.Length >= 2 && !NoiseHintTokens.Contains(pieceTok) && !(hasHancomCtx && pieceTok == "office") && kwSet.Add(pieceTok))
                    {
                        kwList.Add(pieceTok);
                    }
                }
            }
            if (hasPdfViewerCtx)
            {
                string[] pdfAliases = new string[] { "acrobat", "acrobatpro", "foxit", "sumatrapdf", "alpdf", "pdfxchange", "ezpdf" };
                for (int pIdx = 0; pIdx < pdfAliases.Length; pIdx++)
                {
                    if (kwSet.Add(pdfAliases[pIdx])) kwList.Add(pdfAliases[pIdx]);
                }
            }
            return kwList;
        }

        private static string GetRelativeSubPath(string rootDir, string fullFile)
        {
            string cleanRootDir = (rootDir ?? "").TrimEnd('\\\\');
            if (string.IsNullOrEmpty(cleanRootDir)) return Path.GetFileName(fullFile);
            if (fullFile.StartsWith(cleanRootDir, StringComparison.OrdinalIgnoreCase))
            {
                return fullFile.Substring(cleanRootDir.Length).TrimStart('\\\\');
            }
            return Path.GetFileName(fullFile);
        }

        private static void CollectExeFilesRecursive(string dirPath, int depth, int maxDepth, List<string> results)
        {
            try
            {
                foreach (string fItem in Directory.GetFiles(dirPath))
                {
                    if (HasExecutableExt(fItem)) results.Add(fItem);
                }
            }
            catch { }
            if (depth >= maxDepth) return;
            try
            {
                foreach (string subItem in Directory.GetDirectories(dirPath))
                {
                    CollectExeFilesRecursive(subItem, depth + 1, maxDepth, results);
                }
            }
            catch { }
        }

        private static int ScoreExeCandidate(string fullPath, string rootSearchDir, List<string> keywords, string targetStem)
        {
            string relSub = GetRelativeSubPath(rootSearchDir, fullPath);
            int subDepth = 0;
            foreach (char chSlash in relSub)
            {
                if (chSlash == '\\\\') subDepth++;
            }

            string leafNoExt = Path.GetFileNameWithoutExtension(fullPath) ?? "";
            string lowerLeaf = leafNoExt.ToLowerInvariant();
            string tokLeaf = NormalizeToken(leafNoExt);
            string lowerRel = "\\\\" + relSub.ToLowerInvariant();
            string extLower = (Path.GetExtension(fullPath) ?? "").ToLowerInvariant();
            int candScore = 0;

            if (subDepth == 0) candScore += 200;
            else if (subDepth == 1) candScore += 80;
            else candScore -= subDepth * 35;

            string allKwText = string.Join(" ", keywords.ToArray());
            if (IsUnwantedHelperExe(leafNoExt, allKwText))
            {
                candScore -= 1000;
            }

            foreach (string avoidSeg in AvoidSubdirTokens)
            {
                if (lowerRel.Contains(avoidSeg))
                {
                    candScore -= 350;
                    break;
                }
            }

            string normTargetStem = NormalizeToken(targetStem);
            if (!string.IsNullOrEmpty(normTargetStem) && tokLeaf == normTargetStem)
            {
                candScore += 500;
            }

            foreach (string kwItem in keywords)
            {
                if (tokLeaf == kwItem) candScore += 450;
                else if (kwItem.Length >= 3 && tokLeaf.Length >= 3 && tokLeaf.Contains(kwItem)) candScore += 320;
                else if (kwItem.Length == 2 && tokLeaf.StartsWith(kwItem)) candScore += 320;
            }

            if (IsGenericEntryName(lowerLeaf))
            {
                candScore += 240;
            }
            else if (lowerLeaf.Contains("setup") || lowerLeaf.Contains("install") || lowerLeaf.Contains("inst") || lowerLeaf.Contains("portable") || lowerLeaf.Contains("launcher") || lowerLeaf.Contains("main"))
            {
                candScore += 140;
            }

            if (extLower == ".exe") candScore += 70;
            else if (extLower == ".msi") candScore += 50;
            else candScore += 25;

            return candScore;
        }

        private static bool MatchesProgramIdentity(string fullFilePath, string baseSearchDir, List<string> keywords, string targetStem, bool isGenericTarget)
        {
            string idRelSub = GetRelativeSubPath(baseSearchDir, fullFilePath);
            string idLowerRel = "\\\\" + idRelSub.ToLowerInvariant();
            string idLeafNoExt = Path.GetFileNameWithoutExtension(fullFilePath) ?? "";
            string idLowerLeaf = idLeafNoExt.ToLowerInvariant();
            string idTokLeaf = NormalizeToken(idLeafNoExt);
            bool isCandGenericLeaf = IsGenericEntryName(idLowerLeaf) || NoiseHintTokens.Contains(idTokLeaf);

            string idAllKw = string.Join(" ", keywords.ToArray());
            if (IsUnwantedHelperExe(idLeafNoExt, idAllKw)) return false;
            foreach (string idAvoidSeg in AvoidSubdirTokens)
            {
                if (idLowerRel.Contains(idAvoidSeg)) return false;
            }

            string idNormTargetStem = NormalizeToken(targetStem);
            string idStrippedTargetStem = idNormTargetStem;
            for (int idSIdx = 0; idSIdx < SuffixStripTokens.Length; idSIdx++)
            {
                string idSuf = SuffixStripTokens[idSIdx];
                if (idStrippedTargetStem.Length - idSuf.Length >= 4 && idStrippedTargetStem.EndsWith(idSuf, StringComparison.Ordinal))
                {
                    idStrippedTargetStem = idStrippedTargetStem.Substring(0, idStrippedTargetStem.Length - idSuf.Length);
                    break;
                }
            }

            if (!isCandGenericLeaf && !isGenericTarget && !string.IsNullOrEmpty(idNormTargetStem))
            {
                if (idTokLeaf == idNormTargetStem) return true;
                if (idStrippedTargetStem.Length >= 4 && !NoiseHintTokens.Contains(idStrippedTargetStem) && idTokLeaf.Contains(idStrippedTargetStem)) return true;
            }

            if (!isCandGenericLeaf)
            {
                foreach (string idKw in keywords)
                {
                    if (idTokLeaf == idKw) return true;
                    if (idKw.Length >= 3 && idTokLeaf.Length >= 3 && idTokLeaf.Contains(idKw)) return true;
                    if (idKw.Length == 2 && idTokLeaf.StartsWith(idKw)) return true;
                }
            }

            string[] idSegments = idRelSub.Split(new char[] { '\\\\' }, StringSplitOptions.RemoveEmptyEntries);
            if (idSegments.Length >= 2)
            {
                string idFolderTok = NormalizeToken(idSegments[0]);
                if (!string.IsNullOrEmpty(idFolderTok) && !IsGenericEntryName(idFolderTok) && !NoiseHintTokens.Contains(idFolderTok))
                {
                    if (!isGenericTarget && !string.IsNullOrEmpty(idNormTargetStem))
                    {
                        if (idFolderTok == idNormTargetStem) return true;
                        if (idStrippedTargetStem.Length >= 4 && !NoiseHintTokens.Contains(idStrippedTargetStem) && idFolderTok.Contains(idStrippedTargetStem)) return true;
                    }
                    foreach (string idFolderKw in keywords)
                    {
                        if (idFolderTok == idFolderKw) return true;
                        if (idFolderKw.Length >= 3 && idFolderTok.Length >= 3 && idFolderTok.Contains(idFolderKw)) return true;
                        if (idFolderKw.Length == 2 && idFolderTok.StartsWith(idFolderKw)) return true;
                    }
                }
            }

            return false;
        }

        private static string PickBestExecutable(string folderPath, List<string> keywords, string targetStem, int maxDepth)
        {
            if (string.IsNullOrEmpty(folderPath) || !Directory.Exists(folderPath)) return null;
            var candList = new List<string>();
            CollectExeFilesRecursive(folderPath, 0, maxDepth, candList);
            if (candList.Count == 0) return null;

            string bestFile = null;
            int bestScore = int.MinValue;
            foreach (string candFile in candList)
            {
                int candScore = ScoreExeCandidate(candFile, folderPath, keywords, targetStem);
                if (candScore > bestScore || (candScore == bestScore && bestFile != null && candFile.Length < bestFile.Length))
                {
                    bestScore = candScore;
                    bestFile = candFile;
                }
            }
            return bestFile;
        }

        private string ResolveRootCandidate(string rawPath)
        {
            string trimmedRoot = (rawPath ?? "").Trim().Replace('/', '\\\\');
            if (string.IsNullOrEmpty(trimmedRoot)) return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Installers");
            if (trimmedRoot == "." || trimmedRoot == ".\\\\") return AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\\\');
            if (trimmedRoot.StartsWith(".\\\\"))
            {
                return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, trimmedRoot.Substring(2)).TrimEnd('\\\\');
            }
            if (!Path.IsPathRooted(trimmedRoot))
            {
                return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, trimmedRoot).TrimEnd('\\\\');
            }
            return trimmedRoot.TrimEnd('\\\\');
        }

        private bool DirectoryHasCategoryFolders(string dirPath)
        {
            if (string.IsNullOrEmpty(dirPath) || !Directory.Exists(dirPath)) return false;
            foreach (var cCheck in Categories)
            {
                if (Directory.Exists(Path.Combine(dirPath, cCheck.FolderName))) return true;
            }
            return false;
        }

        private string DetectBestInitialRoot(string preferredRoot)
        {
            string prefResolved = ResolveRootCandidate(preferredRoot);
            if (Directory.Exists(prefResolved) && (DirectoryHasCategoryFolders(prefResolved) || Directory.GetDirectories(prefResolved).Length > 0))
            {
                return prefResolved;
            }
            string localInstallers = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Installers");
            if (Directory.Exists(localInstallers) && (DirectoryHasCategoryFolders(localInstallers) || Directory.GetDirectories(localInstallers).Length > 0))
            {
                return localInstallers;
            }
            string baseOnly = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\\\');
            if (DirectoryHasCategoryFolders(baseOnly))
            {
                return baseOnly;
            }
            return prefResolved;
        }

        private List<string> GetEffectiveRoots()
        {
            var rootsOut = new List<string>();
            string primaryRoot = ResolveRootCandidate(BaseInstallerDir);
            if (!string.IsNullOrEmpty(primaryRoot) && Directory.Exists(primaryRoot))
            {
                rootsOut.Add(primaryRoot);
                return rootsOut;
            }

            string localInstallers = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Installers").TrimEnd('\\\\');
            if (!string.IsNullOrEmpty(localInstallers) && Directory.Exists(localInstallers))
            {
                rootsOut.Add(localInstallers);
                return rootsOut;
            }

            string baseOnly = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\\\');
            if (!string.IsNullOrEmpty(baseOnly) && Directory.Exists(baseOnly) && DirectoryHasCategoryFolders(baseOnly))
            {
                rootsOut.Add(baseOnly);
            }
            return rootsOut;
        }

        private bool IsCategoryFolderName(string folderLeafName)
        {
            if (string.IsNullOrWhiteSpace(folderLeafName)) return false;
            string leafNorm = NormalizeToken(StripOrderPrefix(folderLeafName));
            if (string.IsNullOrEmpty(leafNorm)) return false;
            foreach (var cItem in Categories)
            {
                if (cItem.FolderName.Equals(folderLeafName, StringComparison.OrdinalIgnoreCase)) return true;
                if (NormalizeToken(StripOrderPrefix(cItem.FolderName)) == leafNorm) return true;
                if (NormalizeToken(cItem.NameKo) == leafNorm || NormalizeToken(cItem.NameEn) == leafNorm) return true;
            }
            return false;
        }

        private string FindCategoryDirInRoot(string rootDir, CategoryDef cat)
        {
            if (string.IsNullOrEmpty(rootDir) || !Directory.Exists(rootDir) || cat == null) return null;
            string exactCatDir = Path.Combine(rootDir, cat.FolderName);
            if (Directory.Exists(exactCatDir)) return exactCatDir;

            string catTokA = NormalizeToken(cat.FolderName);
            string catTokB = NormalizeToken(StripOrderPrefix(cat.FolderName));
            string catTokC = NormalizeToken(cat.NameKo);
            string catTokD = NormalizeToken(cat.NameEn);
            try
            {
                foreach (string subDirPath in Directory.GetDirectories(rootDir))
                {
                    string subLeafTok = NormalizeToken(StripOrderPrefix(Path.GetFileName(subDirPath)));
                    if (string.IsNullOrEmpty(subLeafTok)) continue;
                    if (subLeafTok == catTokA || subLeafTok == catTokB || subLeafTok == catTokC || subLeafTok == catTokD)
                    {
                        return subDirPath;
                    }
                }
            }
            catch { }
            return null;
        }

        private string FindCategoryDirInAnyRoot(CategoryDef cat)
        {
            foreach (string rItem in GetEffectiveRoots())
            {
                string foundDir = FindCategoryDirInRoot(rItem, cat);
                if (!string.IsNullOrEmpty(foundDir)) return foundDir;
            }
            return null;
        }

        private string TryResolveExistingExePath(ProgramDef p)
        {
            return TryResolveExistingExePathCore(p, false, null);
        }

        private string TryResolveExistingExePathCore(ProgramDef p, bool exactOnly, HashSet<string> excludedPaths)
        {
            if (p == null) return null;
            string normExe = NormalizeRelPath(p.ExeName);
            if (!string.IsNullOrEmpty(normExe) && Path.IsPathRooted(normExe) && File.Exists(normExe))
            {
                if (excludedPaths == null || !excludedPaths.Contains(normExe)) return normExe;
            }

            string targetLeaf = string.IsNullOrEmpty(normExe) ? "" : Path.GetFileName(normExe);
            string targetStem = string.IsNullOrEmpty(targetLeaf) ? "" : Path.GetFileNameWithoutExtension(targetLeaf);
            bool isGenericTarget = IsGenericEntryName(targetStem);
            List<string> kws = BuildKeywords(p.NameKo, p.NameEn, targetStem);
            var catObj = Categories.FirstOrDefault(c => c.Id == p.CategoryId);

            foreach (string rootCand in GetEffectiveRoots())
            {
                string catFolderDir = (catObj != null) ? FindCategoryDirInRoot(rootCand, catObj) : rootCand;
                if (!string.IsNullOrEmpty(catFolderDir) && Directory.Exists(catFolderDir))
                {
                    string directCandidate = string.IsNullOrEmpty(normExe) ? "" : Path.Combine(catFolderDir, normExe);
                    if (!string.IsNullOrEmpty(directCandidate) && File.Exists(directCandidate))
                    {
                        if (excludedPaths == null || !excludedPaths.Contains(directCandidate)) return directCandidate;
                    }

                    if (!string.IsNullOrEmpty(directCandidate) && Directory.Exists(directCandidate))
                    {
                        string pickedTargetDir = PickBestExecutable(directCandidate, kws, targetStem, 3);
                        if (!string.IsNullOrEmpty(pickedTargetDir) && (excludedPaths == null || !excludedPaths.Contains(pickedTargetDir))) return pickedTargetDir;
                    }

                    // Search all files inside own category dir up to depth 3
                    var allCatFiles = new List<string>();
                    CollectExeFilesRecursive(catFolderDir, 0, 3, allCatFiles);
                    if (!string.IsNullOrEmpty(targetLeaf) && !isGenericTarget)
                    {
                        string exactFileHit = null;
                        foreach (string cfItem in allCatFiles)
                        {
                            if (excludedPaths != null && excludedPaths.Contains(cfItem)) continue;
                            if (Path.GetFileName(cfItem).Equals(targetLeaf, StringComparison.OrdinalIgnoreCase))
                            {
                                exactFileHit = cfItem;
                                break;
                            }
                        }
                        if (!string.IsNullOrEmpty(exactFileHit)) return exactFileHit;
                    }

                    if (!exactOnly)
                    {
                        // Search program subfolders inside category dir (folder-packaged installers or portable folders)
                        try
                        {
                            foreach (string appSubDir in Directory.GetDirectories(catFolderDir))
                            {
                                string appSubLeaf = Path.GetFileName(appSubDir);
                                string appSubTok = NormalizeToken(appSubLeaf);
                                if (string.IsNullOrEmpty(appSubTok) || IsGenericEntryName(appSubTok) || NoiseHintTokens.Contains(appSubTok)) continue;
                                bool kwSubMatch = false;
                                foreach (string kwCheck in kws)
                                {
                                    if (appSubTok == kwCheck || (kwCheck.Length >= 3 && appSubTok.Length >= 3 && appSubTok.Contains(kwCheck)) || (kwCheck.Length == 2 && appSubTok.StartsWith(kwCheck)))
                                    {
                                        kwSubMatch = true;
                                        break;
                                    }
                                }
                                if (kwSubMatch)
                                {
                                    string pickedMatchSub = PickBestExecutable(appSubDir, kws, targetStem, 3);
                                    if (!string.IsNullOrEmpty(pickedMatchSub) && (excludedPaths == null || !excludedPaths.Contains(pickedMatchSub))) return pickedMatchSub;
                                }
                            }
                        }
                        catch { }

                        string bestCatHit = null;
                        int bestCatScore = 0;
                        foreach (string catCand in allCatFiles)
                        {
                            if (excludedPaths != null && excludedPaths.Contains(catCand)) continue;
                            if (!MatchesProgramIdentity(catCand, catFolderDir, kws, targetStem, isGenericTarget)) continue;
                            string catCandRel = GetRelativeSubPath(catFolderDir, catCand);
                            string catCandLeaf = Path.GetFileName(catCand);
                            bool claimByOther = false;
                            foreach (var claimProg in Programs)
                            {
                                if (claimProg.Id == p.Id || claimProg.CategoryId != p.CategoryId) continue;
                                string claimRel = NormalizeRelPath(claimProg.ExeName);
                                if (string.IsNullOrEmpty(claimRel)) continue;
                                if (catCandRel.Equals(claimRel, StringComparison.OrdinalIgnoreCase) ||
                                    (!IsGenericEntryName(Path.GetFileNameWithoutExtension(claimRel)) && Path.GetFileName(claimRel).Equals(catCandLeaf, StringComparison.OrdinalIgnoreCase)))
                                {
                                    claimByOther = true;
                                    break;
                                }
                            }
                            if (claimByOther) continue;

                            int catCandScore = ScoreExeCandidate(catCand, catFolderDir, kws, isGenericTarget ? "" : targetStem);
                            if (catCandScore >= 300 && catCandScore > bestCatScore)
                            {
                                bestCatScore = catCandScore;
                                bestCatHit = catCand;
                            }
                        }
                        if (!string.IsNullOrEmpty(bestCatHit)) return bestCatHit;
                    }
                }

                // Fallback directly under rootCand (single portable or uncategorized folder placed directly under root)
                string rootDirect = string.IsNullOrEmpty(normExe) ? "" : Path.Combine(rootCand, normExe);
                if (!string.IsNullOrEmpty(rootDirect) && File.Exists(rootDirect))
                {
                    if (excludedPaths == null || !excludedPaths.Contains(rootDirect)) return rootDirect;
                }
                if (!string.IsNullOrEmpty(rootDirect) && Directory.Exists(rootDirect))
                {
                    string pickedRootDirect = PickBestExecutable(rootDirect, kws, targetStem, 3);
                    if (!string.IsNullOrEmpty(pickedRootDirect) && (excludedPaths == null || !excludedPaths.Contains(pickedRootDirect))) return pickedRootDirect;
                }

                if (!string.IsNullOrEmpty(targetLeaf) && !isGenericTarget)
                {
                    var allRootFiles = new List<string>();
                    CollectExeFilesRecursive(rootCand, 0, 3, allRootFiles);
                    string rootExactHit = null;
                    foreach (string rfItem in allRootFiles)
                    {
                        if (excludedPaths != null && excludedPaths.Contains(rfItem)) continue;
                        if (Path.GetFileName(rfItem).Equals(targetLeaf, StringComparison.OrdinalIgnoreCase))
                        {
                            rootExactHit = rfItem;
                            break;
                        }
                    }
                    if (!string.IsNullOrEmpty(rootExactHit)) return rootExactHit;
                }

                if (!exactOnly)
                {
                    try
                    {
                        foreach (string rootSubDir in Directory.GetDirectories(rootCand))
                        {
                            string rootSubLeaf = Path.GetFileName(rootSubDir);
                            if (IsCategoryFolderName(rootSubLeaf)) continue;
                            string rootSubTok = NormalizeToken(rootSubLeaf);
                            if (string.IsNullOrEmpty(rootSubTok) || IsGenericEntryName(rootSubTok) || NoiseHintTokens.Contains(rootSubTok)) continue;
                            bool rootKwMatch = false;
                            foreach (string rkItem in kws)
                            {
                                if (rootSubTok == rkItem || (rkItem.Length >= 3 && rootSubTok.Length >= 3 && rootSubTok.Contains(rkItem)) || (rkItem.Length == 2 && rootSubTok.StartsWith(rkItem)))
                                {
                                    rootKwMatch = true;
                                    break;
                                }
                            }
                            if (rootKwMatch)
                            {
                                string pickedRootSub = PickBestExecutable(rootSubDir, kws, targetStem, 3);
                                if (!string.IsNullOrEmpty(pickedRootSub) && (excludedPaths == null || !excludedPaths.Contains(pickedRootSub))) return pickedRootSub;
                            }
                        }
                    }
                    catch { }

                    // Collect ONLY files placed directly in rootCand (depth 0) and inside non-category subfolders under rootCand
                    var rootDirectAndUncatFiles = new List<string>();
                    try
                    {
                        foreach (string rfDirect in Directory.GetFiles(rootCand))
                        {
                            if (HasExecutableExt(rfDirect)) rootDirectAndUncatFiles.Add(rfDirect);
                        }
                        foreach (string rcSubDir in Directory.GetDirectories(rootCand))
                        {
                            if (IsCategoryFolderName(Path.GetFileName(rcSubDir))) continue;
                            CollectExeFilesRecursive(rcSubDir, 0, 2, rootDirectAndUncatFiles);
                        }
                    }
                    catch { }

                    string bestRootHit = null;
                    int bestRootScore = 0;
                    foreach (string rootCandFile in rootDirectAndUncatFiles)
                    {
                        if (excludedPaths != null && excludedPaths.Contains(rootCandFile)) continue;
                        if (!MatchesProgramIdentity(rootCandFile, rootCand, kws, targetStem, isGenericTarget)) continue;
                        string rootCandRel = GetRelativeSubPath(rootCand, rootCandFile);
                        string rootCandLeaf = Path.GetFileName(rootCandFile);
                        bool rootClaimByOther = false;
                        foreach (var rootClaimProg in Programs)
                        {
                            if (rootClaimProg.Id == p.Id) continue;
                            string rootClaimRel = NormalizeRelPath(rootClaimProg.ExeName);
                            if (string.IsNullOrEmpty(rootClaimRel)) continue;
                            if (rootCandRel.Equals(rootClaimRel, StringComparison.OrdinalIgnoreCase) ||
                                (!IsGenericEntryName(Path.GetFileNameWithoutExtension(rootClaimRel)) && Path.GetFileName(rootClaimRel).Equals(rootCandLeaf, StringComparison.OrdinalIgnoreCase)))
                            {
                                rootClaimByOther = true;
                                break;
                            }
                        }
                        if (rootClaimByOther) continue;

                        int rootCandScore = ScoreExeCandidate(rootCandFile, rootCand, kws, isGenericTarget ? "" : targetStem);
                        if (rootCandScore >= 300 && rootCandScore > bestRootScore)
                        {
                            bestRootScore = rootCandScore;
                            bestRootHit = rootCandFile;
                        }
                    }
                    if (!string.IsNullOrEmpty(bestRootHit)) return bestRootHit;
                }
            }

            return null;
        }

        private string ResolveFallbackExePath(ProgramDef p)
        {
            var cat = Categories.FirstOrDefault(c => c.Id == p.CategoryId);
            return Path.Combine(ResolveRootCandidate(BaseInstallerDir), cat != null ? cat.FolderName : "", NormalizeRelPath(p.ExeName));
        }

        private void RefreshResolvedPathsCache()
        {
            ResolvedPathCache.Clear();
            var usedResolvedPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var pass1Prog in Programs)
            {
                string pass1Hit = TryResolveExistingExePathCore(pass1Prog, true, usedResolvedPaths);
                if (!string.IsNullOrEmpty(pass1Hit))
                {
                    ResolvedPathCache[pass1Prog.Id] = pass1Hit;
                    usedResolvedPaths.Add(pass1Hit);
                }
            }

            foreach (var pass2Prog in Programs)
            {
                if (ResolvedPathCache.ContainsKey(pass2Prog.Id)) continue;
                string pass2Hit = TryResolveExistingExePathCore(pass2Prog, false, usedResolvedPaths);
                if (!string.IsNullOrEmpty(pass2Hit))
                {
                    ResolvedPathCache[pass2Prog.Id] = pass2Hit;
                    usedResolvedPaths.Add(pass2Hit);
                }
            }
        }

        public static ProcessStartInfo BuildInstallerStartInfo(string fullPath, string argsText)
        {
            bool isMsiFile = fullPath.EndsWith(".msi", StringComparison.OrdinalIgnoreCase);
            if (isMsiFile)
            {
                string msiArgs = "/i \\"" + fullPath + "\\"" + (string.IsNullOrWhiteSpace(argsText) ? "" : " " + argsText.Trim());
                return new ProcessStartInfo("msiexec.exe")
                {
                    Arguments = msiArgs,
                    WorkingDirectory = Path.GetDirectoryName(fullPath),
                    UseShellExecute = true
                };
            }
            return new ProcessStartInfo(fullPath)
            {
                Arguments = argsText ?? "",
                WorkingDirectory = Path.GetDirectoryName(fullPath),
                UseShellExecute = true
            };
        }

        public static string FormatExecutionCommandLine(string fullPath, string fallbackCmdLine, string argsText)
        {
            string trimmedArgs = string.IsNullOrWhiteSpace(argsText) ? "" : argsText.Trim();
            if (!string.IsNullOrEmpty(fullPath) && fullPath.EndsWith(".msi", StringComparison.OrdinalIgnoreCase))
            {
                return "msiexec.exe /i \\"" + fullPath + "\\"" + (string.IsNullOrEmpty(trimmedArgs) ? "" : " " + trimmedArgs);
            }
            if (!string.IsNullOrEmpty(fullPath))
            {
                return "\\"" + fullPath + "\\"" + (string.IsNullOrEmpty(trimmedArgs) ? "" : " " + trimmedArgs);
            }
            return fallbackCmdLine ?? "";
        }

        public static string DetectInstallerEngineOnDisk(string fullPath, bool isKorean, out string engineId)
        {
            engineId = "unknown";
            if (string.IsNullOrEmpty(fullPath) || !File.Exists(fullPath))
            {
                engineId = "missing";
                return isKorean ? "디스크에서 파일 미발견" : "File Missing on Disk";
            }
            string lowerExt = (Path.GetExtension(fullPath) ?? "").ToLowerInvariant();
            if (lowerExt == ".msi")
            {
                engineId = "msi";
                return "Windows Installer (.msi)";
            }
            if (lowerExt == ".bat" || lowerExt == ".cmd" || lowerExt == ".ps1")
            {
                engineId = "script";
                return isKorean ? "스크립트 / 배치 파일 (" + lowerExt + ")" : "Script / Batch (" + lowerExt + ")";
            }

            try
            {
                byte[] scanBuf;
                using (var fsScan = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    int readCap = (int)Math.Min(fsScan.Length, 524288L);
                    scanBuf = new byte[readCap];
                    int readTotal = 0;
                    while (readTotal < readCap)
                    {
                        int nRead = fsScan.Read(scanBuf, readTotal, readCap - readTotal);
                        if (nRead <= 0) break;
                        readTotal += nRead;
                    }
                }
                string asciiChunk = Encoding.ASCII.GetString(scanBuf);
                string uniChunk = Encoding.Unicode.GetString(scanBuf);
                if (asciiChunk.IndexOf("NullsoftInst", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    uniChunk.IndexOf("Nullsoft", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    engineId = "nsis";
                    return "Nullsoft Scriptable Install System (NSIS)";
                }
                if (asciiChunk.IndexOf("Inno Setup", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    uniChunk.IndexOf("Inno Setup", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    engineId = "inno";
                    return "Inno Setup";
                }
                if (asciiChunk.IndexOf("WixBundle", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    uniChunk.IndexOf("WixBundle", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    engineId = "wix";
                    return "WiX Toolset Bundle";
                }
                if (asciiChunk.IndexOf("InstallShield", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    uniChunk.IndexOf("InstallShield", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    engineId = "installshield";
                    return "InstallShield";
                }
                if (asciiChunk.IndexOf(";!@Install@!", StringComparison.Ordinal) >= 0)
                {
                    engineId = "7zsfx";
                    return "7-Zip SFX Archive";
                }
            }
            catch { }

            engineId = "custom";
            return isKorean ? "일반 실행/전용 설치기 (.exe)" : "Standard / Custom Executable (.exe)";
        }

        public static string AnalyzeSilentArgsForLog(string fullPath, string engineId, string argsText, bool silentEnabled, bool isKorean, out bool isWarning)
        {
            isWarning = false;
            string trimmedArgs = (argsText ?? "").Trim();
            if (!silentEnabled)
            {
                isWarning = true;
                return isKorean
                    ? "무인 설치 체크가 해제되어 일반 GUI 창으로 실행됩니다."
                    : "Silent flags toggle is OFF; installer will launch interactively.";
            }
            if (string.IsNullOrEmpty(trimmedArgs))
            {
                if (engineId == "msi")
                {
                    isWarning = true;
                    return isKorean
                        ? "MSI 패키지지만 무인 인자가 비어 있습니다. (/qn /norestart 권장)"
                        : "MSI package has no silent flags (/qn /norestart recommended).";
                }
                if (engineId == "nsis")
                {
                    isWarning = true;
                    return isKorean
                        ? "NSIS 설치기입니다. 무인 설치를 위해 대문자 /S 입력을 권장합니다."
                        : "NSIS installer detected with no args (uppercase /S recommended).";
                }
                if (engineId == "inno")
                {
                    isWarning = true;
                    return isKorean
                        ? "Inno Setup 설치기입니다. (/VERYSILENT /NORESTART 권장)"
                        : "Inno Setup installer detected with no args (/VERYSILENT /NORESTART recommended).";
                }
                return isKorean
                    ? "별도 무인 인자 없이 기본 모드로 실행됩니다 (포터블·스크립트 등)."
                    : "No silent arguments configured; runs in default mode.";
            }

            if (engineId == "nsis")
            {
                string[] argTokens = trimmedArgs.Split(new char[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                for (int tokIdx = 0; tokIdx < argTokens.Length; tokIdx++)
                {
                    if (argTokens[tokIdx] == "/s")
                    {
                        isWarning = true;
                        return isKorean
                            ? "NSIS 설치기는 대문자 /S 를 구분합니다. 소문자 /s 는 무시될 수 있습니다."
                            : "NSIS requires uppercase /S; lowercase /s may be ignored.";
                    }
                }
            }
            if (engineId == "inno" &&
                trimmedArgs.IndexOf("/silent", StringComparison.OrdinalIgnoreCase) < 0 &&
                trimmedArgs.IndexOf("/verysilent", StringComparison.OrdinalIgnoreCase) < 0)
            {
                isWarning = true;
                return isKorean
                    ? "Inno Setup 설치기에는 보통 /VERYSILENT /NORESTART 또는 /SILENT 가 필요합니다."
                    : "Inno Setup usually expects /VERYSILENT /NORESTART or /SILENT.";
            }
            if (engineId == "msi" &&
                trimmedArgs.IndexOf("/qn", StringComparison.OrdinalIgnoreCase) < 0 &&
                trimmedArgs.IndexOf("/quiet", StringComparison.OrdinalIgnoreCase) < 0 &&
                trimmedArgs.IndexOf("/qb", StringComparison.OrdinalIgnoreCase) < 0)
            {
                isWarning = true;
                return isKorean
                    ? "MSI 패키지는 /qn /norestart 또는 /quiet 스위치 사용을 권장합니다."
                    : "MSI packages typically expect /qn /norestart or /quiet.";
            }
            return isKorean
                ? string.Format("무인 설치 인자 적용 준비 완료: {0}", trimmedArgs)
                : string.Format("Silent arguments ready: {0}", trimmedArgs);
        }

        private void LaunchSingle(ProgramDef p)
        {
            if (p == null) return;
            RunInstallQueueInModal(new List<ProgramDef> { p }, true, false);
        }

        private void OpenSystemPropertiesDialog()
        {
            try
            {
                Process.Start(new ProcessStartInfo("SystemPropertiesProtection.exe") { UseShellExecute = true });
            }
            catch
            {
                try
                {
                    Process.Start(new ProcessStartInfo("control.exe", "sysdm.cpl,,4") { UseShellExecute = true });
                }
                catch (Exception sysPropEx)
                {
                    MessageBox.Show(
                        (IsKorean ? "Windows 시스템 속성 창을 열 수 없습니다:\\n" : "Could not open Windows System Properties:\\n") + sysPropEx.Message,
                        "WinAppSetup",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning
                    );
                }
            }
        }

        private void RunSelectedInstallers()
        {
            var targets = Programs.Where(p => p.Checked).ToList();
            if (targets.Count == 0)
            {
                MessageBox.Show(IsKorean ? "설치할 프로그램을 먼저 체크하세요." : "Check at least one program first.");
                return;
            }
            RunInstallQueueInModal(targets, false, false);
        }

        private void RunSelectedTestPreview()
        {
            var targets = Programs.Where(p => p.Checked).ToList();
            if (targets.Count == 0)
            {
                ShowStyledAlertDialog(
                    this,
                    IsKorean ? "테스트 실행 (로그)" : "Test Run (Log)",
                    IsKorean ? "테스트할 프로그램을 먼저 하나 이상 체크하세요." : "Check at least one program to preview test execution."
                );
                return;
            }
            RunInstallQueueInModal(targets, false, true);
        }

        private void RunInstallQueueInModal(List<ProgramDef> targets, bool isSingleLaunch, bool isDryRun)
        {
            if (targets == null || targets.Count == 0) return;

            RefreshResolvedPathsCache();
            var queueEntries = new List<InstallQueueEntry>();
            for (int tIdx = 0; tIdx < targets.Count; tIdx++)
            {
                var tProg = targets[tIdx];
                string resolvedExePath = null;
                if (!ResolvedPathCache.TryGetValue(tProg.Id, out resolvedExePath) || string.IsNullOrEmpty(resolvedExePath) || !File.Exists(resolvedExePath))
                {
                    resolvedExePath = TryResolveExistingExePath(tProg);
                }
                string fallbackExePath = ResolveFallbackExePath(tProg);
                string shownCmdPath = !string.IsNullOrEmpty(resolvedExePath) ? resolvedExePath : fallbackExePath;
                string appliedArgs = SilentCheck.Checked ? (tProg.SilentArgs ?? "") : "";
                string cmdLineText = "\\"" + shownCmdPath + "\\"" + (string.IsNullOrWhiteSpace(appliedArgs) ? "" : " " + appliedArgs.Trim());
                string progDisplayTitle = IsKorean ? tProg.NameKo : (string.IsNullOrEmpty(tProg.NameEn) ? tProg.NameKo : tProg.NameEn);

                Image qFileIcon = ShouldUseFileIcon(tProg, resolvedExePath) ? FileIconStore.GetFileIcon(resolvedExePath) : null;
                queueEntries.Add(new InstallQueueEntry
                {
                    Program = tProg,
                    ResolvedPath = resolvedExePath,
                    SilentArgs = appliedArgs,
                    UseSilentMode = SilentCheck.Checked,
                    DisplayName = progDisplayTitle,
                    CommandLine = cmdLineText,
                    Emoji = string.IsNullOrEmpty(tProg.Emoji) ? "\\u2699\\ufe0f" : tProg.Emoji,
                    IconBitmap = qFileIcon,
                    Status = "queued",
                    ProgressPercent = 0
                });
            }

            HeaderInstallBtn.Enabled = false;
            FooterInstallBtn.Enabled = false;
            if (FooterTestRunBtn != null) FooterTestRunBtn.Enabled = false;
            DelayUpDown.Enabled = false;
            InstallBar.Maximum = queueEntries.Count;
            InstallBar.Value = 0;
            InstallBar.IsEmerald = false;
            InstallBar.IsError = false;

            using (var runnerDlg = new InstallRunnerDialog(queueEntries, Palette, IsKorean, isSingleLaunch, isSingleLaunch ? 0 : InstallDelaySeconds, isDryRun))
            {
                runnerDlg.ShowDialog(this);
                InstallBar.Value = queueEntries.Count;
                InstallBar.IsEmerald = (runnerDlg.MissingNames.Count == 0 && runnerDlg.WarnCount == 0);
                InstallBar.IsError = (runnerDlg.MissingNames.Count > 0 && runnerDlg.InstalledCount == 0);

                if (isDryRun)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("테스트 실행 완료: 통과 {0}개 · 주의 {1}개 · 미발견 {2}개", runnerDlg.InstalledCount, runnerDlg.WarnCount, runnerDlg.MissingNames.Count)
                        : string.Format("Dry-run done: {0} OK · {1} Warn · {2} Missing", runnerDlg.InstalledCount, runnerDlg.WarnCount, runnerDlg.MissingNames.Count);
                }
                else if (runnerDlg.MissingNames.Count == 0)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("설치 실행 완료 ({0}개)", runnerDlg.InstalledCount)
                        : string.Format("Installation complete ({0})", runnerDlg.InstalledCount);
                }
                else
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("실행 완료: {0}개 / 오류·미발견: {1}개 ({2})", runnerDlg.InstalledCount, runnerDlg.MissingNames.Count, string.Join(", ", runnerDlg.MissingNames.ToArray()))
                        : string.Format("Launched: {0} / Missing: {1} ({2})", runnerDlg.InstalledCount, runnerDlg.MissingNames.Count, string.Join(", ", runnerDlg.MissingNames.ToArray()));
                }
            }

            HeaderInstallBtn.Enabled = true;
            FooterInstallBtn.Enabled = true;
            if (FooterTestRunBtn != null) FooterTestRunBtn.Enabled = true;
            DelayUpDown.Enabled = true;
        }

        private void ScanDiskFolders(bool startupOnly)
        {
            string scanRoot = ResolveRootCandidate(BaseInstallerDir);
            if (!Directory.Exists(scanRoot))
            {
                if (startupOnly)
                {
                    RefreshResolvedPathsCache();
                    return;
                }
                Directory.CreateDirectory(scanRoot);
            }

            int addedFiles = 0;
            int linkedFolders = 0;
            int removedCount = 0;

            // Prune stale auto-scanned entries whose files/folders were deleted from disk, deduplicate same-file entries, and merge into catalog entries
            var toRemoveIds = new HashSet<string>(StringComparer.Ordinal);
            var primaryResolvedById = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var primProg in Programs)
            {
                if (IsAutoScannedItem(primProg)) continue;
                string primResolved = TryResolveExistingExePathCore(primProg, true, null);
                if (!string.IsNullOrEmpty(primResolved))
                {
                    primaryResolvedById[primProg.Id] = primResolved;
                }
            }

            var seenAutoResolvedSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var autoProg in Programs.ToList())
            {
                if (!IsAutoScannedItem(autoProg)) continue;
                string autoResolved = TryResolveExistingExePathCore(autoProg, true, null);
                if (string.IsNullOrEmpty(autoResolved))
                {
                    toRemoveIds.Add(autoProg.Id);
                    continue;
                }

                var autoCat = Categories.FirstOrDefault(c => c.Id == autoProg.CategoryId);
                string autoCatDir = autoCat != null ? FindCategoryDirInRoot(scanRoot, autoCat) : null;
                string autoBaseDir = (!string.IsNullOrEmpty(autoCatDir) && Directory.Exists(autoCatDir)) ? autoCatDir : scanRoot;
                string autoRelSub = GetRelativeSubPath(autoBaseDir, autoResolved);
                string autoTopSub = autoRelSub.Contains("\\\\") ? autoRelSub.Split('\\\\')[0] : "";

                bool mergedIntoCatalog = false;
                foreach (var catProg in Programs)
                {
                    if (catProg.Id == autoProg.Id || catProg.CategoryId != autoProg.CategoryId) continue;
                    if (IsAutoScannedItem(catProg)) continue;

                    string catResolvedPath = null;
                    primaryResolvedById.TryGetValue(catProg.Id, out catResolvedPath);
                    string catNormRel = NormalizeRelPath(catProg.ExeName);

                    bool sameExactFile =
                        (!string.IsNullOrEmpty(catResolvedPath) && string.Equals(catResolvedPath, autoResolved, StringComparison.OrdinalIgnoreCase)) ||
                        (!string.IsNullOrEmpty(catNormRel) && string.Equals(catNormRel, autoRelSub, StringComparison.OrdinalIgnoreCase));

                    if (!sameExactFile && !string.IsNullOrEmpty(autoTopSub) && !string.IsNullOrEmpty(catNormRel) && catNormRel.Contains("\\\\"))
                    {
                        string catTopSub = catNormRel.Split('\\\\')[0];
                        if (string.Equals(catTopSub, autoTopSub, StringComparison.OrdinalIgnoreCase) && !string.IsNullOrEmpty(catResolvedPath))
                        {
                            sameExactFile = true;
                        }
                    }

                    if (sameExactFile)
                    {
                        toRemoveIds.Add(autoProg.Id);
                        linkedFolders++;
                        mergedIntoCatalog = true;
                        break;
                    }

                    bool catExactExists = !string.IsNullOrEmpty(catResolvedPath) || (!string.IsNullOrEmpty(catNormRel) && File.Exists(Path.Combine(autoBaseDir, catNormRel)));
                    if (catExactExists) continue;

                    string catStem = string.IsNullOrEmpty(catNormRel) ? "" : Path.GetFileNameWithoutExtension(catNormRel);
                    List<string> catKws = BuildKeywords(catProg.NameKo, catProg.NameEn, catStem);
                    if (MatchesProgramIdentity(autoResolved, autoBaseDir, catKws, catStem, IsGenericEntryName(catStem)))
                    {
                        catProg.ExeName = autoRelSub;
                        primaryResolvedById[catProg.Id] = autoResolved;
                        toRemoveIds.Add(autoProg.Id);
                        linkedFolders++;
                        mergedIntoCatalog = true;
                        break;
                    }
                }
                if (mergedIntoCatalog) continue;

                string autoDedupKey = (autoProg.CategoryId ?? "") + "|" + autoResolved;
                if (!seenAutoResolvedSet.Add(autoDedupKey))
                {
                    toRemoveIds.Add(autoProg.Id);
                    continue;
                }

                autoProg.IsAutoScanned = true;
                autoProg.UseFileIcon = true;
                if (autoProg.Emoji == "\\ud83d\\udcbf" || autoProg.Emoji == "\\ud83d\\udcc2" || string.IsNullOrEmpty(autoProg.Emoji))
                {
                    autoProg.Emoji = GuessSmartEmoji(autoProg.NameKo, autoProg.ExeName);
                }
            }
            if (toRemoveIds.Count > 0)
            {
                removedCount = Programs.RemoveAll(p => toRemoveIds.Contains(p.Id));
            }

            foreach (var subCatDir in Directory.GetDirectories(scanRoot))
            {
                string subCatName = Path.GetFileName(subCatDir);
                var catEntry = Categories.FirstOrDefault(c =>
                    c.FolderName.Equals(subCatName, StringComparison.OrdinalIgnoreCase) ||
                    StripOrderPrefix(c.FolderName).Equals(StripOrderPrefix(subCatName), StringComparison.OrdinalIgnoreCase));
                if (catEntry == null)
                {
                    string scCleanLabel = StripOrderPrefix(subCatName);
                    catEntry = new CategoryDef
                    {
                        Id = "cat-" + Guid.NewGuid().ToString("N").Substring(0, 6),
                        Order = Categories.Count + 1,
                        Emoji = "\\ud83d\\udcc1",
                        FolderName = subCatName,
                        NameKo = scCleanLabel,
                        NameEn = ResolveCategoryEnglishName(scCleanLabel, "")
                    };
                    Categories.Add(catEntry);
                }

                // 1) Direct standalone / portable executables inside category subfolder
                foreach (var directFile in Directory.GetFiles(subCatDir))
                {
                    if (!HasExecutableExt(directFile)) continue;
                    string directFileName = Path.GetFileName(directFile);
                    if (IsUnwantedHelperExe(Path.GetFileNameWithoutExtension(directFileName), "")) continue;

                    ProgramDef dfExactProg = Programs
                        .Where(p =>
                            p.CategoryId == catEntry.Id &&
                            NormalizeRelPath(p.ExeName).Equals(directFileName, StringComparison.OrdinalIgnoreCase))
                        .OrderBy(p => IsAutoScannedItem(p) ? 1 : 0)
                        .FirstOrDefault();

                    if (dfExactProg != null)
                    {
                        removedCount += Programs.RemoveAll(dupP =>
                            dupP.Id != dfExactProg.Id &&
                            dupP.CategoryId == catEntry.Id &&
                            IsAutoScannedItem(dupP) &&
                            NormalizeRelPath(dupP.ExeName).Equals(directFileName, StringComparison.OrdinalIgnoreCase));
                    }

                    ProgramDef dfLinkTarget = Programs
                        .Where(dfCand =>
                        {
                            if (dfCand.CategoryId != catEntry.Id) return false;
                            if (dfExactProg != null && dfCand.Id == dfExactProg.Id) return false;
                            string dfCandRel = NormalizeRelPath(dfCand.ExeName);
                            if (!string.IsNullOrEmpty(dfCandRel) && File.Exists(Path.Combine(subCatDir, dfCandRel))) return false;
                            string dfCandStem = string.IsNullOrEmpty(dfCandRel) ? "" : Path.GetFileNameWithoutExtension(dfCandRel);
                            List<string> dfCandKws = BuildKeywords(dfCand.NameKo, dfCand.NameEn, dfCandStem);
                            return MatchesProgramIdentity(directFile, subCatDir, dfCandKws, dfCandStem, IsGenericEntryName(dfCandStem));
                        })
                        .OrderBy(dfCand => IsAutoScannedItem(dfCand) ? 1 : 0)
                        .FirstOrDefault();

                    if (dfExactProg != null)
                    {
                        if (dfLinkTarget != null && IsAutoScannedItem(dfExactProg) && !IsAutoScannedItem(dfLinkTarget))
                        {
                            dfLinkTarget.ExeName = directFileName;
                            Programs.Remove(dfExactProg);
                            linkedFolders++;
                        }
                        continue;
                    }

                    if (dfLinkTarget != null)
                    {
                        dfLinkTarget.ExeName = directFileName;
                        linkedFolders++;
                    }
                    else
                    {
                        string directTitle = Path.GetFileNameWithoutExtension(directFileName);
                        Programs.Add(new ProgramDef
                        {
                            Id = "prog-" + Guid.NewGuid().ToString("N").Substring(0, 6),
                            CategoryId = catEntry.Id,
                            Emoji = GuessSmartEmoji(directTitle, directFileName),
                            NameKo = directTitle,
                            NameEn = directTitle,
                            ExeName = directFileName,
                            SilentArgs = "",
                            DescriptionKo = catEntry.FolderName + "\\\\" + directFileName,
                            DescriptionEn = catEntry.FolderName + "\\\\" + directFileName,
                            Checked = false,
                            UseFileIcon = true,
                            IsAutoScanned = true
                        });
                        addedFiles++;
                    }
                }

                // 2) Nested program folders inside category subfolder (e.g. 한컴오피스\\Install.exe, 포토샵\\Set-up.exe)
                foreach (var subAppDir in Directory.GetDirectories(subCatDir))
                {
                    string subAppName = Path.GetFileName(subAppDir);
                    string pickedAppExe = PickBestExecutable(subAppDir, BuildKeywords(subAppName), subAppName, 3);
                    if (string.IsNullOrEmpty(pickedAppExe)) continue;

                    string relAppExe = GetRelativeSubPath(subCatDir, pickedAppExe);
                    string subAppPrefix = subAppName + "\\\\";
                    ProgramDef exactFolderProg = Programs
                        .Where(p =>
                            p.CategoryId == catEntry.Id &&
                            (NormalizeRelPath(p.ExeName).Equals(relAppExe, StringComparison.OrdinalIgnoreCase) ||
                             (!IsAutoScannedItem(p) && NormalizeRelPath(p.ExeName).StartsWith(subAppPrefix, StringComparison.OrdinalIgnoreCase) && File.Exists(Path.Combine(subCatDir, NormalizeRelPath(p.ExeName))))))
                        .OrderBy(p => IsAutoScannedItem(p) ? 1 : 0)
                        .FirstOrDefault();

                    if (exactFolderProg != null)
                    {
                        removedCount += Programs.RemoveAll(dupF =>
                            dupF.Id != exactFolderProg.Id &&
                            dupF.CategoryId == catEntry.Id &&
                            IsAutoScannedItem(dupF) &&
                            (NormalizeRelPath(dupF.ExeName).Equals(relAppExe, StringComparison.OrdinalIgnoreCase) ||
                             NormalizeRelPath(dupF.ExeName).StartsWith(subAppPrefix, StringComparison.OrdinalIgnoreCase)));
                    }

                    string subAppTok = NormalizeToken(subAppName);
                    ProgramDef matchedFolderProg = Programs
                        .Where(mfProg =>
                        {
                            if (mfProg.CategoryId != catEntry.Id) return false;
                            if (exactFolderProg != null && mfProg.Id == exactFolderProg.Id) return false;
                            string mfRel = NormalizeRelPath(mfProg.ExeName);
                            if (!string.IsNullOrEmpty(mfRel) && File.Exists(Path.Combine(subCatDir, mfRel))) return false;
                            string koTok = NormalizeToken(mfProg.NameKo);
                            string enTok = NormalizeToken(mfProg.NameEn);
                            if (subAppTok.Length >= 2 && (koTok == subAppTok || enTok == subAppTok ||
                                (koTok.Length >= 3 && subAppTok.Contains(koTok)) ||
                                (enTok.Length >= 3 && subAppTok.Contains(enTok))))
                            {
                                return true;
                            }
                            string mfStem = string.IsNullOrEmpty(mfRel) ? "" : Path.GetFileNameWithoutExtension(mfRel);
                            List<string> mfKws = BuildKeywords(mfProg.NameKo, mfProg.NameEn, mfStem);
                            return MatchesProgramIdentity(pickedAppExe, subCatDir, mfKws, mfStem, IsGenericEntryName(mfStem));
                        })
                        .OrderBy(mfProg => IsAutoScannedItem(mfProg) ? 1 : 0)
                        .FirstOrDefault();

                    if (exactFolderProg != null)
                    {
                        if (matchedFolderProg != null && IsAutoScannedItem(exactFolderProg) && !IsAutoScannedItem(matchedFolderProg))
                        {
                            matchedFolderProg.ExeName = relAppExe;
                            Programs.Remove(exactFolderProg);
                            linkedFolders++;
                        }
                        continue;
                    }

                    if (matchedFolderProg != null)
                    {
                        matchedFolderProg.ExeName = relAppExe;
                        linkedFolders++;
                    }
                    else
                    {
                        Programs.Add(new ProgramDef
                        {
                            Id = "prog-" + Guid.NewGuid().ToString("N").Substring(0, 6),
                            CategoryId = catEntry.Id,
                            Emoji = GuessSmartEmoji(subAppName, relAppExe),
                            NameKo = subAppName,
                            NameEn = subAppName,
                            ExeName = relAppExe,
                            SilentArgs = "",
                            DescriptionKo = catEntry.FolderName + "\\\\" + relAppExe,
                            DescriptionEn = catEntry.FolderName + "\\\\" + relAppExe,
                            Checked = false,
                            UseFileIcon = true,
                            IsAutoScanned = true
                        });
                        addedFiles++;
                    }
                }
            }

            RefreshResolvedPathsCache();
            if (!startupOnly || removedCount > 0 || linkedFolders > 0)
            {
                SaveCatalog();
            }
            if (!startupOnly)
            {
                RefreshCategories();
                RefreshGrid();
                if (StatusLabel != null)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("폴더 스캔 완료 (+{0}개 추가, {1}개 연결, {2}개 정리, 실행 파일 {3}개 확인)", addedFiles, linkedFolders, removedCount, ResolvedPathCache.Count)
                        : string.Format("Folder scan complete (+{0} added, {1} linked, {2} cleaned, {3} executables verified)", addedFiles, linkedFolders, removedCount, ResolvedPathCache.Count);
                }
            }
        }

        private void ScanProgramsInRoot()
        {
            if (PathBox != null)
            {
                BaseInstallerDir = PathBox.Text;
            }
            string spRoot = ResolveRootCandidate(BaseInstallerDir);
            if (Directory.Exists(spRoot))
            {
                ScanDiskFolders(true);
            }
            else
            {
                RefreshResolvedPathsCache();
            }
            RefreshCategories();
            RefreshGrid();
            int matchedCount = ResolvedPathCache.Count;

            if (StatusLabel != null)
            {
                if (!Directory.Exists(spRoot) && GetEffectiveRoots().Count == 0)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("루트 경로를 찾을 수 없습니다: {0}", spRoot)
                        : string.Format("Root path not found: {0}", spRoot);
                }
                else if (matchedCount > 0)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("프로그램 스캔 완료: {0}/{1}개 실행 파일 확인됨 (초록색 표시)", matchedCount, Programs.Count)
                        : string.Format("Program scan complete: {0}/{1} installers found (highlighted green)", matchedCount, Programs.Count);
                }
                else
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("프로그램 스캔 완료: 일치하는 실행 파일 없음 ({0})", spRoot)
                        : string.Format("Program scan complete: no matching installers found ({0})", spRoot);
                }
            }
        }

        private sealed class StyledModalForm : Form
        {
            public StyledModalForm()
            {
                DoubleBuffered = true;
            }
        }

        private sealed class CategoryComboChoice
        {
            public string Id;
            public string Emoji;
            public string Label;
            public override string ToString() { return Label; }
        }

        private static void AttachModalDrag(Control dragHandle, Form modalDlg)
        {
            if (dragHandle == null || modalDlg == null) return;
            bool isDragging = false;
            Point dragOrigin = Point.Empty;
            dragHandle.MouseDown += (s, e) =>
            {
                if (e.Button == MouseButtons.Left)
                {
                    isDragging = true;
                    dragOrigin = new Point(e.X, e.Y);
                }
            };
            dragHandle.MouseMove += (s, e) =>
            {
                if (isDragging)
                {
                    Point curScr = dragHandle.PointToScreen(e.Location);
                    Point formOffset = modalDlg.PointToClient(dragHandle.PointToScreen(dragOrigin));
                    modalDlg.Location = new Point(curScr.X - formOffset.X, curScr.Y - formOffset.Y);
                }
            };
            dragHandle.MouseUp += (s, e) => { isDragging = false; };
        }

        private Form CreateStyledModalBase(int modalW, int modalH, string titleText, out Panel headerHost, out EmbossedButton closeXBtn)
        {
            var dlgForm = new StyledModalForm
            {
                Width = modalW,
                Height = modalH,
                FormBorderStyle = FormBorderStyle.None,
                StartPosition = FormStartPosition.CenterParent,
                ShowInTaskbar = false,
                BackColor = Palette.Surface,
                ForeColor = Palette.FgPrimary,
                Font = Font
            };
            dlgForm.Region = new Region(GdiHelper.RoundedRect(new Rectangle(0, 0, modalW, modalH), 12));
            dlgForm.Paint += (s, e) =>
            {
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                Rectangle outerRect = new Rectangle(0, 0, dlgForm.ClientSize.Width - 1, dlgForm.ClientSize.Height - 1);
                using (var borderPath = GdiHelper.RoundedRect(outerRect, 12))
                using (var borderPen = new Pen(Palette.Border, 1.4f))
                {
                    e.Graphics.DrawPath(borderPen, borderPath);
                }
            };

            var hdrPanel = new Panel
            {
                Left = 1,
                Top = 1,
                Width = modalW - 2,
                Height = 56,
                BackColor = Palette.TableHead
            };
            hdrPanel.Paint += (s, e) =>
            {
                using (var hdrSep = new Pen(Palette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(hdrSep, 0, hdrPanel.Height - 1, hdrPanel.Width, hdrPanel.Height - 1);
                }
            };
            var hdrTitleLbl = new Label
            {
                Left = 22,
                Top = 16,
                Width = modalW - 92,
                Height = 26,
                BackColor = Palette.TableHead,
                ForeColor = Palette.FgPrimary,
                Font = new Font("Malgun Gothic", 11.5f, FontStyle.Bold),
                Text = titleText
            };
            var xBtn = new EmbossedButton
            {
                Left = modalW - 56,
                Top = 12,
                Width = 34,
                Height = 32,
                Radius = 8,
                Palette = Palette,
                Variant = 0,
                Font = BoldUiFont,
                Text = "\\u00d7",
                DialogResult = DialogResult.Cancel
            };
            xBtn.Click += (s, e) =>
            {
                dlgForm.DialogResult = DialogResult.Cancel;
                dlgForm.Close();
            };
            hdrPanel.Controls.AddRange(new Control[] { hdrTitleLbl, xBtn });
            AttachModalDrag(hdrPanel, dlgForm);
            AttachModalDrag(hdrTitleLbl, dlgForm);
            dlgForm.Controls.Add(hdrPanel);

            headerHost = hdrPanel;
            closeXBtn = xBtn;
            return dlgForm;
        }

        private EmbossedPanel CreateStyledInputWell(int x, int y, int w, int h, string initialText, Font tbFont, out TextBox innerTb)
        {
            var wellPanel = new EmbossedPanel
            {
                Left = x,
                Top = y,
                Width = w,
                Height = h,
                IsWell = true,
                Radius = 8,
                Palette = Palette,
                ZoneColor = Palette.InputBg,
                CustomBorder = Palette.Border
            };
            var textCtrl = new TextBox
            {
                Left = 11,
                Top = Math.Max(6, (h - 19) / 2),
                Width = Math.Max(20, w - 22),
                BorderStyle = BorderStyle.None,
                BackColor = Palette.InputBg,
                ForeColor = Palette.FgPrimary,
                Font = tbFont ?? Font,
                Text = initialText ?? ""
            };
            wellPanel.Click += (s, e) => textCtrl.Focus();
            wellPanel.Controls.Add(textCtrl);
            innerTb = textCtrl;
            return wellPanel;
        }

        private void ShowStyledAlertDialog(IWin32Window owner, string titleText, string msgText)
        {
            Panel alHdr;
            EmbossedButton alCloseX;
            using (var alDlg = CreateStyledModalBase(430, 216, titleText, out alHdr, out alCloseX))
            {
                var alIconWell = new EmbossedPanel
                {
                    Left = 24,
                    Top = 78,
                    Width = 44,
                    Height = 44,
                    IsWell = true,
                    Radius = 10,
                    Palette = Palette,
                    ZoneColor = Palette.AmberBadgeBg,
                    CustomBorder = Palette.AmberBadgeBorder,
                    IconEmoji = "\\u26a0\\ufe0f",
                    IconSize = 24
                };
                var alMsgLbl = new Label
                {
                    Left = 82,
                    Top = 78,
                    Width = 324,
                    Height = 56,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgPrimary,
                    Font = Font,
                    Text = msgText
                };
                var alOkBtn = new EmbossedButton
                {
                    Left = 316,
                    Top = 158,
                    Width = 90,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 1,
                    Font = BoldUiFont,
                    Text = IsKorean ? "확인" : "OK",
                    DialogResult = DialogResult.OK
                };
                alOkBtn.Click += (s, e) =>
                {
                    alDlg.DialogResult = DialogResult.OK;
                    alDlg.Close();
                };
                alDlg.Controls.AddRange(new Control[] { alIconWell, alMsgLbl, alOkBtn });
                alDlg.AcceptButton = alOkBtn;
                alDlg.CancelButton = alCloseX;
                alDlg.ShowDialog(owner ?? this);
            }
        }

        private bool ShowStyledConfirmDialog(IWin32Window owner, string titleText, string msgText, string confirmText, bool isDanger)
        {
            Panel cfHdr;
            EmbossedButton cfCloseX;
            using (var cfDlg = CreateStyledModalBase(448, 224, titleText, out cfHdr, out cfCloseX))
            {
                bool cfDark = (Palette.Canvas.R < 100);
                var cfIconWell = new EmbossedPanel
                {
                    Left = 24,
                    Top = 78,
                    Width = 46,
                    Height = 46,
                    IsWell = true,
                    Radius = 10,
                    Palette = Palette,
                    ZoneColor = isDanger ? (cfDark ? Color.FromArgb(44, 18, 28) : Color.FromArgb(255, 241, 242)) : Palette.TintSky,
                    CustomBorder = isDanger ? (cfDark ? Color.FromArgb(159, 58, 76) : Color.FromArgb(252, 165, 165)) : Palette.Border,
                    IconEmoji = isDanger ? "\\ud83d\\uddd1\\ufe0f" : "\\u2753",
                    IconSize = 24
                };
                var cfMsgLbl = new Label
                {
                    Left = 84,
                    Top = 78,
                    Width = 340,
                    Height = 62,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgPrimary,
                    Font = Font,
                    Text = msgText
                };
                var cfCancelBtn = new EmbossedButton
                {
                    Left = 238,
                    Top = 166,
                    Width = 88,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    Font = BoldUiFont,
                    Text = IsKorean ? "취소" : "Cancel",
                    DialogResult = DialogResult.Cancel
                };
                cfCancelBtn.Click += (s, e) =>
                {
                    cfDlg.DialogResult = DialogResult.Cancel;
                    cfDlg.Close();
                };
                var cfOkBtn = new EmbossedButton
                {
                    Left = 336,
                    Top = 166,
                    Width = 88,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = isDanger ? 7 : 1,
                    Font = BoldUiFont,
                    Text = confirmText,
                    DialogResult = DialogResult.OK
                };
                cfOkBtn.Click += (s, e) =>
                {
                    cfDlg.DialogResult = DialogResult.OK;
                    cfDlg.Close();
                };
                cfDlg.Controls.AddRange(new Control[] { cfIconWell, cfMsgLbl, cfCancelBtn, cfOkBtn });
                cfDlg.AcceptButton = cfOkBtn;
                cfDlg.CancelButton = cfCancelBtn;
                return cfDlg.ShowDialog(owner ?? this) == DialogResult.OK;
            }
        }

        private void ShowCategoryEditDialog(CategoryDef editCat)
        {
            bool ceIsNew = (editCat == null);
            int ceMaxOrd = 0;
            for (int ceMIdx = 0; ceMIdx < Categories.Count; ceMIdx++)
            {
                if (Categories[ceMIdx].Order > ceMaxOrd) ceMaxOrd = Categories[ceMIdx].Order;
            }
            CategoryDef ceWorkCat = ceIsNew
                ? new CategoryDef
                {
                    Id = "cat-" + DateTime.Now.Ticks.ToString(),
                    Order = ceMaxOrd + 1,
                    Emoji = "\\ud83d\\udcc1",
                    FolderName = "",
                    NameKo = "",
                    NameEn = "",
                    DescriptionKo = "",
                    DescriptionEn = ""
                }
                : editCat;

            Panel ceHdrPanel;
            EmbossedButton ceCloseXBtn;
            string ceDlgTitle = ceIsNew
                ? (IsKorean ? "새 서브폴더 추가" : "Add New Subfolder")
                : (IsKorean ? "서브폴더 편집" : "Edit Subfolder");
            using (var ceDlg = CreateStyledModalBase(540, 514, ceDlgTitle, out ceHdrPanel, out ceCloseXBtn))
            {
                string ceCurrentEmoji = string.IsNullOrEmpty(ceWorkCat.Emoji) ? "\\ud83d\\udcc1" : ceWorkCat.Emoji;

                var ceEmojiLbl = new Label { Left = 24, Top = 74, Width = 128, Height = 18, Text = IsKorean ? "아이콘 이모지" : "Icon Emoji", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                var ceEmojiWell = new EmbossedPanel
                {
                    Left = 24,
                    Top = 96,
                    Width = 128,
                    Height = 38,
                    IsWell = true,
                    Radius = 8,
                    Palette = Palette,
                    ZoneColor = Palette.InputBg,
                    CustomBorder = Palette.Border,
                    IconEmoji = ceCurrentEmoji,
                    IconSize = 22,
                    Cursor = Cursors.Hand
                };
                var ceEmojiTb = new TextBox
                {
                    Left = 10,
                    Top = 8,
                    Width = 108,
                    BorderStyle = BorderStyle.None,
                    TextAlign = HorizontalAlignment.Center,
                    BackColor = Palette.InputBg,
                    ForeColor = Palette.FgPrimary,
                    Font = EmojiFont,
                    Text = ceCurrentEmoji,
                    Visible = false
                };
                ceEmojiWell.Controls.Add(ceEmojiTb);

                var ceOrderLbl = new Label { Left = 164, Top = 74, Width = 112, Height = 18, Text = IsKorean ? "정렬 번호" : "Order", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceOrderTb;
                var ceOrderWell = CreateStyledInputWell(164, 96, 112, 38, Math.Max(1, Math.Min(999, ceWorkCat.Order)).ToString(), new Font("Malgun Gothic", 9.5f), out ceOrderTb);

                var ceFolderLbl = new Label { Left = 288, Top = 74, Width = 228, Height = 18, Text = IsKorean ? "실제 폴더명 (드라이브 하위 폴더) *" : "Disk Subfolder Name *", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceFolderTb;
                var ceFolderWell = CreateStyledInputWell(288, 96, 228, 38, ceWorkCat.FolderName ?? "", Font, out ceFolderTb);

                string[] ceEmojiPresets = new string[]
                {
                    "\\ud83c\\udf10", "\\ud83e\\udde9", "\\ud83d\\udcc4", "\\ud83c\\udfa8", "\\ud83d\\udda5\\ufe0f", "\\ud83e\\uddf0",
                    "\\ud83d\\udcbb", "\\ud83d\\udee1\\ufe0f", "\\ud83c\\udfae", "\\ud83d\\udcc1", "\\u2699\\ufe0f", "\\ud83e\\ude9f",
                    "\\ud83d\\ude80", "\\ud83c\\udfac", "\\ud83d\\udd0a", "\\ud83d\\udcac", "\\ud83d\\udd12", "\\u2601\\ufe0f",
                    "\\ud83d\\udee0\\ufe0f", "\\ud83d\\udce6", "\\ud83e\\uddea", "\\ud83d\\udcda", "\\ud83d\\udd0c", "\\ud83d\\udcbf"
                };
                var cePresetBtns = new List<EmbossedButton>();
                Action<string> ceSyncEmojiSelection = (nextEm) =>
                {
                    ceCurrentEmoji = string.IsNullOrWhiteSpace(nextEm) ? "\\ud83d\\udcc1" : nextEm.Trim();
                    ceEmojiWell.IconEmoji = ceCurrentEmoji;
                    ceEmojiWell.Invalidate();
                    if (ceEmojiTb.Text != ceCurrentEmoji) ceEmojiTb.Text = ceCurrentEmoji;
                    foreach (var pBtn in cePresetBtns)
                    {
                        pBtn.IsSelected = string.Equals(pBtn.IconEmoji, ceCurrentEmoji, StringComparison.Ordinal);
                        pBtn.Invalidate();
                    }
                };
                ceEmojiWell.Click += (s, e) =>
                {
                    ceEmojiTb.Visible = true;
                    ceEmojiTb.Focus();
                    ceEmojiTb.SelectAll();
                };
                ceEmojiTb.Leave += (s, e) =>
                {
                    ceSyncEmojiSelection(ceEmojiTb.Text);
                    ceEmojiTb.Visible = false;
                };
                ceEmojiTb.KeyDown += (s, e) =>
                {
                    if (e.KeyCode == Keys.Enter)
                    {
                        ceSyncEmojiSelection(ceEmojiTb.Text);
                        ceEmojiTb.Visible = false;
                        e.Handled = true;
                        e.SuppressKeyPress = true;
                    }
                };

                for (int ceIdx = 0; ceIdx < ceEmojiPresets.Length; ceIdx++)
                {
                    string cePresetEm = ceEmojiPresets[ceIdx];
                    int ceCol = ceIdx % 12;
                    int ceRow = ceIdx / 12;
                    var cePreBtn = new EmbossedButton
                    {
                        Left = 24 + ceCol * 41,
                        Top = 146 + ceRow * 40,
                        Width = 35,
                        Height = 34,
                        Radius = 8,
                        Palette = Palette,
                        Variant = 0,
                        IconEmoji = cePresetEm,
                        IconSize = 18,
                        IsSelected = string.Equals(cePresetEm, ceCurrentEmoji, StringComparison.Ordinal),
                        Text = ""
                    };
                    cePreBtn.Click += (s, e) =>
                    {
                        var clickedCeBtn = s as EmbossedButton;
                        ceEmojiTb.Visible = false;
                        if (clickedCeBtn != null) ceSyncEmojiSelection(clickedCeBtn.IconEmoji);
                    };
                    cePresetBtns.Add(cePreBtn);
                    ceDlg.Controls.Add(cePreBtn);
                }

                var ceNameKoLbl = new Label { Left = 24, Top = 240, Width = 239, Height = 18, Text = IsKorean ? "분류명 (한글) *" : "Name (Korean) *", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceNameKoTb;
                var ceNameKoWell = CreateStyledInputWell(24, 262, 239, 38, ceWorkCat.NameKo ?? "", Font, out ceNameKoTb);

                var ceNameEnLbl = new Label { Left = 277, Top = 240, Width = 239, Height = 18, Text = IsKorean ? "분류명 (영문)" : "Name (English)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceNameEnTb;
                var ceNameEnWell = CreateStyledInputWell(277, 262, 239, 38, ceWorkCat.NameEn ?? "", Font, out ceNameEnTb);
                string cePrevKoVal = ceNameKoTb.Text ?? "";
                ceNameKoTb.TextChanged += (s, e) =>
                {
                    string ceNextKo = ceNameKoTb.Text ?? "";
                    string cePrevSug = SuggestCategoryEnglishName(cePrevKoVal, "");
                    string ceCurEn = (ceNameEnTb.Text ?? "").Trim();
                    if (string.IsNullOrEmpty(ceCurEn) || HasHangulText(ceCurEn) ||
                        string.Equals(ceCurEn, cePrevKoVal.Trim(), StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(ceCurEn, cePrevSug, StringComparison.OrdinalIgnoreCase))
                    {
                        string ceNextSug = SuggestCategoryEnglishName(ceNextKo, "");
                        if (!string.IsNullOrEmpty(ceNextSug) && !string.Equals(ceNextSug, ceNextKo.Trim(), StringComparison.OrdinalIgnoreCase))
                        {
                            ceNameEnTb.Text = ceNextSug;
                        }
                    }
                    cePrevKoVal = ceNextKo;
                };

                var ceDescKoLbl = new Label { Left = 24, Top = 316, Width = 239, Height = 18, Text = IsKorean ? "설명 (한글)" : "Description (Korean)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceDescKoTb;
                var ceDescKoWell = CreateStyledInputWell(24, 338, 239, 38, ceWorkCat.DescriptionKo ?? "", Font, out ceDescKoTb);

                var ceDescEnLbl = new Label { Left = 277, Top = 316, Width = 239, Height = 18, Text = IsKorean ? "설명 (영문)" : "Description (English)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox ceDescEnTb;
                var ceDescEnWell = CreateStyledInputWell(277, 338, 239, 38, ceWorkCat.DescriptionEn ?? "", Font, out ceDescEnTb);

                var ceHintLbl = new Label
                {
                    Left = 24,
                    Top = 388,
                    Width = 492,
                    Height = 32,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgSecondary,
                    Font = SubUiFont,
                    Text = ceIsNew
                        ? (IsKorean
                            ? "실제 폴더명을 비워 두면 '정렬번호. 분류명' 형식으로 자동 지정되며 루트 폴더에 생성됩니다."
                            : "Leave Disk Subfolder Name blank to auto-name as 'Order. Name' inside the root folder.")
                        : (IsKorean
                            ? "실제 폴더명을 변경하면 현재 루트 경로에 해당 폴더가 있을 경우 폴더 이름도 함께 바뀝니다."
                            : "Changing Actual Folder renames the matching directory under the root path if it exists.")
                };

                var ceDelBtn = new EmbossedButton
                {
                    Left = 24,
                    Top = 456,
                    Width = 104,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 7,
                    IconEmoji = "\\ud83d\\uddd1\\ufe0f",
                    IconSize = 15,
                    Text = IsKorean ? "삭제" : "Delete",
                    Font = BoldUiFont,
                    Visible = !ceIsNew
                };
                var ceCancelBtn = new EmbossedButton
                {
                    Left = 342,
                    Top = 456,
                    Width = 82,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    Font = BoldUiFont,
                    Text = IsKorean ? "취소" : "Cancel",
                    DialogResult = DialogResult.Cancel
                };
                var ceSaveBtn = new EmbossedButton
                {
                    Left = 434,
                    Top = 456,
                    Width = 82,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 1,
                    Text = IsKorean ? "저장" : "Save",
                    Font = BoldUiFont
                };

                bool ceShouldSave = false;
                bool ceShouldDelete = false;
                ceSaveBtn.Click += (s, e) =>
                {
                    if (ceEmojiTb.Visible)
                    {
                        ceSyncEmojiSelection(ceEmojiTb.Text);
                        ceEmojiTb.Visible = false;
                    }
                    if (ceIsNew && string.IsNullOrWhiteSpace(ceFolderTb.Text) && !string.IsNullOrWhiteSpace(ceNameKoTb.Text))
                    {
                        int ceAutoOrd = ceWorkCat.Order;
                        int.TryParse((ceOrderTb.Text ?? "").Trim(), out ceAutoOrd);
                        if (ceAutoOrd <= 0) ceAutoOrd = ceWorkCat.Order;
                        ceFolderTb.Text = string.Format("{0}. {1}", ceAutoOrd, ceNameKoTb.Text.Trim());
                    }
                    if (string.IsNullOrWhiteSpace(ceFolderTb.Text) || string.IsNullOrWhiteSpace(ceNameKoTb.Text))
                    {
                        ShowStyledAlertDialog(
                            ceDlg,
                            IsKorean ? "입력 확인" : "Required Fields",
                            IsKorean ? "실제 폴더명과 분류명(한글)을 모두 입력하세요." : "Please enter both subfolder name and Korean display name."
                        );
                        return;
                    }
                    ceShouldSave = true;
                    ceDlg.DialogResult = DialogResult.OK;
                    ceDlg.Close();
                };
                ceDelBtn.Click += (s, e) =>
                {
                    if (ceIsNew) return;
                    int ceChildCnt = Programs.Count(p => p.CategoryId == ceWorkCat.Id);
                    string ceDisp = IsKorean ? ceWorkCat.NameKo : (string.IsNullOrEmpty(ceWorkCat.NameEn) ? ceWorkCat.NameKo : ceWorkCat.NameEn);
                    string ceDelMsg = IsKorean
                        ? string.Format("'{0}' 서브폴더와 포함된 프로그램 {1}개를 목록에서 삭제하시겠습니까?", ceDisp, ceChildCnt)
                        : string.Format("Delete subfolder '{0}' and its {1} listed programs?", ceDisp, ceChildCnt);
                    if (ShowStyledConfirmDialog(ceDlg, IsKorean ? "서브폴더 삭제" : "Delete Subfolder", ceDelMsg, IsKorean ? "삭제" : "Delete", true))
                    {
                        ceShouldDelete = true;
                        ceDlg.DialogResult = DialogResult.Abort;
                        ceDlg.Close();
                    }
                };

                ceDlg.Controls.AddRange(new Control[]
                {
                    ceEmojiLbl, ceEmojiWell, ceOrderLbl, ceOrderWell, ceFolderLbl, ceFolderWell,
                    ceNameKoLbl, ceNameKoWell, ceNameEnLbl, ceNameEnWell,
                    ceDescKoLbl, ceDescKoWell, ceDescEnLbl, ceDescEnWell, ceHintLbl,
                    ceDelBtn, ceCancelBtn, ceSaveBtn
                });
                ceDlg.AcceptButton = ceSaveBtn;
                ceDlg.CancelButton = ceCancelBtn;
                ceDlg.ShowDialog(this);

                if (ceShouldDelete && !ceIsNew)
                {
                    string ceRemovedName = IsKorean ? ceWorkCat.NameKo : (string.IsNullOrEmpty(ceWorkCat.NameEn) ? ceWorkCat.NameKo : ceWorkCat.NameEn);
                    Programs.RemoveAll(p => p.CategoryId == ceWorkCat.Id);
                    Categories.Remove(ceWorkCat);
                    if (ActiveCategoryId == ceWorkCat.Id) ActiveCategoryId = "all";
                    RefreshResolvedPathsCache();
                    SaveCatalog();
                    RefreshCategories();
                    RefreshGrid();
                    if (StatusLabel != null)
                    {
                        StatusLabel.Text = IsKorean
                            ? string.Format("'{0}' 서브폴더가 삭제되었습니다.", ceRemovedName)
                            : string.Format("Deleted subfolder '{0}'.", ceRemovedName);
                    }
                }
                else if (ceShouldSave)
                {
                    string ceOldFolder = (ceWorkCat.FolderName ?? "").Trim();
                    string ceNewFolder = ceFolderTb.Text.Trim();
                    if (ceIsNew)
                    {
                        try
                        {
                            string ceNewRootDir = ResolveRootCandidate(BaseInstallerDir);
                            if (!string.IsNullOrEmpty(ceNewRootDir) && Directory.Exists(ceNewRootDir))
                            {
                                string ceCreateSubPath = Path.Combine(ceNewRootDir, ceNewFolder);
                                if (!Directory.Exists(ceCreateSubPath)) Directory.CreateDirectory(ceCreateSubPath);
                            }
                        }
                        catch { }
                    }
                    else if (!string.Equals(ceOldFolder, ceNewFolder, StringComparison.OrdinalIgnoreCase))
                    {
                        try
                        {
                            string ceRootDir = ResolveRootCandidate(BaseInstallerDir);
                            string ceOldPath = Path.Combine(ceRootDir, ceOldFolder);
                            string ceNewPath = Path.Combine(ceRootDir, ceNewFolder);
                            if (!string.IsNullOrEmpty(ceOldFolder) && Directory.Exists(ceOldPath) && !Directory.Exists(ceNewPath))
                            {
                                Directory.Move(ceOldPath, ceNewPath);
                            }
                        }
                        catch { }
                    }
                    int ceParsedOrder = ceWorkCat.Order;
                    if (!int.TryParse((ceOrderTb.Text ?? "").Trim(), out ceParsedOrder))
                    {
                        ceParsedOrder = ceWorkCat.Order;
                    }
                    ceWorkCat.Emoji = string.IsNullOrWhiteSpace(ceCurrentEmoji) ? "\\ud83d\\udcc1" : ceCurrentEmoji.Trim();
                    ceWorkCat.Order = Math.Max(1, Math.Min(999, ceParsedOrder));
                    ceWorkCat.FolderName = ceNewFolder;
                    ceWorkCat.NameKo = ceNameKoTb.Text.Trim();
                    ceWorkCat.NameEn = ResolveCategoryEnglishName(ceWorkCat.NameKo, ceNameEnTb.Text);
                    ceWorkCat.DescriptionKo = (ceDescKoTb.Text ?? "").Trim();
                    ceWorkCat.DescriptionEn = (ceDescEnTb.Text ?? "").Trim();
                    if (ceIsNew)
                    {
                        Categories.Add(ceWorkCat);
                        ActiveCategoryId = ceWorkCat.Id;
                    }
                    var ceSortedCats = Categories.OrderBy(x => x.Order).ToList();
                    Categories.Clear();
                    Categories.AddRange(ceSortedCats);
                    RefreshResolvedPathsCache();
                    SaveCatalog();
                    RefreshCategories();
                    RefreshGrid();
                    if (StatusLabel != null)
                    {
                        StatusLabel.Text = ceIsNew
                            ? (IsKorean
                                ? string.Format("'{0}' 서브폴더가 추가되었습니다.", ceWorkCat.NameKo)
                                : string.Format("Added subfolder '{0}'.", ceWorkCat.NameEn))
                            : (IsKorean
                                ? string.Format("'{0}' 서브폴더 정보가 저장되었습니다.", ceWorkCat.NameKo)
                                : string.Format("Saved subfolder '{0}'.", ceWorkCat.NameEn));
                    }
                }
            }
        }

        private void ShowProgramEditDialog(ProgramDef editProg)
        {
            bool peIsNew = (editProg == null);
            if (peIsNew && Categories.Count == 0)
            {
                ShowStyledAlertDialog(
                    this,
                    IsKorean ? "서브폴더 필요" : "Subfolder Required",
                    IsKorean ? "먼저 '서브폴더 추가'로 분류 폴더를 하나 이상 만들어 주세요." : "Please create at least one subfolder first."
                );
                return;
            }
            string peDefaultCatId = (ActiveCategoryId != "all" && Categories.Any(c => c.Id == ActiveCategoryId))
                ? ActiveCategoryId
                : (Categories.Count > 0 ? Categories[0].Id : "");
            ProgramDef peWorkProg = peIsNew
                ? new ProgramDef
                {
                    Id = "prog-" + DateTime.Now.Ticks.ToString(),
                    CategoryId = peDefaultCatId,
                    Emoji = "\\u2699\\ufe0f",
                    NameKo = "",
                    NameEn = "",
                    ExeName = "",
                    SilentArgs = "",
                    DescriptionKo = "",
                    DescriptionEn = "",
                    Checked = true,
                    UseFileIcon = true,
                    IsAutoScanned = false,
                    PreferEmojiOnly = false
                }
                : editProg;

            Panel peHdrPanel;
            EmbossedButton peCloseXBtn;
            string peDlgTitle = peIsNew
                ? (IsKorean ? "새 프로그램 추가" : "Add New Program")
                : (IsKorean ? "프로그램 편집" : "Edit Program");
            using (var peDlg = CreateStyledModalBase(560, 652, peDlgTitle, out peHdrPanel, out peCloseXBtn))
            using (var peArgsTip = new ToolTip())
            {
                peArgsTip.AutoPopDelay = 10000;
                peArgsTip.InitialDelay = 250;
                peArgsTip.ReshowDelay = 120;
                peArgsTip.ShowAlways = true;

                string peCurrentEmoji = string.IsNullOrEmpty(peWorkProg.Emoji) ? "\\u2699\\ufe0f" : peWorkProg.Emoji;
                string peInitResolvedExe = null;
                if (!peIsNew) ResolvedPathCache.TryGetValue(peWorkProg.Id, out peInitResolvedExe);
                bool peHasDiskExe = !string.IsNullOrEmpty(peInitResolvedExe) && File.Exists(peInitResolvedExe);
                bool pePreferEmojiOnly = peWorkProg.PreferEmojiOnly && !peWorkProg.UseFileIcon;
                bool peUseFileIcon = !pePreferEmojiOnly && (peWorkProg.UseFileIcon || peHasDiskExe || peIsNew || peWorkProg.Emoji == "\\ud83d\\udcbf" || peWorkProg.Emoji == "\\ud83d\\udcc2");

                var peEmojiLbl = new Label { Left = 24, Top = 74, Width = 104, Height = 18, Text = IsKorean ? "아이콘 / 이모지" : "Icon / Emoji", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                var peEmojiWell = new EmbossedPanel
                {
                    Left = 24,
                    Top = 96,
                    Width = 104,
                    Height = 38,
                    IsWell = true,
                    Radius = 8,
                    Palette = Palette,
                    ZoneColor = Palette.InputBg,
                    CustomBorder = Palette.Border,
                    IconEmoji = peCurrentEmoji,
                    IconBitmap = (peUseFileIcon && peHasDiskExe) ? FileIconStore.GetFileIcon(peInitResolvedExe) : null,
                    IconSize = 22,
                    Cursor = Cursors.Hand
                };
                var peEmojiTb = new TextBox
                {
                    Left = 8,
                    Top = 8,
                    Width = 88,
                    BorderStyle = BorderStyle.None,
                    TextAlign = HorizontalAlignment.Center,
                    BackColor = Palette.InputBg,
                    ForeColor = Palette.FgPrimary,
                    Font = EmojiFont,
                    Text = peCurrentEmoji,
                    Visible = false
                };
                peEmojiWell.Controls.Add(peEmojiTb);

                var peFileIconBtn = new EmbossedButton
                {
                    Left = 136,
                    Top = 96,
                    Width = 112,
                    Height = 38,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    IsSelected = peUseFileIcon,
                    IconEmoji = "\\ud83d\\uddbc\\ufe0f",
                    IconSize = 15,
                    Font = BoldUiFont,
                    Text = IsKorean ? "파일 아이콘" : "File Icon"
                };

                var peCatLbl = new Label { Left = 260, Top = 74, Width = 276, Height = 18, Text = IsKorean ? "소속 서브폴더 *" : "Subfolder *", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                var peCatWell = new EmbossedPanel
                {
                    Left = 260,
                    Top = 96,
                    Width = 276,
                    Height = 38,
                    IsWell = true,
                    Radius = 8,
                    Palette = Palette,
                    ZoneColor = Palette.InputBg,
                    CustomBorder = Palette.Border
                };
                var peCatClip = new Panel
                {
                    Left = 6,
                    Top = 5,
                    Width = 264,
                    Height = 28,
                    BackColor = Palette.InputBg
                };
                var peCatCombo = new ComboBox
                {
                    Left = -1,
                    Top = -1,
                    Width = 266,
                    Height = 30,
                    DropDownStyle = ComboBoxStyle.DropDownList,
                    DrawMode = DrawMode.OwnerDrawFixed,
                    ItemHeight = 28,
                    FlatStyle = FlatStyle.Flat,
                    IntegralHeight = false,
                    BackColor = Palette.InputBg,
                    ForeColor = Palette.FgPrimary,
                    Font = Font
                };
                peCatCombo.DrawItem += (s, e) =>
                {
                    if (e.Index < 0 || e.Index >= peCatCombo.Items.Count) return;
                    var cbChoice = peCatCombo.Items[e.Index] as CategoryComboChoice;
                    if (cbChoice == null) return;
                    bool cbSel = ((e.State & DrawItemState.Selected) == DrawItemState.Selected) && ((e.State & DrawItemState.ComboBoxEdit) != DrawItemState.ComboBoxEdit);
                    Color cbBg = cbSel ? Palette.TintSky : Palette.InputBg;
                    using (var cbBgBrush = new SolidBrush(cbBg))
                    {
                        e.Graphics.FillRectangle(cbBgBrush, e.Bounds);
                    }
                    Rectangle cbEmRect = new Rectangle(e.Bounds.Left + 6, e.Bounds.Top + (e.Bounds.Height - 16) / 2, 16, 16);
                    ColorEmojiStore.DrawEmoji(e.Graphics, cbChoice.Emoji, cbEmRect, EmojiFont, Palette.FgPrimary);
                    Rectangle cbTxtRect = new Rectangle(e.Bounds.Left + 28, e.Bounds.Top, Math.Max(10, e.Bounds.Width - 32), e.Bounds.Height);
                    TextRenderer.DrawText(e.Graphics, cbChoice.Label, Font, cbTxtRect, cbSel ? Palette.AccentBlue : Palette.FgPrimary, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                };
                int peSelectedIdx = 0;
                var peOrderedCats = Categories.OrderBy(c => c.Order).ToList();
                for (int peIdx = 0; peIdx < peOrderedCats.Count; peIdx++)
                {
                    var peCatObj = peOrderedCats[peIdx];
                    string peCatDispName = GetCatTitle(peCatObj);
                    peCatCombo.Items.Add(new CategoryComboChoice
                    {
                        Id = peCatObj.Id,
                        Emoji = string.IsNullOrEmpty(peCatObj.Emoji) ? "\\ud83d\\udcc1" : peCatObj.Emoji,
                        Label = string.Format("{0} ({1})", peCatDispName, peCatObj.FolderName)
                    });
                    if (peCatObj.Id == peWorkProg.CategoryId) peSelectedIdx = peIdx;
                }
                if (peCatCombo.Items.Count > 0) peCatCombo.SelectedIndex = peSelectedIdx;
                peCatClip.Controls.Add(peCatCombo);
                peCatWell.Controls.Add(peCatClip);

                string[] peEmojiPresets = new string[]
                {
                    "\\u2699\\ufe0f", "\\ud83d\\udcbb", "\\ud83c\\udf10", "\\ud83d\\udcdd", "\\ud83c\\udfa8", "\\ud83d\\udddc\\ufe0f", "\\ud83c\\udfac", "\\ud83d\\udd0a", "\\ud83d\\udee1\\ufe0f", "\\ud83d\\udce6",
                    "\\ud83d\\udd11", "\\ud83e\\ude9f", "\\ud83e\\uddf9", "\\ud83d\\uddd1\\ufe0f", "\\ud83d\\udd27", "\\ud83d\\udee0\\ufe0f", "\\ud83e\\uddf0", "\\u26a1", "\\ud83d\\ude80", "\\ud83d\\udcf8",
                    "\\ud83d\\uddbc\\ufe0f", "\\ud83d\\udcac", "\\ud83d\\udcca", "\\ud83d\\udcd1", "\\ud83e\\udd84", "\\u2328\\ufe0f", "\\ud83d\\udd0c", "\\ud83d\\udd12", "\\u2601\\ufe0f", "\\ud83d\\udcbf"
                };
                var pePresetBtns = new List<EmbossedButton>();
                Action<string> peSyncEmojiSelection = (nextProgEm) =>
                {
                    peUseFileIcon = false;
                    pePreferEmojiOnly = true;
                    peCurrentEmoji = string.IsNullOrWhiteSpace(nextProgEm) ? "\\u2699\\ufe0f" : nextProgEm.Trim();
                    peEmojiWell.IconBitmap = null;
                    peEmojiWell.IconEmoji = peCurrentEmoji;
                    peEmojiWell.Invalidate();
                    peFileIconBtn.IsSelected = false;
                    peFileIconBtn.Invalidate();
                    if (peEmojiTb.Text != peCurrentEmoji) peEmojiTb.Text = peCurrentEmoji;
                    foreach (var ppBtn in pePresetBtns)
                    {
                        ppBtn.IsSelected = string.Equals(ppBtn.IconEmoji, peCurrentEmoji, StringComparison.Ordinal);
                        ppBtn.Invalidate();
                    }
                };
                peEmojiWell.Click += (s, e) =>
                {
                    peEmojiTb.Visible = true;
                    peEmojiTb.Focus();
                    peEmojiTb.SelectAll();
                };
                peEmojiTb.Leave += (s, e) =>
                {
                    if (peEmojiTb.Visible)
                    {
                        if (!peUseFileIcon || peEmojiTb.Modified)
                        {
                            peSyncEmojiSelection(peEmojiTb.Text);
                        }
                        peEmojiTb.Visible = false;
                    }
                };
                peEmojiTb.KeyDown += (s, e) =>
                {
                    if (e.KeyCode == Keys.Enter)
                    {
                        peSyncEmojiSelection(peEmojiTb.Text);
                        peEmojiTb.Visible = false;
                        e.Handled = true;
                        e.SuppressKeyPress = true;
                    }
                };

                for (int pePreIdx = 0; pePreIdx < peEmojiPresets.Length; pePreIdx++)
                {
                    string pePreEm = peEmojiPresets[pePreIdx];
                    int peCol = pePreIdx % 10;
                    int peRow = pePreIdx / 10;
                    var pePreBtn = new EmbossedButton
                    {
                        Left = 24 + peCol * 52,
                        Top = 146 + peRow * 40,
                        Width = 44,
                        Height = 34,
                        Radius = 8,
                        Palette = Palette,
                        Variant = 0,
                        IconEmoji = pePreEm,
                        IconSize = 18,
                        IsSelected = !peUseFileIcon && string.Equals(pePreEm, peCurrentEmoji, StringComparison.Ordinal),
                        Text = ""
                    };
                    pePreBtn.Click += (s, e) =>
                    {
                        var clickedPeBtn = s as EmbossedButton;
                        peEmojiTb.Visible = false;
                        if (clickedPeBtn != null) peSyncEmojiSelection(clickedPeBtn.IconEmoji);
                    };
                    pePresetBtns.Add(pePreBtn);
                    peDlg.Controls.Add(pePreBtn);
                }

                var peNameKoLbl = new Label { Left = 24, Top = 280, Width = 248, Height = 18, Text = IsKorean ? "프로그램명 (한글) *" : "Program Name (Korean) *", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox peNameKoTb;
                var peNameKoWell = CreateStyledInputWell(24, 302, 248, 38, peWorkProg.NameKo ?? "", Font, out peNameKoTb);

                var peNameEnLbl = new Label { Left = 288, Top = 280, Width = 248, Height = 18, Text = IsKorean ? "프로그램명 (영문)" : "Program Name (English)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox peNameEnTb;
                var peNameEnWell = CreateStyledInputWell(288, 302, 248, 38, peWorkProg.NameEn ?? "", Font, out peNameEnTb);

                var peExeLbl = new Label
                {
                    Left = 24,
                    Top = 356,
                    Width = 248,
                    Height = 32,
                    Text = IsKorean ? "실행 파일명 또는 폴더\\\\실행파일 (.exe / .msi / 폴더) *" : "Executable or Folder\\\\Exe (.exe / .msi / folder) *",
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgSecondary,
                    Font = SubUiFont
                };
                TextBox peExeTb;
                var peExeWell = CreateStyledInputWell(24, 392, 170, 38, peWorkProg.ExeName ?? "", new Font("Consolas", 9.2f), out peExeTb);
                peExeTb.TextChanged += (s, e) =>
                {
                    if (peIsNew && !peUseFileIcon && peCurrentEmoji == "\\u2699\\ufe0f" && (peExeTb.Text ?? "").Trim().Length >= 3)
                    {
                        string peGuessEm = GuessSmartEmoji(peNameKoTb.Text, peExeTb.Text);
                        if (!string.IsNullOrEmpty(peGuessEm)) peSyncEmojiSelection(peGuessEm);
                    }
                };

                Func<string> peFindDiskFileForPreview = () =>
                {
                    string peRawExe = NormalizeRelPath(peExeTb.Text);
                    if (!string.IsNullOrEmpty(peRawExe) && Path.IsPathRooted(peRawExe) && File.Exists(peRawExe)) return peRawExe;
                    var peSelCatPreview = peCatCombo.SelectedItem as CategoryComboChoice;
                    string pePrevCatId = peSelCatPreview != null ? peSelCatPreview.Id : peWorkProg.CategoryId;
                    var peTempProg = new ProgramDef
                    {
                        Id = peWorkProg.Id,
                        CategoryId = pePrevCatId,
                        NameKo = peNameKoTb.Text,
                        NameEn = peNameEnTb.Text,
                        ExeName = peRawExe
                    };
                    return TryResolveExistingExePath(peTempProg);
                };

                peFileIconBtn.Click += (s, e) =>
                {
                    peEmojiTb.Visible = false;
                    string peExtractedPath = peFindDiskFileForPreview();
                    Image peExtractedBmp = FileIconStore.GetFileIcon(peExtractedPath);
                    if (peExtractedBmp != null)
                    {
                        peUseFileIcon = true;
                        pePreferEmojiOnly = false;
                        peEmojiWell.IconBitmap = peExtractedBmp;
                        peEmojiWell.Invalidate();
                        peFileIconBtn.IsSelected = true;
                        peFileIconBtn.Invalidate();
                        foreach (var peClrBtn in pePresetBtns)
                        {
                            peClrBtn.IsSelected = false;
                            peClrBtn.Invalidate();
                        }
                    }
                    else
                    {
                        ShowStyledAlertDialog(
                            peDlg,
                            IsKorean ? "파일 아이콘 추출" : "Extract File Icon",
                            IsKorean
                                ? "현재 루트 경로에서 해당 설치 파일을 찾지 못해 아이콘을 추출할 수 없습니다. '찾기...'로 실제 파일을 먼저 선택하거나 스캔 후 다시 시도하세요."
                                : "Could not locate the executable on disk to extract its icon. Use 'Browse...' to pick the installer file first."
                        );
                    }
                };

                var peBrowseBtn = new EmbossedButton
                {
                    Left = 200,
                    Top = 392,
                    Width = 72,
                    Height = 38,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    Font = BoldUiFont,
                    Text = IsKorean ? "찾기..." : "Browse..."
                };
                peBrowseBtn.Click += (s, e) =>
                {
                    using (var peFileDlg = new OpenFileDialog())
                    {
                        peFileDlg.Filter = "Installers (*.exe;*.msi;*.bat;*.cmd)|*.exe;*.msi;*.bat;*.cmd|All files (*.*)|*.*";
                        var peChosenCatChoice = peCatCombo.SelectedItem as CategoryComboChoice;
                        string peChosenCatId = peChosenCatChoice != null ? peChosenCatChoice.Id : peWorkProg.CategoryId;
                        var peChosenCat = Categories.FirstOrDefault(c => c.Id == peChosenCatId);
                        string peCatDir = peChosenCat != null ? FindCategoryDirInAnyRoot(peChosenCat) : null;
                        string peInitDir = (!string.IsNullOrEmpty(peCatDir) && Directory.Exists(peCatDir)) ? peCatDir : ResolveRootCandidate(BaseInstallerDir);
                        if (Directory.Exists(peInitDir)) peFileDlg.InitialDirectory = peInitDir;
                        if (peFileDlg.ShowDialog(peDlg) == DialogResult.OK)
                        {
                            string pePicked = peFileDlg.FileName;
                            string peCatPrefix = string.IsNullOrEmpty(peCatDir) ? "" : peCatDir.TrimEnd('\\\\') + "\\\\";
                            string peRootBase = ResolveRootCandidate(BaseInstallerDir);
                            string peRootPrefix = string.IsNullOrEmpty(peRootBase) ? "" : peRootBase.TrimEnd('\\\\') + "\\\\";
                            if (!string.IsNullOrEmpty(peCatPrefix) && pePicked.StartsWith(peCatPrefix, StringComparison.OrdinalIgnoreCase))
                            {
                                peExeTb.Text = GetRelativeSubPath(peCatDir, pePicked);
                            }
                            else if (!string.IsNullOrEmpty(peRootPrefix) && pePicked.StartsWith(peRootPrefix, StringComparison.OrdinalIgnoreCase))
                            {
                                peExeTb.Text = Path.GetFileName(pePicked);
                            }
                            else
                            {
                                peExeTb.Text = pePicked;
                            }
                            if (peIsNew && string.IsNullOrWhiteSpace(peNameKoTb.Text))
                            {
                                string peStemName = Path.GetFileNameWithoutExtension(pePicked) ?? "";
                                if (!string.IsNullOrEmpty(peStemName))
                                {
                                    peNameKoTb.Text = peStemName;
                                    if (string.IsNullOrWhiteSpace(peNameEnTb.Text)) peNameEnTb.Text = peStemName;
                                }
                            }
                            if (!pePreferEmojiOnly)
                            {
                                Image peAutoBmp = FileIconStore.GetFileIcon(pePicked);
                                if (peAutoBmp != null)
                                {
                                    peUseFileIcon = true;
                                    peEmojiWell.IconBitmap = peAutoBmp;
                                    peEmojiWell.Invalidate();
                                    peFileIconBtn.IsSelected = true;
                                    peFileIconBtn.Invalidate();
                                    foreach (var peAutoClr in pePresetBtns)
                                    {
                                        peAutoClr.IsSelected = false;
                                        peAutoClr.Invalidate();
                                    }
                                }
                            }
                        }
                    }
                };

                var peArgsLbl = new Label { Left = 288, Top = 368, Width = 148, Height = 18, Text = IsKorean ? "무인 설치 옵션 (선택)" : "Silent Options (Optional)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                var peArgsRefBtn = new EmbossedButton
                {
                    Left = 440,
                    Top = 362,
                    Width = 96,
                    Height = 24,
                    Radius = 6,
                    Palette = Palette,
                    Variant = 0,
                    Font = new Font("Malgun Gothic", 7.8f, FontStyle.Bold),
                    Text = IsKorean ? "? 스위치 참조" : "? Flags Ref"
                };
                TextBox peArgsTb;
                var peArgsWell = CreateStyledInputWell(288, 392, 248, 38, peWorkProg.SilentArgs ?? "", new Font("Consolas", 9.2f), out peArgsTb);
                peArgsTip.SetToolTip(
                    peArgsRefBtn,
                    IsKorean
                        ? "NSIS(/S), Inno Setup(/VERYSILENT), MSI(/qn), 경량(/silent) 스위치 빠른 참조 창 열기"
                        : "Open Silent Switch Reference for NSIS (/S), Inno Setup (/VERYSILENT), MSI (/qn), /silent"
                );
                peArgsTip.SetToolTip(
                    peArgsTb,
                    IsKorean
                        ? "예: NSIS(/S), Inno Setup(/VERYSILENT /NORESTART), MSI(/qn /norestart), 경량(/silent)"
                        : "Examples: NSIS (/S), Inno (/VERYSILENT /NORESTART), MSI (/qn /norestart), Setup (/silent)"
                );

                var peQuickButtons = new List<EmbossedButton>();
                string[][] peQuickDefs = new string[][]
                {
                    new string[] { "/S", "NSIS /S", IsKorean ? "Nullsoft (NSIS) — 대문자 /S 필수 (7-Zip, 반디집, 팟플레이어)" : "Nullsoft (NSIS) — uppercase /S required" },
                    new string[] { "/VERYSILENT /NORESTART", "Inno", IsKorean ? "Inno Setup (/VERYSILENT /NORESTART) — VS Code, RocketDock 등" : "Inno Setup (/VERYSILENT /NORESTART)" },
                    new string[] { "/qn /norestart", "MSI /qn", IsKorean ? "Windows Installer (.msi) — /qn /norestart 무인·재부팅 방지" : "Windows Installer (.msi) — /qn /norestart" },
                    new string[] { "/silent", "/silent", IsKorean ? "경량 / 전용 Setup (/silent) — StartAllBack 등" : "Lightweight Setup (/silent)" }
                };
                int[] peQuickWidths = new int[] { 62, 54, 62, 58 };
                Action peSyncQuickStates = () =>
                {
                    string curArgsTxt = (peArgsTb.Text ?? "").Trim();
                    foreach (var qStateBtn in peQuickButtons)
                    {
                        string qTag = qStateBtn.Tag as string;
                        qStateBtn.IsSelected = string.Equals(curArgsTxt, qTag ?? "", StringComparison.Ordinal);
                        qStateBtn.Invalidate();
                    }
                };
                int peQuickX = 288;
                for (int peQIdx = 0; peQIdx < peQuickDefs.Length; peQIdx++)
                {
                    string[] peQDef = peQuickDefs[peQIdx];
                    int peQW = peQuickWidths[peQIdx];
                    var peQBtn = new EmbossedButton
                    {
                        Left = peQuickX,
                        Top = 434,
                        Width = peQW,
                        Height = 22,
                        Radius = 6,
                        Palette = Palette,
                        Variant = 0,
                        Font = new Font("Consolas", 7.6f, FontStyle.Bold),
                        Text = peQDef[1],
                        Tag = peQDef[0]
                    };
                    peArgsTip.SetToolTip(peQBtn, peQDef[2]);
                    peQBtn.Click += (s, e) =>
                    {
                        var qClicked = s as EmbossedButton;
                        if (qClicked != null)
                        {
                            peArgsTb.Text = (qClicked.Tag as string) ?? "";
                            peSyncQuickStates();
                        }
                    };
                    peQuickButtons.Add(peQBtn);
                    peDlg.Controls.Add(peQBtn);
                    peQuickX += peQW + 4;
                }
                peArgsTb.TextChanged += (s, e) => peSyncQuickStates();
                peSyncQuickStates();

                peArgsRefBtn.Click += (s, e) =>
                {
                    string peChosenSwitch = ShowSilentSwitchReferenceDialog(peDlg, peArgsTb.Text);
                    if (peChosenSwitch != null)
                    {
                        peArgsTb.Text = peChosenSwitch;
                        peSyncQuickStates();
                    }
                };

                var peDescKoLbl = new Label { Left = 24, Top = 474, Width = 248, Height = 18, Text = IsKorean ? "설명 (한글)" : "Description (Korean)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox peDescKoTb;
                var peDescKoWell = CreateStyledInputWell(24, 496, 248, 38, peWorkProg.DescriptionKo ?? "", Font, out peDescKoTb);

                var peDescEnLbl = new Label { Left = 288, Top = 474, Width = 248, Height = 18, Text = IsKorean ? "설명 (영문)" : "Description (English)", BackColor = Palette.Surface, ForeColor = Palette.FgSecondary, Font = SubUiFont };
                TextBox peDescEnTb;
                var peDescEnWell = CreateStyledInputWell(288, 496, 248, 38, peWorkProg.DescriptionEn ?? "", Font, out peDescEnTb);

                var peCheckBox = new CheckBox
                {
                    Left = 24,
                    Top = 552,
                    Width = 280,
                    Height = 24,
                    Checked = peWorkProg.Checked,
                    Cursor = Cursors.Hand,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgPrimary,
                    Text = IsKorean ? "일괄 설치 선택 상태 유지" : "Checked for batch install"
                };

                var peTestRunBtn = new EmbossedButton
                {
                    Left = 24,
                    Top = 594,
                    Width = 152,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    IconEmoji = "\\ud83e\\uddea",
                    IconSize = 14,
                    Font = BoldUiFont,
                    Text = IsKorean ? "테스트 실행 (로그)" : "Test Run (Log)"
                };
                peTestRunBtn.Click += (s, e) =>
                {
                    var peTestCat = peCatCombo.SelectedItem as CategoryComboChoice;
                    string peTestCatId = peTestCat != null ? peTestCat.Id : peWorkProg.CategoryId;
                    var peTestProg = new ProgramDef
                    {
                        Id = peWorkProg.Id,
                        CategoryId = peTestCatId,
                        Emoji = string.IsNullOrWhiteSpace(peCurrentEmoji) ? "\\u2699\\ufe0f" : peCurrentEmoji.Trim(),
                        UseFileIcon = peUseFileIcon,
                        PreferEmojiOnly = pePreferEmojiOnly,
                        NameKo = string.IsNullOrWhiteSpace(peNameKoTb.Text) ? (peExeTb.Text ?? "Test Program").Trim() : peNameKoTb.Text.Trim(),
                        NameEn = string.IsNullOrWhiteSpace(peNameEnTb.Text) ? peNameKoTb.Text.Trim() : peNameEnTb.Text.Trim(),
                        ExeName = NormalizeRelPath(peExeTb.Text),
                        SilentArgs = (peArgsTb.Text ?? "").Trim()
                    };
                    string peTestResolved = peFindDiskFileForPreview();
                    string peTestFallback = ResolveFallbackExePath(peTestProg);
                    string peTestShownPath = !string.IsNullOrEmpty(peTestResolved) ? peTestResolved : peTestFallback;
                    string peTestAppliedArgs = SilentCheck.Checked ? (peTestProg.SilentArgs ?? "") : "";
                    string peTestCmd = "\\"" + peTestShownPath + "\\"" + (string.IsNullOrWhiteSpace(peTestAppliedArgs) ? "" : " " + peTestAppliedArgs.Trim());
                    string peTestTitle = IsKorean ? peTestProg.NameKo : (string.IsNullOrEmpty(peTestProg.NameEn) ? peTestProg.NameKo : peTestProg.NameEn);
                    var peTestEntry = new InstallQueueEntry
                    {
                        Program = peTestProg,
                        ResolvedPath = peTestResolved,
                        SilentArgs = peTestAppliedArgs,
                        UseSilentMode = SilentCheck.Checked,
                        DisplayName = peTestTitle,
                        CommandLine = peTestCmd,
                        Emoji = peTestProg.Emoji,
                        IconBitmap = ShouldUseFileIcon(peTestProg, peTestResolved) ? FileIconStore.GetFileIcon(peTestResolved) : null,
                        Status = "queued",
                        ProgressPercent = 0
                    };
                    using (var peDryDlg = new InstallRunnerDialog(new List<InstallQueueEntry> { peTestEntry }, Palette, IsKorean, true, 0, true))
                    {
                        peDryDlg.ShowDialog(peDlg);
                    }
                };

                var peCancelBtn = new EmbossedButton
                {
                    Left = 362,
                    Top = 594,
                    Width = 82,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    Font = BoldUiFont,
                    Text = IsKorean ? "취소" : "Cancel",
                    DialogResult = DialogResult.Cancel
                };
                var peSaveBtn = new EmbossedButton
                {
                    Left = 454,
                    Top = 594,
                    Width = 82,
                    Height = 36,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 1,
                    Text = IsKorean ? "저장" : "Save",
                    Font = BoldUiFont
                };

                bool peShouldSave = false;
                peSaveBtn.Click += (s, e) =>
                {
                    if (peEmojiTb.Visible)
                    {
                        if (!peUseFileIcon || peEmojiTb.Modified)
                        {
                            peSyncEmojiSelection(peEmojiTb.Text);
                        }
                        peEmojiTb.Visible = false;
                    }
                    if (string.IsNullOrWhiteSpace(peNameKoTb.Text) || string.IsNullOrWhiteSpace(peExeTb.Text))
                    {
                        ShowStyledAlertDialog(
                            peDlg,
                            IsKorean ? "입력 확인" : "Required Fields",
                            IsKorean ? "프로그램명(한글)과 실행 파일명을 입력하세요." : "Please enter both program name and executable path."
                        );
                        return;
                    }
                    peShouldSave = true;
                    peDlg.DialogResult = DialogResult.OK;
                    peDlg.Close();
                };

                peDlg.Controls.AddRange(new Control[]
                {
                    peEmojiLbl, peEmojiWell, peFileIconBtn, peCatLbl, peCatWell,
                    peNameKoLbl, peNameKoWell, peNameEnLbl, peNameEnWell,
                    peExeLbl, peExeWell, peBrowseBtn, peArgsLbl, peArgsRefBtn, peArgsWell,
                    peDescKoLbl, peDescKoWell, peDescEnLbl, peDescEnWell,
                    peCheckBox, peTestRunBtn, peCancelBtn, peSaveBtn
                });
                peDlg.AcceptButton = peSaveBtn;
                peDlg.CancelButton = peCancelBtn;
                peDlg.ShowDialog(this);

                if (peShouldSave)
                {
                    var peSelCat = peCatCombo.SelectedItem as CategoryComboChoice;
                    if (peSelCat != null) peWorkProg.CategoryId = peSelCat.Id;
                    peWorkProg.Emoji = string.IsNullOrWhiteSpace(peCurrentEmoji) ? "\\u2699\\ufe0f" : peCurrentEmoji.Trim();
                    peWorkProg.UseFileIcon = peUseFileIcon;
                    peWorkProg.PreferEmojiOnly = !peUseFileIcon;
                    peWorkProg.IsAutoScanned = false;
                    peWorkProg.NameKo = peNameKoTb.Text.Trim();
                    peWorkProg.NameEn = string.IsNullOrWhiteSpace(peNameEnTb.Text) ? peWorkProg.NameKo : peNameEnTb.Text.Trim();
                    peWorkProg.ExeName = NormalizeRelPath(peExeTb.Text);
                    peWorkProg.SilentArgs = (peArgsTb.Text ?? "").Trim();
                    peWorkProg.DescriptionKo = (peDescKoTb.Text ?? "").Trim();
                    peWorkProg.DescriptionEn = (peDescEnTb.Text ?? "").Trim();
                    peWorkProg.Checked = peCheckBox.Checked;

                    if (peIsNew) Programs.Add(peWorkProg);
                    RefreshResolvedPathsCache();
                    SaveCatalog();
                    RefreshCategories();
                    RefreshGrid();
                    if (StatusLabel != null)
                    {
                        StatusLabel.Text = peIsNew
                            ? (IsKorean
                                ? string.Format("'{0}' 프로그램이 추가되었습니다.", peWorkProg.NameKo)
                                : string.Format("Added '{0}'.", peWorkProg.NameEn))
                            : (IsKorean
                                ? string.Format("'{0}' 프로그램 설정이 저장되었습니다.", peWorkProg.NameKo)
                                : string.Format("Saved '{0}'.", peWorkProg.NameEn));
                    }
                }
            }
        }

        private string ShowSilentSwitchReferenceDialog(IWin32Window ownerWin, string currentArgs)
        {
            Panel srHdrPanel;
            EmbossedButton srCloseXBtn;
            string srSelectedFlag = null;
            string srCurTrim = (currentArgs ?? "").Trim();

            using (var srDlg = CreateStyledModalBase(580, 520, IsKorean ? "무인 설치 스위치 빠른 참조" : "Silent Switch Quick Reference", out srHdrPanel, out srCloseXBtn))
            using (var srTip = new ToolTip())
            {
                srTip.AutoPopDelay = 12000;
                srTip.InitialDelay = 200;
                srTip.ShowAlways = true;

                var srSubLbl = new Label
                {
                    Left = 22,
                    Top = 66,
                    Width = 536,
                    Height = 22,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.FgSecondary,
                    Font = SubUiFont,
                    Text = IsKorean
                        ? "Inno Setup, Nullsoft(NSIS), MSI 등 설치기별 대표 스위치를 선택하면 바로 입력됩니다."
                        : "Pick a preset below to populate the Silent Options box for NSIS, Inno Setup, MSI, and more."
                };

                var srListPanel = new Panel
                {
                    Left = 18,
                    Top = 94,
                    Width = 544,
                    Height = 366,
                    AutoScroll = true,
                    BackColor = Palette.Canvas
                };

                string[][] srRows = new string[][]
                {
                    new string[]
                    {
                        "Nullsoft (NSIS)",
                        "/S",
                        IsKorean ? "7-Zip, 반디집, 팟플레이어, 카카오톡" : "7-Zip, Bandizip, PotPlayer, KakaoTalk",
                        IsKorean ? "반드시 대문자 /S 를 사용하세요 (소문자 /s는 무시됨)." : "Case-sensitive: uppercase /S required (lowercase /s is ignored)."
                    },
                    new string[]
                    {
                        "Inno Setup",
                        "/VERYSILENT /NORESTART",
                        IsKorean ? "VS Code, RocketDock, Uninstall Tool 등" : "VS Code, RocketDock, Uninstall Tool, utilities",
                        IsKorean ? "완전 숨김은 /VERYSILENT, 진행 막대만 보려면 /SILENT 를 사용하세요." : "Use /VERYSILENT for hidden setup or /SILENT for progress bar only."
                    },
                    new string[]
                    {
                        "Windows Installer (.msi)",
                        "/qn /norestart",
                        IsKorean ? "MSI 드라이버 패키지, 기업용 오피스·런타임" : "MSI driver packages, enterprise office & runtimes",
                        IsKorean ? ".msi 파일은 msiexec.exe 로 자동 실행됩니다 (/qb 는 진행 바 표시)." : ".msi launches via msiexec.exe (/qn silent, /qb basic progress)."
                    },
                    new string[]
                    {
                        IsKorean ? "경량 / 전용 Setup (/silent)" : "Lightweight Setup (/silent)",
                        "/silent",
                        IsKorean ? "StartAllBack 등 경량 단일 설치 파일" : "StartAllBack and lightweight standalone setups",
                        IsKorean ? "단독 경량 인스톨러에서 주로 사용되는 무인 스위치입니다." : "Common unattended flag for lightweight standalone installers."
                    },
                    new string[]
                    {
                        "Chrome / Edge / Whale",
                        "/silent /install",
                        "Google Chrome, Microsoft Edge, Naver Whale",
                        IsKorean ? "Chromium 기반 웹 브라우저 공식 설치 파일에 사용합니다." : "Standard flag for Chromium-based browser installers."
                    },
                    new string[]
                    {
                        "InstallShield",
                        "/s",
                        IsKorean ? "InstallShield 기반 Setup.exe 패키지" : "InstallShield-packaged Setup.exe installers",
                        IsKorean ? "내부에 MSI가 포함된 InstallShield 라면 /s /v\\"/qn\\" 도 활용합니다." : "Lowercase /s; if MSI-wrapped, /s /v\\"/qn\\" may be needed."
                    },
                    new string[]
                    {
                        "Mozilla Firefox",
                        "-ms",
                        "Firefox Setup.exe",
                        IsKorean ? "Mozilla Firefox 공식 Windows 설치기 전용 스위치입니다." : "Official Mozilla Firefox Windows installer silent flag."
                    },
                    new string[]
                    {
                        "WiX / .NET Bootstrapper",
                        "/quiet /norestart",
                        IsKorean ? ".NET 런타임, Visual C++ 재배포 패키지" : ".NET Runtimes, Visual C++ Redistributables",
                        IsKorean ? "Microsoft WiX Burn 및 최신 재배포 패키지 표준 스위치입니다." : "Standard quiet flag for WiX Burn and Visual C++ installers."
                    },
                    new string[]
                    {
                        IsKorean ? "포터블 / 스크립트 (.cmd·.bat)" : "Portable / Script (.cmd, .bat)",
                        "",
                        IsKorean ? "AcrobatProPortable, MAS_AIO.cmd 등" : "AcrobatProPortable, MAS_AIO.cmd, etc.",
                        IsKorean ? "설치 과정이 없는 포터블·배치 파일은 옵션을 비워 두어야 합니다." : "Keep empty for portable executables and batch scripts."
                    }
                };

                int srY = 6;
                for (int srIdx = 0; srIdx < srRows.Length; srIdx++)
                {
                    string[] srRow = srRows[srIdx];
                    string srEngine = srRow[0];
                    string srFlag = srRow[1];
                    string srExamples = srRow[2];
                    string srNote = srRow[3];
                    bool srIsCurrent = string.Equals(srCurTrim, srFlag, StringComparison.Ordinal);

                    var srCard = new EmbossedPanel
                    {
                        Left = 6,
                        Top = srY,
                        Width = 512,
                        Height = 72,
                        Radius = 9,
                        IsWell = true,
                        Palette = Palette,
                        ZoneColor = srIsCurrent ? Palette.TintSky : Palette.Surface,
                        CustomBorder = srIsCurrent ? Palette.AccentBlue : Palette.BorderSoft
                    };
                    var srEngineLbl = new Label
                    {
                        Left = 12,
                        Top = 8,
                        Width = 178,
                        Height = 18,
                        BackColor = srIsCurrent ? Palette.TintSky : Palette.Surface,
                        ForeColor = Palette.FgPrimary,
                        Font = BoldUiFont,
                        Text = srEngine
                    };
                    string srShownFlag = string.IsNullOrEmpty(srFlag)
                        ? (IsKorean ? "(비우기 / 인자 없음)" : "(Empty / No flags)")
                        : srFlag;
                    var srFlagLbl = new Label
                    {
                        Left = 194,
                        Top = 7,
                        Width = 224,
                        Height = 20,
                        BackColor = Palette.Well,
                        ForeColor = Palette.AccentEmerald,
                        Font = new Font("Consolas", 8.8f, FontStyle.Bold),
                        TextAlign = ContentAlignment.MiddleLeft,
                        Text = " " + srShownFlag
                    };
                    var srExLbl = new Label
                    {
                        Left = 12,
                        Top = 30,
                        Width = 406,
                        Height = 16,
                        BackColor = srIsCurrent ? Palette.TintSky : Palette.Surface,
                        ForeColor = Palette.FgSecondary,
                        Font = SubUiFont,
                        Text = srExamples
                    };
                    var srNoteLbl = new Label
                    {
                        Left = 12,
                        Top = 48,
                        Width = 406,
                        Height = 16,
                        BackColor = srIsCurrent ? Palette.TintSky : Palette.Surface,
                        ForeColor = Palette.FgSecondary,
                        Font = new Font("Malgun Gothic", 7.6f, FontStyle.Regular),
                        Text = srNote
                    };
                    var srApplyBtn = new EmbossedButton
                    {
                        Left = 426,
                        Top = 18,
                        Width = 74,
                        Height = 34,
                        Radius = 7,
                        Palette = Palette,
                        Variant = srIsCurrent ? 1 : 0,
                        Font = BoldUiFont,
                        Text = srIsCurrent ? (IsKorean ? "적용됨" : "Active") : (IsKorean ? "적용" : "Apply"),
                        Tag = srFlag
                    };
                    srTip.SetToolTip(srCard, srNote);
                    srTip.SetToolTip(srFlagLbl, srNote);
                    srTip.SetToolTip(srApplyBtn, srNote);
                    srApplyBtn.Click += (s, e) =>
                    {
                        var clickedSrBtn = s as EmbossedButton;
                        if (clickedSrBtn != null)
                        {
                            srSelectedFlag = (clickedSrBtn.Tag as string) ?? "";
                            srDlg.DialogResult = DialogResult.OK;
                            srDlg.Close();
                        }
                    };

                    srCard.Controls.AddRange(new Control[] { srEngineLbl, srFlagLbl, srExLbl, srNoteLbl, srApplyBtn });
                    srListPanel.Controls.Add(srCard);
                    srY += 78;
                }

                var srTipLbl = new Label
                {
                    Left = 22,
                    Top = 468,
                    Width = 442,
                    Height = 36,
                    BackColor = Palette.Surface,
                    ForeColor = Palette.AccentBlue,
                    Font = SubUiFont,
                    Text = IsKorean
                        ? "팁: DIE(Detect It Easy) 프로그램으로 .exe를 확인하면 실행 없이 NSIS·Inno Setup 등 설치기 종류를 바로 구분할 수 있습니다."
                        : "Tip: Inspect .exe files with DIE (Detect It Easy) to identify NSIS, Inno Setup, etc. without running them."
                };
                var srCloseBtn = new EmbossedButton
                {
                    Left = 472,
                    Top = 468,
                    Width = 86,
                    Height = 34,
                    Radius = 8,
                    Palette = Palette,
                    Variant = 0,
                    Font = BoldUiFont,
                    Text = IsKorean ? "닫기" : "Close",
                    DialogResult = DialogResult.Cancel
                };

                srDlg.Controls.AddRange(new Control[] { srSubLbl, srListPanel, srTipLbl, srCloseBtn });
                srDlg.CancelButton = srCloseBtn;
                srDlg.ShowDialog(ownerWin ?? this);
            }
            return srSelectedFlag;
        }

        private bool ReorderProgramRelative(string draggedId, string targetId, bool insertAfter)
        {
            if (string.IsNullOrEmpty(draggedId) || string.IsNullOrEmpty(targetId) || draggedId == targetId) return false;
            int srcIdx = Programs.FindIndex(p => p.Id == draggedId);
            int tgtIdx = Programs.FindIndex(p => p.Id == targetId);
            if (srcIdx < 0 || tgtIdx < 0) return false;

            var movedItem = Programs[srcIdx];
            movedItem.CategoryId = Programs[tgtIdx].CategoryId;

            Programs.RemoveAt(srcIdx);
            int nextTgtIdx = Programs.FindIndex(p => p.Id == targetId);
            if (nextTgtIdx < 0)
            {
                Programs.Add(movedItem);
            }
            else
            {
                int destIdx = insertAfter ? nextTgtIdx + 1 : nextTgtIdx;
                if (destIdx > Programs.Count) destIdx = Programs.Count;
                Programs.Insert(destIdx, movedItem);
            }
            return true;
        }

        private bool ReorderCategoryRelative(string draggedCatId, string targetCatId, bool insertAfter)
        {
            if (string.IsNullOrEmpty(draggedCatId) || string.IsNullOrEmpty(targetCatId) || draggedCatId == targetCatId) return false;
            var orderedCats = Categories.OrderBy(c => c.Order).ToList();
            int srcCatIdx = orderedCats.FindIndex(c => c.Id == draggedCatId);
            int tgtCatIdx = orderedCats.FindIndex(c => c.Id == targetCatId);
            if (srcCatIdx < 0 || tgtCatIdx < 0) return false;

            var movedCat = orderedCats[srcCatIdx];
            orderedCats.RemoveAt(srcCatIdx);
            int nextTgtCatIdx = orderedCats.FindIndex(c => c.Id == targetCatId);
            if (nextTgtCatIdx < 0)
            {
                orderedCats.Add(movedCat);
            }
            else
            {
                int destCatIdx = insertAfter ? nextTgtCatIdx + 1 : nextTgtCatIdx;
                if (destCatIdx > orderedCats.Count) destCatIdx = orderedCats.Count;
                orderedCats.Insert(destCatIdx, movedCat);
            }
            for (int ordIdx = 0; ordIdx < orderedCats.Count; ordIdx++)
            {
                orderedCats[ordIdx].Order = ordIdx + 1;
            }
            Categories.Clear();
            Categories.AddRange(orderedCats);
            return true;
        }

        private bool MoveProgramToCategory(string draggedId, string targetCategoryId)
        {
            if (string.IsNullOrEmpty(draggedId) || string.IsNullOrEmpty(targetCategoryId)) return false;
            int mvSrcIdx = Programs.FindIndex(p => p.Id == draggedId);
            if (mvSrcIdx < 0) return false;
            var mvProg = Programs[mvSrcIdx];
            if (mvProg.CategoryId == targetCategoryId) return false;

            mvProg.CategoryId = targetCategoryId;
            Programs.RemoveAt(mvSrcIdx);
            int lastCatIdx = -1;
            for (int kCat = 0; kCat < Programs.Count; kCat++)
            {
                if (Programs[kCat].CategoryId == targetCategoryId) lastCatIdx = kCat;
            }
            if (lastCatIdx >= 0)
            {
                Programs.Insert(lastCatIdx + 1, mvProg);
            }
            else
            {
                Programs.Add(mvProg);
            }
            return true;
        }

        private void UpdatePcScopeButtonLabel()
        {
            if (PcScopeBtn == null) return;
            if (PcSearchScopeMode == 0)
                PcScopeBtn.Text = IsKorean ? "다운로드 등" : "Downloads+";
            else if (PcSearchScopeMode == 1)
                PcScopeBtn.Text = IsKorean ? "전체 드라이브" : "All Drives";
            else
            {
                string leaf = string.IsNullOrEmpty(PcCustomSearchDir) ? "" : Path.GetFileName(PcCustomSearchDir.TrimEnd('\\\\'));
                if (string.IsNullOrEmpty(leaf)) leaf = PcCustomSearchDir;
                PcScopeBtn.Text = string.IsNullOrEmpty(leaf) ? (IsKorean ? "지정 폴더" : "Custom Dir") : leaf;
            }
        }

        private bool PickCustomPcSearchFolder()
        {
            using (var pcDirDlg = new FolderBrowserDialog())
            {
                pcDirDlg.Description = IsKorean ? "검색할 PC 폴더를 선택하세요 (예: 다운로드)" : "Select a PC folder to search (e.g. Downloads)";
                if (!string.IsNullOrEmpty(PcCustomSearchDir) && Directory.Exists(PcCustomSearchDir))
                {
                    pcDirDlg.SelectedPath = PcCustomSearchDir;
                }
                else
                {
                    string dlGuess = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                    if (Directory.Exists(dlGuess)) pcDirDlg.SelectedPath = dlGuess;
                }
                if (pcDirDlg.ShowDialog(this) != DialogResult.OK) return false;
                PcCustomSearchDir = pcDirDlg.SelectedPath;
                PcSearchScopeMode = 2;
                UpdatePcScopeButtonLabel();
                return true;
            }
        }

        private void ClearPcSearchResults()
        {
            PcSearchTicket++;
            PcSearchBusy = false;
            PcLastSearchQuery = "";
            if (PcSearchBox != null)
            {
                PcSearchBox.Text = "";
                if (PcSearchPlaceholderLabel != null)
                {
                    PcSearchPlaceholderLabel.Visible = !PcSearchBox.Focused;
                }
            }
            if (PcSearchBtn != null)
            {
                PcSearchBtn.Text = IsKorean ? "PC 검색" : "Search PC";
            }
            PcFoundItems.Clear();
            if (PcResultsList != null) PcResultsList.Items.Clear();
            if (PcResultsPanel != null) PcResultsPanel.Visible = false;
            if (PcResultsSpacer != null) PcResultsSpacer.Visible = false;
            LayoutResponsiveControls();
        }

        private List<string> GetPcSearchRoots()
        {
            var roots = new List<string>();
            if (PcSearchScopeMode == 2 && !string.IsNullOrEmpty(PcCustomSearchDir) && Directory.Exists(PcCustomSearchDir))
            {
                roots.Add(PcCustomSearchDir);
                return roots;
            }
            if (PcSearchScopeMode == 1)
            {
                foreach (var drv in DriveInfo.GetDrives())
                {
                    try
                    {
                        if (drv.IsReady && (drv.DriveType == DriveType.Fixed || drv.DriveType == DriveType.Removable))
                        {
                            roots.Add(drv.RootDirectory.FullName);
                        }
                    }
                    catch { }
                }
                return roots;
            }
            string userProf = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            string[] candidates = new string[]
            {
                Path.Combine(userProf, "Downloads"),
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
            };
            for (int ci = 0; ci < candidates.Length; ci++)
            {
                if (!string.IsNullOrEmpty(candidates[ci]) && Directory.Exists(candidates[ci]) &&
                    !roots.Any(r => string.Equals(r, candidates[ci], StringComparison.OrdinalIgnoreCase)))
                {
                    roots.Add(candidates[ci]);
                }
            }
            return roots;
        }

        private static bool ShouldSkipPcDir(string fullDir)
        {
            string leaf = (Path.GetFileName(fullDir) ?? "").ToLowerInvariant();
            if (leaf == "$recycle.bin" || leaf == "system volume information" || leaf == "windows" ||
                leaf == "winsxs" || leaf == "node_modules" || leaf == ".git" || leaf == "appdata" ||
                leaf == "programdata" || leaf == "recovery" || leaf == "$windows.~bt")
            {
                return true;
            }
            return false;
        }

        private void StartPcSearchAsync()
        {
            string query = (PcSearchBox != null ? PcSearchBox.Text : "").Trim();
            if (PcSearchScopeMode == 1 && string.IsNullOrEmpty(query))
            {
                ShowStyledAlertDialog(
                    this,
                    IsKorean ? "검색어 입력" : "Enter Search Keyword",
                    IsKorean ? "전체 드라이브 검색 시 찾을 프로그램명이나 파일명을 입력하세요." : "Please enter a program or filename when searching all drives."
                );
                if (PcSearchBox != null) PcSearchBox.Focus();
                return;
            }

            List<string> searchRoots = GetPcSearchRoots();
            if (searchRoots.Count == 0) return;

            int ticket = ++PcSearchTicket;
            PcSearchBusy = true;
            if (PcSearchBtn != null) PcSearchBtn.Text = IsKorean ? "검색 중..." : "Searching...";
            if (PcResultsPanel != null) PcResultsPanel.Visible = true;
            if (PcResultsSpacer != null) PcResultsSpacer.Visible = true;
            if (PcClearBtn != null) PcClearBtn.Visible = true;
            if (PcResultsHintLabel != null)
            {
                PcResultsHintLabel.Text = IsKorean
                    ? "내 PC에서 일치하는 설치 폴더 및 실행 파일을 검색하고 있습니다..."
                    : "Searching your PC for matching installer folders and executables...";
            }
            LayoutResponsiveControls();

            int maxDepth = (PcSearchScopeMode == 1) ? 4 : 5;
            string qLower = query.ToLowerInvariant();

            System.Threading.ThreadPool.QueueUserWorkItem(_ =>
            {
                var foundList = new List<PcFoundEntry>();
                var seenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                var queue = new Queue<KeyValuePair<string, int>>();
                for (int ri = 0; ri < searchRoots.Count; ri++)
                {
                    queue.Enqueue(new KeyValuePair<string, int>(searchRoots[ri], 0));
                }

                while (queue.Count > 0 && foundList.Count < 80)
                {
                    if (ticket != PcSearchTicket) return;
                    var node = queue.Dequeue();
                    string curDir = node.Key;
                    int curDepth = node.Value;

                    string[] subDirs = null;
                    try { subDirs = Directory.GetDirectories(curDir); } catch { subDirs = null; }
                    if (subDirs != null)
                    {
                        for (int di = 0; di < subDirs.Length && foundList.Count < 80; di++)
                        {
                            if (ticket != PcSearchTicket) return;
                            string subD = subDirs[di];
                            if (ShouldSkipPcDir(subD)) continue;
                            string subLeaf = Path.GetFileName(subD);
                            if (!string.IsNullOrEmpty(qLower) && subLeaf.ToLowerInvariant().Contains(qLower))
                            {
                                string pickedDirExe = PickBestExecutable(subD, BuildKeywords(subLeaf), subLeaf, 2);
                                if (!string.IsNullOrEmpty(pickedDirExe) && seenPaths.Add(subD))
                                {
                                    foundList.Add(new PcFoundEntry
                                    {
                                        Kind = "DIR",
                                        DisplayName = subLeaf,
                                        FullPath = subD,
                                        MainExePath = pickedDirExe
                                    });
                                }
                            }
                            if (curDepth + 1 < maxDepth)
                            {
                                queue.Enqueue(new KeyValuePair<string, int>(subD, curDepth + 1));
                            }
                        }
                    }

                    string[] files = null;
                    try { files = Directory.GetFiles(curDir); } catch { files = null; }
                    if (files != null)
                    {
                        for (int fi = 0; fi < files.Length && foundList.Count < 80; fi++)
                        {
                            if (ticket != PcSearchTicket) return;
                            string fPath = files[fi];
                            if (!HasExecutableExt(fPath)) continue;
                            string fName = Path.GetFileName(fPath);
                            string fStem = Path.GetFileNameWithoutExtension(fName);
                            if (IsUnwantedHelperExe(fStem, "")) continue;
                            if (string.IsNullOrEmpty(qLower) || fName.ToLowerInvariant().Contains(qLower))
                            {
                                if (seenPaths.Add(fPath))
                                {
                                    foundList.Add(new PcFoundEntry
                                    {
                                        Kind = "FILE",
                                        DisplayName = fName,
                                        FullPath = fPath,
                                        MainExePath = fPath
                                    });
                                }
                            }
                        }
                    }
                }

                try
                {
                    if (!IsDisposed)
                    {
                        BeginInvoke(new Action(() => PopulatePcSearchResults(ticket, query, foundList)));
                    }
                }
                catch { }
            });
        }

        private void UpdatePcResultsLocalization()
        {
            if (PcResultsList != null)
            {
                for (int lvIdx = 0; lvIdx < PcResultsList.Items.Count; lvIdx++)
                {
                    ListViewItem lvRow = PcResultsList.Items[lvIdx];
                    PcFoundEntry rowEntry = lvRow.Tag as PcFoundEntry;
                    if (rowEntry != null && lvRow.SubItems.Count >= 2)
                    {
                        lvRow.SubItems[1].Text = (rowEntry.Kind == "DIR")
                            ? (IsKorean ? "[폴더]" : "[Folder]")
                            : (IsKorean ? "[파일]" : "[File]");
                    }
                }
            }
            if (PcResultsHintLabel == null) return;
            if (PcSearchBusy)
            {
                PcResultsHintLabel.Text = IsKorean
                    ? "내 PC에서 일치하는 설치 폴더 및 실행 파일을 검색하고 있습니다..."
                    : "Searching your PC for matching installer folders and executables...";
                return;
            }
            if (PcFoundItems.Count == 0)
            {
                string qDisp = string.IsNullOrEmpty(PcLastSearchQuery) ? "*" : PcLastSearchQuery;
                PcResultsHintLabel.Text = IsKorean
                    ? string.Format("'{0}'에 해당하는 설치 폴더나 실행 파일을 찾지 못했습니다.", qDisp)
                    : string.Format("No matching installer folders or files found for '{0}'.", qDisp);
            }
            else
            {
                PcResultsHintLabel.Text = IsKorean
                    ? string.Format("검색 결과 {0}개 — 항목을 상단 '퀵 필터' 또는 좌측 '서브폴더'로 드래그 앤 드롭하세요 (더블클릭: 현재 분류에 추가)", PcFoundItems.Count)
                    : string.Format("Found {0} item(s) — drag onto top 'Quick Filter' or left 'Subfolders' (double-click to add to active)", PcFoundItems.Count);
            }
        }

        private void PopulatePcSearchResults(int ticket, string query, List<PcFoundEntry> results)
        {
            if (ticket != PcSearchTicket) return;
            PcSearchBusy = false;
            PcLastSearchQuery = query ?? "";
            if (PcSearchBtn != null) PcSearchBtn.Text = IsKorean ? "PC 검색" : "Search PC";
            PcFoundItems.Clear();
            PcFoundItems.AddRange(results);

            if (PcResultsList == null || PcResultsIcons == null) return;
            PcResultsList.BeginUpdate();
            PcResultsList.Items.Clear();
            PcResultsIcons.Images.Clear();

            for (int i = 0; i < results.Count; i++)
            {
                PcFoundEntry entry = results[i];
                int imgIndex = -1;
                try
                {
                    Image icoImg = FileIconStore.GetFileIcon(entry.MainExePath);
                    if (icoImg != null)
                    {
                        PcResultsIcons.Images.Add(icoImg);
                        imgIndex = PcResultsIcons.Images.Count - 1;
                    }
                }
                catch { }

                string typeText = (entry.Kind == "DIR")
                    ? (IsKorean ? "[폴더]" : "[Folder]")
                    : (IsKorean ? "[파일]" : "[File]");
                var lvItem = new ListViewItem(new string[] { entry.DisplayName, typeText, entry.FullPath });
                lvItem.Tag = entry;
                if (imgIndex >= 0) lvItem.ImageIndex = imgIndex;
                PcResultsList.Items.Add(lvItem);
            }
            PcResultsList.EndUpdate();

            UpdatePcResultsLocalization();
            LayoutResponsiveControls();
        }

        private static void ClearReadOnlyAttributes(string targetPath)
        {
            if (File.Exists(targetPath))
            {
                FileAttributes fAttrs = File.GetAttributes(targetPath);
                if ((fAttrs & FileAttributes.ReadOnly) == FileAttributes.ReadOnly)
                {
                    File.SetAttributes(targetPath, fAttrs & ~FileAttributes.ReadOnly);
                }
                return;
            }
            if (!Directory.Exists(targetPath)) return;
            foreach (string roFile in Directory.GetFiles(targetPath))
            {
                FileAttributes roAttrs = File.GetAttributes(roFile);
                if ((roAttrs & FileAttributes.ReadOnly) == FileAttributes.ReadOnly)
                {
                    File.SetAttributes(roFile, roAttrs & ~FileAttributes.ReadOnly);
                }
            }
            foreach (string roSubDir in Directory.GetDirectories(targetPath))
            {
                ClearReadOnlyAttributes(roSubDir);
            }
            FileAttributes dAttrs = File.GetAttributes(targetPath);
            if ((dAttrs & FileAttributes.ReadOnly) == FileAttributes.ReadOnly)
            {
                File.SetAttributes(targetPath, dAttrs & ~FileAttributes.ReadOnly);
            }
        }

        private static void CopyDirectoryRecursive(string sourceDir, string destDir)
        {
            Directory.CreateDirectory(destDir);
            foreach (string file in Directory.GetFiles(sourceDir))
            {
                string destFile = Path.Combine(destDir, Path.GetFileName(file));
                File.Copy(file, destFile, true);
            }
            foreach (string subDir in Directory.GetDirectories(sourceDir))
            {
                string destSub = Path.Combine(destDir, Path.GetFileName(subDir));
                CopyDirectoryRecursive(subDir, destSub);
            }
        }

        private bool ImportPcPathIntoCategory(string sourcePath, CategoryDef targetCat)
        {
            if (string.IsNullOrWhiteSpace(sourcePath) || targetCat == null) return false;
            string cleanSrc = sourcePath.Trim();
            bool isDir = Directory.Exists(cleanSrc);
            bool isFile = !isDir && File.Exists(cleanSrc);
            if (!isDir && !isFile) return false;

            if (PathBox != null) BaseInstallerDir = PathBox.Text;
            bool moveAndDeleteOriginal = (PcCopyCheck != null && PcCopyCheck.Checked);
            string pcRootDir = ResolveRootCandidate(BaseInstallerDir);
            if (moveAndDeleteOriginal && !string.IsNullOrEmpty(pcRootDir) && !Directory.Exists(pcRootDir))
            {
                try { Directory.CreateDirectory(pcRootDir); } catch { }
            }
            string pcCatDiskDir = (!string.IsNullOrEmpty(pcRootDir) && Directory.Exists(pcRootDir))
                ? (FindCategoryDirInRoot(pcRootDir, targetCat) ?? Path.Combine(pcRootDir, targetCat.FolderName))
                : "";

            string progTitle = "";
            string resolvedExeFull = "";
            string exeNameForCatalog = "";
            bool movedAndDeleted = false;

            if (isDir)
            {
                string dirLeaf = Path.GetFileName(cleanSrc.TrimEnd('\\\\'));
                if (string.IsNullOrEmpty(dirLeaf)) dirLeaf = cleanSrc;
                string pickedExe = PickBestExecutable(cleanSrc, BuildKeywords(dirLeaf), dirLeaf, 3);
                if (string.IsNullOrEmpty(pickedExe))
                {
                    ShowStyledAlertDialog(
                        this,
                        IsKorean ? "실행 파일 없음" : "No Installer Found",
                        IsKorean ? "선택한 폴더 안에서 설치 실행 파일(.exe/.msi/.bat)을 찾지 못했습니다." : "No executable installer was found inside the dropped folder."
                    );
                    return false;
                }
                progTitle = dirLeaf;
                resolvedExeFull = pickedExe;

                if (moveAndDeleteOriginal && !string.IsNullOrEmpty(pcCatDiskDir))
                {
                    string destAppDir = Path.Combine(pcCatDiskDir, dirLeaf);
                    string srcDirNorm = cleanSrc.TrimEnd('\\\\');
                    string destDirNorm = destAppDir.TrimEnd('\\\\');
                    string relInDir = GetRelativeSubPath(cleanSrc, pickedExe);

                    if (string.Equals(srcDirNorm, destDirNorm, StringComparison.OrdinalIgnoreCase))
                    {
                        exeNameForCatalog = dirLeaf + "\\\\" + relInDir;
                        resolvedExeFull = pickedExe;
                    }
                    else if (destDirNorm.StartsWith(srcDirNorm + "\\\\", StringComparison.OrdinalIgnoreCase))
                    {
                        exeNameForCatalog = pickedExe;
                    }
                    else
                    {
                        try
                        {
                            Directory.CreateDirectory(pcCatDiskDir);
                            CopyDirectoryRecursive(cleanSrc, destAppDir);
                            string movedExeCheck = Path.Combine(destAppDir, relInDir);
                            if (Directory.Exists(destAppDir) && File.Exists(movedExeCheck))
                            {
                                ClearReadOnlyAttributes(cleanSrc);
                                Directory.Delete(cleanSrc, true);
                                movedAndDeleted = !Directory.Exists(cleanSrc);
                            }
                            exeNameForCatalog = dirLeaf + "\\\\" + relInDir;
                            resolvedExeFull = movedExeCheck;
                        }
                        catch (Exception pcDirEx)
                        {
                            if (Directory.Exists(destAppDir))
                            {
                                exeNameForCatalog = dirLeaf + "\\\\" + relInDir;
                                resolvedExeFull = Path.Combine(destAppDir, relInDir);
                            }
                            else
                            {
                                exeNameForCatalog = pickedExe;
                            }
                            ShowStyledAlertDialog(
                                this,
                                IsKorean ? "폴더 이동 / 원본 삭제 오류" : "Move / Delete Original Error",
                                pcDirEx.Message
                            );
                        }
                    }
                }
                else if (!string.IsNullOrEmpty(pcCatDiskDir) && pickedExe.StartsWith(pcCatDiskDir.TrimEnd('\\\\') + "\\\\", StringComparison.OrdinalIgnoreCase))
                {
                    exeNameForCatalog = GetRelativeSubPath(pcCatDiskDir, pickedExe);
                }
                else
                {
                    exeNameForCatalog = pickedExe;
                }
            }
            else
            {
                if (!HasExecutableExt(cleanSrc))
                {
                    ShowStyledAlertDialog(
                        this,
                        IsKorean ? "지원되지 않는 파일" : "Unsupported File",
                        IsKorean ? ".exe, .msi, .bat, .cmd 파일 또는 설치 폴더만 추가할 수 있습니다." : "Only .exe, .msi, .bat, .cmd files or installer folders can be dropped."
                    );
                    return false;
                }
                string fileLeaf = Path.GetFileName(cleanSrc);
                progTitle = Path.GetFileNameWithoutExtension(fileLeaf);
                resolvedExeFull = cleanSrc;

                if (moveAndDeleteOriginal && !string.IsNullOrEmpty(pcCatDiskDir))
                {
                    string destFilePath = Path.Combine(pcCatDiskDir, fileLeaf);
                    if (string.Equals(cleanSrc, destFilePath, StringComparison.OrdinalIgnoreCase))
                    {
                        exeNameForCatalog = fileLeaf;
                        resolvedExeFull = destFilePath;
                    }
                    else
                    {
                        try
                        {
                            Directory.CreateDirectory(pcCatDiskDir);
                            File.Copy(cleanSrc, destFilePath, true);
                            if (File.Exists(destFilePath))
                            {
                                ClearReadOnlyAttributes(cleanSrc);
                                File.Delete(cleanSrc);
                                movedAndDeleted = !File.Exists(cleanSrc);
                            }
                            exeNameForCatalog = fileLeaf;
                            resolvedExeFull = destFilePath;
                        }
                        catch (Exception pcFileEx)
                        {
                            if (File.Exists(destFilePath))
                            {
                                exeNameForCatalog = fileLeaf;
                                resolvedExeFull = destFilePath;
                            }
                            else
                            {
                                exeNameForCatalog = cleanSrc;
                            }
                            ShowStyledAlertDialog(
                                this,
                                IsKorean ? "파일 이동 / 원본 삭제 오류" : "Move / Delete Original Error",
                                pcFileEx.Message
                            );
                        }
                    }
                }
                else if (!string.IsNullOrEmpty(pcCatDiskDir) && cleanSrc.StartsWith(pcCatDiskDir.TrimEnd('\\\\') + "\\\\", StringComparison.OrdinalIgnoreCase))
                {
                    exeNameForCatalog = GetRelativeSubPath(pcCatDiskDir, cleanSrc);
                }
                else
                {
                    exeNameForCatalog = cleanSrc;
                }
            }

            ProgramDef existingProg = Programs.FirstOrDefault(p =>
                p.CategoryId == targetCat.Id &&
                NormalizeRelPath(p.ExeName).Equals(NormalizeRelPath(exeNameForCatalog), StringComparison.OrdinalIgnoreCase));
            if (existingProg == null)
            {
                existingProg = new ProgramDef
                {
                    Id = "prog-" + Guid.NewGuid().ToString("N").Substring(0, 6),
                    CategoryId = targetCat.Id,
                    Emoji = GuessSmartEmoji(progTitle, resolvedExeFull),
                    NameKo = progTitle,
                    NameEn = progTitle,
                    ExeName = exeNameForCatalog,
                    SilentArgs = "",
                    DescriptionKo = movedAndDeleted ? exeNameForCatalog : cleanSrc,
                    DescriptionEn = movedAndDeleted ? exeNameForCatalog : cleanSrc,
                    Checked = true,
                    UseFileIcon = true,
                    IsAutoScanned = true
                };
                Programs.Add(existingProg);
            }
            else
            {
                existingProg.Checked = true;
                existingProg.UseFileIcon = true;
            }

            if (movedAndDeleted)
            {
                for (int pcRemIdx = PcFoundItems.Count - 1; pcRemIdx >= 0; pcRemIdx--)
                {
                    if (string.Equals(PcFoundItems[pcRemIdx].FullPath.TrimEnd('\\\\'), cleanSrc.TrimEnd('\\\\'), StringComparison.OrdinalIgnoreCase))
                    {
                        PcFoundItems.RemoveAt(pcRemIdx);
                    }
                }
                if (PcResultsList != null)
                {
                    for (int pcLvRem = PcResultsList.Items.Count - 1; pcLvRem >= 0; pcLvRem--)
                    {
                        PcFoundEntry lvTagEntry = PcResultsList.Items[pcLvRem].Tag as PcFoundEntry;
                        if (lvTagEntry != null && string.Equals(lvTagEntry.FullPath.TrimEnd('\\\\'), cleanSrc.TrimEnd('\\\\'), StringComparison.OrdinalIgnoreCase))
                        {
                            PcResultsList.Items.RemoveAt(pcLvRem);
                        }
                    }
                }
                UpdatePcResultsLocalization();
            }

            RefreshResolvedPathsCache();
            SaveCatalog();
            RefreshCategories();
            RefreshGrid();
            if (StatusLabel != null)
            {
                if (movedAndDeleted)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("'{0}' 항목을 '{1}' 폴더로 이동(원본 삭제)했습니다.", progTitle, GetCatTitle(targetCat))
                        : string.Format("Moved '{0}' to '{1}' (original removed).", progTitle, GetCatTitle(targetCat));
                }
                else
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("'{0}' 항목을 '{1}' 카테고리에 추가했습니다.", progTitle, GetCatTitle(targetCat))
                        : string.Format("Added '{0}' to '{1}'.", progTitle, GetCatTitle(targetCat));
                }
            }
            return true;
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LauncherForm());
        }
    }
}
`;
}

export function generatePowerShellLauncher(
  config: LauncherConfig,
  defaultTheme: ThemeMode,
  defaultLang: Language
): string {
  return `# WinAppSetupLauncher.ps1 — Instant PowerShell GUI Launcher for Windows & Windows PE
# Right-click -> Run with PowerShell (or run: powershell -ExecutionPolicy Bypass -File WinAppSetupLauncher.ps1)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$BaseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigFile = Join-Path $BaseDir "launcher-config.json"
$InstallersRoot = Join-Path $BaseDir "Installers"

if (Test-Path $ConfigFile) {
    $Config = Get-Content -Path $ConfigFile -Raw -Encoding UTF8 | ConvertFrom-Json
} else {
    [System.Windows.Forms.MessageBox]::Show("launcher-config.json not found.")
    exit
}

if (-not (Test-Path $InstallersRoot)) {
    if ($Config.rootFolder -and (Test-Path $Config.rootFolder)) {
        $InstallersRoot = $Config.rootFolder
    } elseif ($Config.categories.Count -gt 0 -and (Test-Path (Join-Path $BaseDir $Config.categories[0].folderName))) {
        $InstallersRoot = $BaseDir
    }
}

$IsDark = ("${defaultTheme}" -eq "dark")
$IsKo = ("${defaultLang}" -eq "ko")
if ($Config.defaultTheme) { $IsDark = ($Config.defaultTheme -eq "dark") }
if ($Config.defaultLanguage) { $IsKo = ($Config.defaultLanguage -eq "ko") }

function Normalize-Token([string]$Text) {
    if ([string]::IsNullOrEmpty($Text)) { return "" }
    return ($Text.ToLowerInvariant() -replace '[^\\p{L}\\p{Nd}]', '')
}

function Pick-BestExeInFolder([string]$FolderPath, [string[]]$Keywords) {
    if (-not (Test-Path $FolderPath)) { return $null }
    $cands = Get-ChildItem -Path $FolderPath -File -Recurse -ErrorAction SilentlyContinue | Where-Object {
        $_.Extension -match '^\\.(exe|msi|bat|cmd)$'
    }
    if (-not $cands) { return $null }
    $bestPath = $null
    $bestScore = -999999
    foreach ($c in $cands) {
        $stem = [System.IO.Path]::GetFileNameWithoutExtension($c.Name).ToLowerInvariant()
        $tok = Normalize-Token $stem
        $score = 0
        if ($c.DirectoryName -eq $FolderPath) { $score += 200 }
        if ($stem -match 'unins|uninstall|uninst|cleanup|crash|updater|vcredist|dotnet|dxsetup|redist') { $score -= 1000 }
        if ($c.FullName.ToLowerInvariant() -match '\\\\(packages|resources|redist|support|3rdparty)\\\\') { $score -= 350 }
        foreach ($kw in $Keywords) {
            if ($tok -eq $kw) { $score += 450 }
            elseif ($kw.Length -ge 3 -and $tok.Length -ge 3 -and ($tok.Contains($kw) -or $kw.Contains($tok))) { $score += 300 }
        }
        if ($stem -match '^(setup|set-up|install|installer|autorun|autoplay|launcher|start|run|portable)$') { $score += 240 }
        elseif ($stem -match 'setup|install|portable|launcher') { $score += 140 }
        if ($c.Extension -ieq '.exe') { $score += 70 } elseif ($c.Extension -ieq '.msi') { $score += 50 } else { $score += 25 }
        if ($score -gt $bestScore) {
            $bestScore = $score
            $bestPath = $c.FullName
        }
    }
    return $bestPath
}

function Resolve-WinAppExe($Prog, $Cat) {
    $rawExe = if ($Prog.exeName) { $Prog.exeName.Trim().Replace('/', '\\').Trim('\\') } else { "" }
    $catDir = if ($Cat) { Join-Path $InstallersRoot $Cat.folderName } else { $InstallersRoot }
    $stem = if ($rawExe) { [System.IO.Path]::GetFileNameWithoutExtension([System.IO.Path]::GetFileName($rawExe)) } else { "" }
    $noiseSet = @('setup', 'install', 'installer', 'portable', 'exe', 'msi', 'bat', 'cmd', 'x64', 'x86', 'win64', 'win32', 'the', 'and', 'for', 'app', 'tool', 'pc', '2d', '3d')
    $kwRawList = New-Object System.Collections.Generic.List[string]
    foreach ($srcText in @($Prog.nameKo, $Prog.nameEn, $stem)) {
        if ([string]::IsNullOrWhiteSpace($srcText)) { continue }
        $wholeNorm = Normalize-Token $srcText
        if ($wholeNorm.Length -ge 2 -and ($noiseSet -notcontains $wholeNorm) -and (-not $kwRawList.Contains($wholeNorm))) { $kwRawList.Add($wholeNorm) }
        foreach ($piece in ($srcText -split '[\\s_\\-\\(\\)\\[\\]\\.,/\\\\]+')) {
            $pNorm = Normalize-Token $piece
            if ($pNorm.Length -ge 2 -and ($noiseSet -notcontains $pNorm) -and (-not $kwRawList.Contains($pNorm))) { $kwRawList.Add($pNorm) }
        }
    }
    $kws = $kwRawList.ToArray()

    if ($rawExe) {
        $direct = Join-Path $catDir $rawExe
        if (Test-Path $direct -PathType Leaf) { return $direct }
        if (Test-Path $direct -PathType Container) {
            $pickedDir = Pick-BestExeInFolder $direct $kws
            if ($pickedDir) { return $pickedDir }
        }
    }
    if (Test-Path $catDir -PathType Container) {
        $subDirs = Get-ChildItem -Path $catDir -Directory -ErrorAction SilentlyContinue
        foreach ($sd in $subDirs) {
            $sdTok = Normalize-Token $sd.Name
            foreach ($kw in $kws) {
                if ($sdTok -eq $kw -or ($kw.Length -ge 3 -and $sdTok.Length -ge 3 -and ($sdTok.Contains($kw) -or $kw.Contains($sdTok))) -or ($kw.Length -eq 2 -and $sdTok.StartsWith($kw))) {
                    $pickedSub = Pick-BestExeInFolder $sd.FullName $kws
                    if ($pickedSub) { return $pickedSub }
                }
            }
        }
        $leaf = if ($rawExe) { [System.IO.Path]::GetFileName($rawExe) } else { "" }
        $isGenericLeaf = $leaf -match '^(setup|set-up|install|installer|autorun|autoplay|launcher|start|run|portable)\\.(exe|msi|bat|cmd)$'
        if ($leaf -and -not $isGenericLeaf) {
            $exactNested = Get-ChildItem -Path $catDir -File -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.Name -ieq $leaf } | Select-Object -First 1
            if ($exactNested) { return $exactNested.FullName }
        }
        $matchedCatFiles = Get-ChildItem -Path $catDir -File -Recurse -ErrorAction SilentlyContinue | Where-Object {
            $_.Extension -match '^\\.(exe|msi|bat|cmd)$' -and $_.BaseName -notmatch 'unins|uninstall|uninst|cleanup|crash|updater|vcredist|dotnet|dxsetup|redist'
        }
        foreach ($cf in $matchedCatFiles) {
            $cfTok = Normalize-Token $cf.BaseName
            foreach ($kw in $kws) {
                if ($cfTok -eq $kw -or ($kw.Length -ge 3 -and $cfTok.Length -ge 3 -and ($cfTok.Contains($kw) -or $kw.Contains($cfTok))) -or ($kw.Length -eq 2 -and $cfTok.StartsWith($kw))) {
                    return $cf.FullName
                }
            }
        }
    }
    return $null
}

$CanvasBg = if ($IsDark) { [System.Drawing.Color]::FromArgb(6, 10, 20) } else { [System.Drawing.Color]::FromArgb(238, 242, 247) }
$HeaderBg = if ($IsDark) { [System.Drawing.Color]::FromArgb(16, 25, 45) } else { [System.Drawing.Color]::White }
$SurfaceBg = if ($IsDark) { [System.Drawing.Color]::FromArgb(16, 25, 45) } else { [System.Drawing.Color]::White }
$FgColor = if ($IsDark) { [System.Drawing.Color]::FromArgb(248, 250, 252) } else { [System.Drawing.Color]::FromArgb(15, 23, 42) }

$Form = New-Object System.Windows.Forms.Form
$Form.Text = if ($IsKo) { "WinAppSetup 통합 설치 런처 (PE 에디션)" } else { "WinAppSetup Launcher (PE Edition)" }
$Form.Size = New-Object System.Drawing.Size(980, 660)
$Form.StartPosition = "CenterScreen"
$Form.BackColor = $CanvasBg
$Form.ForeColor = $FgColor
$Form.Font = New-Object System.Drawing.Font("Malgun Gothic", 9.5)

$Header = New-Object System.Windows.Forms.Panel
$Header.Dock = "Top"
$Header.Height = 56
$Header.Width = 964
$Header.BackColor = $HeaderBg

$TitleLbl = New-Object System.Windows.Forms.Label
$TitleLbl.Text = if ($IsKo) { "WinAppSetup 통합 설치 런처" } else { "WinAppSetup All-in-One Launcher" }
$TitleLbl.Font = New-Object System.Drawing.Font("Malgun Gothic", 12, [System.Drawing.FontStyle]::Bold)
$TitleLbl.Left = 16
$TitleLbl.Top = 16
$TitleLbl.Width = 360
$TitleLbl.ForeColor = $FgColor

$BtnHelp = New-Object System.Windows.Forms.Button
$BtnHelp.Text = if ($IsKo) { "❓ 도움말" } else { "❓ Help" }
$BtnHelp.Width = 110
$BtnHelp.Height = 32
$BtnHelp.Left = 838
$BtnHelp.Top = 12
$BtnHelp.Anchor = "Top, Right"
$BtnHelp.FlatStyle = "Flat"
$BtnHelp.Cursor = [System.Windows.Forms.Cursors]::Hand
$BtnHelp.BackColor = [System.Drawing.Color]::FromArgb(139, 92, 246)
$BtnHelp.ForeColor = [System.Drawing.Color]::White
$BtnHelp.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(124, 58, 237)
$BtnHelp.FlatAppearance.MouseOverBackColor = [System.Drawing.Color]::FromArgb(167, 139, 250)
$BtnHelp.FlatAppearance.MouseDownBackColor = [System.Drawing.Color]::FromArgb(109, 40, 217)
$BtnHelp.Add_Click({
    $msg = if ($IsKo) {
        "1. Installers\\1. 브라우저 ~ 6. 유틸리티 폴더에 단일 파일이나 프로그램 폴더를 넣습니다.\`n2. 설치할 프로그램을 체크한 뒤 [선택 항목 설치 실행]을 누르세요.\`n3. 단일·포터블·폴더 내 실행 파일을 자동으로 찾아 무인 설치 인자와 함께 실행합니다."
    } else {
        "1. Place standalone files or program folders inside Installers\\1. ... ~ 6. ... subfolders.\`n2. Check the apps you want and click [Install Selected].\`n3. Single files and folder-packaged installers are resolved automatically."
    }
    [System.Windows.Forms.MessageBox]::Show($msg, "WinAppSetup Help")
})

$Header.Controls.Add($TitleLbl)
$Header.Controls.Add($BtnHelp)

$List = New-Object System.Windows.Forms.CheckedListBox
$List.Dock = "Fill"
$List.CheckOnClick = $true
$List.BackColor = $SurfaceBg
$List.ForeColor = $FgColor
$List.BorderStyle = "None"

$CategoryMap = @{}
foreach ($c in $Config.categories) { $CategoryMap[$c.id] = $c }

function Resolve-PowerShellCatName($Cat) {
    if ($IsKo) { return $Cat.nameKo }
    $en = if ($Cat.nameEn) { $Cat.nameEn.Trim() } else { "" }
    $ko = if ($Cat.nameKo) { $Cat.nameKo.Trim() } else { "" }
    if ($en -and ($en -notmatch '[\\uAC00-\\uD7A3\\u3131-\\u318E]') -and ($en -ine $ko)) { return $en }
    if ($ko -match '보안.*인증|인증.*보안|인증툴|인증') { return "Security & Certify" }
    if ($ko -match '브라우저') { return "Browser" }
    if ($ko -match '드라이버') { return "Drivers" }
    if ($ko -match '오피스') { return "Office" }
    if ($ko -match '그래픽') { return "Graphics" }
    if ($ko -match '가상머신') { return "Virtual Machine" }
    if ($ko -match '유틸리티') { return "Utilities" }
    if ($en) { return $en }
    return $ko
}

foreach ($p in $Config.programs) {
    $cat = $CategoryMap[$p.categoryId]
    $catEm = if ($cat.emoji) { $cat.emoji } else { "📁" }
    $catName = Resolve-PowerShellCatName $cat
    $progEm = if ($p.emoji) { $p.emoji } else { "⚙️" }
    $progName = if ($IsKo) { $p.nameKo } else { $p.nameEn }
    $label = "[$catEm $catName] $progEm $progName ($($p.exeName))"
    $idx = $List.Items.Add($label, $p.checked)
}

$Bottom = New-Object System.Windows.Forms.Panel
$Bottom.Dock = "Bottom"
$Bottom.Height = 56
$Bottom.BackColor = $HeaderBg

$BtnInstall = New-Object System.Windows.Forms.Button
$BtnInstall.Text = if ($IsKo) { "▶ 선택 항목 설치 실행" } else { "▶ Install Selected" }
$BtnInstall.Width = 210
$BtnInstall.Height = 36
$BtnInstall.Left = 16
$BtnInstall.Top = 10
$BtnInstall.FlatStyle = "Flat"
$BtnInstall.Cursor = [System.Windows.Forms.Cursors]::Hand
$BtnInstall.BackColor = [System.Drawing.Color]::FromArgb(37, 99, 235)
$BtnInstall.ForeColor = [System.Drawing.Color]::White
$BtnInstall.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(14, 165, 233)
$BtnInstall.FlatAppearance.MouseOverBackColor = [System.Drawing.Color]::FromArgb(56, 189, 248)
$BtnInstall.FlatAppearance.MouseDownBackColor = [System.Drawing.Color]::FromArgb(29, 78, 216)
$BtnInstall.Add_Click({
    for ($i = 0; $i -lt $Config.programs.Count; $i++) {
        if ($List.GetItemChecked($i)) {
            $p = $Config.programs[$i]
            $cat = $CategoryMap[$p.categoryId]
            $resolved = Resolve-WinAppExe $p $cat
            if ($resolved -and (Test-Path $resolved)) {
                $workDir = Split-Path -Parent $resolved
                if ($resolved.ToLowerInvariant().EndsWith(".msi")) {
                    $msiArgs = "/i \`"$resolved\`" $($p.silentArgs)"
                    Start-Process -FilePath "msiexec.exe" -ArgumentList $msiArgs -WorkingDirectory $workDir -Wait
                } else {
                    if ([string]::IsNullOrWhiteSpace($p.silentArgs)) {
                        Start-Process -FilePath $resolved -WorkingDirectory $workDir -Wait
                    } else {
                        Start-Process -FilePath $resolved -ArgumentList $p.silentArgs -WorkingDirectory $workDir -Wait
                    }
                }
            } else {
                $fallback = Join-Path (Join-Path $InstallersRoot $cat.folderName) $p.exeName
                [System.Windows.Forms.MessageBox]::Show("Missing file: $fallback", "WinAppSetup")
            }
        }
    }
    [System.Windows.Forms.MessageBox]::Show($(if ($IsKo) { "설치 작업 완료" } else { "Done" }), "WinAppSetup")
})

$Bottom.Controls.Add($BtnInstall)
$Form.Controls.Add($List)
$Form.Controls.Add($Bottom)
$Form.Controls.Add($Header)
[void]$Form.ShowDialog()
`;
}
