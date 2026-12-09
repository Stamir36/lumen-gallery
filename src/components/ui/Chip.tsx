import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Chip v3 — Material 3 ASSIST chip: small shape (8dp), 1dp outline, label
 * emphasis, no fill and no blur. (Over-media metadata keeps the dark tonal
 * recipe in `MonoChip`: a chip printed on a photo needs contrast, not M3.)
 */
export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  mono?: boolean;
  accent?: boolean;
}

/**
 * Mono chip for metadata printed OVER media (grid cards, list rows, offline
 * tiles). Dark tonal fill, no blur — blur stays on the floating pills
 * whitelist only.
 */
export function MonoChip({
  className,
  tone = "media",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: "media" | "tonal" }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-pill px-2 font-mono text-[11px] tracking-[0.04em]",
        // literal white, not `text-white`: this chip is printed on a PHOTO, so
        // it must not follow the theme's ink flip (light "paper" scheme)
        tone === "media" ? "bg-black/55 text-[rgba(255,255,255,0.9)]" : "bg-white/[.06] text-tsecondary",
        className,
      )}
      {...props}
    />
  );
}

export function Chip({ className, mono, accent, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-[var(--md-shape-s)] px-3",
        "border border-[color:var(--md-outline-variant)] bg-transparent",
        mono ? "font-mono text-[12px] tracking-[0.04em]" : "text-xs font-medium",
        accent ? "text-[color:var(--md-primary)]" : "text-[color:var(--md-on-surface-variant)]",
        className,
      )}
      {...props}
    />
  );
}
