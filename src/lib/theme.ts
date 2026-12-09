/**
 * Named themes — the "wallpaper" half of Material You.
 *
 * M3 derives the tonal roles from ONE seed. LUMEN's seed is the user's accent,
 * which is dynamic by definition; a THEME supplies what a wallpaper would
 * supply in Material You: the neutral ladder (how dark/light the chrome is),
 * the neutral hue (warm, cool, pure grey), the polarity and the ink. So the
 * same accents work in every theme, and the five themes are visibly different
 * even at the same accent.
 *
 * Everything is written to `:root` as CSS vars, so a theme change is a repaint,
 * not a reload. SQLite is the source of truth (`appearance.theme`); the
 * localStorage copy exists ONLY so the right theme is painted before React
 * mounts (a light theme flashing a black canvas on every launch is the bug this
 * cache prevents).
 */

import { DARK_PALETTE, applyM3, hexToOklch, m3Roles, oklchHex, type ThemePalette } from "./m3";

export type ThemeId = "midnight" | "oled" | "mocha" | "nord" | "paper";

export const THEME_KEY = "appearance.theme";
/** paint-only cache (never the source of truth) */
export const THEME_CACHE_KEY = "lumen.theme";
export const DEFAULT_THEME: ThemeId = "midnight";

export interface Theme {
  id: ThemeId;
  /** i18n key for the picker card */
  labelKey: string;
  /** one-line character note used as the card's hint */
  hintKey: string;
  palette: ThemePalette;
  /** text tokens (`text-tprimary`/`tsecondary`/`ttertiary`, body colour) */
  text: { primary: string; secondary: string; tertiary: string };
  /** what `bg-white/*`, `text-white`, `border-white/*` mean in this theme */
  overlay: string;
  hairline: string;
  hairlineHover: string;
  /** preview swatch for the settings card (canvas / raised surface) */
  swatch: { bg: string; surface: string };
}

const DARK_TEXT = {
  primary: "#f2f2f4",
  secondary: "rgba(255,255,255,0.62)",
  tertiary: "rgba(255,255,255,0.38)",
};
const DARK_HAIRLINE = "rgba(255,255,255,0.06)";
const DARK_HAIRLINE_HOVER = "rgba(255,255,255,0.12)";

export const THEMES: Theme[] = [
  {
    id: "midnight",
    labelKey: "settings.theme_midnight",
    hintKey: "settings.theme_midnight_hint",
    // the original scheme: neutrals follow the accent's hue (dynamic colour)
    palette: {
      polarity: "dark",
      neutralHue: null,
      tint: 1,
      tones: { surface: 0.145, lowest: 0.118, low: 0.191, container: 0.246, high: 0.271, highest: 0.31, variant: 0.35 },
      containers: { primary: 0.36, onPrimary: 0.94, secondary: 0.32, onSecondary: 0.92, tertiary: 0.33, onTertiary: 0.93, error: 0.34, onError: 0.93 },
      inverse: [0.92, 0.19],
      outline: [0.62, 0.4],
      onSurface: DARK_TEXT.primary,
      onSurfaceVariant: DARK_TEXT.secondary,
      onPrimary: "#0b0b0e",
    },
    text: DARK_TEXT,
    overlay: "#ffffff",
    hairline: DARK_HAIRLINE,
    hairlineHover: DARK_HAIRLINE_HOVER,
    swatch: { bg: "oklch(0.145 0.005 245)", surface: "oklch(0.246 0.005 245)" },
  },
  {
    id: "oled",
    labelKey: "settings.theme_oled",
    hintKey: "settings.theme_oled_hint",
    // true black: the panel is off between the photos, containers carry the
    // separation instead of the background
    palette: {
      polarity: "dark",
      neutralHue: null,
      tint: 0.8,
      tones: { surface: 0.02, lowest: 0, low: 0.06, container: 0.1, high: 0.13, highest: 0.17, variant: 0.24 },
      containers: { primary: 0.34, onPrimary: 0.96, secondary: 0.3, onSecondary: 0.95, tertiary: 0.31, onTertiary: 0.95, error: 0.32, onError: 0.95 },
      inverse: [0.95, 0.05],
      outline: [0.66, 0.44],
      onSurface: "#f7f7f9",
      onSurfaceVariant: "rgba(255,255,255,0.66)",
      onPrimary: "#08080a",
    },
    text: { primary: "#f7f7f9", secondary: "rgba(255,255,255,0.66)", tertiary: "rgba(255,255,255,0.42)" },
    overlay: "#ffffff",
    hairline: "rgba(255,255,255,0.09)",
    hairlineHover: "rgba(255,255,255,0.16)",
    swatch: { bg: "#000000", surface: "oklch(0.1 0 0)" },
  },
  {
    id: "mocha",
    labelKey: "settings.theme_mocha",
    hintKey: "settings.theme_mocha_hint",
    // warm neutrals at hue 70 regardless of the accent: a photo app at dusk
    palette: {
      polarity: "dark",
      neutralHue: 62,
      // ~2.5% chroma: the canvas reads warm brown next to midnight; more than
      // ~3% and the low tones turn orange instead of "coffee"
      tint: 3.2,
      tones: { surface: 0.175, lowest: 0.145, low: 0.215, container: 0.265, high: 0.295, highest: 0.33, variant: 0.375 },
      containers: { primary: 0.37, onPrimary: 0.95, secondary: 0.33, onSecondary: 0.94, tertiary: 0.35, onTertiary: 0.94, error: 0.34, onError: 0.94 },
      inverse: [0.93, 0.2],
      outline: [0.64, 0.42],
      onSurface: "#f7f1e8",
      onSurfaceVariant: "rgba(255,247,238,0.64)",
      onPrimary: "#120d07",
    },
    text: { primary: "#f7f1e8", secondary: "rgba(255,247,238,0.64)", tertiary: "rgba(255,247,238,0.42)" },
    overlay: "#fffaf2",
    hairline: "rgba(255,240,220,0.07)",
    hairlineHover: "rgba(255,240,220,0.14)",
    swatch: { bg: "oklch(0.175 0.012 70)", surface: "oklch(0.265 0.014 70)" },
  },
  {
    id: "nord",
    labelKey: "settings.theme_nord",
    hintKey: "settings.theme_nord_hint",
    // cool blue-grey neutrals (hue 245), one step lighter than midnight
    palette: {
      polarity: "dark",
      neutralHue: 245,
      tint: 3.4,
      tones: { surface: 0.19, lowest: 0.16, low: 0.235, container: 0.275, high: 0.305, highest: 0.34, variant: 0.385 },
      containers: { primary: 0.36, onPrimary: 0.95, secondary: 0.33, onSecondary: 0.94, tertiary: 0.35, onTertiary: 0.94, error: 0.34, onError: 0.94 },
      inverse: [0.93, 0.21],
      outline: [0.66, 0.45],
      onSurface: "#eef3fa",
      onSurfaceVariant: "rgba(238,244,255,0.66)",
      onPrimary: "#0a0f16",
    },
    text: { primary: "#eef3fa", secondary: "rgba(238,244,255,0.66)", tertiary: "rgba(238,244,255,0.42)" },
    overlay: "#ffffff",
    hairline: "rgba(226,238,255,0.08)",
    hairlineHover: "rgba(226,238,255,0.15)",
    swatch: { bg: "oklch(0.19 0.012 245)", surface: "oklch(0.275 0.014 245)" },
  },
  {
    id: "paper",
    labelKey: "settings.theme_paper",
    hintKey: "settings.theme_paper_hint",
    // LIGHT scheme: the ladder inverts (canvas near-white, containers step
    // down), the ink flips to dark and `bg-white/*` becomes a dark overlay —
    // see index.css `.media-ink`, which keeps viewers/players dark islands
    palette: {
      polarity: "light",
      neutralHue: null,
      tint: 1.1,
      tones: { surface: 0.985, lowest: 1, low: 0.962, container: 0.935, high: 0.9, highest: 0.865, variant: 0.855 },
      containers: { primary: 0.9, onPrimary: 0.28, secondary: 0.91, onSecondary: 0.27, tertiary: 0.9, onTertiary: 0.3, error: 0.9, onError: 0.3 },
      inverse: [0.2, 0.94],
      outline: [0.55, 0.82],
      onSurface: "#16181d",
      onSurfaceVariant: "rgba(22,24,29,0.66)",
      onPrimary: "#ffffff",
    },
    text: { primary: "#16181d", secondary: "rgba(22,24,29,0.66)", tertiary: "rgba(22,24,29,0.44)" },
    overlay: "#101319",
    hairline: "rgba(16,19,25,0.10)",
    hairlineHover: "rgba(16,19,25,0.18)",
    swatch: { bg: "oklch(0.985 0.004 245)", surface: "oklch(0.935 0.006 245)" },
  },
];

/** Unknown / stale ids fall back to the default theme. */
export function readTheme(raw: string | null | undefined): ThemeId {
  return THEMES.some((t) => t.id === raw) ? (raw as ThemeId) : DEFAULT_THEME;
}

export function themeById(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** the theme currently painted on `:root` */
let activeTheme: Theme = THEMES[0];
/** the accent the current theme was derived from */
let activeAccent = "#6EC1FF";

export function currentTheme(): Theme {
  return activeTheme;
}

export function currentAccent(): string {
  return activeAccent;
}

/** `lumen.theme` — read synchronously before React mounts. */
export function cachedThemeId(): ThemeId {
  try {
    return readTheme(localStorage.getItem(THEME_CACHE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * A light scheme cannot use a pastel seed as its primary: #6EC1FF filled pill
 * with white text on near-white paper fails contrast, and accent-coloured text
 * on white does too. M3 solves this by taking tone 40 as primary; we do the
 * same — darker, same hue, chroma capped so it stays inside sRGB.
 */
function effectiveAccent(accent: string, palette: ThemePalette): string {
  if (palette.polarity !== "light") return accent;
  const { l, c, h } = hexToOklch(accent);
  return oklchHex(Math.min(l, 0.56), Math.min(c, 0.14), h);
}

/**
 * Paints a theme + accent on `:root`: text/border/ink tokens, the accent
 * triple and the whole M3 role set. Safe to call before React mounts.
 */
export function applyTheme(id: ThemeId | string, accent: string): void {
  const theme = themeById(id);
  activeTheme = theme;
  activeAccent = accent;

  const root = document.documentElement;
  const seed = effectiveAccent(accent, theme.palette);

  root.setAttribute("data-theme", theme.id);
  root.style.setProperty("--text-primary", theme.text.primary);
  root.style.setProperty("--text-secondary", theme.text.secondary);
  root.style.setProperty("--text-tertiary", theme.text.tertiary);
  root.style.setProperty("--border", theme.hairline);
  root.style.setProperty("--border-hover", theme.hairlineHover);

  // `bg-white/[.06]`, `text-white/90`, `border-white/8` are the app's overlay
  // language: white on dark themes, ink on a light one. One variable flips the
  // whole chrome; the media islands opt back out in index.css (`.media-ink`).
  root.style.setProperty("--color-white", theme.overlay);

  root.style.setProperty("--accent", seed);
  root.style.setProperty("--accent-soft", withAlpha(seed, 0.16));
  root.style.setProperty("--accent-strong", withAlpha(seed, 0.4));

  applyM3(seed, theme.palette);

  // A light theme paints dark islands (viewer, player, collage, chips printed
  // on a photo). Those subtrees read the SAME `--md-*` roles, so the light
  // scheme also computes the dark set under `--md-dark-*`; `index.css`
  // `.media-ink` maps them back. The accent is restored un-darkened for them:
  // a lightbox toolbar sits on black glass, not on paper.
  if (theme.palette.polarity === "light") {
    for (const [name, value] of Object.entries(m3Roles(accent, DARK_PALETTE))) {
      root.style.setProperty(`--md-dark-${name}`, value);
    }
    root.style.setProperty("--ink-accent", accent);
    root.style.setProperty("--ink-accent-soft", withAlpha(accent, 0.16));
    root.style.setProperty("--ink-accent-strong", withAlpha(accent, 0.4));
  }

  try {
    localStorage.setItem(THEME_CACHE_KEY, theme.id);
  } catch {
    // private mode / storage disabled: the cache is optional by design
  }
}
