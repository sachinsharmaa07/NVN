import { PlusIcon } from "@/components/system/icons/PlusIcon";
import { useState } from "react";
import { DepartmentCard } from "@/components/admin/DepartmentCard";
import { DepartmentDialog } from "@/components/admin/DepartmentDialog";
import { ErrorState } from "@/components/system/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateDepartment, useRenameDepartment } from "@/hooks/useDepartmentAdmin";
import { useDepartments } from "@/hooks/useDepartments";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";

/**
 * The city's departments as cards (name, code, areas, Set areas, Rename) and "Add department".
 * `sendCityId`: a super admin names the city in the request; a city admin always writes in their own.
 */
export function DepartmentsSection({ cityId, sendCityId }) {
  const query = useDepartments(cityId);
  const create = useCreateDepartment(cityId, { sendCityId });
  const rename = useRenameDepartment(cityId);
  // { mode: "add" } or { mode: "rename", department }; seq makes every opening a fresh form.
  const [dialog, setDialog] = useState(null);
  const departments = query.data ?? [];

  return (
    <section aria-labelledby="departments-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          {/* The page h1 already says "Departments"; the heading stays for screen readers and the region name. */}
          <h2 id="departments-title" className="sr-only">
            {t("admin.department.sectionTitle")}
          </h2>
          {query.data && (
            <p className="text-sm text-muted-foreground">
              {plural(departments.length, "admin.department.count")}
            </p>
          )}
        </div>
        <Button variant="outline" onClick={() => setDialog({ mode: "add", seq: Date.now() })}>
          <PlusIcon aria-hidden="true" />
          {t("admin.department.add")}
        </Button>
      </div>
      {query.isPending && <Skeleton aria-hidden="true" className="h-32 w-full" />}
      {query.isError && (
        <ErrorState
          variant="inline"
          title={t("admin.department.error")}
          onRetry={() => query.refetch()}
        />
      )}
      {query.data && (
        <ul className="grid gap-3 md:grid-cols-2">
          {departments.map((d) => (
            <DepartmentCard
              key={d.id}
              department={d}
              cityId={cityId}
              sendCityId={sendCityId}
              onRename={() => setDialog({ mode: "rename", department: d, seq: Date.now() })}
            />
          ))}
        </ul>
      )}
      {dialog && (
        <DepartmentDialog
          key={dialog.seq}
          department={dialog.department}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          mutation={dialog.mode === "add" ? create : rename}
        />
      )}
    </section>
  );
}
