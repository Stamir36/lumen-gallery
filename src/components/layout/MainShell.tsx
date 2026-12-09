import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { MainLayout } from "@/lib/settings";

/** Every main layout except `rail`, which owns its own structure (RailShell). */
export type ShellLayout = Exclude<MainLayout, "rail">;

/**
 * Main-screen arrangement for the non-rail layouts.
 *
 * One component so the geometry lives in ONE place — the app and the style
 * sheet (/#/style, section "Layouts") render the same frames, which means a
 * layout can be inspected without a library attached:
 *
 *  - `classic`: [sidebar] [library bar · grid · status]
 *  - `topbar`:  [nav strip] [library bar · grid · status]  (no sidebar)
 *  - `panels`:  inset frame — sidebar and content are two floating cards
 *  - `zen`:     grid only, chrome floats over it (`overlay`)
 *
 * It knows nothing about stores: sidebar, header, body and overlay are nodes.
 */
export function MainShell({
  layout,
  sidebar,
  topNav,
  header,
  footer,
  overlay,
  children,
  className,
}: {
  layout: ShellLayout;
  sidebar?: ReactNode;
  topNav?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  overlay?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const column = (extra?: string) => (
    <main
      className={cn(
        "flex min-w-0 flex-1 flex-col overflow-hidden",
        extra,
      )}
    >
      {header}
      {children}
      {footer}
    </main>
  );

  if (layout === "topbar") {
    return (
      <main className={cn("flex min-w-0 flex-1 flex-col overflow-hidden", className)}>
        {topNav}
        {header}
        {children}
        {footer}
      </main>
    );
  }

  if (layout === "zen") {
    // no bars at all: the grid is the window, the chrome floats on top of it
    return (
      <main className={cn("relative flex min-w-0 flex-1 flex-col overflow-hidden", className)}>
        {children}
        {overlay}
      </main>
    );
  }

  if (layout === "panels") {
    return (
      <div className={cn("flex min-h-0 flex-1 gap-3 p-3", className)}>
        {sidebar ? (
          <div className="shrink-0 overflow-hidden rounded-card border border-hairline">
            {sidebar}
          </div>
        ) : null}
        {column("rounded-card border border-hairline bg-canvas")}
      </div>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-1", className)}>
      {sidebar}
      {column()}
    </div>
  );
}
