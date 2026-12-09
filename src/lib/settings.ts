import { create } from "zustand";
import { toast } from "sonner";
import i18n, { writeSetting } from "@/i18n";
import { getDb } from "@/lib/db";
import { invoke } from "@tauri-apps/api/core";
import { tauriAvailable } from "@/lib/assets";
import { ACCENT_KEY as ACCENT_SETTING_KEY, DEFAULT_ACCENT, applyAccent } from "@/lib/accent";
import {
  DEFAULT_THEME,
  THEME_KEY,
  applyTheme,
  readTheme,
  type ThemeId,
} from "@/lib/theme";
import { applyVideoFilter } from "@/lib/colorCorrection";

/**
 * User-facing settings that the UI reacts to live, persisted in the `settings`
 * key/value table (the same place the Rust side reads `extensions` from).
 */
export const SCRUB_RATE_KEY = "video_scrub_rate";
/** Filename caption over the hover gradient (Settings › Appearance), default ON. */
export const HOVER_CAPTIONS_KEY = "hover_captions";
/** Swipe left/right to walk the photo queue in the lightbox, default ON. */
export const SWIPE_NAVIGATE_KEY = "viewer_swipe";
/// Where the floating control pill sits in the viewers (center | left | right).
export const PILL_ALIGN_KEY = "viewer_pill_align";
/** Start playing immediately when a video is opened (Settings › Appearance). */
export const VIDEO_AUTOPLAY_KEY = "video_autoplay";
/** Grid density preset (Settings › Appearance): comfort | medium | compact. */
export const DENSITY_KEY = "grid_density";
/** Card hover micro-motion (lift + inner scale), default ON. OFF = a still
 *  grid: only the gradient/chips reveal on hover. */
export const CARD_HOVER_KEY = "card_hover";
/**
 * Animated gradient edge on card hover (Settings › Appearance), default ON.
 *
 * The `2` suffix is deliberate: the edge used to default OFF, so installs that
 * never touched the toggle still carry a stored "false" under the old key.
 * A fresh key hands everyone the new default, and an explicit OFF still sticks.
 */
export const CARD_GLOW_KEY = "card_glow2";
/** Text is selectable anywhere (search/path fields always keep it). OFF =
 *  nothing in the app hints at a web page — no I-beam, no selection. */
export const TEXT_SELECTION_KEY = "ui_text_selection";
/**
 * PROFILER OVERLAY — developer-only (Settings › Developer, hidden until the
 * About logo easter egg). ON = an in-viewport overlay publishes FPS, worst
 * frame, long tasks and JS heap size from the same watchdog the status line
 * uses. Not user-facing: the key is read once at load and flipped live.
 */
export const PROFILER_KEY = "dev_profiler";
/** Which viewport corner the profiler overlay docks to ("tl"|"tr"|"bl"|"br"). */
export const PROFILER_CORNER_KEY = "dev_profiler_corner";
export type ProfilerCorner = "tl" | "tr" | "bl" | "br";
export const DEFAULT_PROFILER_CORNER: ProfilerCorner = "bl";
/** Picker order in Settings › Developer. */
export const PROFILER_CORNERS: ProfilerCorner[] = ["tl", "tr", "bl", "br"];

/**
 * NAVIGATION VISIBILITY (Settings › Behavior) — comma-separated ids of the
 * sidebar rows the user hid. Stored as the HIDDEN set, not the visible one, so
 * every row added in a future release shows up for existing users by default.
 * The drives and "Tools" are not hideable (one is the library itself, the
 * other is the only way to the tool screens).
 */
export const NAV_HIDDEN_KEY = "ui_nav_hidden";

/** The rows a user may hide, in sidebar order — mirrors App.tsx's list. */
export const NAV_TOGGLE_IDS = [
  "folders",
  "all",
  "images",
  "videos",
  "favorites",
  "recents",
  "trash",
] as const;
export type NavToggleId = (typeof NAV_TOGGLE_IDS)[number];

/** An unknown id in the stored value is dropped, never trusted. */
export function readHiddenNav(raw: string | undefined): NavToggleId[] {
  if (!raw) return [];
  const known = new Set<string>(NAV_TOGGLE_IDS);
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is NavToggleId => known.has(s));
}

/**
 * BACKGROUND (tray) MODE — OPT-IN, default OFF.
 *
 * OFF = the native contract: closing the window ends the process and hands the
 * WebView2 working set back to the OS. ON = the process parks in the tray, so
 * a re-launch (or a double-click on a registered file type) shows the window
 * and the media in milliseconds instead of paying the cold start again.
 */
export const BACKGROUND_MODE_KEY = "app.background_mode";
/** Micro-animations (row stagger, nav pill, hover lift). OFF = a still UI. */
export const UI_MOTION_KEY = "ui_motion";
/** Corner language of the whole app: sharp | default | round. */
export const RADIUS_KEY = "ui_radius";
export type UiRadius = "sharp" | "default" | "round";
export const RADIUS_PRESETS: { id: UiRadius; labelKey: string }[] = [
  { id: "sharp", labelKey: "settings.radius_sharp" },
  { id: "default", labelKey: "settings.radius_default" },
  { id: "round", labelKey: "settings.radius_round" },
];
export const DEFAULT_RADIUS: UiRadius = "default";

/**
 * Paint the radius preset onto <html>: every card/control reads the CSS vars,
 * so one attribute restyles the whole app with no re-render.
 */
export function applyUiRadius(preset: UiRadius) {
  if (preset === "default") document.documentElement.removeAttribute("data-radius");
  else document.documentElement.setAttribute("data-radius", preset);
}

/** Turn the app's micro-animations on/off (html flag: CSS + MotionConfig). */
export function applyUiMotion(on: boolean) {
  document.documentElement.toggleAttribute("data-motion-off", !on);
}

/**
 * Arm/disarm the tray presence. Best-effort: a plain browser preview has no
 * IPC, and a failure here must never break the settings write itself.
 */
export async function applyBackgroundMode(enabled: boolean) {
  if (!tauriAvailable()) return;
  try {
    await invoke("set_tray_mode", {
      enabled,
      openLabel: i18n.t("tray.open"),
      exitLabel: i18n.t("tray.exit"),
    });
  } catch (e) {
    console.error("tray mode apply failed", e);
  }
}

export type GridDensity = "comfort" | "medium" | "compact";
export const DEFAULT_DENSITY: GridDensity = "medium";

/** P7 F4 — global video color correction (applies to every video surface). */
export const VIDEO_SATURATION_KEY = "video_saturation";
export const VIDEO_SHARPNESS_KEY = "video_sharpness";
/**
 * Loopback media server for video playback. ON by default: with the
 * multi-threaded worker pool it streams fine and keeps frames canvas-clean
 * (frame screenshots, VR dome). Opt-out is "direct playback" — the asset
 * protocol serves the file without the server hop.
 */
/** Direct playback (Settings › Playback): bypass the media server, default OFF. */
export const DIRECT_PLAYBACK_KEY = "direct_playback";
/** C1 — collage tile fit: contain (default) | cover (fill the tile). */
export const COLLAGE_FIT_KEY = "collage_fit";
export type CollageFit = "contain" | "cover";

/**
 * P4 — main-screen layout (Settings › Appearance).
 *  - `classic`: sidebar + one library bar (default);
 *  - `rail`:    full-width header + permanent 64px icon rail + chips row;
 *  - `topbar`:  no sidebar at all — one horizontal navigation strip on top
 *               (library roots + smart views), grid full-bleed underneath;
 *  - `panels`:  inset frame — the sidebar and the content are two floating
 *               cards with a gutter around them (nothing touches the window);
 *  - `zen`:     no chrome at all: grid edge to edge, navigation and the title
 *               float over it in two glass pills;
 *  - `m3`:      Material 3 all the way down — 80dp navigation rail with the
 *               pill indicator, small top app bar, M3 search bar, FAB;
 *  - `editorial`: type-led "modern" shell — hero title, chip navigation,
 *               32px gutters, no bars.
 * The main screen ONLY: the viewer, player and collage are unaffected.
 */
export const MAIN_LAYOUT_KEY = "appearance.main_layout";
export type MainLayout =
  | "classic"
  | "rail"
  | "topbar"
  | "panels"
  | "zen"
  | "m3"
  | "editorial";

const MAIN_LAYOUTS: MainLayout[] = [
  "classic",
  "rail",
  "topbar",
  "panels",
  "zen",
  "m3",
  "editorial",
];

/** Unknown / stale stored values fall back to the default layout. */
export function readMainLayout(raw: string | null | undefined): MainLayout {
  return MAIN_LAYOUTS.includes(raw as MainLayout) ? (raw as MainLayout) : DEFAULT_MAIN_LAYOUT;
}
export const DEFAULT_MAIN_LAYOUT: MainLayout = "classic";

/**
 * Density → grid metrics. `targetH` is the justified target row height, `gap`
 * the gutter, `colW` the masonry column target width (square mode reads it as
 * the cell size target). LIVE: every consumer reads the store value.
 */
export const DENSITY_PARAMS: Record<
  GridDensity,
  { targetH: number; gap: number; colW: number }
> = {
  comfort: { targetH: 240, gap: 16, colW: 264 },
  medium: { targetH: 220, gap: 12, colW: 242 },
  compact: { targetH: 180, gap: 8, colW: 198 },
};

export type PillAlign = "center" | "left" | "right";
export const DEFAULT_PILL_ALIGN: PillAlign = "center";
/** Live frame-rate chip in the status line (Settings › Appearance), default OFF. */
export const SHOW_FPS_KEY = "perf_show_fps";
/** Show media inside excluded folders, marked with a chip. Default OFF. */
export const SHOW_EXCLUDED_KEY = "show_excluded";
/** Parallel thumbnail decoders (the Rust engine reads `thumb_workers` live). */
export const THUMB_WORKERS_KEY = "thumb_workers";
export const THUMB_WORKER_OPTIONS = [2, 4, 6, 8, 12] as const;
export const DEFAULT_THUMB_WORKERS = 4;

/** Hover scrub speed presets. 6× (the original) felt like a fast-forward. */
export const SCRUB_RATES = [1.5, 3, 6, 9] as const;
export const DEFAULT_SCRUB_RATE = 3;

export const WATCH_PROGRESS_PREFIX = "watch:";

interface AppSettingsState {
  /** playback rate used by the grid's hover preview */
  videoScrubRate: number;
  /** filename caption on card hover (F2) */
  hoverCaptions: boolean;
  /** card lift + inner scale on hover (F14), default ON */
  cardHover: boolean;
  /** slowly rotating gradient edge around a hovered tile, default ON */
  cardGlow: boolean;
  /** text selection outside inputs (F13), default OFF (native-app feel) */
  textSelection: boolean;
  /** in-viewport profiler overlay (dev-only, hidden without the easter egg) */
  profiler: boolean;
  /** which corner the profiler docks to (dev-only) */
  profilerCorner: ProfilerCorner;
  /** a freshly opened video starts playing at once (Settings › Appearance) */
  videoAutoplay: boolean;
  /** horizontal swipe walks the photo queue (Settings › Appearance) */
  swipeNavigate: boolean;
  /** where the viewer control pill floats (Settings › Appearance) */
  pillAlign: PillAlign;
  /** mono FPS / worst-frame chip in the status line */
  showFps: boolean;
  /** media inside excluded folders are fetched and chipped (FIX 5) */
  showExcluded: boolean;
  /** parallel thumbnail decoders (1–16, applied by the engine on next request) */
  thumbWorkers: number;
  /** accent preset hex (Settings › Appearance, FIX 4a) */
  accent: string;
  /** grid density preset (FIX 4b) */
  gridDensity: GridDensity;
  /** global video saturation multiplier (1 = neutral, P7 F4) */
  videoSaturation: number;
  /** global video unsharp strength 0..1 (0 = off, P7 F4) */
  videoSharpness: number;
  /** collage tiles: contain or cover (C1, global default) */
  collageFit: CollageFit;
  /** stream video DIRECTLY via the asset protocol (off = loopback media server) */
  directPlayback: boolean;
  /** main-screen layout: classic sidebar vs permanent icon rail vs top nav */
  mainLayout: MainLayout;
  /** named theme (src/lib/theme.ts): neutral ladder + polarity, accent stays dynamic */
  theme: ThemeId;
  /** keep the process alive in the tray after the window closes (default OFF) */
  backgroundMode: boolean;
  /** micro-animations across the UI (default ON) */
  uiMotion: boolean;
  /** corner language: sharp | default | round */
  uiRadius: UiRadius;
  /** sidebar rows the user chose to hide (Settings › Behavior) */
  hiddenNav: NavToggleId[];
  loaded: boolean;
  load: () => Promise<void>;
  setVideoScrubRate: (rate: number) => Promise<void>;
  setHoverCaptions: (on: boolean) => Promise<void>;
  setCardHover: (on: boolean) => Promise<void>;
  setCardGlow: (on: boolean) => Promise<void>;
  setTextSelection: (on: boolean) => Promise<void>;
  setProfiler: (on: boolean) => Promise<void>;
  setProfilerCorner: (corner: ProfilerCorner) => Promise<void>;
  setVideoAutoplay: (on: boolean) => Promise<void>;
  setSwipeNavigate: (on: boolean) => Promise<void>;
  setPillAlign: (align: PillAlign) => Promise<void>;
  setShowFps: (on: boolean) => Promise<void>;
  setShowExcluded: (on: boolean) => Promise<void>;
  setThumbWorkers: (count: number) => Promise<void>;
  setAccent: (hex: string) => Promise<void>;
  setGridDensity: (density: GridDensity) => Promise<void>;
  setVideoSaturation: (v: number) => Promise<void>;
  setVideoSharpness: (v: number) => Promise<void>;
  setCollageFit: (fit: CollageFit) => Promise<void>;
  setDirectPlayback: (on: boolean) => Promise<void>;
  setMainLayout: (layout: MainLayout) => Promise<void>;
  setTheme: (theme: ThemeId) => Promise<void>;
  setBackgroundMode: (on: boolean) => Promise<void>;
  setUiMotion: (on: boolean) => Promise<void>;
  setUiRadius: (preset: UiRadius) => Promise<void>;
  setNavHidden: (id: NavToggleId, hidden: boolean) => Promise<void>;
}

export const useAppSettings = create<AppSettingsState>((set, get) => ({
  videoScrubRate: DEFAULT_SCRUB_RATE,
  hoverCaptions: true,
  // default ON (user request): the lift + inner zoom are part of the grid's
  // hover language; only an explicit OFF in the DB turns them off
  cardHover: true,
  // default ON (user request): the rotating edge is part of the hover language
  cardGlow: true,
  textSelection: false,
  profiler: false,
  profilerCorner: DEFAULT_PROFILER_CORNER,
  videoAutoplay: true,
  swipeNavigate: true,
  pillAlign: DEFAULT_PILL_ALIGN,
  showFps: false,
  showExcluded: false,
  thumbWorkers: DEFAULT_THUMB_WORKERS,
  accent: DEFAULT_ACCENT,
  gridDensity: DEFAULT_DENSITY,
  videoSaturation: 1,
  videoSharpness: 0,
  collageFit: "contain",
  directPlayback: false,
  mainLayout: DEFAULT_MAIN_LAYOUT,
  theme: DEFAULT_THEME,
  // default OFF: the window close quits the app (see BACKGROUND_MODE_KEY)
  backgroundMode: false,
  uiMotion: true,
  uiRadius: DEFAULT_RADIUS,
  hiddenNav: [],
  loaded: false,

  load: async () => {
    try {
      const db = await getDb();
      const rows = await db.select<{ key: string; value: string }[]>(
        "SELECT key, value FROM settings WHERE key IN ('video_scrub_rate', 'hover_captions', 'video_autoplay', 'viewer_swipe', 'viewer_pill_align', 'perf_show_fps', 'show_excluded', 'thumb_workers', 'accent', 'grid_density', 'video_saturation', 'video_sharpness', 'collage_fit', 'direct_playback', 'appearance.main_layout', 'appearance.theme', 'card_hover', 'card_glow2', 'ui_text_selection', 'dev_profiler', 'dev_profiler_corner', 'app.background_mode', 'ui_motion', 'ui_radius', 'ui_nav_hidden')",
      );
      const byKey = new Map(rows.map((r) => [r.key, r.value]));
      const raw = Number(byKey.get(SCRUB_RATE_KEY));
      set({
        videoScrubRate:
          Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_SCRUB_RATE,
        // absent = first run: captions are ON by default (F2)
        hoverCaptions: byKey.get(HOVER_CAPTIONS_KEY) !== "false",
        // ABSENT = first run: card animation ON by default
        cardHover: byKey.get(CARD_HOVER_KEY) !== "false",
        // ABSENT = first run: the glow edge is ON by default
        cardGlow: byKey.get(CARD_GLOW_KEY) !== "false",
        textSelection: byKey.get(TEXT_SELECTION_KEY) === "true",
        profiler: byKey.get(PROFILER_KEY) === "true",
        profilerCorner: readProfilerCorner(byKey.get(PROFILER_CORNER_KEY)),
        videoAutoplay: byKey.get(VIDEO_AUTOPLAY_KEY) !== "false",
        swipeNavigate: byKey.get(SWIPE_NAVIGATE_KEY) !== "false",
        pillAlign: readPillAlign(byKey.get(PILL_ALIGN_KEY)),
        showFps: byKey.get(SHOW_FPS_KEY) === "true",
        showExcluded: byKey.get(SHOW_EXCLUDED_KEY) === "true",
        thumbWorkers: readWorkers(byKey.get(THUMB_WORKERS_KEY)),
        accent: readAccent(byKey.get(ACCENT_SETTING_KEY)),
        gridDensity: readDensity(byKey.get(DENSITY_KEY)),
        videoSaturation: readFilterNumber(byKey.get(VIDEO_SATURATION_KEY), 1, 0.5, 2),
        videoSharpness: readFilterNumber(byKey.get(VIDEO_SHARPNESS_KEY), 0, 0, 1),
        collageFit: byKey.get(COLLAGE_FIT_KEY) === "cover" ? "cover" : "contain",
        // ABSENT = OFF: the media server is the default source
        directPlayback: byKey.get(DIRECT_PLAYBACK_KEY) === "true",
        // ABSENT = classic: the rail/topbar are opt-in layouts
        mainLayout: readMainLayout(byKey.get(MAIN_LAYOUT_KEY)),
        theme: readTheme(byKey.get(THEME_KEY)),
        // ABSENT = OFF: closing the window must quit the app unless asked
        backgroundMode: byKey.get(BACKGROUND_MODE_KEY) === "true",
        uiMotion: byKey.get(UI_MOTION_KEY) !== "false",
        uiRadius: readRadius(byKey.get(RADIUS_KEY)),
        hiddenNav: readHiddenNav(byKey.get(NAV_HIDDEN_KEY)),
        loaded: true,
      });
      // the stored accent + theme win over the pre-paint cache (preview.ts took
      // the cached pair before React mounted; this is the source of truth)
      const storedAccent = readAccent(byKey.get(ACCENT_SETTING_KEY));
      applyTheme(readTheme(byKey.get(THEME_KEY)), storedAccent);
      applyAccent(storedAccent);
      // paint the radius + motion language before the first interaction
      applyUiRadius(readRadius(byKey.get(RADIUS_KEY)));
      applyUiMotion(byKey.get(UI_MOTION_KEY) !== "false");
      // re-arm the tray if the user asked for it (the flag lives in Rust too,
      // and the Rust side starts from "off" on every launch)
      if (byKey.get(BACKGROUND_MODE_KEY) === "true") void applyBackgroundMode(true);
      // F13: restore the text-selection preference (default OFF = native feel)
      document.documentElement.classList.toggle(
        "allow-select",
        byKey.get(TEXT_SELECTION_KEY) === "true",
      );
    } catch (e) {
      console.error("settings load failed", e);
      set({ loaded: true });
    }
  },

  setVideoScrubRate: async (rate) => {
    set({ videoScrubRate: rate }); // optimistic: the grid reacts instantly
    try {
      // through the single writer (S1.12), never a private pool connection
      await writeSetting(SCRUB_RATE_KEY, String(rate));
      toast.success(i18n.t("settings.scrub_saved", { rate }));
    } catch (e) {
      console.error("settings save failed", e);
      toast.error(i18n.t("settings.scrub_failed"));
    }
  },

  setHoverCaptions: async (on) => {
    set({ hoverCaptions: on }); // optimistic: the grid reacts instantly
    try {
      await writeSetting(HOVER_CAPTIONS_KEY, String(on));
    } catch (e) {
      console.error("hover captions save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setCardHover: async (on) => {
    set({ cardHover: on });
    try {
      await writeSetting(CARD_HOVER_KEY, String(on));
    } catch (e) {
      console.error("card hover save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setCardGlow: async (on) => {
    set({ cardGlow: on }); // optimistic: the next hover shows the edge
    try {
      await writeSetting(CARD_GLOW_KEY, String(on));
    } catch (e) {
      console.error("card glow save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setTextSelection: async (on) => {
    set({ textSelection: on });
    // the class flips immediately — no restart, no repaint lag
    document.documentElement.classList.toggle("allow-select", on);
    try {
      await writeSetting(TEXT_SELECTION_KEY, String(on));
    } catch (e) {
      console.error("text selection save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setProfiler: async (on) => {
    set({ profiler: on }); // the overlay mounts/unmounts live
    try {
      await writeSetting(PROFILER_KEY, String(on));
    } catch (e) {
      console.error("profiler save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setProfilerCorner: async (profilerCorner) => {
    set({ profilerCorner }); // the overlay jumps to the new corner instantly
    try {
      await writeSetting(PROFILER_CORNER_KEY, profilerCorner);
    } catch (e) {
      console.error("profiler corner save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setVideoAutoplay: async (on) => {
    set({ videoAutoplay: on }); // optimistic: the player reacts instantly
    try {
      await writeSetting(VIDEO_AUTOPLAY_KEY, String(on));
    } catch (e) {
      console.error("autoplay setting save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setSwipeNavigate: async (on) => {
    set({ swipeNavigate: on }); // optimistic: the lightbox reacts instantly
    try {
      await writeSetting(SWIPE_NAVIGATE_KEY, String(on));
    } catch (e) {
      console.error("swipe setting save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setPillAlign: async (pillAlign: PillAlign) => {
    set({ pillAlign }); // optimistic: the open viewer moves immediately
    try {
      await writeSetting(PILL_ALIGN_KEY, pillAlign);
    } catch (e) {
      console.error("pill align save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setShowFps: async (showFps) => {
    set({ showFps });
    try {
      await writeSetting(SHOW_FPS_KEY, String(showFps));
    } catch (e) {
      console.error("fps setting save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },
  setShowExcluded: async (showExcluded) => {
    set({ showExcluded });
    try {
      await writeSetting(SHOW_EXCLUDED_KEY, String(showExcluded));
    } catch (e) {
      console.error("show excluded save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setThumbWorkers: async (thumbWorkers) => {
    set({ thumbWorkers });
    try {
      // the Rust engine re-reads `thumb_workers` per request, so this takes
      // effect on the next thumbnail without a restart
      await writeSetting(THUMB_WORKERS_KEY, String(thumbWorkers));
      toast.success(i18n.t("settings.workers_saved", { count: thumbWorkers }));
    } catch (e) {
      console.error("thumb workers save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setAccent: async (accent) => {
    set({ accent }); // optimistic: CSS vars repaint before the row lands
    applyAccent(accent);
    try {
      await writeSetting(ACCENT_SETTING_KEY, accent);
    } catch (e) {
      console.error("accent save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setGridDensity: async (gridDensity) => {
    set({ gridDensity }); // optimistic: the grid re-lays out live
    try {
      await writeSetting(DENSITY_KEY, gridDensity);
    } catch (e) {
      console.error("grid density save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setVideoSaturation: async (v) => {
    set({ videoSaturation: v }); // optimistic: the filter updates on input
    applyVideoFilter(v, useAppSettings.getState().videoSharpness);
    try {
      await writeSetting(VIDEO_SATURATION_KEY, String(v));
    } catch (e) {
      console.error("video saturation save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setVideoSharpness: async (v) => {
    set({ videoSharpness: v }); // optimistic
    applyVideoFilter(useAppSettings.getState().videoSaturation, v);
    try {
      await writeSetting(VIDEO_SHARPNESS_KEY, String(v));
    } catch (e) {
      console.error("video sharpness save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setCollageFit: async (collageFit) => {
    set({ collageFit }); // optimistic: open collage restyles instantly
    try {
      await writeSetting(COLLAGE_FIT_KEY, collageFit);
    } catch (e) {
      console.error("collage fit save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setDirectPlayback: async (directPlayback) => {
    set({ directPlayback }); // optimistic: the next opened video follows at once
    try {
      await writeSetting(DIRECT_PLAYBACK_KEY, String(directPlayback));
    } catch (e) {
      console.error("direct playback setting save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setMainLayout: async (mainLayout) => {
    set({ mainLayout }); // optimistic: the shell re-renders live, no reload
    try {
      await writeSetting(MAIN_LAYOUT_KEY, mainLayout);
    } catch (e) {
      console.error("main layout save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setTheme: async (theme) => {
    set({ theme }); // optimistic: a repaint, not a reload
    // the accent is the M3 seed, so the new scheme is derived from the
    // accent the user already has — one call paints every role
    applyTheme(theme, get().accent);
    try {
      await writeSetting(THEME_KEY, theme);
    } catch (e) {
      console.error("theme save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setBackgroundMode: async (backgroundMode) => {
    set({ backgroundMode }); // optimistic: the tray arms/removes immediately
    await applyBackgroundMode(backgroundMode);
    try {
      await writeSetting(BACKGROUND_MODE_KEY, String(backgroundMode));
    } catch (e) {
      console.error("background mode save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setUiMotion: async (uiMotion) => {
    set({ uiMotion });
    applyUiMotion(uiMotion); // the flag flips before the write lands
    try {
      await writeSetting(UI_MOTION_KEY, String(uiMotion));
    } catch (e) {
      console.error("ui motion save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setUiRadius: async (uiRadius) => {
    set({ uiRadius });
    applyUiRadius(uiRadius); // live restyle, no reload
    try {
      await writeSetting(RADIUS_KEY, uiRadius);
    } catch (e) {
      console.error("ui radius save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },

  setNavHidden: async (id, hidden) => {
    const current = useAppSettings.getState().hiddenNav;
    // keep NAV_TOGGLE_IDS order so the stored string is stable across toggles
    const set_ = new Set(current);
    if (hidden) set_.add(id);
    else set_.delete(id);
    const next = NAV_TOGGLE_IDS.filter((x) => set_.has(x));
    set({ hiddenNav: next });
    try {
      await writeSetting(NAV_HIDDEN_KEY, next.join(","));
    } catch (e) {
      console.error("nav visibility save failed", e);
      toast.error(i18n.t("errors.action_failed"));
    }
  },
}));

// The tray menu is built in Rust, so its labels must follow the app language:
// switching to English while background mode is armed re-arms it with the new
// strings (a no-op when the mode is off).
i18n.on("languageChanged", () => {
  if (useAppSettings.getState().backgroundMode) void applyBackgroundMode(true);
});

/** Unknown radius values fall back to the default language. */
function readRadius(raw: string | undefined): UiRadius {
  return raw === "sharp" || raw === "round" ? raw : DEFAULT_RADIUS;
}

/** Anything unexpected in the stored accent falls back to the default. */
function readAccent(raw: string | undefined): string {
  return raw && /^#[0-9a-f]{6}$/i.test(raw) ? raw : DEFAULT_ACCENT;
}

/** Unknown density values fall back to the medium preset. */
function readDensity(raw: string | undefined): GridDensity {
  return raw === "comfort" || raw === "compact" ? raw : DEFAULT_DENSITY;
}

/** P7 F4: clamp + parse a persisted filter value; unexpected → fallback. */
function readFilterNumber(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

/** Anything unexpected in the stored value falls back to the centre. */
function readPillAlign(raw: string | undefined): PillAlign {
  return raw === "left" || raw === "right" ? raw : DEFAULT_PILL_ALIGN;
}

/** Unknown or out-of-range worker counts fall back to the default (Rust clamps too). */
function readWorkers(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 && n <= 16 ? n : DEFAULT_THUMB_WORKERS;
}

/** Anything unexpected in the stored corner falls back to the bottom-left. */
function readProfilerCorner(raw: string | undefined): ProfilerCorner {
  return raw === "tl" || raw === "tr" || raw === "br" ? raw : DEFAULT_PROFILER_CORNER;
}
