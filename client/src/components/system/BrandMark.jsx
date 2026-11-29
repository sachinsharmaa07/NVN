import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

/*
 * Nivaran's mark and wordmark (docs/UI.md §1.2): a pin inside a PIN box. The SVG is decorative; the
 * wordmark text is the accessible name. Used in the sidebar, the TopBar below 1024px, SuspendedLayout and the Landing footer.
 * size: "md" (20px mark and text, the top bar) or "sm" (16px, the Landing footer), per 02-lld §2.
 */
const SIZES = {
  md: { mark: "size-6", text: "text-[17px]" },
  sm: { mark: "size-5", text: "text-base" },
};

/*
 * v3 (UI.md §0): the mark is drawn like a Mac app icon, a filled rounded square in the accent with the
 * PIN box and pin knocked out in white. iconOnly keeps the wordmark for screen readers only.
 */
export function BrandMark({ size = "md", iconOnly = false, className }) {
  const { mark, text } = SIZES[size] ?? SIZES.md;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        className={cn("shrink-0", mark)}
      >
        <rect width="24" height="24" rx="6" className="fill-primary" />
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          rx="2.5"
          fill="none"
          className="stroke-primary-foreground"
          strokeWidth="1.75"
        />
        <circle cx="14.5" cy="14.5" r="2.25" className="fill-primary-foreground" />
      </svg>
      <span className={cn("font-semibold tracking-wordmark", text, iconOnly && "sr-only")}>
        {t("app.name")}
      </span>
    </span>
  );
}
