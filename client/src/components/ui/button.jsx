import { cva } from "class-variance-authority";
import { Loader2 } from "@/components/system/icons/Loader2";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

// Material 3 buttons (UI.md §0, FE-3): full pill, 48px default. Focus ring is 2px solid
// `ring` with a 2px offset, colour changes use the `fast` duration, a press scales to 0.98.
const buttonVariants = cva(
  "press-scale relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium tracking-[0.01em] whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-fast ease-standard outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        // Filled: the one main action on a screen.
        default: "bg-primary text-primary-foreground shadow-push hover:bg-primary/90",
        // Filled tonal: other actions next to the main one.
        secondary: "bg-accent text-accent-foreground hover:bg-accent/80",
        // Outlined: actions inside cards. `input` outline so the edge meets 3:1.
        outline: "border border-input bg-transparent text-primary hover:bg-primary/8",
        // Standard icon buttons and navigation: a state layer on hover.
        ghost: "text-foreground hover:bg-foreground/8",
        // Delete or reject, always behind a confirm dialog.
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        // Inline text actions only. Underlined so it never relies on colour alone.
        link: "text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary",
      },
      size: {
        // 48 / 40 / 56px: M3's touch-friendly sizes, the same on a mouse so pages don't shrink on desktop.
        default: "h-12 px-6 text-[0.9375rem] has-[>svg]:pl-5",
        sm: "h-10 gap-1.5 px-4 has-[>svg]:pl-3",
        lg: "h-14 px-8 text-base has-[>svg]:pl-6 [&_svg:not([class*='size-'])]:size-5",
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
