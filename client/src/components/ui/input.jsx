// 16px text always (text-base), so iOS Safari never zooms the page on focus.
import { cn } from "@/lib/utils";
function Input({ className, type, ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-13 w-full min-w-0 rounded-input border-2 border-transparent border-b-input bg-secondary px-4 py-1 text-base text-foreground transition-[color,box-shadow,border-color] duration-fast ease-standard outline-none focus-visible:border-primary selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
        "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        // Invalid: destructive border, and a solid destructive ring on focus (alpha rings miss 3:1).
        "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
        className,
      )}
      {...props}
    />
  );
}
export { Input };
