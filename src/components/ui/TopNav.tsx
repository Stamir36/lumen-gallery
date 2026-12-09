import { useTranslation } from "react-i18next";
import { Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "./IconButton";
import type { SidebarItem } from "./SidebarRail";

/**
 * Top-bar shell (Settings › Appearance › Layout: "Top bar").
 *
 * The third main layout: no sidebar, no second header — ONE horizontal strip
 * carries the library roots and the smart views, and the grid runs full width
 * underneath it. Rows that came from the sidebar's tree keep their order and
 * their divider, so switching layouts does not rearrange the library, only the
 * place it is listed.
 *
 * The strip scrolls horizontally instead of wrapping: a library with twelve
 * roots must not push the grid down by a row and a half.
 */
export function TopNav({
  items,
  onAddLibrary,
  onSettings,
  className,
}: {
  items: SidebarItem[];
  onAddLibrary: () => void;
  onSettings: () => void;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t("sidebar.library")}
      className={cn(
        "flex h-14 shrink-0 items-center border-b border-hairline bg-surface-1 px-3",
        className,
      )}
    >
      {/* only the destinations scroll: the actions stay pinned on the right,
          otherwise a library with many rooms pushes them out of the strip */}
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onSelect}
          aria-current={item.active ? "page" : undefined}
          data-ripple
          className={cn(
            "m3-state flex h-10 shrink-0 items-center gap-2 rounded-pill px-3 text-sm transition-colors duration-[160ms]",
            // the sidebar's group divider becomes a gap: a hairline in a
            // 40px-tall strip reads as a border, not as a separator
            item.divider && "ml-2",
            item.active
              ? "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"
              : "text-tsecondary hover:text-tprimary",
          )}
        >
          <span className="flex shrink-0 items-center [&>svg]:h-[18px] [&>svg]:w-[18px]">
            {item.icon}
          </span>
          <span className="whitespace-nowrap">{item.label}</span>
          {item.badge ? (
            <span className="font-mono text-[11px] tabular-nums opacity-60">{item.badge}</span>
          ) : null}
        </button>
      ))}
      </div>

      <div className="flex shrink-0 items-center gap-1 pl-2">
        <IconButton label={t("sidebar.add_library")} onClick={onAddLibrary}>
          <Plus size={18} />
        </IconButton>
        <IconButton label={t("sidebar.settings")} onClick={onSettings}>
          <Settings size={18} />
        </IconButton>
      </div>
    </nav>
  );
}
