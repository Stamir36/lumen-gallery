import { useId } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * M3 segmented button (Material 3): a full-shape track with an outline, one
 * tonal container for the selected segment and state layers on the rest.
 *
 * Two knobs survive from v2 because the chunky form is the wrong tool in a
 * page header:
 *
 *  - `size="sm"` — 32px track for control rows next to a title.
 *  - `tone="quiet"` — the selected segment uses secondary-container (M3's
 *    tonal emphasis) instead of the filled primary pill. Accent is a budget
 *    (3–5 anchors per screen) and a filter row is not worth one.
 */
export interface SegmentedProps<T extends string> {
  options: { value: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "md" | "sm";
  tone?: "accent" | "quiet";
  "aria-label"?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
  tone = "accent",
  "aria-label": ariaLabel,
}: SegmentedProps<T>) {
  const id = useId();
  const small = size === "sm";
  const quiet = tone === "quiet";
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center rounded-full",
        // M3 segmented track: a tonal container with a 1dp outline. ring (not
        // border) so adding it never shifts the layout by a pixel.
        "ring-1 ring-inset ring-[color:var(--md-outline-variant)]",
        small
          ? "h-8 gap-0.5 bg-[var(--md-surface-container)] p-0.5"
          : "h-11 gap-1 bg-[var(--md-surface-container)] p-1",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            data-ripple=""
            onClick={() => onChange(opt.value)}
            className={cn(
              "m3-state relative inline-flex items-center rounded-full",
              "transition-colors duration-[var(--md-dur-short)] ease-[var(--md-ease-standard)] active:scale-[.97]",
              small ? "h-7 gap-1.5 px-3" : "h-10 gap-2 px-5",
              active
                ? quiet
                  ? "text-[color:var(--md-on-secondary-container)]"
                  : "text-[color:var(--md-on-primary)]"
                : "text-[color:var(--md-on-surface-variant)] hover:text-[color:var(--md-on-surface)]",
            )}
          >
            {active && (
              <motion.span
                layoutId={`segmented-${id}`}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className={cn(
                  "absolute inset-0 rounded-full",
                  quiet
                    ? "bg-[var(--md-secondary-container)]"
                    : "bg-[var(--md-primary)] shadow-[0_1px_3px_rgba(0,0,0,.3)]",
                )}
              />
            )}
            {opt.icon && <span className="relative z-10">{opt.icon}</span>}
            <span
              className={cn(
                "relative z-10 font-medium whitespace-nowrap",
                small ? "text-[12px]" : "text-sm",
              )}
            >
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
