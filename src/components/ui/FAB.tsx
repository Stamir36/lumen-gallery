import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * M3 FAB: 56×56, shape large (16dp), primary-container surface with
 * on-primary-container content, elevation 3 — the Material 3 default FAB.
 * State layer + ripple included; no translate lift (the jump read as
 * instability — user note).
 */
export interface FABProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
}

export function FAB({ label, className, children, ...props }: FABProps) {
  return (
    <button
      aria-label={label}
      title={label}
      data-ripple=""
      className={cn(
        "m3-state inline-flex h-14 w-14 items-center justify-center rounded-[var(--md-shape-l)]",
        "bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]",
        "shadow-[0_4px_8px_3px_rgba(0,0,0,.15),0_1px_3px_rgba(0,0,0,.3)]",
        "transition-[transform,box-shadow] duration-[var(--md-dur-short)] ease-[var(--md-ease-standard)]",
        "active:scale-[.96]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
