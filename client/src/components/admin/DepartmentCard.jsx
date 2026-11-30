import { useState } from "react";
import { AreasSheet } from "@/components/admin/AreasSheet";
import { InviteDialog } from "@/components/admin/InviteDialog";
import { PeopleDialog } from "@/components/admin/PeopleDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryLabel } from "@/hooks/useCitySettings";
import { useAuth } from "@/hooks/useAuth";
import { useCoverage } from "@/hooks/useDepartmentCoverage";
import { useDepartmentPeople } from "@/hooks/useInvites";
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

/** "3 people", or "50+ people" when the first page is full. */
function peopleCount(people) {
  const n = people.data.items.length;
  return people.data.nextCursor
    ? t("admin.departments.peopleMany", { count: n })
    : plural(n, "admin.departments.peopleCount");
}

/** One department (spec §9.15 "departments as cards"): name, code, areas, people; Set areas, People, Rename. */
export function DepartmentCard({ department, cityId, sendCityId, onRename }) {
  const { user: actor } = useAuth();
  const coverage = useCoverage(department.id);
  const people = useDepartmentPeople(department.id);
  // { kind: "areas" | "people" | "invite", seq }: a fresh seq per opening, so each form starts clean.
  const [open, setOpen] = useState(null);
  const sheet = open?.kind === "areas" && open.seq;
  const areas = coverage.data?.areas;

  return (
    <li className="flex flex-col gap-3 rounded-card border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3">{department.name}</h3>
        <span className="text-sm text-muted-foreground tabular-nums">{department.code}</span>
        {people.data && (
          <span className="text-sm text-muted-foreground">{peopleCount(people)}</span>
        )}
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
          onClick={() => setOpen({ kind: "areas", seq: Date.now() })}
        >
          {t("admin.departments.setAreas")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("admin.departments.peopleLabel", { name: department.name })}
          onClick={() => setOpen({ kind: "people", seq: Date.now() })}
        >
          {t("admin.departments.people")}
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
          onOpenChange={(next) => !next && setOpen(null)}
        />
      )}
      {open?.kind === "people" && (
        <PeopleDialog
          department={department}
          people={people}
          open
          onOpenChange={(next) => !next && setOpen(null)}
          onInvite={() => setOpen({ kind: "invite", seq: Date.now() })}
        />
      )}
      {open?.kind === "invite" && (
        <InviteDialog
          key={open.seq}
          actor={actor}
          preset={{ role: "staff", cityId, departmentId: department.id }}
          open
          onOpenChange={(next) => !next && setOpen(null)}
        />
      )}
    </li>
  );
}
