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
        `            Programs.Add(new ProgramDef { Id = "${escapeCSharp(p.id)}", CategoryId = "${escapeCSharp(p.categoryId)}", Emoji = "${escapeCSharp(p.emoji || '⚙️')}", NameKo = "${escapeCSharp(p.nameKo)}", NameEn = "${escapeCSharp(p.nameEn)}", ExeName = "${escapeCSharp(p.exeName)}", SilentArgs = "${escapeCSharp(p.silentArgs)}", DescriptionKo = "${escapeCSharp(p.descriptionKo)}", DescriptionEn = "${escapeCSharp(p.descriptionEn)}", Checked = ${p.checked ? 'true' : 'false'} });`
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
    }

    public class ConfigPayload
    {
        public string rootFolder { get; set; }
        public string defaultTheme { get; set; }
        public string defaultLanguage { get; set; }
        public int installDelaySeconds { get; set; }
        public List<CategoryDef> categories { get; set; }
        public List<ProgramDef> programs { get; set; }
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

            if (!string.IsNullOrEmpty(IconEmoji))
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
        public DialogResult DialogResult { get; set; }

        private bool IsHovered;
        private bool IsPressed;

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
            Rectangle rect = new Rectangle(0, yOffset, ClientRectangle.Width - 2, ClientRectangle.Height - 4);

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
            else if (IsHovered && Enabled)
            {
                topCol = Palette.BtnHoverTop;
                botCol = Palette.BtnHoverBottom;
                borderCol = Palette.HoverBorder;
                fgCol = Palette.AccentBlue;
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

                using (var borderPen = new Pen(borderCol, (IsDropTarget || (IsHovered && Enabled)) ? 1.5f : 1f))
                {
                    pevent.Graphics.DrawPath(borderPen, path);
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

            if (AlignLeftText)
            {
                int badgeReserve = string.IsNullOrEmpty(BadgeText) ? 10 : 38;
                int textStartX = 12;
                if (!string.IsNullOrEmpty(IconEmoji))
                {
                    int emSz = Math.Max(12, Math.Min(IconSize, rect.Height - 10));
                    Rectangle btnEmRect = new Rectangle(11, yOffset + (rect.Height - emSz) / 2, emSz, emSz);
                    ColorEmojiStore.DrawEmoji(pevent.Graphics, IconEmoji, btnEmRect, Font, fgCol);
                    textStartX = 11 + emSz + 7;
                }
                Rectangle textRect = new Rectangle(textStartX, yOffset, Math.Max(10, rect.Width - textStartX - badgeReserve), rect.Height);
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
                    Rectangle badgeRect = new Rectangle(rect.Right - 38, yOffset, 28, rect.Height);
                    Color badgeCol = Variant == 1 ? Color.FromArgb(224, 242, 254) : ((IsHovered && Enabled) ? Palette.AccentBlue : Palette.FgSecondary);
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
                    int centerEmSz = Math.Max(12, Math.Min(IconSize, rect.Height - 10));
                    Size measuredSz = TextRenderer.MeasureText(
                        pevent.Graphics,
                        Text ?? "",
                        Font,
                        new Size(Math.Max(10, rect.Width - 8), rect.Height),
                        TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine
                    );
                    int gapPx = string.IsNullOrEmpty(Text) ? 0 : 2;
                    int totalContentW = Math.Min(rect.Width - 8, centerEmSz + gapPx + measuredSz.Width);
                    int startX = rect.X + Math.Max(4, (rect.Width - totalContentW) / 2);
                    Rectangle centerEmRect = new Rectangle(startX, yOffset + (rect.Height - centerEmSz) / 2, centerEmSz, centerEmSz);
                    ColorEmojiStore.DrawEmoji(pevent.Graphics, IconEmoji, centerEmRect, Font, fgCol);
                    Rectangle iconTextRect = new Rectangle(startX + centerEmSz + gapPx, yOffset, Math.Max(10, rect.Right - (startX + centerEmSz + gapPx) - 2), rect.Height);
                    TextRenderer.DrawText(
                        pevent.Graphics,
                        Text,
                        Font,
                        iconTextRect,
                        fgCol,
                        TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix
                    );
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
        }
    }

    public class EmbossedProgressBar : Control
    {
        public ThemePalette Palette;
        public bool IsEmerald;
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
                            : (Palette != null ? Palette.PrimaryTop : Color.FromArgb(14, 165, 233)));
                    Color epbBotCol = IsError
                        ? Color.FromArgb(225, 29, 72)
                        : (IsEmerald
                            ? (Palette != null ? Palette.EmeraldBottom : Color.FromArgb(5, 150, 105))
                            : (Palette != null ? Palette.PrimaryBottom : Color.FromArgb(37, 99, 235)));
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

                    if (IsIndeterminate && _value > 0 && _value < _maximum && epbFillW > 18)
                    {
                        float epbShimmerPos = (_pulsePhase % 100) / 100f;
                        int epbShimmerX = epbFillRect.Left + (int)Math.Round((epbFillW + 24) * epbShimmerPos) - 24;
                        Rectangle epbShimmerRect = new Rectangle(epbShimmerX, epbFillRect.Top, 28, epbFillRect.Height);
                        using (var epbShimmerBrush = new LinearGradientBrush(
                            epbShimmerRect,
                            Color.FromArgb(0, 255, 255, 255),
                            Color.FromArgb(95, 255, 255, 255),
                            LinearGradientMode.Horizontal))
                        {
                            epbShimmerBrush.WrapMode = WrapMode.TileFlipXY;
                            e.Graphics.FillRectangle(epbShimmerBrush, Rectangle.Intersect(epbFillRect, epbShimmerRect));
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
        public string DisplayName { get; set; }
        public string CommandLine { get; set; }
        public string Emoji { get; set; }
        public string Status { get; set; }
        public int ProgressPercent { get; set; }
    }

    public class InstallRunnerDialog : Form
    {
        private readonly List<InstallQueueEntry> Entries;
        private readonly ThemePalette DlgPalette;
        private readonly bool DlgIsKorean;
        private readonly bool IsSingleLaunch;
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
        private Panel EntriesHostPanel;
        private Panel DlgFooterPanel;
        private Label DlgFooterSummaryLabel;
        private EmbossedButton CloseDlgBtn;
        private System.Windows.Forms.Timer RunnerPulseTimer;

        private readonly List<EmbossedPanel> RowCards = new List<EmbossedPanel>();
        private readonly List<EmbossedProgressBar> RowBars = new List<EmbossedProgressBar>();
        private readonly List<Label> RowBadgeLabels = new List<Label>();
        private int ActiveQueueIdx = -1;
        private int PulseTickCounter = 0;
        private bool IsClosingRequested = false;

        public int InstalledCount { get; private set; }
        public List<string> MissingNames { get; private set; }

        public InstallRunnerDialog(
            List<InstallQueueEntry> entries,
            ThemePalette palette,
            bool isKorean,
            bool isSingleLaunch,
            int delaySeconds)
        {
            Entries = entries ?? new List<InstallQueueEntry>();
            DlgPalette = palette;
            DlgIsKorean = isKorean;
            IsSingleLaunch = isSingleLaunch;
            DelaySeconds = Math.Max(0, delaySeconds);
            MissingNames = new List<string>();

            Text = isSingleLaunch
                ? (isKorean ? "WinAppSetup - 설치 파일 직접 실행" : "WinAppSetup - Single Installer Launch")
                : (isKorean ? "WinAppSetup - 일괄 설치 실행" : "WinAppSetup - Batch Installer Runner");
            int targetH = isSingleLaunch ? 348 : Math.Min(600, Math.Max(420, 290 + Entries.Count * 82));
            Size = new Size(700, targetH);
            MinimumSize = new Size(580, 320);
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

        private void BuildDialogUi()
        {
            DlgHeaderPanel = new Panel { Dock = DockStyle.Top, Height = 64, BackColor = DlgPalette.Header };
            DlgHeaderPanel.Paint += (s, e) =>
            {
                Rectangle dlgHdrTopRect = new Rectangle(0, 0, DlgHeaderPanel.ClientRectangle.Width, 3);
                Rectangle dlgHdrGradRect = new Rectangle(-1, 0, Math.Max(10, DlgHeaderPanel.ClientRectangle.Width + 2), 3);
                using (var dlgHdrGrad = new LinearGradientBrush(dlgHdrGradRect, DlgPalette.AccentBlue, DlgPalette.AccentEmerald, LinearGradientMode.Horizontal))
                {
                    dlgHdrGrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillRectangle(dlgHdrGrad, dlgHdrTopRect);
                }
                using (var dlgTopSep = new Pen(DlgPalette.BorderSoft, 1f))
                {
                    e.Graphics.DrawLine(dlgTopSep, 0, DlgHeaderPanel.ClientRectangle.Height - 1, DlgHeaderPanel.ClientRectangle.Width, DlgHeaderPanel.ClientRectangle.Height - 1);
                }
                string dlgHeroEm = IsSingleLaunch
                    ? (Entries.Count > 0 && !string.IsNullOrEmpty(Entries[0].Emoji) ? Entries[0].Emoji : "\\u2699\\ufe0f")
                    : "\\ud83d\\udce6";
                Rectangle dlgHeroEmojiRect = new Rectangle(18, 19, 26, 26);
                ColorEmojiStore.DrawEmoji(e.Graphics, dlgHeroEm, dlgHeroEmojiRect, DlgEmojiFont, DlgPalette.AccentBlue);
            };

            DlgHeaderTitle = new Label
            {
                Left = 52,
                Top = 12,
                Width = 600,
                Height = 22,
                Font = DlgTitleFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgPrimary,
                Text = IsSingleLaunch
                    ? (DlgIsKorean ? "설치 파일 직접 실행" : "Single Installer Launch")
                    : (DlgIsKorean ? "일괄 설치 실행" : "Batch Installer Runner")
            };
            DlgHeaderSub = new Label
            {
                Left = 52,
                Top = 36,
                Width = 600,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgSecondary,
                Text = DlgIsKorean
                    ? string.Format("총 {0}개 프로그램 실행 상태 및 설치 진행률", Entries.Count)
                    : string.Format("Running {0} installer(s) and tracking live progress", Entries.Count)
            };
            DlgHeaderPanel.Controls.AddRange(new Control[] { DlgHeaderTitle, DlgHeaderSub });

            var overallHost = new Panel { Dock = DockStyle.Top, Height = 96, Padding = new Padding(16, 12, 16, 6), BackColor = DlgPalette.Canvas };
            OverallCard = new EmbossedPanel
            {
                Dock = DockStyle.Fill,
                Palette = DlgPalette,
                ZoneColor = DlgPalette.Surface,
                AccentStart = DlgPalette.AccentBlue,
                AccentEnd = DlgPalette.AccentEmerald,
                Radius = 11
            };
            OverallCaptionLabel = new Label
            {
                Left = 14,
                Top = 11,
                Width = 280,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.FgPrimary,
                Text = DlgIsKorean ? "프로그램 설치 진행률" : "Installation Progress"
            };
            OverallValueLabel = new Label
            {
                Left = 410,
                Top = 11,
                Width = 228,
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
                Top = 34,
                Width = 624,
                Height = 13,
                Radius = 5,
                Maximum = 100,
                Value = 0,
                Palette = DlgPalette
            };
            DelayStatusLabel = new Label
            {
                Left = 14,
                Top = 53,
                Width = 624,
                Height = 18,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Surface,
                ForeColor = DlgPalette.AccentAmber,
                Text = DlgIsKorean ? "실행 준비 중..." : "Preparing installer queue..."
            };
            OverallCard.Controls.AddRange(new Control[] { OverallCaptionLabel, OverallValueLabel, OverallBar, DelayStatusLabel });
            overallHost.Controls.Add(OverallCard);

            EntriesHostPanel = new Panel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                Padding = new Padding(16, 4, 16, 8),
                BackColor = DlgPalette.Canvas
            };

            int cardY = 4;
            int cardW = 636;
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
                    IconSize = 20
                };
                var rowNameLbl = new Label
                {
                    Left = 58,
                    Top = 10,
                    Width = 390,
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
                    Width = 440,
                    Height = 17,
                    Font = DlgMonoFont,
                    BackColor = DlgPalette.Surface,
                    ForeColor = DlgPalette.FgSecondary,
                    Text = entryItem.CommandLine
                };
                var rowBadgeLbl = new Label
                {
                    Left = 468,
                    Top = 11,
                    Width = 152,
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
                Width = 490,
                Height = 20,
                Font = DlgSmallBoldFont,
                BackColor = DlgPalette.Header,
                ForeColor = DlgPalette.FgSecondary,
                Text = DlgIsKorean ? "설치가 완료되면 자동으로 상태가 갱신됩니다." : "Status updates automatically as installers run."
            };
            CloseDlgBtn = new EmbossedButton
            {
                Left = 566,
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
            DlgFooterPanel.Controls.AddRange(new Control[] { DlgFooterSummaryLabel, CloseDlgBtn });
            AcceptButton = CloseDlgBtn;
            CancelButton = CloseDlgBtn;

            Controls.Add(EntriesHostPanel);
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
                        activeBadge.Text = DlgIsKorean
                            ? string.Format("설치 중... {0}%", activeEntry.ProgressPercent)
                            : string.Format("Running... {0}%", activeEntry.ProgressPercent);
                    }
                    OverallBar.PulsePhase = PulseTickCounter * 4;
                    UpdateOverallProgressUi();
                }
            }
        }

        private void UpdateOverallProgressUi()
        {
            if (Entries.Count == 0)
            {
                OverallBar.Value = 100;
                OverallValueLabel.Text = "0 / 0 (100%)";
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
        }

        private async Task ExecuteQueueAsync()
        {
            if (RunnerPulseTimer != null) RunnerPulseTimer.Start();

            for (int qIdx = 0; qIdx < Entries.Count; qIdx++)
            {
                if (IsClosingRequested) break;

                InstallQueueEntry qEntry = Entries[qIdx];
                ActiveQueueIdx = qIdx;
                qEntry.Status = "running";
                qEntry.ProgressPercent = 20;

                RowCards[qIdx].CustomBorder = DlgPalette.AccentBlue;
                RowCards[qIdx].Invalidate();
                RowBars[qIdx].IsIndeterminate = true;
                RowBars[qIdx].Value = 20;
                RowBadgeLabels[qIdx].ForeColor = DlgPalette.AccentBlue;
                RowBadgeLabels[qIdx].Text = DlgIsKorean ? "설치 중... 20%" : "Running... 20%";
                OverallBar.IsIndeterminate = true;
                DelayStatusLabel.ForeColor = DlgPalette.AccentBlue;
                DelayStatusLabel.Text = (DlgIsKorean ? "설치 진행 중: " : "Installing: ") + qEntry.DisplayName;
                UpdateOverallProgressUi();

                if (string.IsNullOrEmpty(qEntry.ResolvedPath) || !File.Exists(qEntry.ResolvedPath))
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
                }
                else
                {
                    string execFullPath = qEntry.ResolvedPath;
                    string execArgsText = qEntry.SilentArgs ?? "";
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
                    }
                    catch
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
                    }
                }

                ActiveQueueIdx = -1;
                UpdateOverallProgressUi();

                if (!IsClosingRequested && qIdx < Entries.Count - 1 && DelaySeconds > 0)
                {
                    OverallBar.IsIndeterminate = false;
                    for (int wSec = DelaySeconds; wSec > 0; wSec--)
                    {
                        if (IsClosingRequested) break;
                        DelayStatusLabel.ForeColor = DlgPalette.AccentAmber;
                        DelayStatusLabel.Text = DlgIsKorean
                            ? string.Format("다음 설치 전 정리 대기 중... ({0}초)", wSec)
                            : string.Format("Cleanup wait before next install... ({0}s)", wSec);
                        await Task.Run(() => System.Threading.Thread.Sleep(1000));
                    }
                }
            }

            if (RunnerPulseTimer != null)
            {
                RunnerPulseTimer.Stop();
            }
            if (IsClosingRequested) return;

            OverallBar.IsIndeterminate = false;
            OverallBar.IsEmerald = (MissingNames.Count == 0);
            OverallBar.IsError = (MissingNames.Count > 0 && InstalledCount == 0);
            UpdateOverallProgressUi();

            if (MissingNames.Count == 0)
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
        private EmbossedButton HeaderInstallBtn;

        private Panel ToolbarPanel;
        private Label PathLabel;
        private EmbossedPanel PathWell;
        private TextBox PathBox;
        private EmbossedButton PresetDBtn;
        private EmbossedButton PresetPeBtn;
        private EmbossedButton PresetRelBtn;
        private EmbossedButton BrowseBtn;
        private EmbossedButton ScanBtn;
        private EmbossedButton AddFolderBtn;
        private EmbossedButton AddProgBtn;
        private EmbossedButton LangBtn;
        private EmbossedButton ThemeBtn;

        private Panel MainHostPanel;
        private Panel LauncherViewPanel;
        private EmbossedPanel SidebarOuter;
        private Label SidebarTitleLabel;
        private EmbossedPanel SidebarCountWell;
        private Label SidebarCountLabel;
        private Panel SidebarScrollPanel;
        private readonly List<EmbossedButton> CategoryButtons = new List<EmbossedButton>();

        private Panel ContentAreaPanel;
        private EmbossedPanel FilterBarPanel;
        private EmbossedPanel SearchWell;
        private TextBox SearchBox;
        private Label SearchPlaceholderLabel;
        private EmbossedButton SelectAllBtn;
        private EmbossedPanel SelectedBadgeWell;
        private Label SelectedCountLabel;
        private EmbossedPanel GridOuterPanel;
        private DataGridView ProgramGrid;

        private Panel HelpViewPanel;
        private Panel HelpScrollHost;

        private Panel FooterPanel;
        private CheckBox SilentCheck;
        private EmbossedProgressBar InstallBar;
        private Label DelayLabel;
        private NumericUpDown DelayUpDown;
        private Label StatusLabel;
        private EmbossedButton FooterInstallBtn;
        private int InstallDelaySeconds = 3;

        private int HoveredRowIndex = -1;
        private int HoveredColIndex = -1;
        private string DragSourceProgId = null;
        private Point DragStartMousePos = Point.Empty;
        private int DragTargetRowIndex = -1;
        private bool DragInsertAfter = false;
        private readonly Dictionary<string, string> ResolvedPathCache = new Dictionary<string, string>(StringComparer.Ordinal);
        private static readonly string[] ValidExeExtensions = new string[] { ".exe", ".msi", ".bat", ".cmd" };
        private static readonly string[] GenericEntryNames = new string[] { "setup", "set-up", "install", "installer", "autorun", "autoplay", "launcher", "start", "run", "portable" };
        private static readonly string[] AvoidFileTokens = new string[] { "unins", "uninstall", "uninst", "cleanup", "crashreport", "crashpad", "updater", "vcredist", "dotnet", "dxsetup", "webview", "redist" };
        private static readonly string[] AvoidSubdirTokens = new string[] { "\\\\packages\\\\", "\\\\resources\\\\", "\\\\redist\\\\", "\\\\support\\\\", "\\\\3rdparty\\\\", "\\\\common\\\\", "\\\\runtime\\\\", "\\\\prereq\\\\" };
        private static readonly string[] NoiseHintTokens = new string[] { "setup", "install", "installer", "portable", "exe", "msi", "bat", "cmd", "x64", "x86", "win64", "win32", "the", "and", "for", "app", "tool", "pc", "2d", "3d", "ver", "rev" };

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

        private void SaveCatalog()
        {
            try
            {
                string cfgPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "launcher-config.json");
                var payload = new ConfigPayload
                {
                    rootFolder = BaseInstallerDir,
                    defaultTheme = IsDark ? "dark" : "light",
                    defaultLanguage = IsKorean ? "ko" : "en",
                    installDelaySeconds = InstallDelaySeconds,
                    categories = Categories,
                    programs = Programs
                };
                var js = new JavaScriptSerializer();
                File.WriteAllText(cfgPath, js.Serialize(payload), Encoding.UTF8);
            }
            catch { }
        }

        private string GetCategoryLabel(CategoryDef c)
        {
            string em = string.IsNullOrEmpty(c.Emoji) ? "\\ud83d\\udcc1" : c.Emoji;
            string name = IsKorean ? c.NameKo : (string.IsNullOrEmpty(c.NameEn) ? c.NameKo : c.NameEn);
            return em + " " + name;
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

            NavHelpBtn = new EmbossedButton { Left = 472, Top = 15, Width = 118, Height = 36, Variant = 2, Font = BoldUiFont, Radius = 9 };
            NavHelpBtn.Click += (s, e) => SwitchView(true);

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

            HeaderPanel.Controls.AddRange(new Control[] { TitleLabel, NavLauncherBtn, NavHelpBtn, HeaderInstallBtn });

            // Toolbar Zone
            ToolbarPanel = new Panel { Dock = DockStyle.Top, Height = 54 };
            ToolbarPanel.Paint += (s, e) =>
            {
                if (Palette == null || ToolbarPanel.ClientRectangle.Width < 10) return;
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

            ScanBtn = new EmbossedButton { Left = 570, Top = 11, Width = 90, Height = 32, Radius = 8, Variant = 4, Font = BoldUiFont };
            ScanBtn.Click += (s, e) => ScanDiskFolders(false);

            AddFolderBtn = new EmbossedButton { Left = 666, Top = 11, Width = 92, Height = 32, Radius = 8 };
            AddFolderBtn.Click += (s, e) => PromptAddCategory();

            AddProgBtn = new EmbossedButton { Left = 764, Top = 11, Width = 94, Height = 32, Radius = 8 };
            AddProgBtn.Click += (s, e) => PromptAddProgram();

            LangBtn = new EmbossedButton { Left = 1052, Top = 11, Width = 104, Height = 32, Radius = 8 };
            LangBtn.Click += (s, e) =>
            {
                IsKorean = !IsKorean;
                ApplyThemeAndLanguage();
                RefreshCategories();
                RefreshGrid();
                RebuildHelpView();
                SaveCatalog();
            };

            ThemeBtn = new EmbossedButton { Left = 1164, Top = 11, Width = 104, Height = 32, Radius = 8 };
            ThemeBtn.Click += (s, e) =>
            {
                IsDark = !IsDark;
                ApplyThemeAndLanguage();
                RefreshCategories();
                RefreshGrid();
                RebuildHelpView();
                SaveCatalog();
            };

            ToolbarPanel.Controls.AddRange(new Control[]
            {
                PathLabel, PathWell, PresetDBtn, PresetPeBtn, PresetRelBtn,
                BrowseBtn, ScanBtn, AddFolderBtn, AddProgBtn, LangBtn, ThemeBtn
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
            StatusLabel = new Label { Left = 436, Top = 19, Width = 580, Height = 20 };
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
            FooterPanel.Controls.AddRange(new Control[] { InstallBar, DelayLabel, DelayUpDown, StatusLabel, FooterInstallBtn });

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
            SearchWell = new EmbossedPanel { Left = 14, Top = 14, Width = 360, Height = 36, IsWell = true, Radius = 9, LeadingEmoji = "\\ud83d\\udd0d" };
            SearchBox = new TextBox { Left = 32, Top = 9, Width = 318, BorderStyle = BorderStyle.None, Font = new Font("Malgun Gothic", 9.5f) };
            SearchPlaceholderLabel = new Label
            {
                Left = 32,
                Top = 9,
                Width = 318,
                Height = 18,
                Font = new Font("Malgun Gothic", 9f),
                Cursor = Cursors.IBeam
            };
            SearchPlaceholderLabel.Click += (s, e) => SearchBox.Focus();
            SearchBox.TextChanged += (s, e) =>
            {
                SearchQuery = SearchBox.Text ?? "";
                SearchPlaceholderLabel.Visible = string.IsNullOrEmpty(SearchQuery);
                RefreshGrid();
            };
            SearchWell.Controls.Add(SearchBox);
            SearchWell.Controls.Add(SearchPlaceholderLabel);
            SearchPlaceholderLabel.BringToFront();

            SilentCheck = new CheckBox { Left = 432, Top = 21, Width = 204, Height = 22, Checked = true, Cursor = Cursors.Hand, Font = new Font("Malgun Gothic", 8.8f, FontStyle.Bold) };
            SilentCheck.MouseEnter += (s, e) => SilentCheck.ForeColor = Palette.AccentBlue;
            SilentCheck.MouseLeave += (s, e) => SilentCheck.ForeColor = Palette.FgPrimary;

            SelectAllBtn = new EmbossedButton
            {
                Width = 158,
                Height = 36,
                Top = 14,
                Left = 648,
                Radius = 9
            };
            SelectAllBtn.Click += (s, e) => ToggleSelectAllVisible();

            SelectedBadgeWell = new EmbossedPanel
            {
                Width = 108,
                Height = 34,
                Top = 15,
                Left = 816,
                IsWell = true,
                Radius = 8
            };
            SelectedCountLabel = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Malgun Gothic", 8.5f, FontStyle.Bold) };
            SelectedBadgeWell.Controls.Add(SelectedCountLabel);

            FilterBarPanel.Controls.AddRange(new Control[] { SearchWell, SilentCheck, SelectAllBtn, SelectedBadgeWell });

            var filterSpacer = new Panel { Dock = DockStyle.Top, Height = 12 };

            GridOuterPanel = new EmbossedPanel { Dock = DockStyle.Fill, Padding = new Padding(2, 5, 3, 10), Radius = 14 };
            ProgramGrid = new DataGridView
            {
                Dock = DockStyle.Fill,
                AllowDrop = true,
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
                HoveredRowIndex = e.RowIndex;
                HoveredColIndex = e.ColumnIndex;
                ProgramGrid.Cursor = (e.RowIndex >= 0 && (e.ColumnIndex == 0 || e.ColumnIndex == 3 || e.ColumnIndex == 4))
                    ? Cursors.Hand
                    : Cursors.Default;
                if (prevRow != HoveredRowIndex)
                {
                    if (prevRow >= 0 && prevRow < ProgramGrid.Rows.Count) ProgramGrid.InvalidateRow(prevRow);
                    if (HoveredRowIndex >= 0 && HoveredRowIndex < ProgramGrid.Rows.Count) ProgramGrid.InvalidateRow(HoveredRowIndex);
                    if (prevRow == -1 || HoveredRowIndex == -1) ProgramGrid.Invalidate();
                }
                else if (prevCol != HoveredColIndex && HoveredRowIndex >= 0 && HoveredRowIndex < ProgramGrid.Rows.Count)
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
                    targetProg.Checked = !targetProg.Checked;
                    UpdateSelectionCounts();
                    ProgramGrid.InvalidateRow(e.RowIndex);
                }
                else if (e.ColumnIndex == 3 || e.ColumnIndex == 4)
                {
                    LaunchSingle(targetProg);
                }
                ProgramGrid.ClearSelection();
            };
            ProgramGrid.CellMouseDown += (s, e) =>
            {
                if (e.RowIndex >= 0 && e.Button == MouseButtons.Left && (e.ColumnIndex == 1 || e.ColumnIndex == 2))
                {
                    DragSourceProgId = ProgramGrid.Rows[e.RowIndex].Tag as string;
                    DragStartMousePos = Control.MousePosition;
                }
                else
                {
                    DragSourceProgId = null;
                }
            };
            ProgramGrid.MouseMove += (s, e) =>
            {
                if (!string.IsNullOrEmpty(DragSourceProgId) && (Control.MouseButtons & MouseButtons.Left) == MouseButtons.Left)
                {
                    Point curScreenPt = Control.MousePosition;
                    if (Math.Abs(curScreenPt.X - DragStartMousePos.X) >= 6 || Math.Abs(curScreenPt.Y - DragStartMousePos.Y) >= 6)
                    {
                        string payloadId = DragSourceProgId;
                        DragSourceProgId = null;
                        ProgramGrid.DoDragDrop(payloadId, DragDropEffects.Move);
                        DragTargetRowIndex = -1;
                        DragInsertAfter = false;
                        ProgramGrid.Invalidate();
                    }
                }
            };
            ProgramGrid.MouseUp += (s, e) =>
            {
                DragSourceProgId = null;
            };
            ProgramGrid.DragOver += (s, e) =>
            {
                if (!e.Data.GetDataPresent(typeof(string)))
                {
                    e.Effect = DragDropEffects.None;
                    return;
                }
                string overId = e.Data.GetData(typeof(string)) as string;
                if (string.IsNullOrEmpty(overId))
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
                Point dropClientPt = ProgramGrid.PointToClient(new Point(e.X, e.Y));
                DataGridView.HitTestInfo dropHit = ProgramGrid.HitTest(dropClientPt.X, dropClientPt.Y);
                if (string.IsNullOrEmpty(dropSrcId) || dropHit.RowIndex < 0 || dropHit.RowIndex >= ProgramGrid.Rows.Count)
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
                HeaderInstallBtn.Left = Math.Max(602, HeaderPanel.ClientSize.Width - HeaderInstallBtn.Width - 18);
            }
            if (ToolbarPanel != null && ThemeBtn != null && LangBtn != null)
            {
                ThemeBtn.Left = Math.Max(980, ToolbarPanel.ClientSize.Width - ThemeBtn.Width - 16);
                LangBtn.Left = ThemeBtn.Left - LangBtn.Width - 8;
            }
            if (FooterPanel != null && FooterInstallBtn != null && StatusLabel != null)
            {
                FooterInstallBtn.Left = Math.Max(610, FooterPanel.ClientSize.Width - FooterInstallBtn.Width - 18);
                StatusLabel.Width = Math.Max(100, FooterInstallBtn.Left - StatusLabel.Left - 14);
            }
            if (FilterBarPanel != null && SelectedBadgeWell != null && SelectAllBtn != null && SilentCheck != null && SearchWell != null)
            {
                SelectedBadgeWell.Left = Math.Max(640, FilterBarPanel.ClientSize.Width - SelectedBadgeWell.Width - 14);
                SelectAllBtn.Left = SelectedBadgeWell.Left - SelectAllBtn.Width - 10;
                SilentCheck.Left = SelectAllBtn.Left - SilentCheck.Width - 8;
                int searchMax = Math.Max(150, SilentCheck.Left - 28);
                SearchWell.Width = Math.Min(380, searchMax);
                SearchBox.Width = Math.Max(110, SearchWell.Width - 42);
                if (SearchPlaceholderLabel != null)
                {
                    SearchPlaceholderLabel.Width = SearchBox.Width;
                }
            }
        }

        private void SwitchView(bool showHelp)
        {
            IsHelpView = showHelp;
            LauncherViewPanel.Visible = !showHelp;
            HelpViewPanel.Visible = showHelp;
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

            bool isChecked = prog.Checked;
            bool isRowHovered = (e.RowIndex == HoveredRowIndex);
            Color rowBg = isChecked
                ? (isRowHovered ? Palette.CheckedHoverRow : Palette.CheckedRow)
                : (isRowHovered ? Palette.HoverRow : Palette.Surface);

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
                bool isCbHover = isRowHovered && HoveredColIndex == 0;
                int cbSize = 18;
                Rectangle cbRect = new Rectangle(
                    e.CellBounds.Left + (e.CellBounds.Width - cbSize) / 2,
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
                string em = string.IsNullOrEmpty(prog.Emoji) ? "\\u2699\\ufe0f" : prog.Emoji;
                Rectangle progIconRect = new Rectangle(iconBox.Left + 7, iconBox.Top + 7, 24, 24);
                ColorEmojiStore.DrawEmoji(e.Graphics, em, progIconRect, EmojiFont, Palette.FgPrimary);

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
                    string catName2 = IsKorean ? cat2.NameKo : (string.IsNullOrEmpty(cat2.NameEn) ? cat2.NameKo : cat2.NameEn);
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
                string resolvedFull = null;
                bool isExeResolved = false;
                if (ResolvedPathCache.TryGetValue(prog.Id, out resolvedFull) && !string.IsNullOrEmpty(resolvedFull))
                {
                    isExeResolved = true;
                    string catDirFound = cat3 != null ? FindCategoryDirInAnyRoot(cat3) : null;
                    if (!string.IsNullOrEmpty(catDirFound) && resolvedFull.StartsWith(catDirFound, StringComparison.OrdinalIgnoreCase))
                    {
                        shownRel = GetRelativeSubPath(catDirFound, resolvedFull);
                    }
                    else
                    {
                        shownRel = Path.GetFileName(resolvedFull);
                    }
                }
                string subPath = (cat3 != null ? cat3.FolderName + "\\\\" : "") + shownRel;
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
                bool isRunHover = isRowHovered && HoveredColIndex == 4;
                int bw = Math.Min(110, Math.Max(72, e.CellBounds.Width - 18));
                Rectangle btnRect = new Rectangle(e.CellBounds.Left + (e.CellBounds.Width - bw) / 2, e.CellBounds.Top + (isRunHover ? 12 : 13), bw, 34);
                if (isRunHover)
                {
                    Rectangle runShadowRect = new Rectangle(btnRect.X, btnRect.Y + 2, btnRect.Width, btnRect.Height);
                    using (var rspath = GdiHelper.RoundedRect(runShadowRect, 8))
                    using (var rsb = new SolidBrush(Palette.CardShadow))
                    {
                        e.Graphics.FillPath(rsb, rspath);
                    }
                }
                Rectangle btnGradRect = new Rectangle(btnRect.X - 1, btnRect.Y - 1, btnRect.Width + 2, btnRect.Height + 2);
                Color runBgTop = isRunHover ? Palette.BtnHoverTop : Palette.BtnTop;
                Color runBgBot = isRunHover ? Palette.BtnHoverBottom : Palette.BtnBottom;
                Color runBorderCol = isRunHover ? Palette.HoverBorder : Palette.BtnBorder;
                Color runFgCol = isRunHover ? Palette.AccentBlue : Palette.FgPrimary;
                using (var bpath = GdiHelper.RoundedRect(btnRect, 8))
                using (var bgrad = new LinearGradientBrush(btnGradRect, runBgTop, runBgBot, LinearGradientMode.Vertical))
                using (var bpen = new Pen(runBorderCol, isRunHover ? 1.3f : 1f))
                {
                    bgrad.WrapMode = WrapMode.TileFlipXY;
                    e.Graphics.FillPath(bgrad, bpath);
                    e.Graphics.DrawPath(bpen, bpath);
                }
                string runText = IsKorean ? "\\u25b7 단독 실행" : "\\u25b7 Run";
                TextRenderer.DrawText(e.Graphics, runText, BoldUiFont, btnRect, runFgCol, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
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
            SearchBox.BackColor = Palette.InputBg;
            SearchBox.ForeColor = Palette.FgPrimary;
            SearchPlaceholderLabel.BackColor = Palette.InputBg;
            SearchPlaceholderLabel.ForeColor = Palette.FgSecondary;
            SearchPlaceholderLabel.Text = IsKorean ? "프로그램명 또는 .exe 파일명 검색..." : "Search program or .exe...";
            SearchPlaceholderLabel.Visible = string.IsNullOrEmpty(SearchBox.Text);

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
                NavLauncherBtn, NavHelpBtn, HeaderInstallBtn, PresetDBtn, PresetPeBtn, PresetRelBtn,
                BrowseBtn, ScanBtn, AddFolderBtn, AddProgBtn, LangBtn, ThemeBtn, SelectAllBtn, FooterInstallBtn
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
            PathLabel.Text = IsKorean ? "루트 경로" : "Root Path";
            PresetDBtn.Text = "D:\\\\";
            PresetPeBtn.Text = "X:\\\\ (PE)";
            PresetRelBtn.Text = ".\\\\";
            BrowseBtn.Text = IsKorean ? "폴더 찾기..." : "Browse...";
            ScanBtn.Text = IsKorean ? "폴더 스캔" : "Scan Disk";
            AddFolderBtn.Text = IsKorean ? "+ 서브폴더" : "+ Folder";
            AddProgBtn.Text = IsKorean ? "+ 프로그램" : "+ Program";
            LangBtn.IconEmoji = "\\ud83c\\udf10";
            LangBtn.IconSize = 15;
            LangBtn.Text = IsKorean ? "English" : "한국어";
            ThemeBtn.IconEmoji = IsDark ? "\\u2600\\ufe0f" : "\\ud83c\\udf19";
            ThemeBtn.IconSize = 15;
            ThemeBtn.Text = IsDark ? (IsKorean ? "화이트" : "Light") : (IsKorean ? "다크" : "Dark");
            SidebarTitleLabel.Text = IsKorean ? "서브폴더 분류" : "Subfolders";
            SelectAllBtn.Text = IsKorean ? "현재 목록 전체 선택" : "Select All Visible";
            SilentCheck.Text = IsKorean ? "무인(자동) 설치 인자 적용" : "Use silent install flags";
            DelayLabel.Text = IsKorean ? "설치 지연 (초)" : "Delay (sec)";

            UpdateSelectionCounts();
            Invalidate(true);
        }

        private void UpdateSelectionCounts()
        {
            int sel = Programs.Count(p => p.Checked);
            string installText = IsKorean
                ? string.Format("\\u25b6 선택 항목 설치 ({0})", sel)
                : string.Format("\\u25b6 Install Selected ({0})", sel);
            HeaderInstallBtn.Text = installText;
            FooterInstallBtn.Text = installText;
            SelectedCountLabel.Text = IsKorean
                ? string.Format("선택됨: {0}개", sel)
                : string.Format("Selected: {0}", sel);
            SidebarCountLabel.Text = Categories.Count.ToString();
            HeaderInstallBtn.Invalidate();
            FooterInstallBtn.Invalidate();
        }

        private void RefreshCategories()
        {
            SidebarScrollPanel.Controls.Clear();
            CategoryButtons.Clear();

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

            foreach (var cat in Categories.OrderBy(x => x.Order))
            {
                string catId = cat.Id;
                int cnt = Programs.Count(p => p.CategoryId == catId);
                string catEmBtn = string.IsNullOrEmpty(cat.Emoji) ? "\\ud83d\\udcc1" : cat.Emoji;
                string catNameBtn = IsKorean ? cat.NameKo : (string.IsNullOrEmpty(cat.NameEn) ? cat.NameKo : cat.NameEn);
                var btn = new EmbossedButton
                {
                    Left = 2,
                    Top = y,
                    Width = w,
                    Height = 38,
                    Radius = 9,
                    Palette = Palette,
                    AlignLeftText = true,
                    BadgeText = cnt.ToString(),
                    IconEmoji = catEmBtn,
                    IconSize = 16,
                    Text = catNameBtn,
                    Variant = ActiveCategoryId == catId ? 1 : 5,
                    Font = ActiveCategoryId == catId ? BoldUiFont : Font
                };
                btn.Click += (s, e) =>
                {
                    ActiveCategoryId = catId;
                    RefreshCategories();
                    RefreshGrid();
                };
                btn.AllowDrop = true;
                btn.DragEnter += (s, e) =>
                {
                    if (e.Data.GetDataPresent(typeof(string)))
                    {
                        e.Effect = DragDropEffects.Move;
                        btn.IsDropTarget = true;
                        btn.Invalidate();
                    }
                    else
                    {
                        e.Effect = DragDropEffects.None;
                    }
                };
                btn.DragLeave += (s, e) =>
                {
                    btn.IsDropTarget = false;
                    btn.Invalidate();
                };
                btn.DragDrop += (s, e) =>
                {
                    btn.IsDropTarget = false;
                    btn.Invalidate();
                    if (!e.Data.GetDataPresent(typeof(string))) return;
                    string catDropSrcId = e.Data.GetData(typeof(string)) as string;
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
                };
                SidebarScrollPanel.Controls.Add(btn);
                CategoryButtons.Add(btn);
                y += 44;
            }
            SidebarCountLabel.Text = Categories.Count.ToString();
        }

        private void RefreshGrid()
        {
            RefreshResolvedPathsCache();
            HoveredRowIndex = -1;
            HoveredColIndex = -1;
            ProgramGrid.Columns.Clear();
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "선택" : "Use", ReadOnly = true, FillWeight = 7 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "프로그램" : "Program", ReadOnly = true, FillWeight = 37 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "서브폴더" : "Subfolder", ReadOnly = true, FillWeight = 17 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "설치 실행 파일" : "Executable", ReadOnly = true, FillWeight = 24 });
            ProgramGrid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = IsKorean ? "실행" : "Action", ReadOnly = true, FillWeight = 15 });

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
                new string[] { "\\ud83d\\udcc2", "STEP 02 · 로컬 폴더 스캔 및 단일·폴더형 프로그램 지원", "[폴더 스캔]은 단일/포터블 .exe는 물론 프로그램 하위 폴더(예: 포토샵\\\\Set-up.exe) 안의 설치 파일도 자동 인식합니다. [+ 서브폴더]·[+ 프로그램]으로 직접 추가도 가능합니다.", "팁: 폴더로 묶여 있는 설치/포터블 프로그램도 선택 실행 시 자동으로 실행 파일을 찾아 실행합니다." },
                new string[] { "\\u2611\\ufe0f", "STEP 03 · 체크박스 일괄 설치 또는 단독 실행", "좌측 이모지 서브폴더와 상단 검색창으로 프로그램을 빠르게 찾은 뒤 체크박스를 선택하고 [선택 항목 설치]를 누르거나, 파일명 / [단독 실행]을 클릭해 즉시 실행합니다.", "무인(자동) 설치 인자 적용 체크 시 /S, /silent 등 자동 옵션이 함께 전달됩니다." },
                new string[] { "\\u26a1", "STEP 04 · 무인(자동) 설치 옵션 및 PE 환경 활용", "7-Zip(/S), Firefox(-ms), Chrome(/silent /install) 등 각 설치 파일에 맞는 스위치를 활용하면 여러 프로그램을 다음(Next) 클릭 없이 연속 설치할 수 있습니다.", "PE 환경에서는 X:\\\\ (PE) 또는 실행 파일 기준 상대 경로(.\\\\)를 사용하세요." },
                new string[] { "\\ud83d\\udce6", "STEP 05 · 설정 자동 저장 및 휴대용 USB 배포", "테마(화이트/다크), 언어(한글/English), 추가한 폴더·프로그램 정보는 같은 폴더의 launcher-config.json에 자동 저장되어 USB를 다른 PC에 꽂아도 그대로 유지됩니다.", "파일 구성: WinAppSetupLauncher.exe + launcher-config.json + Installers\\\\" }
            };

            string[][] stepsEn = new string[][]
            {
                new string[] { "\\ud83d\\udcbe", "STEP 01 · Set Drive & Root Installer Folder", "Enter your installer root path or click D:\\\\, X:\\\\ (PE), or .\\\\ presets in the toolbar. For portable USB multiboot drives, relative .\\\\Installers is recommended.", "Example: D:\\\\Installers\\\\1. 브라우저\\\\ChromeSetup.exe" },
                new string[] { "\\ud83d\\udcc2", "STEP 02 · Scan Disk (Single, Portable & Folder Apps)", "[Scan Disk] detects both direct portable/setup .exe files and installers nested inside app subfolders (e.g. Photoshop\\\\Set-up.exe). Use [+ Folder] or [+ Program] anytime.", "Note: Folder-packaged programs are auto-resolved whenever you run or batch-install them." },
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

        private static List<string> BuildKeywords(params string[] inputs)
        {
            var kwList = new List<string>();
            var kwSet = new HashSet<string>(StringComparer.Ordinal);
            foreach (string inpRaw in inputs)
            {
                if (string.IsNullOrWhiteSpace(inpRaw)) continue;
                string cleanInp = HasExecutableExt(inpRaw) ? Path.GetFileNameWithoutExtension(inpRaw) : inpRaw;
                string wholeKw = NormalizeToken(cleanInp);
                if (wholeKw.Length >= 2 && !NoiseHintTokens.Contains(wholeKw) && kwSet.Add(wholeKw))
                {
                    kwList.Add(wholeKw);
                }
                string[] partsArr = cleanInp.Split(new char[] { ' ', '_', '-', '(', ')', '[', ']', '.', '/', '\\\\', ',' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (string pieceRaw in partsArr)
                {
                    string pieceTok = NormalizeToken(pieceRaw);
                    if (pieceTok.Length >= 2 && !NoiseHintTokens.Contains(pieceTok) && kwSet.Add(pieceTok))
                    {
                        kwList.Add(pieceTok);
                    }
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
            bool hasAvoidTok = false;
            foreach (string avoidTok in AvoidFileTokens)
            {
                if (lowerLeaf.Contains(avoidTok) && !allKwText.Contains(avoidTok))
                {
                    hasAvoidTok = true;
                    break;
                }
            }
            if (hasAvoidTok) candScore -= 1000;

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
                else if (kwItem.Length >= 3 && tokLeaf.Length >= 3 && (tokLeaf.Contains(kwItem) || kwItem.Contains(tokLeaf))) candScore += 320;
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

            string idAllKw = string.Join(" ", keywords.ToArray());
            foreach (string idAvoidTok in AvoidFileTokens)
            {
                if (idLowerLeaf.Contains(idAvoidTok) && !idAllKw.Contains(idAvoidTok)) return false;
            }
            foreach (string idAvoidSeg in AvoidSubdirTokens)
            {
                if (idLowerRel.Contains(idAvoidSeg)) return false;
            }

            string idNormTargetStem = NormalizeToken(targetStem);
            if (!isGenericTarget && !string.IsNullOrEmpty(idNormTargetStem))
            {
                if (idTokLeaf == idNormTargetStem) return true;
                if (idNormTargetStem.Length >= 3 && idTokLeaf.Length >= 3 && (idTokLeaf.Contains(idNormTargetStem) || idNormTargetStem.Contains(idTokLeaf))) return true;
                if (idNormTargetStem.Length == 2 && idTokLeaf.StartsWith(idNormTargetStem)) return true;
            }

            foreach (string idKw in keywords)
            {
                if (idTokLeaf == idKw) return true;
                if (idKw.Length >= 3 && idTokLeaf.Length >= 3 && (idTokLeaf.Contains(idKw) || idKw.Contains(idTokLeaf))) return true;
                if (idKw.Length == 2 && idTokLeaf.StartsWith(idKw)) return true;
            }

            string[] idSegments = idRelSub.Split(new char[] { '\\\\' }, StringSplitOptions.RemoveEmptyEntries);
            if (idSegments.Length >= 2)
            {
                string idFolderTok = NormalizeToken(idSegments[0]);
                if (!string.IsNullOrEmpty(idFolderTok))
                {
                    if (!isGenericTarget && !string.IsNullOrEmpty(idNormTargetStem))
                    {
                        if (idFolderTok == idNormTargetStem) return true;
                        if (idNormTargetStem.Length >= 3 && idFolderTok.Length >= 3 && (idFolderTok.Contains(idNormTargetStem) || idNormTargetStem.Contains(idFolderTok))) return true;
                    }
                    foreach (string idFolderKw in keywords)
                    {
                        if (idFolderTok == idFolderKw) return true;
                        if (idFolderKw.Length >= 3 && idFolderTok.Length >= 3 && (idFolderTok.Contains(idFolderKw) || idFolderKw.Contains(idFolderTok))) return true;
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
            var seenRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            string[] candRoots = new string[]
            {
                ResolveRootCandidate(BaseInstallerDir),
                Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Installers").TrimEnd('\\\\'),
                AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\\\')
            };
            foreach (string rcItem in candRoots)
            {
                if (!string.IsNullOrEmpty(rcItem) && Directory.Exists(rcItem) && seenRoots.Add(rcItem))
                {
                    rootsOut.Add(rcItem);
                }
            }
            return rootsOut;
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
            if (p == null) return null;
            string normExe = NormalizeRelPath(p.ExeName);
            if (!string.IsNullOrEmpty(normExe) && Path.IsPathRooted(normExe) && File.Exists(normExe))
            {
                return normExe;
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
                        return directCandidate;
                    }

                    if (!string.IsNullOrEmpty(directCandidate) && Directory.Exists(directCandidate))
                    {
                        string pickedTargetDir = PickBestExecutable(directCandidate, kws, targetStem, 3);
                        if (!string.IsNullOrEmpty(pickedTargetDir)) return pickedTargetDir;
                    }

                    // Search program subfolders inside category dir (folder-packaged installers or portable folders)
                    try
                    {
                        foreach (string appSubDir in Directory.GetDirectories(catFolderDir))
                        {
                            string appSubTok = NormalizeToken(Path.GetFileName(appSubDir));
                            bool kwSubMatch = false;
                            foreach (string kwCheck in kws)
                            {
                                if (appSubTok == kwCheck || (kwCheck.Length >= 3 && appSubTok.Length >= 3 && (appSubTok.Contains(kwCheck) || kwCheck.Contains(appSubTok))) || (kwCheck.Length == 2 && appSubTok.StartsWith(kwCheck)))
                                {
                                    kwSubMatch = true;
                                    break;
                                }
                            }
                            if (kwSubMatch)
                            {
                                string pickedMatchSub = PickBestExecutable(appSubDir, kws, targetStem, 3);
                                if (!string.IsNullOrEmpty(pickedMatchSub)) return pickedMatchSub;
                            }
                        }
                    }
                    catch { }

                    // Search all files inside category dir up to depth 3
                    var allCatFiles = new List<string>();
                    CollectExeFilesRecursive(catFolderDir, 0, 3, allCatFiles);
                    if (!string.IsNullOrEmpty(targetLeaf) && !isGenericTarget)
                    {
                        string exactFileHit = null;
                        foreach (string cfItem in allCatFiles)
                        {
                            if (Path.GetFileName(cfItem).Equals(targetLeaf, StringComparison.OrdinalIgnoreCase))
                            {
                                exactFileHit = cfItem;
                                break;
                            }
                        }
                        if (!string.IsNullOrEmpty(exactFileHit)) return exactFileHit;
                    }

                    string bestCatHit = null;
                    int bestCatScore = 0;
                    foreach (string catCand in allCatFiles)
                    {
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

                // Fallback directly under rootCand (single portable or folder placed directly under root)
                string rootDirect = string.IsNullOrEmpty(normExe) ? "" : Path.Combine(rootCand, normExe);
                if (!string.IsNullOrEmpty(rootDirect) && File.Exists(rootDirect)) return rootDirect;
                if (!string.IsNullOrEmpty(rootDirect) && Directory.Exists(rootDirect))
                {
                    string pickedRootDirect = PickBestExecutable(rootDirect, kws, targetStem, 3);
                    if (!string.IsNullOrEmpty(pickedRootDirect)) return pickedRootDirect;
                }

                try
                {
                    foreach (string rootSubDir in Directory.GetDirectories(rootCand))
                    {
                        string rootSubTok = NormalizeToken(Path.GetFileName(rootSubDir));
                        bool rootKwMatch = false;
                        foreach (string rkItem in kws)
                        {
                            if (rootSubTok == rkItem || (rkItem.Length >= 3 && rootSubTok.Length >= 3 && (rootSubTok.Contains(rkItem) || rkItem.Contains(rootSubTok))))
                            {
                                rootKwMatch = true;
                                break;
                            }
                        }
                        if (rootKwMatch)
                        {
                            string pickedRootSub = PickBestExecutable(rootSubDir, kws, targetStem, 3);
                            if (!string.IsNullOrEmpty(pickedRootSub)) return pickedRootSub;
                        }
                    }
                }
                catch { }

                if (!string.IsNullOrEmpty(targetLeaf) && !isGenericTarget)
                {
                    var allRootFiles = new List<string>();
                    CollectExeFilesRecursive(rootCand, 0, 3, allRootFiles);
                    string rootExactHit = null;
                    foreach (string rfItem in allRootFiles)
                    {
                        if (Path.GetFileName(rfItem).Equals(targetLeaf, StringComparison.OrdinalIgnoreCase))
                        {
                            rootExactHit = rfItem;
                            break;
                        }
                    }
                    if (!string.IsNullOrEmpty(rootExactHit)) return rootExactHit;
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
            foreach (var p in Programs)
            {
                string resolved = TryResolveExistingExePath(p);
                if (!string.IsNullOrEmpty(resolved))
                {
                    ResolvedPathCache[p.Id] = resolved;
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

        private void LaunchSingle(ProgramDef p)
        {
            if (p == null) return;
            RunInstallQueueInModal(new List<ProgramDef> { p }, true);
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
            RunInstallQueueInModal(targets, false);
        }

        private void RunInstallQueueInModal(List<ProgramDef> targets, bool isSingleLaunch)
        {
            if (targets == null || targets.Count == 0) return;

            var queueEntries = new List<InstallQueueEntry>();
            for (int tIdx = 0; tIdx < targets.Count; tIdx++)
            {
                var tProg = targets[tIdx];
                string resolvedExePath = TryResolveExistingExePath(tProg);
                string fallbackExePath = ResolveFallbackExePath(tProg);
                string shownCmdPath = !string.IsNullOrEmpty(resolvedExePath) ? resolvedExePath : fallbackExePath;
                string appliedArgs = SilentCheck.Checked ? (tProg.SilentArgs ?? "") : "";
                string cmdLineText = "\\"" + shownCmdPath + "\\"" + (string.IsNullOrWhiteSpace(appliedArgs) ? "" : " " + appliedArgs.Trim());
                string progDisplayTitle = IsKorean ? tProg.NameKo : (string.IsNullOrEmpty(tProg.NameEn) ? tProg.NameKo : tProg.NameEn);

                queueEntries.Add(new InstallQueueEntry
                {
                    Program = tProg,
                    ResolvedPath = resolvedExePath,
                    SilentArgs = appliedArgs,
                    DisplayName = progDisplayTitle,
                    CommandLine = cmdLineText,
                    Emoji = string.IsNullOrEmpty(tProg.Emoji) ? "\\u2699\\ufe0f" : tProg.Emoji,
                    Status = "queued",
                    ProgressPercent = 0
                });
            }

            HeaderInstallBtn.Enabled = false;
            FooterInstallBtn.Enabled = false;
            DelayUpDown.Enabled = false;
            InstallBar.Maximum = queueEntries.Count;
            InstallBar.Value = 0;
            InstallBar.IsEmerald = false;
            InstallBar.IsError = false;

            using (var runnerDlg = new InstallRunnerDialog(queueEntries, Palette, IsKorean, isSingleLaunch, isSingleLaunch ? 0 : InstallDelaySeconds))
            {
                runnerDlg.ShowDialog(this);
                InstallBar.Value = queueEntries.Count;
                InstallBar.IsEmerald = (runnerDlg.MissingNames.Count == 0);
                InstallBar.IsError = (runnerDlg.MissingNames.Count > 0 && runnerDlg.InstalledCount == 0);

                if (runnerDlg.MissingNames.Count == 0)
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

            foreach (var subCatDir in Directory.GetDirectories(scanRoot))
            {
                string subCatName = Path.GetFileName(subCatDir);
                var catEntry = Categories.FirstOrDefault(c =>
                    c.FolderName.Equals(subCatName, StringComparison.OrdinalIgnoreCase) ||
                    StripOrderPrefix(c.FolderName).Equals(StripOrderPrefix(subCatName), StringComparison.OrdinalIgnoreCase));
                if (catEntry == null)
                {
                    catEntry = new CategoryDef
                    {
                        Id = "cat-" + Guid.NewGuid().ToString("N").Substring(0, 6),
                        Order = Categories.Count + 1,
                        Emoji = "\\ud83d\\udcc1",
                        FolderName = subCatName,
                        NameKo = StripOrderPrefix(subCatName),
                        NameEn = StripOrderPrefix(subCatName)
                    };
                    Categories.Add(catEntry);
                }

                // 1) Direct standalone / portable executables inside category subfolder
                foreach (var directFile in Directory.GetFiles(subCatDir))
                {
                    if (!HasExecutableExt(directFile)) continue;
                    string directFileName = Path.GetFileName(directFile);
                    string dfLowerLeaf = (Path.GetFileNameWithoutExtension(directFileName) ?? "").ToLowerInvariant();
                    bool dfAvoid = false;
                    foreach (string dfAvoidTok in AvoidFileTokens)
                    {
                        if (dfLowerLeaf.Contains(dfAvoidTok))
                        {
                            dfAvoid = true;
                            break;
                        }
                    }
                    if (dfAvoid) continue;

                    ProgramDef dfExactProg = Programs.FirstOrDefault(p =>
                        p.CategoryId == catEntry.Id &&
                        NormalizeRelPath(p.ExeName).Equals(directFileName, StringComparison.OrdinalIgnoreCase));

                    ProgramDef dfLinkTarget = Programs.FirstOrDefault(dfCand =>
                    {
                        if (dfCand.CategoryId != catEntry.Id) return false;
                        if (dfExactProg != null && dfCand.Id == dfExactProg.Id) return false;
                        string dfCandRel = NormalizeRelPath(dfCand.ExeName);
                        if (!string.IsNullOrEmpty(dfCandRel) && File.Exists(Path.Combine(subCatDir, dfCandRel))) return false;
                        string dfCandStem = string.IsNullOrEmpty(dfCandRel) ? "" : Path.GetFileNameWithoutExtension(dfCandRel);
                        List<string> dfCandKws = BuildKeywords(dfCand.NameKo, dfCand.NameEn, dfCandStem);
                        return MatchesProgramIdentity(directFile, subCatDir, dfCandKws, dfCandStem, IsGenericEntryName(dfCandStem));
                    });

                    if (dfExactProg != null)
                    {
                        if (dfLinkTarget != null && dfExactProg.Emoji == "\\ud83d\\udcbf" && dfLinkTarget.Emoji != "\\ud83d\\udcbf")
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
                            Emoji = "\\ud83d\\udcbf",
                            NameKo = directTitle,
                            NameEn = directTitle,
                            ExeName = directFileName,
                            SilentArgs = "",
                            DescriptionKo = catEntry.FolderName + "\\\\" + directFileName,
                            DescriptionEn = catEntry.FolderName + "\\\\" + directFileName,
                            Checked = false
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
                    bool hasExactFolderProg = Programs.Any(p =>
                        p.CategoryId == catEntry.Id &&
                        NormalizeRelPath(p.ExeName).Equals(relAppExe, StringComparison.OrdinalIgnoreCase));
                    if (hasExactFolderProg) continue;

                    string subAppTok = NormalizeToken(subAppName);
                    var matchedFolderProg = Programs.FirstOrDefault(p =>
                    {
                        if (p.CategoryId != catEntry.Id || subAppTok.Length < 2) return false;
                        string koTok = NormalizeToken(p.NameKo);
                        string enTok = NormalizeToken(p.NameEn);
                        return koTok == subAppTok ||
                               enTok == subAppTok ||
                               (koTok.Length >= 2 && (koTok.Contains(subAppTok) || subAppTok.Contains(koTok))) ||
                               (enTok.Length >= 2 && (enTok.Contains(subAppTok) || subAppTok.Contains(enTok)));
                    });

                    if (matchedFolderProg != null && !File.Exists(Path.Combine(subCatDir, NormalizeRelPath(matchedFolderProg.ExeName))))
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
                            Emoji = "\\ud83d\\udcc2",
                            NameKo = subAppName,
                            NameEn = subAppName,
                            ExeName = relAppExe,
                            SilentArgs = "",
                            DescriptionKo = catEntry.FolderName + "\\\\" + relAppExe,
                            DescriptionEn = catEntry.FolderName + "\\\\" + relAppExe,
                            Checked = false
                        });
                        addedFiles++;
                    }
                }
            }

            RefreshResolvedPathsCache();
            if (!startupOnly)
            {
                SaveCatalog();
                RefreshCategories();
                RefreshGrid();
                if (StatusLabel != null)
                {
                    StatusLabel.Text = IsKorean
                        ? string.Format("폴더 스캔 완료 (+{0}개 추가, {1}개 폴더 연결)", addedFiles, linkedFolders)
                        : string.Format("Scan complete (+{0} added, {1} folders linked)", addedFiles, linkedFolders);
                }
            }
        }

        private string ShowInputDialog(string prompt, string title, string defaultValue)
        {
            using (var dlg = new Form())
            {
                dlg.Width = 440;
                dlg.Height = 176;
                dlg.FormBorderStyle = FormBorderStyle.FixedDialog;
                dlg.Text = title;
                dlg.StartPosition = FormStartPosition.CenterParent;
                dlg.MaximizeBox = false;
                dlg.MinimizeBox = false;
                dlg.BackColor = Palette.Surface;
                dlg.ForeColor = Palette.FgPrimary;

                var lbl = new Label { Left = 16, Top = 14, Width = 390, Text = prompt, ForeColor = Palette.FgPrimary };
                var tb = new TextBox { Left = 16, Top = 42, Width = 390, Text = defaultValue, BackColor = Palette.InputBg, ForeColor = Palette.FgPrimary };
                var ok = new EmbossedButton { Text = IsKorean ? "확인" : "OK", Left = 240, Width = 80, Height = 32, Top = 86, DialogResult = DialogResult.OK, Palette = Palette, Variant = 1 };
                var cancel = new EmbossedButton { Text = IsKorean ? "취소" : "Cancel", Left = 326, Width = 80, Height = 32, Top = 86, DialogResult = DialogResult.Cancel, Palette = Palette, Variant = 0 };
                dlg.Controls.AddRange(new Control[] { lbl, tb, ok, cancel });
                dlg.AcceptButton = ok;
                dlg.CancelButton = cancel;
                return dlg.ShowDialog(this) == DialogResult.OK ? tb.Text : "";
            }
        }

        private void PromptAddCategory()
        {
            string name = ShowInputDialog(IsKorean ? "새 서브폴더 이름을 입력하세요 (예: 7. 개발도구)" : "Enter new subfolder name (e.g. 7. DevTools)", IsKorean ? "서브폴더 추가" : "Add Subfolder", (Categories.Count + 1) + ". NewFolder");
            if (string.IsNullOrWhiteSpace(name)) return;
            Categories.Add(new CategoryDef { Id = "cat-" + Guid.NewGuid().ToString("N").Substring(0, 6), Order = Categories.Count + 1, Emoji = "\\ud83d\\udcc1", FolderName = name.Trim(), NameKo = name.Trim(), NameEn = name.Trim() });
            Directory.CreateDirectory(Path.Combine(ResolveRootCandidate(BaseInstallerDir), name.Trim()));
            SaveCatalog();
            RefreshCategories();
        }

        private void PromptAddProgram()
        {
            if (Categories.Count == 0) return;
            string targetCatId = ActiveCategoryId == "all" ? Categories[0].Id : ActiveCategoryId;
            string exe = ShowInputDialog(IsKorean ? "실행 파일명 또는 폴더\\\\실행파일을 입력하세요 (예: 포토샵\\\\Set-up.exe)" : "Enter executable or folder\\\\setup (e.g. Photoshop\\\\Set-up.exe)", IsKorean ? "프로그램 추가" : "Add Program", "Setup.exe");
            if (string.IsNullOrWhiteSpace(exe)) return;
            string normEntered = NormalizeRelPath(exe);
            string title = HasExecutableExt(normEntered) ? Path.GetFileNameWithoutExtension(normEntered) : normEntered;
            Programs.Add(new ProgramDef { Id = "prog-" + Guid.NewGuid().ToString("N").Substring(0, 6), CategoryId = targetCatId, Emoji = "\\u2699\\ufe0f", NameKo = title, NameEn = title, ExeName = normEntered, SilentArgs = "/S", Checked = true });
            SaveCatalog();
            RefreshGrid();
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

foreach ($p in $Config.programs) {
    $cat = $CategoryMap[$p.categoryId]
    $catEm = if ($cat.emoji) { $cat.emoji } else { "📁" }
    $catName = if ($IsKo) { $cat.nameKo } else { $cat.nameEn }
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
