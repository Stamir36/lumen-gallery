import { readSetting, writeSetting } from "@/i18n";

/**
 * PLAYBACK SPEED v2 — the speed you chose stays with the material.
 *
 * One `settings` row holds a JSON map: `"*"` is the last speed used (a fresh
 * folder opens at it), every other key is a DIRECTORY (the file's parent), so
 * an anime folder remembered at 1.25× does not make a photo folder run fast.
 * Only 48 directories are kept (insertion order = recency).
 */
const KEY = "video_rate_map";
const MAX_DIRS = 48;

type RateMap = Record<string, number>;

let cache: RateMap | null = null;
let inflight: Promise<RateMap> | null = null;

/** 0.05 steps inside 0.25–4× — the decoder's own range, nothing wilder */
export function clampRate(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const stepped = Math.round(value * 20) / 20;
  return Math.max(0.25, Math.min(4, stepped));
}

export function rateStep(rate: number, delta: number): number {
  return clampRate(rate + delta);
}

/** "1×", "1.25×" — the mono label next to the gauge */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 100) / 100}×`;
}

/** the file's parent directory — the granularity speed is remembered at */
export function dirOf(path: string): string {
  const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return cut > 0 ? path.slice(0, cut) : "";
}

async function load(): Promise<RateMap> {
  if (cache) return cache;
  if (!inflight) {
    inflight = readSetting(KEY)
      .then((raw) => {
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object") return {};
        const map: RateMap = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === "number" && Number.isFinite(v)) map[k] = clampRate(v);
        }
        return map;
      })
      .catch(() => ({}))
      .finally(() => {
        inflight = null;
      });
  }
  const parsed = await inflight;
  cache = parsed;
  return parsed;
}

/** the rate this file opens at: its folder, else the last speed used, else 1× */
export async function rateFor(path: string): Promise<number> {
  const map = await load();
  return map[dirOf(path)] ?? map["*"] ?? 1;
}

/** remember one rate: for the file's folder AND as the last speed used */
export async function rememberRate(path: string, rate: number): Promise<void> {
  const map = await load();
  const r = clampRate(rate);
  const dir = dirOf(path);
  // re-inserting moves the key to the end: the object itself is the recency list
  if (dir) delete map[dir];
  delete map["*"];
  if (dir) map[dir] = r;
  map["*"] = r;
  const dirs = Object.keys(map).filter((k) => k !== "*");
  while (dirs.length > MAX_DIRS) {
    const oldest = dirs.shift();
    if (oldest) delete map[oldest];
  }
  try {
    await writeSetting(KEY, JSON.stringify(map));
  } catch (e) {
    console.error("rate memory save failed", e);
  }
}
