import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Material 3 slider: 4dp track, PRIMARY-coloured active track, tonal inactive
 * track, a 20dp primary thumb with elevation that grows on press. The native
 * range stays invisible but is the first child (`peer`), so it keeps full
 * keyboard semantics and can drive the drawn parts.
 *
 * Kept from v2.5:
 *  - `variant="glass"` — for a control that sits ON blurred video (the
 *    player's colour sheet): the inactive track goes white/14 so it reads as
 *    part of the glass pill rather than a dark groove in it.
 *  - `mark` — a neutral detent hairline (e.g. saturation at 100%).
 */
export interface SliderProps {
  value: number; // 0..100
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  valueLabel?: string;
  /** "glass" for surfaces over video, "solid" (default) everywhere else */
  variant?: "solid" | "glass";
  /** neutral detent, as a percentage of the track (0..100) */
  mark?: number;
  className?: string;
  "aria-label"?: string;
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  valueLabel,
  variant = "solid",
  mark,
  className,
  "aria-label": ariaLabel,
}: SliderProps) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  const glass = variant === "glass";
  return (
    <div className={cn("flex w-full items-center gap-4", className)}>
      <div className="relative flex h-6 min-w-0 flex-1 items-center">
        {/* the real control: invisible, but first so the drawn parts can react
            to its focus state (peer) and it keeps full keyboard semantics */}
        <input
          id={id}
          type="range"
          aria-label={ariaLabel}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0"
        />
        <div
          className={cn(
            "pointer-events-none h-1 w-full rounded-full",
            glass ? "bg-white/[.14]" : "bg-[var(--md-surface-variant)]",
          )}
        />
        {mark !== undefined && (
          <div
            className="pointer-events-none absolute top-1/2 h-2.5 w-px -translate-y-1/2 rounded-pill bg-white/25"
            style={{ left: `${mark}%` }}
          />
        )}
        <div
          className="pointer-events-none absolute left-0 h-1 rounded-full bg-[var(--md-primary)]"
          style={{ width: `${pct}%` }}
        />
        <div
          className={cn(
            "pointer-events-none absolute h-5 w-5 rounded-full bg-[var(--md-primary)]",
            "shadow-[0_1px_3px_rgba(0,0,0,.4),0_1px_2px_rgba(0,0,0,.3)]",
            "transition-[box-shadow,transform] duration-[var(--md-dur-short)]",
            "peer-active:scale-[1.15]",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-transparent",
          )}
          style={{ left: `calc(${pct}% - 10px)` }}
        />
      </div>
      {valueLabel && (
        <span
          className={cn(
            "rounded-[var(--md-shape-s)] px-3 py-1 font-mono text-[12px] text-[color:var(--md-on-surface-variant)]",
            glass ? "bg-white/[.08]" : "bg-[var(--md-surface-container-high)]",
          )}
        >
          {valueLabel}
        </span>
      )}
    </div>
  );
}
