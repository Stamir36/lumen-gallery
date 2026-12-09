import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * M3 icon button: 40×40, FULLY rounded, on-surface-variant content that lifts
 * to on-surface, with the Material state layer (8% hover / 10% press) and a
 * press ripple instead of the old background swap. Hit area ≥ 40px stays
 * (DESIGN.md v2 §7).
 */
export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string; // accessible name — required
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, label, ...props }, ref) => (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      data-ripple=""
      className={cn(
        "m3-state inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
        "text-[color:var(--md-on-surface-variant)] " +
          "transition-[color,transform] duration-[var(--md-dur-short)] ease-[var(--md-ease-standard)] " +
          "hover:text-[color:var(--md-on-surface)] active:scale-[.96] " +
          "disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...props}
    />
  ),
);
IconButton.displayName = "IconButton";
