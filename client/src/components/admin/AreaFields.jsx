import { useId, useState } from "react";
import { CheckIcon } from "@/components/system/icons/CheckIcon";
import { XIcon } from "@/components/system/icons/XIcon";
import { CATEGORIES } from "@/components/report/categories";
import { IconTile } from "@/components/system/IconTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCityPincodes } from "@/hooks/useDepartmentCoverage";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n/t";

// "Other" always goes to the triage queue (M1-6), so a department can't take it by area.
const AREA_CATEGORIES = CATEGORIES.filter((c) => c.value !== "other");

/** Category checkboxes as tiles (CategoryCards' look, several at once). */
export function AreaCategories({ value, onChange }) {
  const toggle = (category) =>
    onChange(value.includes(category) ? value.filter((c) => c !== category) : [...value, category]);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-base font-medium">
        {t("admin.departments.areas.categories")}
      </legend>
      <div className="grid grid-cols-2 gap-3">
        {AREA_CATEGORIES.map(({ value: category, Icon, label, tone }) => (
          <label
            key={category}
            className="group flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors duration-fast hover:bg-secondary has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
          >
            <input
              type="checkbox"
              checked={value.includes(category)}
              onChange={() => toggle(category)}
              className="sr-only"
            />
            <IconTile icon={Icon} tone={tone} size="sm" />
            <span className="text-sm font-medium">{t(label)}</span>
            <CheckIcon
              aria-hidden="true"
              className="ml-auto size-4 shrink-0 text-primary opacity-0 transition-opacity duration-fast ease-standard group-has-checked:opacity-100"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The chosen pincodes as removable chips, and a search (pin or locality prefix) over the city's served
 * pincodes that adds them. Only served pincodes of this city can be found, so the server's check rarely fires.
 */
export function AreaPincodes({ cityId, sendCityId, value, onChange }) {
  const id = useId();
  const [q, setQ] = useState("");
  const query = q.trim();
  const results = useCityPincodes(cityId, useDebouncedValue(query), { sendCityId });
  const add = (pin) => onChange([...value, pin].sort());
  const remove = (pin) => onChange(value.filter((p) => p !== pin));

  return (
    <div className="flex flex-col gap-3">
      <Label htmlFor={`${id}-q`}>{t("admin.departments.areas.search")}</Label>
      <Input
        id={`${id}-q`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-describedby={`${id}-hint`}
        autoComplete="off"
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t("admin.departments.areas.searchHint")}
      </p>
      {query && results.data && (
        <ul
          aria-label={t("admin.departments.areas.results")}
          className="divide-y rounded-card border"
        >
          {results.data.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted-foreground">
              {t("admin.departments.areas.noResults")}
            </li>
          )}
          {results.data.map((p) => (
            <li key={p.pin} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="font-stamp text-lg tracking-wide">{p.pin}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {p.localities.join(", ")}
                </span>
              </span>
              <Button
                variant="tonal"
                size="sm"
                disabled={value.includes(p.pin)}
                aria-label={t("admin.departments.areas.addLabel", { pin: p.pin })}
                onClick={() => add(p.pin)}
              >
                {value.includes(p.pin)
                  ? t("admin.departments.areas.added")
                  : t("admin.departments.areas.add")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ul aria-label={t("admin.departments.areas.chosen")} className="flex flex-wrap gap-2">
        {value.map((pin) => (
          <li key={pin}>
            <Button
              variant="secondary"
              size="sm"
              aria-label={t("admin.departments.areas.removeLabel", { pin })}
              onClick={() => remove(pin)}
            >
              <span className="font-stamp tracking-wide">{pin}</span>
              <XIcon aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
