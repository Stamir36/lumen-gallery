import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/api";
import { SearchField } from "@/components/library/SearchField";
import { IconButton } from "@/components/ui/IconButton";
import { RescanButton, ScanMeta } from "@/components/library/ScanStatus";
import { RandomCollageButton, SortMenu } from "@/components/library/LibraryTopBar";
import type { SidebarItem } from "@/components/ui/SidebarRail";

/**
 * Editorial shell — the "modern", type-led layout.
 *
 * Instead of chrome rows it opens with a HERO: the library name in display
 * type (30px, tight tracking), a quiet uppercase counter under it, and the
 * search field as a large pill on the right. Destinations sit directly under
 * the hero as M3 chips, so navigation reads as content, not as a toolbar.
 *
 * ALIGNMENT (user note "выровнять не ровные элементы"): the hero block, the
 * 48px action pill and the 48px search field now share ONE centred row, so
 * their optical centres line up at every width; the meta line doubles as the
 * live scan readout; the action pill groups rescan / add / settings instead of
 * leaving two icons floating between the title and the field.
 *
 * Generous gutters (32px) and no borders anywhere except the chips: the grid
 * is the only strong shape on screen. This is the layout to browse a portfolio
 * or a shoot in, not to manage a drive.
 */
export function EditorialShell({
  title,
  count,
  items,
  sizeLabel,
  onAddLibrary,
  onSettings,
  children,
}: {
  title: string;
  count: number;
  items: SidebarItem[];
  /** optional "348 items · 496 MB" supporting line under the title */
  sizeLabel?: string;
  onAddLibrary: () => void;
  onSettings: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const destinations = items.filter((i) => !i.capacity);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 px-8 pb-4 pt-7">
        {/* flex-wrap: on a narrow window the search drops under the title
            instead of squeezing it into an ellipsis (a hero that reads "L…"
            is not a hero) */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <div className="min-w-0 flex-1 basis-[260px]">
            <h1 className="truncate text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-tprimary">
              {title}
            </h1>
            <ScanMeta
              fallback={sizeLabel ?? formatCount(count)}
              className="mt-2"
            />
          </div>

          {/* actions: one bordered pill (48px) — same height as the search, so
              the row has a single centre line */}
          <div className="flex h-12 shrink-0 items-center gap-0.5 rounded-pill border border-hairline p-1">
            {/* this shell has no library bar: sort and the random collage still
                have to be one tap away, so they join the action pill */}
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

          <SearchField
            look="outline"
            className="w-full max-w-[380px] shrink-0 basis-[240px]"
          />
        </div>

        <div className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto pb-0.5">
          {destinations.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              title={item.label}
              aria-current={item.active ? "page" : undefined}
              data-ripple
              className={cn(
                "m3-state flex h-9 shrink-0 items-center gap-2 rounded-pill px-4 text-[13px] transition-colors duration-[160ms]",
                item.divider && "ml-1",
                item.active
                  ? "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"
                  : "border border-hairline text-tsecondary hover:border-transparent hover:bg-white/[.05] hover:text-tprimary",
              )}
            >
              <span className="flex items-center [&>svg]:h-4 [&>svg]:w-4">{item.icon}</span>
              <span className="whitespace-nowrap">{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[10.5px] tabular-nums opacity-55">{item.badge}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      {children}
    </div>
  );
}
