import { focusRing } from "@/components/nav/navStyles";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

const ISSUE_FILTERS = ["open", "fixed", "all"];

/** Open / Fixed / All (spec §9.4). A filter, not tabs (nothing to control): toggle buttons, segmented style. */
export function IssueFilter({ value, onChange }) {
  return (
    <div
      role="group"
      aria-label={t("issues.filter.label")}
      className="inline-flex w-fit gap-1 rounded-full bg-secondary p-1"
    >
      {ISSUE_FILTERS.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn(
            "min-h-10 rounded-full px-4 font-semibold text-muted-foreground transition-colors duration-fast pointer-coarse:min-h-12",
            "aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-lift",
            focusRing,
          )}
        >
          {t(`issues.filter.${key}`)}
        </button>
      ))}
    </div>
  );
}
