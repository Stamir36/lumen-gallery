import { useTranslation } from "react-i18next";
import { Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { SearchField } from "@/components/library/SearchField";
import { IconButton } from "@/components/ui/IconButton";
import { RescanButton, ScanMeta } from "@/components/library/ScanStatus";
import { RandomCollageButton, SortMenu } from "@/components/library/LibraryTopBar";
import type { SidebarItem } from "@/components/ui/SidebarRail";

/**
 * Zen chrome — the `zen` layout's whole interface.
 *
 * There are no bars: the grid runs edge to edge and everything the library
 * needs floats over it in glass pills — where you are (top left), the actions
 * (top right: rescan / add / settings), where you can go (bottom centre) and a
 * one-line library status (bottom right, hidden on narrow windows).
 *
 * The layout stays quiet, but it is no longer a dead end: a rescan is one tap
 * away, and the top-right pill's icon spins while the walker is running.
 * The wrapper is pointer-transparent so hovering the grid still works; only
 * the pills take input.
 */
export function ZenChrome({
  title,
  count,
  items,
  onAddLibrary,
  onSettings,
  meta,
}: {
  title: string;
  count: number;
  items: SidebarItem[];
  onAddLibrary: () => void;
  onSettings: () => void;
  /** "12 482 элемента · 348 GB" — the bottom-right readout */
  meta?: string;
}) {
  const { t } = useTranslation();
  // the capacity row (a drive) is not a destination: skip it, it has no click
  const destinations = items.filter((i) => !i.capacity);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="glass pointer-events-auto flex h-12 min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-pill pl-4 pr-2">
          <span className="truncate text-sm font-medium text-tprimary">{title}</span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ttertiary">
            {count}
          </span>
          <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-hairline-hover" />
          <SearchField look="compact" className="hidden shrink-0 sm:block" />
        </div>

        <div className="glass pointer-events-auto flex h-12 shrink-0 items-center gap-0.5 rounded-pill p-1">
          <SortMenu />
          <RandomCollageButton />
          <RescanButton />
          <IconButton label={t("sidebar.add_library")} onClick={onAddLibrary}>
            <Plus size={18} />
          </IconButton>
          <IconButton label={t("sidebar.settings")} onClick={onSettings}>
            <Settings size={18} />
          </IconButton>
        </div>
      </div>

      <div className="relative flex items-end justify-center">
        <div className="glass pointer-events-auto flex items-center gap-1 rounded-pill p-1.5">
          {destinations.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              title={item.label}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              data-ripple
              className={cn(
                "m3-state flex h-9 w-9 items-center justify-center rounded-pill transition-colors duration-[160ms]",
                item.divider && "ml-1",
                item.active
                  ? "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"
                  : "text-tsecondary hover:text-tprimary",
              )}
            >
              <span className="flex items-center [&>svg]:h-[18px] [&>svg]:w-[18px]">
                {item.icon}
              </span>
            </button>
          ))}
        </div>

        {/* status readout: quiet, out of the way, and only where there is room */}
        <div className="glass pointer-events-auto absolute bottom-0 right-0 hidden rounded-pill px-3.5 py-2 lg:block">
          <ScanMeta fallback={meta ?? String(count)} />
        </div>
      </div>
    </div>
  );
}
