import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, formatCount } from "@/lib/api";
import { useRootsStore, useScanStore } from "@/state/library";
import { IconButton } from "@/components/ui/IconButton";
import { toast } from "sonner";

/**
 * Shared scan affordances.
 *
 * `RescanButton` — one control in every shell: a rescan used to be reachable
 * only from Settings, which is why files added on disk "never appeared".
 * It spins while a scan runs and disables itself so a second pass cannot stack.
 */
export function RescanButton({
  className,
  size = 18,
}: {
  className?: string;
  size?: number;
}) {
  const { t } = useTranslation();
  const scanning = useScanStore((s) => s.scanningRootId !== null);
  const [busy, setBusy] = useState(false);
  const label = scanning || busy ? t("scan_progress.scanning") : t("sidebar.rescan_all");

  const run = async () => {
    if (busy || scanning) return;
    setBusy(true);
    try {
      await useRootsStore.getState().rescanAll();
    } catch (e) {
      console.error("rescan all failed", e);
      toast.error(t("errors.action_failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <IconButton
      label={label}
      onClick={() => void run()}
      disabled={busy || scanning}
      className={cn(scanning && "text-accent", className)}
    >
      <RefreshCw size={size} className={cn((busy || scanning) && "animate-spin")} />
    </IconButton>
  );
}

/**
 * The one-line library meta under a title: the static size summary at rest,
 * the live scan counter while a walk is in flight (accent dot = work).
 */
export function ScanMeta({
  fallback,
  className,
}: {
  fallback: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const scanning = useScanStore((s) => s.scanningRootId !== null);
  const done = useScanStore((s) => s.done);
  const added = useScanStore((s) => s.added);

  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-2 font-mono text-[11px] uppercase leading-4 tracking-[0.16em] text-ttertiary",
        className,
      )}
    >
      {scanning && (
        <span aria-hidden className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-accent" />
      )}
      <span className="truncate">
        {scanning
          ? t("scan_progress.seen_added", {
              done: formatCount(done),
              added: formatCount(added),
            })
          : fallback}
      </span>
    </span>
  );
}

/**
 * Right-side scan notification (user request: "красивое уведомление сбоку о
 * состоянии сканирования").
 *
 * It is a side card, not a toast: toasts are transient errors, a scan is a
 * process with a duration, a path and a result. It appears with the first
 * progress event, shows the walked path, a determinate bar when the walker
 * knows the total, and then holds a "done · N added" card for a few seconds
 * before leaving. Cancel is available while the walk is running.
 */
const DONE_HOLD_MS = 6_000;

export function ScanHud() {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const scanningRootId = useScanStore((s) => s.scanningRootId);
  const phase = useScanStore((s) => s.phase);
  const done = useScanStore((s) => s.done);
  const total = useScanStore((s) => s.total);
  const added = useScanStore((s) => s.added);
  const currentPath = useScanStore((s) => s.currentPath);
  const finishedAt = useScanStore((s) => s.finishedAt);
  const roots = useRootsStore((s) => s.roots);

  const scanning = scanningRootId !== null;
  const [now, setNow] = useState(() => Date.now());

  // tick only inside the short "done" window (no timer in idle)
  useEffect(() => {
    if (!finishedAt || scanning) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [finishedAt, scanning]);

  const recentlyDone = finishedAt !== null && now - finishedAt < DONE_HOLD_MS;
  const visible = scanning || recentlyDone;
  const complete = phase === "finalize" || (!scanning && recentlyDone);
  const label = roots.find((r) => r.id === scanningRootId)?.label ?? "";
  const ratio = total > 0 ? Math.min(1, done / total) : null;

  const cancel = () => {
    if (scanningRootId === null) return;
    void api
      .cancelScan(scanningRootId)
      .catch(() => toast.error(t("errors.action_failed")))
      .finally(() => useScanStore.getState().finish());
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="status"
          aria-live="polite"
          data-scan-hud=""
          initial={reduced ? false : { opacity: 0, x: 28, y: 6 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: 28 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="glass fixed bottom-14 right-4 z-[120] w-[324px] max-w-[calc(100vw-2rem)] rounded-viewer p-4 shadow-[0_18px_48px_rgba(0,0,0,.5)]"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-pill",
                complete ? "bg-accent/15 text-accent" : "bg-white/[.06] text-accent",
              )}
            >
              {complete ? (
                <Check size={16} />
              ) : (
                <RefreshCw size={15} className="animate-spin" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-tprimary">
                {complete ? t("scan_hud.done") : t("scan_hud.title")}
              </p>
              <p className="mt-0.5 truncate font-mono text-[10.5px] text-ttertiary">
                {complete
                  ? added > 0
                    ? t("scan_hud.added", { count: formatCount(added) })
                    : t("scan_hud.nothing_new")
                  : label || t("scan_hud.title")}
              </p>
            </div>
            {scanning ? (
              <button
                type="button"
                aria-label={t("scan_hud.cancel")}
                title={t("scan_hud.cancel")}
                onClick={cancel}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ttertiary transition-colors duration-[120ms] hover:bg-white/[.08] hover:text-tprimary"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>

          {/* path / counters */}
          <div className="mt-3 min-w-0">
            {scanning ? (
              <p className="timecode truncate text-[10px] text-ttertiary">
                {currentPath || t("scan_hud.preparing")}
              </p>
            ) : null}
            <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[10.5px] tabular-nums text-ttertiary">
              <span className="truncate">
                {scanning
                  ? total > 0
                    ? t("scan_hud.progress", {
                        done: formatCount(done),
                        total: formatCount(total),
                      })
                    : t("scan_progress.seen_added", {
                        done: formatCount(done),
                        added: formatCount(added),
                      })
                  : null}
              </span>
              {scanning && total > 0 && (
                <span className="shrink-0">{Math.round((ratio ?? 0) * 100)}%</span>
              )}
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-pill bg-white/[.08]">
              <div
                className={cn(
                  "h-full rounded-pill bg-accent transition-[width] duration-300 ease-out",
                  ratio === null && "w-1/3 animate-pulse",
                )}
                style={ratio === null ? undefined : { width: `${ratio * 100}%` }}
              />
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
