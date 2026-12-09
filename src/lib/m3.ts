/**
 * Material You (Material 3) — dynamic tonal palette from ONE seed colour.
 *
 * M3 does not just change an accent: it derives a whole tonal family from the
 * seed (primary/secondary/tertiary containers, five surface containers, outline
 * roles) and tints even the neutrals with the seed's hue. LUMEN has one runtime
 * accent (`applyAccent`), so that accent is the seed: every M3 role below is
 * recomputed from it and written to `:root` as `--md-*`.
 *
 * A `ThemePalette` (src/lib/theme.ts) supplies the parts M3 takes from the
 * wallpaper instead of the seed: the neutral tone ladder, the neutral hue, the
 * polarity and the ink colour. That is how one seed drives five named themes
 * (midnight / oled / mocha / nord / paper) with the same colour math.
 *
 * Colour math is OKLCH (perceptually even lightness, like M3's HCT for our
 * purposes) — ~80 lines, no colour library, no extra bundle weight. Chroma is
 * reduced until the result is inside sRGB, so no role can clip.
 */

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** `#RRGGBB` → OKLCH. Anything unparsable falls back to the app's azure. */
export function hexToOklch(hex: string): Oklch {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { l: 0.76, c: 0.11, h: 245 };
  const n = parseInt(m[1], 16);
  const r = srgbToLinear(((n >> 16) & 255) / 255);
  const g = srgbToLinear(((n >> 8) & 255) / 255);
  const b = srgbToLinear((n & 255) / 255);

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const l = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c: Math.hypot(a, bb), h };
}

/** OKLCH → linear-sRGB triple, or null when the colour is out of gamut. */
function oklchToRgb(l: number, c: number, h: number): [number, number, number] | null {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const L = l_ ** 3;
  const M = m_ ** 3;
  const S = s_ ** 3;

  const rgb: [number, number, number] = [
    linearToSrgb(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    linearToSrgb(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    linearToSrgb(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
  return rgb.some((v) => v < -0.0005 || v > 1.0005) ? null : rgb;
}

/** OKLCH → `#rrggbb`, reducing chroma until sRGB can hold it. */
export function oklchHex(l: number, c: number, h: number): string {
  let chroma = Math.max(0, c);
  for (let i = 0; i < 20; i += 1) {
    const rgb = oklchToRgb(clamp(l, 0, 1), chroma, h);
    if (rgb) {
      const to = (v: number) =>
        Math.round(clamp(v, 0, 1) * 255)
          .toString(16)
          .padStart(2, "0");
      return `#${to(rgb[0])}${to(rgb[1])}${to(rgb[2])}`;
    }
    chroma *= 0.9;
  }
  return l > 0.5 ? "#ffffff" : "#000000";
}

/**
 * The half of the M3 scheme that comes from the theme (the "wallpaper") rather
 * than from the seed. One struct per theme, in `src/lib/theme.ts`.
 */
export interface ThemePalette {
  /** light schemes invert the container ladder and the ink */
  polarity: "dark" | "light";
  /** hue (deg) for the neutral surfaces; null = follow the accent's hue */
  neutralHue: number | null;
  /** multiplier on the seed-derived neutral tint (1 = subtle M3 default) */
  tint: number;
  tones: {
    surface: number;
    lowest: number;
    low: number;
    container: number;
    high: number;
    highest: number;
    variant: number;
  };
  containers: {
    primary: number;
    onPrimary: number;
    secondary: number;
    onSecondary: number;
    tertiary: number;
    onTertiary: number;
    error: number;
    onError: number;
  };
  /** [inverse surface L, inverse on-surface L] */
  inverse: [number, number];
  /** [outline L, outline-variant L] */
  outline: [number, number];
  onSurface: string;
  onSurfaceVariant: string;
  /** solid ink printed on the seed-filled primary */
  onPrimary: string;
}

/** Midnight — the original dark scheme (surfaces ≈ #0a0a0c … #26282c). */
export const DARK_PALETTE: ThemePalette = {
  polarity: "dark",
  neutralHue: null,
  tint: 1,
  tones: {
    surface: 0.145,
    lowest: 0.118,
    low: 0.191,
    container: 0.246,
    high: 0.271,
    highest: 0.31,
    variant: 0.35,
  },
  containers: {
    primary: 0.36,
    onPrimary: 0.94,
    secondary: 0.32,
    onSecondary: 0.92,
    tertiary: 0.33,
    onTertiary: 0.93,
    error: 0.34,
    onError: 0.93,
  },
  inverse: [0.92, 0.19],
  outline: [0.62, 0.4],
  onSurface: "#f2f2f4",
  onSurfaceVariant: "rgba(255,255,255,0.62)",
  onPrimary: "#0b0b0e",
};

/** Every M3 role the UI consumes, keyed without the `--md-` prefix. */
export function m3Roles(seed: string, palette: ThemePalette = DARK_PALETTE): Record<string, string> {
  const { c, h } = hexToOklch(seed);
  const chroma = clamp(c, 0.03, 0.22);
  /** neutrals may sit on their own hue (warm mocha, cool nord, paper) */
  const nh = palette.neutralHue ?? h;

  // Material You tints even the neutral surfaces with the seed hue. Kept near
  // 0.5–1% chroma: enough that a violet theme reads violet, not enough to turn
  // the greys into pastels or to fight the photos in the grid.
  const tint = Math.min(0.01, chroma * 0.07) * palette.tint;
  /** a tone at the ACCENT hue (containers keep the brand chroma) */
  const tone = (l: number, k = 0.6) => oklchHex(l, Math.min(0.17, chroma * k), h);
  /** a tone at the THEME hue (the five surface containers + outlines) */
  const neutral = (l: number, k = 1) => oklchHex(l, tint * k, nh);

  const p = palette.containers;

  return {
    primary: seed.startsWith("#") ? seed.toLowerCase() : `#${seed.toLowerCase()}`,
    "on-primary": palette.onPrimary,
    "primary-container": tone(p.primary, 0.95),
    "on-primary-container": tone(p.onPrimary, 0.18),
    "secondary-container": tone(p.secondary, 0.34),
    "on-secondary-container": tone(p.onSecondary, 0.12),
    "tertiary-container": oklchHex(p.tertiary, Math.min(0.14, chroma * 0.7), h + 55),
    "on-tertiary-container": oklchHex(p.onTertiary, Math.min(0.05, chroma * 0.2), h + 55),

    // Tones are calibrated to the app's existing scale (#0a0a0c / #141518 /
    // #1e2023 / #26282c ≈ OKLCH 0.145 / 0.191 / 0.246 / 0.271), so the M3
    // layer re-tints the chrome without dimming it.
    surface: neutral(palette.tones.surface),
    "surface-container-lowest": neutral(palette.tones.lowest, 0.8),
    "surface-container-low": neutral(palette.tones.low),
    "surface-container": neutral(palette.tones.container, 1.05),
    "surface-container-high": neutral(palette.tones.high, 1.1),
    "surface-container-highest": neutral(palette.tones.highest, 1.15),
    "surface-variant": oklchHex(palette.tones.variant, Math.min(0.028, tint * 1.6), nh),

    "on-surface": palette.onSurface,
    "on-surface-variant": palette.onSurfaceVariant,
    outline: oklchHex(palette.outline[0], Math.min(0.06, chroma * 0.3), nh),
    "outline-variant": oklchHex(palette.outline[1], Math.min(0.03, chroma * 0.16), nh),
    "inverse-surface": neutral(palette.inverse[0], 1.4),
    "inverse-on-surface": oklchHex(palette.inverse[1], tint, nh),

    // error stays red regardless of the seed (M3 keeps a fixed error hue)
    "error-container": oklchHex(p.error, 0.1, 25),
    "on-error-container": oklchHex(p.onError, 0.045, 25),
  };
}

/**
 * Writes the whole role set on `:root` and re-tints the app's neutral scale.
 *
 * The four `--surface-*` tokens ARE the M3 container roles (`@theme` maps
 * `bg-surface-1` to `var(--surface-1)`), so a new accent repaints the chrome,
 * menus and dialogs along with the accent anchors — the "dynamic colour" part
 * of Material You, not just a new highlight.
 */
export function applyM3(seed: string, palette: ThemePalette = DARK_PALETTE): void {
  const root = document.documentElement;
  const roles = m3Roles(seed, palette);
  for (const [name, value] of Object.entries(roles)) {
    root.style.setProperty(`--md-${name}`, value);
  }
  root.style.setProperty("--canvas", roles.surface);
  root.style.setProperty("--surface-1", roles["surface-container-low"]);
  root.style.setProperty("--surface-2", roles["surface-container"]);
  root.style.setProperty("--surface-3", roles["surface-container-high"]);
}
