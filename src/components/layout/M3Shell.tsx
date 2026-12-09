import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { SearchField } from "@/components/library/SearchField";
import { RescanButton } from "@/components/library/ScanStatus";
import { RandomCollageButton, SortMenu } from "@/components/library/LibraryTopBar";
import { FAB } from "@/components/ui/FAB";
import { IconButton } from "@/components/ui/IconButton";
import type { SidebarItem } from "@/components/ui/SidebarRail";

/**
 * Material 3 shell — the layout that is Material You all the way down:
 *
 *  - **Navigation rail** (M3 spec): 80dp wide, 56×32 pill indicator on the
 *    active destination (secondary-container), icon over a 12sp label, the
 *    rail itself on `surface` with a single hairline;
 *  - **Top app bar** (small): 64dp, `surface-container-low`, title in M3's
 *    titleLarge (22/28);
 *  - **Search bar** (M3): 56dp tall, fully rounded, `surface-container-high`,
 *    leading search icon — it replaces the floating field the other shells use;
 *  - **FAB**: 56dp, primary-container, bottom-right, adds a library.
 *
 * No library bar, no status footer: M3 is a chrome-light system, and the rail
 * carries every destination. The counter sits in the app bar as M3's supporting
 * text, not as a third toolbar.
 */
export function M3Shell({
  title,
  count,
  items,
  onAddLibrary,
  onSettings,
  children,
}: {
  title: string;
  count: number;
  items: SidebarItem[];
  onAddLibrary: () => void;
  onSettings: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  // a drive with a capacity bar is a readout, not a destination
  const destinations = items.filter((i) => !i.capacity);

  return (
    <div className="flex min-h-0 flex-1">
      <nav
        aria-label={t("sidebar.library")}
        className="flex h-full w-20 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-hairline bg-surface-1 py-3"
      >
        {destinations.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onSelect}
            aria-current={item.active ? "page" : undefined}
            data-ripple
            className="m3-state group flex w-full shrink-0 flex-col items-center gap-0.5 py-1"
          >
            <span
              className={cn(
                "flex h-8 w-14 items-center justify-center rounded-pill transition-colors duration-[var(--md-dur-short)]",
                item.active
                  ? "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"
                  : "text-tsecondary group-hover:bg-white/[.06] group-hover:text-tprimary",
              )}
            >
              <span className="flex items-center [&>svg]:h-5 [&>svg]:w-5">{item.icon}</span>
            </span>
            <span
              className={cn(
                "max-w-[72px] truncate text-[11px] leading-4",
                item.active ? "text-tprimary" : "text-ttertiary",
              )}
            >
              {item.label}
            </span>
          </button>
        ))}

        <div className="mt-auto flex flex-col items-center gap-1 pt-2">
          <IconButton label={t("sidebar.add_library")} onClick={onAddLibrary}>
            <Plus size={20} />
          </IconButton>
          <IconButton label={t("sidebar.settings")} onClick={onSettings}>
            <Settings size={20} />
          </IconButton>
        </div>
      </nav>

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center gap-3 bg-[var(--md-surface-container-low)] px-6">
          {/* narrow windows: the title truncates and the search gives up width
              first — the app bar must never push the settings action off-screen */}
          <h1 className="min-w-0 shrink truncate text-[22px] font-normal leading-7 text-[var(--md-on-surface)]">
            {title}
          </h1>
          <span className="hidden shrink-0 font-mono text-[12px] tabular-nums text-ttertiary md:inline">
            {count}
          </span>

          <SearchField look="filled" className="mx-auto min-w-0 max-w-[420px] flex-1" />

          {/* no library bar in this shell — sorting and the random collage
              live in the app bar instead */}
          <SortMenu />
          <RandomCollageButton />
          <RescanButton />
          <IconButton label={t("sidebar.settings")} onClick={onSettings}>
            <Settings size={18} />
          </IconButton>
        </header>

        {children}

        <FAB
          label={t("sidebar.add_library")}
          onClick={onAddLibrary}
          className="absolute bottom-6 right-6"
        >
          <Plus size={24} />
        </FAB>
      </main>
    </div>
  );
}
