import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "./IconButton";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { NavTooltip } from "./NavTooltip";

export interface SidebarItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
  /** optional capacity bar: 0..1 + mono caption */
  capacity?: { ratio: number; caption: string };
  active?: boolean;
  onSelect?: () => void;
  /** render an editorial hairline above the row — separates groups */
  divider?: boolean;
  /** optional trailing action (e.g. rescan a root) */
  action?: { label: string; icon: ReactNode; onClick: () => void };
}

/**
 * Sidebar v2 (DESIGN.md v2 §10): 260px / 68px rail, matte glass,
 * rows 44-48, capacity bar 6px accent, tonal active state (no hairlines).
 */
export function SidebarRail({
  items,
  bottom,
  railBottom,
  borderSide = "right",
  className,
}: {
  items: SidebarItem[];
  bottom?: ReactNode;
  /** icons-only footer for the collapsed rail */
  railBottom?: ReactNode;
  /** which edge carries the hairline — `panels` puts it inside a card that
   *  already has a border */
  borderSide?: "left" | "right" | "none";
  className?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const wide = !collapsed;
  const { t } = useTranslation();

  return (
    <TooltipProvider delayDuration={200}>
      <nav
        className={cn(
          // solid surface-1 + one hairline (v2.2 chrome, no blur)
          "flex h-full flex-col overflow-hidden bg-surface-1 transition-[width] duration-[160ms] ease-out",
          borderSide === "right" && "border-r border-hairline",
          borderSide === "left" && "border-l border-hairline",
          wide ? "w-[260px]" : "w-16",
          className,
        )}
      >
        {/* collapsed rail is 64px: px-4 left only 24px for the 36px toggle —
            it clipped against the hairline (user screenshot). px-2 fits it. */}
        <div className={cn("flex h-14 shrink-0 items-center", wide ? "px-4" : "px-2")}>
          {wide ? (
            <>
              <span className="micro-label flex-1 pl-2">{t("sidebar.library")}</span>
              <IconButton
                label={t("sidebar.collapse")}
                onClick={() => setCollapsed(true)}
              >
                <PanelLeftClose size={16} />
              </IconButton>
            </>
          ) : (
            <IconButton
              label={t("sidebar.expand")}
              className="mx-auto"
              onClick={() => setCollapsed(false)}
            >
              <PanelLeftOpen size={16} />
            </IconButton>
          )}
        </div>

        <div
          className={cn(
            // rows rhythm: 4px between rows (F5 tightened it to 2px, which
            // read as glued together — user note "друг возле друга"),
            // 10px side padding in BOTH modes so the collapsed 64px rail
            // shows a rounded pill, not a full-width bar
            "flex min-h-0 flex-1 flex-col gap-1 py-1.5 px-2.5",
            wide ? "overflow-y-auto" : "overflow-y-hidden",
          )}
        >
          {items.map((item) => (
            <SidebarRow key={item.id} item={item} wide={wide} />
          ))}
        </div>

        {wide ? (
          bottom && <div className="shrink-0 overflow-hidden border-t border-hairline p-2.5">{bottom}</div>
        ) : (
          railBottom && (
            <div className="flex shrink-0 flex-col items-center gap-1 p-2.5">
              {railBottom}
            </div>
          )
        )}
      </nav>
    </TooltipProvider>
  );
}

function SidebarRow({ item, wide }: { item: SidebarItem; wide: boolean }) {
  const row = (
    <button
      onClick={item.onSelect}
      data-ripple=""
      className={cn(
        "m3-state group flex h-11 w-full items-center gap-3 rounded-full px-3 text-left",
        "transition-[color,transform] duration-[var(--md-dur-short)] ease-[var(--md-ease-standard)]",
        // press feedback: the row answers the click with a small squeeze
        "active:scale-[.98] active:duration-75",
        item.active
          ? // M3 navigation-drawer item: secondary container + its on-colour
            "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] [&_svg]:text-[var(--md-on-secondary-container)]"
          : // M3: the state layer carries hover; content stays on-surface-variant
            "text-[color:var(--md-on-surface-variant)] hover:text-[color:var(--md-on-surface)]",
        !wide && "justify-center px-0",
      )}
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center [&_svg]:size-5">
        {item.icon}
      </span>
      {wide && (
        <>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {item.label}
          </span>
          {item.badge && (
            <span
              className={cn(
                "font-mono text-[11px]",
                item.active ? "text-[color:var(--md-on-secondary-container)]" : "text-ttertiary",
              )}
            >
              {item.badge}
            </span>
          )}
          {item.action && (
            <span
              role="button"
              tabIndex={0}
              aria-label={item.action.label}
              title={item.action.label}
              onClick={(e) => {
                e.stopPropagation();
                item.action?.onClick();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  item.action?.onClick();
                }
              }}
              className="flex h-7 w-7 items-center justify-center rounded-[10px] text-ttertiary opacity-0 transition-all duration-[160ms] hover:bg-surface-3 hover:text-tprimary group-hover:opacity-100 focus-visible:opacity-100 [&_svg]:size-4"
            >
              {item.action.icon}
            </span>
          )}
        </>
      )}
    </button>
  );

  return (
    // group/row on the wrapper: hovering the row OR the bar lights both —
    // capacity belongs to the drive row, they read as one control (user note)
    <div className="group/row">
      {item.divider && wide && <div className="mx-3 my-1.5 border-t border-hairline" />}
      {wide ? (
        row
      ) : (
        <NavTooltip label={item.label} caption={item.capacity?.caption}>
          {row}
        </NavTooltip>
      )}
      {wide && item.capacity && (
        <div className="mb-1 mt-1.5 px-3">
          <div
            className={cn(
              // hover on the ROW lights the bar too: capacity belongs to the
              // drive row, they read as one control (user note)
              "h-1.5 w-full overflow-hidden rounded-pill bg-surface-2 transition-colors duration-[160ms]",
              "group-hover/row:bg-surface-3",
            )}
          >
            <div
              className="h-full rounded-pill bg-gradient-to-r from-accent/60 to-accent transition-shadow duration-[160ms] group-hover/row:shadow-[0_0_8px_var(--accent-soft)]"
              style={{ width: `${Math.round(item.capacity.ratio * 100)}%` }}
            />
          </div>
          <div
            className={cn(
              "mt-1.5 font-mono text-[10px] transition-colors duration-[160ms]",
              item.active ? "text-accent" : "text-ttertiary group-hover/row:text-tsecondary",
            )}
          >
            {item.capacity.caption}
          </div>
        </div>
      )}
    </div>
  );
}
