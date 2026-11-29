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
 * FE-5 (spec §5.3): a Peacock squircle, the PIN box in white, the pin as a Marigold dot.
 * iconOnly keeps the wordmark for screen readers only; "narrow" does so below 360px, where the top bar's
 * four 48px buttons leave no room for it.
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
        <rect width="24" height="24" rx="6.7" className="fill-primary" />
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          rx="3"
          fill="none"
          className="stroke-primary-foreground"
          strokeWidth="1.9"
        />
        <circle cx="14.6" cy="14.6" r="2.5" className="fill-report" />
      </svg>
      <span
        className={cn(
          "font-display font-bold tracking-wordmark",
          text,
          iconOnly === true && "sr-only",
          iconOnly === "narrow" && "max-[359px]:sr-only",
        )}
      >
        {t("app.name")}
      </span>
    </span>
  );
}
