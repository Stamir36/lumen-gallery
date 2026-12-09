import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

/**
 * Observable element width — justified rows are width-dependent, so the grid
 * recomputes its row packing whenever the window/panel resizes.
 */
export function useElementWidth(ref: RefObject<HTMLElement | null>, fallback = 1200) {
  const [width, setWidth] = useState(fallback);

  // MEASURE BEFORE PAINT: the old useEffect measured after the first frame,
  // so a freshly opened grid packed its rows at the 1280 fallback and visibly
  // re-flowed one frame later. useLayoutEffect commits the real width with the
  // first paint (the ResizeObserver still handles every later resize).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(1, Math.round(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

/**
 * Search draft: the input renders from LOCAL state and commits the value to
 * the shared store (and therefore to the query) after `delay`. Typing used to
 * put every keystroke into the store, which re-keyed the media query — a full
 * `list_media` round trip plus a re-layout per character. A route reset of the
 * shared value still flows back into the draft.
 */
export function useSearchDraft(
  value: string,
  commit: (next: string) => void,
  delay = 220,
) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (draft === value) return;
    const id = window.setTimeout(() => commit(draft), delay);
    return () => window.clearTimeout(id);
  }, [draft, value, commit, delay]);

  return [draft, setDraft] as const;
}

/** rAF-throttled scroll subscription (masonry virtual window). */
export function useRafScroll(
  ref: RefObject<HTMLElement | null>,
  onScroll: (top: number, height: number) => void,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const handle = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        onScroll(el.scrollTop, el.clientHeight);
      });
    };
    handle();
    el.addEventListener("scroll", handle, { passive: true });
    const ro = new ResizeObserver(handle);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", handle);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, onScroll]);
}
