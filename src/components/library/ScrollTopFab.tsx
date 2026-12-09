import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { ArrowUp } from "lucide-react";

/**
 * Floating scroll-top button (FIX 6): 44px frosted-glass circle per the v2.1
 * whitelist recipe, arrow icon only. Appears with a spring after ~600px of
 * scrolling, hides at the top, smooth-scrolls back.
 *
 * Takes the SCROLLER ELEMENT as a prop (F11): the grid swaps scrollers between
 * view modes (Virtuoso ↔ masonry), and a ref object would never re-attach the
 * scroll listener on the swap — an element prop re-runs the effect.
 */
export function ScrollTopFab({ target }: { target: HTMLElement | null }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  /** stop() of the in-flight walk — cancelled on unmount / scroller swap */
  const cancelWalk = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!target) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setVisible(target.scrollTop > 600);
      });
    };
    onScroll();
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      setVisible(false);
    };
  }, [target]);

  useEffect(() => () => cancelWalk.current?.(), [target]);

  /**
   * STEPPED WALK, not `scrollTo({ behavior: "smooth" })`.
   *
   * On the virtualized list a single native smooth scroll is cancelled almost
   * immediately: the first frames pull rows in ABOVE the viewport, the
   * virtualizer re-anchors `scrollTop` to keep the visible tiles still, and the
   * browser gives up on the animation (measured on the real library: 20000 →
   * 19846 and stuck, the button looked dead). Feeding the offset one frame at a
   * time keeps the goal moving, so re-anchoring cannot stop it: 30k px lands at
   * 0 in ~1.4s. Any wheel/touch input cancels the walk, so the user always wins.
   */
  const scrollToTop = useCallback(() => {
    cancelWalk.current?.();
    if (!target) return;
    if (reduced) {
      target.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    let done = false;
    const stop = () => {
      if (done) return;
      done = true;
      target.removeEventListener("wheel", stop);
      target.removeEventListener("touchstart", stop);
      cancelWalk.current = null;
    };
    target.addEventListener("wheel", stop, { passive: true });
    target.addEventListener("touchstart", stop, { passive: true });
    cancelWalk.current = stop;
    const step = () => {
      if (done) return;
      const top = target.scrollTop;
      if (top <= 1) {
        target.scrollTop = 0;
        stop();
        return;
      }
      // ease-out: a fixed floor keeps the last pixels from crawling
      target.scrollTop = Math.max(0, top - Math.max(60, top * 0.14));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, reduced]);

  return (
    <AnimatePresence>
      {visible && target && (
        <motion.button
          type="button"
          aria-label={t("fab.scroll_top")}
          title={t("fab.scroll_top")}
          initial={reduced ? false : { opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          onClick={scrollToTop}
          className="glass absolute bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-pill text-tprimary transition-transform duration-[160ms] active:scale-[.92]"
        >
          <ArrowUp size={18} />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
