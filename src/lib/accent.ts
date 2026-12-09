/**
 * Accent presets (Settings › Appearance, FIX 4a).
 *
 * The accent is a runtime CSS variable set on `:root` — every accent anchor in
 * the UI reads `var(--accent)` / `var(--accent-soft)` / `var(--accent-strong)`,
 * so switching a swatch repaints instantly. SQLite is the source of truth; a
 * localStorage copy exists ONLY so the stored colour can be applied before the
 * first paint (otherwise a violet theme would flash azure on every launch).
 */
export interface AccentPreset {
  id: string;
  hex: string;
  /** i18n key for the swatch tooltip */
  labelKey: string;
}

export const ACCENTS: AccentPreset[] = [
  { id: "azure", hex: "#6EC1FF", labelKey: "settings.accent_azure" },
  { id: "violet", hex: "#B39DFF", labelKey: "settings.accent_violet" },
  { id: "mint", hex: "#7FE0C3", labelKey: "settings.accent_mint" },
  { id: "amber", hex: "#FFC46B", labelKey: "settings.accent_amber" },
  { id: "rose", hex: "#FF8FA3", labelKey: "settings.accent_rose" },
  // vivid row (user request — "яркие цвета"): saturated, but each still reads
  // on the #0A0A0C canvas and stays legible as a solid pill with #0A0A0C text
  { id: "electric", hex: "#8A7CFF", labelKey: "settings.accent_electric" },
  { id: "coral", hex: "#FF7A59", labelKey: "settings.accent_coral" },
  { id: "lime", hex: "#AEE64B", labelKey: "settings.accent_lime" },
  { id: "cyan", hex: "#45E3E0", labelKey: "settings.accent_cyan" },
  { id: "fuchsia", hex: "#F45BD8", labelKey: "settings.accent_fuchsia" },
];

import { applyTheme, cachedThemeId, currentTheme } from "./theme";

export const ACCENT_KEY = "accent";
export const DEFAULT_ACCENT = ACCENTS[0].hex;
/** paint-only cache key (never the source of truth) */
export const ACCENT_CACHE_KEY = "lumen.accent";

/** `#RRGGBB` → `rgba(r, g, b, a)`; anything unexpected falls back to the input. */
export function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Writes the accent on `:root`. Safe to call before React mounts.
 *
 * The accent is the M3 SEED, so this delegates to `applyTheme` with the theme
 * that is currently painted: the accent triple, the tonal roles and the tinted
 * surfaces are all derived there in one pass (a light theme darkens the seed
 * before it becomes the primary role).
 */
export function applyAccent(hex: string): void {
  applyTheme(currentTheme().id, hex);
  try {
    localStorage.setItem(ACCENT_CACHE_KEY, hex);
  } catch {
    // private mode / storage disabled: the cache is optional by design
  }
}

/** Synchronous pre-paint pass from the cache (default when nothing cached). */
export function applyCachedAccent(): void {
  let hex = DEFAULT_ACCENT;
  try {
    hex = localStorage.getItem(ACCENT_CACHE_KEY) || DEFAULT_ACCENT;
  } catch {
    hex = DEFAULT_ACCENT;
  }
  // theme first: the seed is tinted/polarity-adjusted by the painted theme
  applyTheme(cachedThemeId(), hex);
}

/** True when `hex` matches one of the presets (used for the active ring). */
export function isPresetAccent(hex: string): boolean {
  return ACCENTS.some((a) => a.hex.toLowerCase() === hex.toLowerCase());
}