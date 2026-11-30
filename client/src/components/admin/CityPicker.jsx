import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCities } from "@/hooks/useCities";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n/t";

/** A super admin works on any city, so they pick one first (City settings, Departments). */
export function CityPicker({ value, onChange }) {
  const id = useId();
  const [q, setQ] = useState("");
  const cities = useCities({ q: useDebouncedValue(q) });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-q`}>{t("citySettings.searchCity")}</Label>
        <Input id={`${id}-q`} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-city`}>{t("citySettings.pickCity")}</Label>
        <Select value={value ?? ""} onValueChange={onChange}>
          <SelectTrigger id={`${id}-city`}>
            <SelectValue placeholder={t("citySettings.pickCityHint")} />
          </SelectTrigger>
          <SelectContent>
            {(cities.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
