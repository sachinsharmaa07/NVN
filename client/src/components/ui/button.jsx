import { cva } from "class-variance-authority";
import { Loader2 } from "@/components/system/icons/Loader2";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

// FE-5 buttons (UI.md §5): chunky and rounded; the coloured ones sit on a solid edge that sinks on press
// (press-edge + edge-*). 48 px default, 40 small, 56 large. Focus ring 2px `ring` with a 2px offset.
const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-button text-base font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate] duration-fast ease-standard outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        // The one main action on a screen (Peacock).
        default: "press-edge edge-brand bg-primary text-primary-foreground hover:brightness-105",
        // Reporting only (Marigold): Report, Report in 144401, Send report.
        report: "press-edge edge-report bg-report text-on-report hover:brightness-105",
        // Celebrations only (Rani): Add my support, Yes, it's fixed.
        celebrate: "press-edge edge-celebrate bg-celebrate text-on-celebrate hover:brightness-105",
        // Everything else: white with a 2px edge that also presses.
        secondary:
          "press-edge edge-neutral border-2 border-neutral-edge bg-card text-foreground hover:bg-secondary",
        // Alias of secondary (older callers).
        outline:
          "press-edge edge-neutral border-2 border-neutral-edge bg-card text-foreground hover:bg-secondary",
        // Toolbars and filters: flat tint.
        tonal: "bg-accent text-accent-foreground hover:bg-accent/80",
        // Icon buttons and low emphasis.
        ghost: "text-foreground hover:bg-secondary",
        // Delete or reject, always behind a confirm dialog.
        destructive:
          "press-edge edge-danger bg-destructive text-destructive-foreground hover:brightness-105",
        // Inline text actions only. Underlined so it never relies on colour alone.
        link: "text-primary underline decoration-primary/40 decoration-2 underline-offset-4 hover:decoration-primary",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-10 pointer-coarse:h-12 gap-1.5 rounded-input px-4 text-[0.9375rem]",
        lg: "h-14 px-6 text-[1.0625rem] [&_svg:not([class*='size-'])]:size-[22px]",
        icon: "size-12",
        "icon-lg": "size-14",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/**
 * Button. Pass `loading` (true/false) to a button that can be busy, e.g. "Submit report".
 * While loading it shows a spinner before the same label, is disabled and sets aria-busy.
 *
 * Width stays the same between idle and loading: both versions of the content sit in one grid cell
 * (grid-area 1/1), so the cell is always as wide as the wider (loading) version and only one of the
 * two is visible at a time. Buttons that never load (no `loading` prop) skip this and render plainly.
 */
function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading,
  disabled,
  children,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button";
  const canLoad = loading !== undefined && !asChild;

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading ? "" : undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {canLoad ? (
        <span className="grid">
          <span
            aria-hidden={loading ? undefined : true}
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
              !loading && "invisible",
            )}
          >
            <Loader2 aria-hidden="true" className="animate-spin" />
            {children}
          </span>
          <span
            aria-hidden={loading ? true : undefined}
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
              loading && "invisible",
            )}
          >
            {children}
          </span>
        </span>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
