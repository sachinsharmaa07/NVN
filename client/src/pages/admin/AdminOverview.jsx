import { useState } from "react";
import { ManagePage } from "@/components/admin/ManagePage";
import { NeedsYou, SetupChecklist } from "@/components/admin/NeedsYou";
import { cityColumns, departmentColumns, overviewCard } from "@/components/admin/overviewColumns";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { EmptyIssues } from "@/components/system/illustrations";
import { LedgerTable } from "@/components/system/LedgerTable";
import { SkeletonList } from "@/components/system/SkeletonList";
import { StatCard } from "@/components/system/StatCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useCan } from "@/hooks/useCan";
import { useOverview } from "@/hooks/useOverview";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";

/** What the page is about: one city, one department, a state or the country. */
function describe(data) {
  const s = data.scope;
  if (s.kind === "national") return t("admin.overview.national");
  if (s.kind === "state") return t("admin.overview.state", { state: s.stateName ?? s.stateCode });
  if (s.kind === "department") {
    return t("admin.overview.department", {
      name: data.departments[0]?.name ?? "",
      city: s.cityName,
    });
  }
  return t("admin.overview.city", { city: s.cityName });
}

/** The headline tiles: open work and its trouble spots; triage only where a city's triage is shown. */
function Tiles({ totals }) {
  const tiles = [
    ["open", totals.open],
    ["atRisk", totals.atRisk],
    ["breached", totals.breached],
    totals.triage == null ? ["onHold", totals.onHold] : ["triage", totals.triage],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(([key, value]) => (
        <StatCard key={key} label={t(`admin.overview.tile.${key}`)} value={value} />
      ))}
    </div>
  );
}

/*
 * The admin home (M6-HOME, spec §9.15): tiles, then a ledger per department (a city, a department) or per
 * city (a state, the country). State and national callers open a city from its row and come back with
 * "All cities". Departments link to their page for people who manage them.
 */
function Overview() {
  const can = useCan();
  const { user } = useAuth();
  const [city, setCity] = useState(null); // { id, name } a state or national caller opened
  const query = useOverview(city?.id);
  const data = query.data;
  const byCity = Boolean(data?.cities);
  const columns = byCity
    ? cityColumns((r) => setCity({ id: r.id, name: r.name }))
    : departmentColumns({ linkToDepartments: can("user:promote") });
  const rows = (byCity ? data?.cities : data?.departments) ?? [];

  return (
    <ManagePage
      title={t("admin.overview.title")}
      description={data ? describe(data) : t("admin.overview.loading")}
      actions={
        city && (
          <Button variant="secondary" onClick={() => setCity(null)}>
            {t("admin.overview.allCities")}
          </Button>
        )
      }
    >
      {query.isPending && <SkeletonList count={4} itemClassName="h-28 rounded-card" />}
      {query.isError && (
        <ErrorState
          variant="inline"
          title={t("admin.overview.error")}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {data && (
        <>
          {/* M7-INBOX: what waits for you first, then what the city still has to set up, then the numbers. */}
          <NeedsYou items={data.needsYou} role={user?.role} />
          <SetupChecklist items={data.setup} />
          <Tiles totals={data.totals} />
          {data.pendingInvites > 0 && (
            <p className="text-sm text-muted-foreground">
              {plural(data.pendingInvites, "admin.overview.invites")}
            </p>
          )}
          <section aria-labelledby="overview-rows" className="flex flex-col gap-3">
            <h2 id="overview-rows" className="text-h2">
              {t(byCity ? "admin.overview.byCity" : "admin.overview.byDepartment")}
            </h2>
            <LedgerTable
              columns={columns}
              rows={rows}
              getRowKey={(r) => r.id}
              renderCard={(r) => overviewCard(r, columns)}
              caption={t(byCity ? "admin.overview.byCity" : "admin.overview.byDepartment")}
              busy={query.isPlaceholderData}
              empty={
                <EmptyState
                  illustration={<EmptyIssues />}
                  title={t("admin.overview.empty")}
                  hint={t("admin.overview.emptyHint")}
                />
              }
            />
          </section>
        </>
      )}
    </ManagePage>
  );
}

// M6-HOME: dept heads and up (staff have issue:read_scope too, but work from the queue).
export function AdminOverview() {
  return (
    <RequireAuth verified permission="issue:read_scope" minLevel={4}>
      <Overview />
    </RequireAuth>
  );
}

export default AdminOverview;
