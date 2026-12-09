import { cn } from "@/lib/utils";
import type { MainLayout } from "@/lib/settings";

/**
 * Mini-diagram of each main-layout shell, shared by the setup wizard and the
 * Settings row (BUGS 29.09 #4/#5). Classic = sidebar + header + body; Rail =
 * tablet form: a slim icon rail LEFT of the header band, body below; Top bar =
 * one horizontal strip with the body full-bleed under it — the actual
 * geometry, not three near-identical slabs.
 */
export function LayoutDiagram({
  kind,
  active,
  className,
}: {
  kind: MainLayout;
  active: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-12 w-full flex-col overflow-hidden rounded-[8px] border",
        active ? "border-accent/40 bg-accent/[.06]" : "border-hairline bg-black/20",
        className,
      )}
    >
      {kind === "classic" ? (
        <span className="flex min-h-0 flex-1">
          <span className="m-1.5 mr-0 w-4 shrink-0 rounded-[3px] bg-white/15" />
          <span className="m-1.5 flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 rounded-[2px] bg-white/25" />
            <span className="min-h-0 flex-1 rounded-[3px] bg-white/[.07]" />
          </span>
        </span>
      ) : kind === "rail" ? (
        <span className="flex min-h-0 flex-1">
          <span className="m-1.5 mr-1 flex w-2 shrink-0 flex-col gap-1">
            <span className="h-1.5 rounded-[2px] bg-white/25" />
            <span className="min-h-0 flex-1 rounded-[3px] bg-white/15" />
          </span>
          <span className="mt-1.5 flex min-w-0 flex-1 flex-col gap-1 pr-1.5">
            <span className="h-1.5 rounded-[2px] bg-white/25" />
            <span className="min-h-0 flex-1 rounded-[3px] bg-white/[.07]" />
          </span>
        </span>
      ) : kind === "topbar" ? (
        // top bar: one strip of nav pills, body full width underneath
        <span className="flex min-h-0 flex-1 flex-col gap-1 p-1.5">
          <span className="flex h-2 shrink-0 items-center gap-0.5 rounded-[2px] bg-white/15 px-1">
            <span className="h-0.5 w-1.5 rounded-full bg-white/45" />
            <span className="h-0.5 w-1.5 rounded-full bg-white/30" />
            <span className="h-0.5 w-1.5 rounded-full bg-white/30" />
          </span>
          <span className="min-h-0 flex-1 rounded-[3px] bg-white/[.07]" />
        </span>
      ) : kind === "panels" ? (
        // panels: everything inset, two floating cards with a gutter
        <span className="flex min-h-0 flex-1 gap-1 p-1.5">
          <span className="w-3 shrink-0 rounded-[3px] bg-white/15" />
          <span className="min-h-0 flex-1 rounded-[3px] border border-white/10 bg-white/[.07]" />
        </span>
      ) : kind === "zen" ? (
        // zen: full-bleed grid with two floating pills
        <span className="relative m-1.5 min-h-0 flex-1 rounded-[3px] bg-white/[.07]">
          <span className="absolute left-1 top-1 h-1 w-4 rounded-full bg-white/40" />
          <span className="absolute bottom-1 left-1/2 h-1 w-7 -translate-x-1/2 rounded-full bg-white/40" />
        </span>
      ) : kind === "m3" ? (
        // Material 3: 80dp rail with the pill indicator, app bar, FAB
        <span className="flex min-h-0 flex-1">
          <span className="m-1.5 mr-1 flex w-5 shrink-0 flex-col items-center gap-1 rounded-[3px] bg-white/15 pt-1">
            <span className="h-1 w-4 rounded-full bg-white/45" />
            <span className="h-1 w-4 rounded-full bg-white/25" />
            <span className="h-1 w-4 rounded-full bg-white/25" />
          </span>
          <span className="mt-1.5 flex min-w-0 flex-1 flex-col gap-1 pr-1.5">
            <span className="h-1.5 rounded-[2px] bg-white/25" />
            <span className="relative min-h-0 flex-1 rounded-[3px] bg-white/[.07]">
              <span className="absolute bottom-0.5 right-0.5 h-1.5 w-1.5 rounded-[2px] bg-white/45" />
            </span>
          </span>
        </span>
      ) : (
        // editorial: hero title, chip row, body — no bars
        <span className="flex min-h-0 flex-1 flex-col gap-1 p-1.5">
          <span className="flex items-end gap-1">
            <span className="h-2.5 w-10 rounded-[2px] bg-white/45" />
            <span className="h-1 w-4 rounded-[2px] bg-white/20" />
          </span>
          <span className="flex gap-1">
            <span className="h-1.5 w-5 rounded-full bg-white/30" />
            <span className="h-1.5 w-4 rounded-full bg-white/20" />
            <span className="h-1.5 w-4 rounded-full bg-white/20" />
          </span>
          <span className="min-h-0 flex-1 rounded-[3px] bg-white/[.07]" />
        </span>
      )}
    </span>
  );
}
