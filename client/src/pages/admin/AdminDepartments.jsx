import { useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CityPicker } from "@/components/admin/CityPicker";
import { DepartmentsSection } from "@/components/admin/DepartmentsSection";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { SkeletonList } from "@/components/system/SkeletonList";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { useAuth } from "@/hooks/useAuth";
import { useCitySettings } from "@/hooks/useCitySettings";
import { picksAnyCity } from "@/lib/roles";
import { t } from "@/i18n/t";

/*
 * A city's departments and the areas each one covers (M6-AREA). The city comes from the City settings
 * answer (same cached query), so a city admin needs no id; a super admin picks the city first.
 */
function Departments() {
  const { user } = useAuth();
  const isRoot = picksAnyCity(user);
  const [cityId, setCityId] = useState(null);
  const query = useCitySettings(isRoot ? cityId : null, { enabled: !isRoot || Boolean(cityId) });
  const city = query.data?.city;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-6 md:py-12 lg:px-8">
      <PageHeader
        title={t("admin.departments.title")}
        description={
          city
            ? t("admin.departments.description", { city: city.name })
            : t("admin.departments.descriptionNoCity")
        }
      />
      {isRoot && <CityPicker value={cityId} onChange={setCityId} />}
      {isRoot && !cityId && (
        <EmptyState
          icon={MapPinIcon}
          tone="teal"
          title={t("citySettings.pickTitle")}
          hint={t("admin.departments.pickBody")}
        />
      )}
      {query.isLoading && (
        <SkeletonList
          count={3}
          itemClassName="h-40 rounded-card"
          className="grid gap-3 md:grid-cols-2"
        />
      )}
      {query.isError && (
        <ErrorState
          variant="inline"
          title={t("admin.department.error")}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {city && <DepartmentsSection key={city.id} cityId={city.id} sendCityId={isRoot} />}
    </div>
  );
}

export function AdminDepartments() {
  return (
    <RequireAuth permission="user:promote">
      <Departments />
    </RequireAuth>
  );
}

export default AdminDepartments;
