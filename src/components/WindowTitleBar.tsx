import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Minus, Square, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { tauriAvailable } from "@/lib/assets";
import { isDesktop } from "@/lib/platform";
import { APP_VERSION } from "@/lib/version";
import appIcon from "@/../assets/icon.svg";

/**
 * Window controls, browser-safe.
 *
 * Every one of these calls goes through the Tauri IPC bridge, which does not
 * exist in a plain browser. `getCurrentWindow()` THROWS synchronously there
 * (`__TAURI_INTERNALS__.metadata` of undefined), and because it ran inside an
 * effect the throw unmounted the whole route — the QA surfaces (#/settings,
 * #/onboarding) rendered a blank page. The guard keeps those routes usable as
 * the screenshot harness the e2e suite relies on.
 */
function win() {
  return tauriAvailable() ? getCurrentWindow() : null;
}

const btnBase =
  "flex h-10 w-10 shrink-0 items-center justify-center text-tsecondary " +
  "transition-all duration-[160ms] ease-out active:scale-[.97]";

/**
 * The empty strip that drags the frameless window. Exported so the tool pages
 * with their own slim headers (duplicates, disk, play) can drop one into the
 * header row — without it those pages were fixed chrome that could not be
 * moved (user note: "не во всех окнах работает перетаскивание за TitleBar").
 */
export function DragRegion({ className }: { className?: string }) {
  return (
    <div
      data-tauri-drag-region={isDesktop ? "true" : undefined}
      className={cn("h-full min-w-6 flex-1 cursor-default", className)}
      onMouseDown={isDesktop ? (e) => e.buttons === 1 && void win()?.startDragging() : undefined}
      onDoubleClick={isDesktop ? () => void win()?.toggleMaximize() : undefined}
    />
  );
}

/** Any control that must NOT start a window drag marks itself. */
const NO_DRAG = "button, a, input, select, textarea, [role='slider'], [data-no-drag]";

/**
 * Chunky window controls for a frameless Tauri window (DESIGN.md v2.2 §6.7).
 *
 * DRAGGING (user report: "берусь за шапку — не срабатывает, только за краешек"):
 * the old header only dragged on the narrow spacer between the clusters, so the
 * wordmark side, the gap around the app actions and the header's own padding
 * were dead. The WHOLE header is now the drag surface — one mousedown handler
 * that ignores interactive controls — and the spacer is just layout. Manual
 * `startDragging()` rather than the passive `data-tauri-drag-region` attribute,
 * because the attribute only fires when the event target itself owns it (a
 * nested span kills it), and having both doubled the call.
 */
export function WindowTitleBar({
  title = "LUMEN",
  leftAction,
  right,
  /** F4: rail mode hosts the library controls HERE, so the screen carries
   *  exactly one header; classic mode leaves it undefined */
  center,
}: {
  title?: string;
  leftAction?: ReactNode;
  /** slot rendered before the window controls (e.g. the view-mode switcher) */
  right?: ReactNode;
  /** slot between the wordmark and the drag spacer (library controls, rail) */
  center?: ReactNode;
}) {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);

  const update = () =>
    win()
      ?.isMaximized()
      .then(setMaximized)
      .catch(() => setMaximized(false));

  useEffect(() => {
    if (!tauriAvailable()) return;
    const unlisten = listen("tauri://resize", update);
    update();
    return () => {
      unlisten.then((f) => f());
    };
  }, []);

  const minimize = () => win()?.minimize();
  const toggleMaximize = () => win()?.toggleMaximize();
  const close = () => win()?.close();

  /** Swallow mousedown so controls never begin a window drag. */
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const isInteractive = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest(NO_DRAG);

  /** The whole header drags (empty stretches, padding, wordmark cluster). */
  const startDrag = (e: React.MouseEvent) => {
    if (!isDesktop || e.button !== 0) return;
    if (isInteractive(e.target)) return;
    e.preventDefault();
    void win()?.startDragging();
  };

  const headerDoubleClick = (e: React.MouseEvent) => {
    if (!isDesktop || isInteractive(e.target)) return;
    void win()?.toggleMaximize();
  };

  return (
    <header
      onMouseDown={startDrag}
      onDoubleClick={headerDoubleClick}
      className="flex h-14 shrink-0 select-none items-center border-b border-hairline bg-surface-1"
    >
      {/* left cluster: app mark + wordmark + tiny version pill (BUGS 29.09:
          the hard-coded v0.1 disagreed with the About screen; the version now
          reads from APP_VERSION and lives in a quiet pill by the name).
          The cluster is part of the drag surface — clicking the wordmark moves
          the window like any native title bar; only the controls opt out. */}
      <div className="flex h-full items-center gap-3 px-4">
        {leftAction ?? (
          <img
            src={appIcon}
            alt=""
            aria-hidden
            width={20}
            height={20}
            draggable={false}
            className="h-5 w-5 rounded-[6px]"
          />
        )}
        <span className="font-sans text-sm font-semibold tracking-tight text-tprimary">
          {title}
        </span>
        <span
          aria-hidden
          className="rounded-pill bg-white/[.05] px-1.5 py-px font-mono text-[10px] leading-4 tabular-nums text-ttertiary"
        >
          v{APP_VERSION}
        </span>
      </div>

      {/* F4: in rail mode the library search + sort/view/selection live in the
          titlebar — one header for the whole screen. Swallowed mousedown so
          the controls never start a window drag. */}
      {center && (
        <div
          className="flex h-full min-w-0 flex-1 items-center gap-2 px-4"
          data-no-drag
          onMouseDown={stop}
          onDoubleClick={stop}
        >
          {center}
        </div>
      )}

      {/* drag spacer — pure layout now: the header above owns the gesture */}
      <div className="h-full min-w-6 flex-1" />

      {/* app-level actions: kept out of the drag gesture */}
      {right && (
        <div
          className="flex h-full shrink-0 items-center gap-2 pr-2"
          data-no-drag
          onMouseDown={stop}
          onDoubleClick={stop}
        >
          {right}
        </div>
      )}

      {/* right cluster: window controls — desktop only, Android has none */}
      <div
        className={cn("h-full items-center gap-0.5 pr-2", isDesktop ? "flex" : "hidden")}
        data-no-drag
        onMouseDown={stop}
        onDoubleClick={stop}
      >
        <button
          aria-label={t("titlebar.minimize")}
          title={t("titlebar.minimize")}
          className={cn(btnBase, "rounded-control hover:bg-surface-2")}
          onMouseDown={stop}
          onClick={minimize}
        >
          <Minus size={18} />
        </button>
        <button
          aria-label={maximized ? t("titlebar.restore") : t("titlebar.maximize")}
          title={maximized ? t("titlebar.restore") : t("titlebar.maximize")}
          className={cn(btnBase, "rounded-control hover:bg-surface-2")}
          onMouseDown={stop}
          onClick={toggleMaximize}
        >
          {maximized ? <Square size={16} /> : <Maximize2 size={16} />}
        </button>
        <button
          aria-label={t("titlebar.close")}
          title={t("titlebar.close")}
          className={cn(
            btnBase,
            "rounded-control text-danger hover:bg-danger/[.14] hover:text-danger",
          )}
          onMouseDown={stop}
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
    </header>
  );
}
