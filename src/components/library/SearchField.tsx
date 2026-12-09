import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchDraft } from "@/lib/hooks";
import { useLibraryUi } from "@/state/library-ui";

/**
 * The library search — ONE implementation for every shell.
 *
 * Four shells used to carry their own copy of the store binding, the debounce
 * hook, the Escape handler and a window-level "/" listener (and the style sheet
 * mounted all four at once). Behaviour lives here; a shell only picks a look:
 *
 *  - `bar`     library bar: solid surface-2 pill, "/" hint, Esc chip  (h-10)
 *  - `compact` floating zen pill                                      (h-8)
 *  - `filled`  M3 search bar on surface-container-high                (h-12)
 *  - `outline` editorial hero field: hairline outline, transparent     (h-12)
 */
export type SearchFieldLook = "bar" | "compact" | "filled" | "outline";

const LOOKS: Record<
  SearchFieldLook,
  { input: string; icon: string; iconSize: number; hint: boolean }
> = {
  bar: {
    input:
      "h-10 w-[min(340px,26vw)] rounded-pill bg-surface-2 pl-10 pr-10 text-sm hover:bg-surface-3 focus:bg-surface-3",
    icon: "left-4",
    iconSize: 15,
    hint: true,
  },
  compact: {
    input: "h-8 w-44 rounded-pill bg-white/[.06] pl-8 pr-3 text-[13px] focus:bg-white/[.10]",
    icon: "left-2.5",
    iconSize: 14,
    hint: false,
  },
  filled: {
    input:
      "h-12 w-full rounded-pill bg-[var(--md-surface-container-high)] pl-12 pr-4 text-sm focus:bg-[var(--md-surface-container-highest)]",
    icon: "left-4",
    iconSize: 18,
    hint: false,
  },
  outline: {
    input:
      "h-12 w-full rounded-pill border border-hairline bg-transparent pl-12 pr-4 text-sm hover:bg-white/[.04] focus:border-transparent focus:bg-white/[.07]",
    icon: "left-5",
    iconSize: 17,
    hint: false,
  },
};

/**
 * "/" focuses the search from anywhere (SPEC §6). Exactly ONE field is live at
 * a time: the last one mounted installs itself and restores the previous one on
 * unmount, so a preview grid with four shells cannot register four listeners
 * that all try to focus their own input.
 */
let activeFocus: (() => void) | null = null;
let hotkeyInstalled = false;

function installHotkey() {
  if (hotkeyInstalled) return;
  hotkeyInstalled = true;
  window.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
    if (!activeFocus) return;
    e.preventDefault();
    activeFocus();
  });
}

export function SearchField({
  look = "bar",
  className,
}: {
  look?: SearchFieldLook;
  className?: string;
}) {
  const { t } = useTranslation();
  const q = useLibraryUi((s) => s.q);
  const setQ = useLibraryUi((s) => s.setQ);
  const [draft, setDraft] = useSearchDraft(q, setQ);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    installHotkey();
    const focus = () => inputRef.current?.focus();
    const previous = activeFocus;
    activeFocus = focus;
    return () => {
      if (activeFocus === focus) activeFocus = previous;
    };
  }, []);

  const style = LOOKS[look];
  const placeholder = t("topbar.search_placeholder");

  return (
    <div className={cn("relative", className)}>
      <Search
        size={style.iconSize}
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-ttertiary",
          style.icon,
        )}
      />
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setQ("");
            e.currentTarget.blur();
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "text-tprimary outline-none transition-colors duration-[160ms] placeholder:text-ttertiary",
          style.input,
        )}
      />
      {style.hint ? (
        draft ? (
          <button
            type="button"
            aria-label={t("topbar.clear_search")}
            onClick={() => setQ("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-ttertiary hover:text-tprimary"
          >
            esc
          </button>
        ) : (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-[6px] bg-white/[.06] px-1.5 font-mono text-[11px] text-ttertiary">
            /
          </span>
        )
      ) : null}
    </div>
  );
}
