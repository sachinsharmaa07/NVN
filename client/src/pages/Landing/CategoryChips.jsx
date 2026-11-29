import { CheckIcon } from "@/components/system/icons/CheckIcon";
import { CATEGORIES } from "@/components/report/categories";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

/** Filter chips over the map (spec §8.2): All plus one per category, each with its count. */
export function CategoryChips({ value, onChange, counts }) {
  const chip = (key, label, Icon, active) => (
    <button
      key={key}
      type="button"
      aria-pressed={active}
      onClick={() => onChange(key === "all" ? null : key)}
      className={cn(
        "inline-flex h-9 pointer-coarse:h-12 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.9375rem] font-semibold shadow-lift transition-colors duration-fast",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
        active ? "bg-accent text-accent-foreground" : "bg-card text-foreground hover:bg-secondary",
      )}
    >
      {active ? <CheckIcon aria-hidden="true" className="size-4" /> : Icon}
      {label}
    </button>
  );
  return (
    <div
      role="group"
      aria-label={t("landing.chips.label")}
      className="flex gap-2 overflow-x-auto p-1"
    >
      {chip("all", t("landing.chips.all"), null, !value)}
      {CATEGORIES.map(({ value: v, Icon, label }) =>
        chip(
          v,
          counts[v] ? `${t(label)} ${counts[v]}` : t(label),
          <Icon aria-hidden="true" weight="duotone" className="size-4.5" />,
          value === v,
        ),
      )}
    </div>
  );
}
