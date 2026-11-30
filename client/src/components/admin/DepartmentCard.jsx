import { useState } from "react";
import { AreasSheet } from "@/components/admin/AreasSheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryLabel } from "@/hooks/useCitySettings";
import { useCoverage } from "@/hooks/useDepartmentCoverage";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";

/** "Potholes, Garbage in 12 pincodes", or what it does with no areas. */
function areaSummary(areas) {
  if (!areas.length) return t("admin.departments.noAreas");
  const pins = new Set(areas.flatMap((a) => a.pincodes)).size;
  return plural(pins, "admin.departments.areaSummary", {
    categories: areas.map((a) => categoryLabel(a.category)).join(", "),
  });
}

/** One department (spec §9.15 "departments as cards"): name, code, its areas, Set areas and Rename. */
export function DepartmentCard({ department, cityId, sendCityId, onRename }) {
  const coverage = useCoverage(department.id);
  const [sheet, setSheet] = useState(null); // a fresh seq per opening, so the form starts from the saved set
  const areas = coverage.data?.areas;

  return (
    <li className="flex flex-col gap-3 rounded-card border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3">{department.name}</h3>
        <span className="text-sm text-muted-foreground tabular-nums">{department.code}</span>
      </div>
      {areas ? (
        <p className="text-sm">{areaSummary(areas)}</p>
      ) : coverage.isError ? (
        <p className="text-sm text-muted-foreground">{t("admin.departments.areasError")}</p>
      ) : (
        <Skeleton aria-hidden="true" className="h-5 w-48" />
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          variant="tonal"
          size="sm"
          disabled={!areas}
          aria-label={t("admin.departments.setAreasLabel", { name: department.name })}
          onClick={() => setSheet(Date.now())}
        >
          {t("admin.departments.setAreas")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("admin.department.renameLabel", { name: department.name })}
          onClick={onRename}
        >
          {t("admin.department.rename")}
        </Button>
      </div>
      {sheet && areas && (
        <AreasSheet
          key={sheet}
          department={department}
          areas={areas}
          cityId={cityId}
          sendCityId={sendCityId}
          open
          onOpenChange={(open) => !open && setSheet(null)}
        />
      )}
    </li>
  );
}
