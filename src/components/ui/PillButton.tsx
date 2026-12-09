import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Material 3 buttons (full shape, 40dp height, label-large type).
 *
 * The variant names are the ones the app already uses — only their MATERIAL
 * changed, so no call site had to move:
 *   primary  → M3 filled  (primary / on-primary, elevation 1)
 *   ghost    → M3 tonal   (secondary-container / on-secondary-container)
 *   danger   → M3 error container (destructive but recoverable)
 *   tonal / outlined / text → the remaining M3 emphases, available on demand
 * Every variant carries the M3 state layer + press ripple.
 */
const pillButtonVariants = cva(
  "m3-state inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium " +
    "transition-[background-color,color,box-shadow,transform] duration-[var(--md-dur-short)] ease-[var(--md-ease-standard)] " +
    "active:scale-[.98] disabled:pointer-events-none disabled:opacity-40 select-none whitespace-nowrap",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--md-primary)] text-[var(--md-on-primary)] " +
          "shadow-[0_1px_2px_rgba(0,0,0,.3),0_1px_3px_1px_rgba(0,0,0,.15)] " +
          "hover:shadow-[0_2px_6px_rgba(0,0,0,.35),0_1px_3px_1px_rgba(0,0,0,.2)]",
        ghost: "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]",
        tonal: "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]",
        outlined:
          "border border-[color:var(--md-outline)] bg-transparent text-[color:var(--md-primary)]",
        text: "bg-transparent px-4 text-[color:var(--md-primary)]",
        danger: "bg-[var(--md-error-container)] text-[var(--md-on-error-container)]",
      },
      size: {
        sm: "h-9 px-4 text-[13px]",
        md: "h-11 px-6",
        lg: "h-12 px-7",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface PillButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof pillButtonVariants> {}

export const PillButton = forwardRef<HTMLButtonElement, PillButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      data-ripple=""
      className={cn(pillButtonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
PillButton.displayName = "PillButton";
