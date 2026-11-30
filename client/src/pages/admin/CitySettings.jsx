import { EmptyState } from "@/components/system/EmptyState";
import { Building2Icon } from "@/components/system/icons/Building2Icon";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useState } from "react";
import { CategorySettingRow } from "@/components/admin/CategorySettingRow";
import { CityPicker } from "@/components/admin/CityPicker";
import { ErrorState } from "@/components/system/ErrorState";
import { ManagePage } from "@/components/admin/ManagePage";
import { SkeletonList } from "@/components/system/SkeletonList";
import { useAuth } from "@/hooks/useAuth";
import { picksAnyCity } from "@/lib/roles";
import { useCitySettings, useSaveCategory } from "@/hooks/useCitySettings";
import { t } from "@/i18n/t";

function Settings() {
  const { user } = useAuth();
  const isRoot = picksAnyCity(user);
  const [cityId, setCityId] = useState(null);
  const query = useCitySettings(isRoot ? cityId : null, { enabled: !isRoot || Boolean(cityId) });
  const save = useSaveCategory(isRoot ? cityId : null);
  const data = query.data;

  return (
    <ManagePage
      title={t("citySettings.title")}
      description={
        data
          ? t("citySettings.description", { city: data.city.name })
          : t("citySettings.descriptionNoCity")
      }
    >
      {isRoot && <CityPicker value={cityId} onChange={setCityId} />}
      {/* Super admin before choosing: say what this page is for instead of an empty screen. */}
      {isRoot && !cityId && (
        <EmptyState
          icon={Building2Icon}
          tone="amber"
          title={t("citySettings.pickTitle")}
          hint={t("citySettings.pickBody")}
        />
      )}
      {query.isLoading && (
        // Shaped like the category cards: two columns from 1024px.
        <SkeletonList
          count={4}
          itemClassName="h-80 rounded-card"
          className="grid gap-3 lg:grid-cols-2"
        />
      )}
      {query.isError && (
        <ErrorState
          variant="inline"
          title={t("citySettings.error")}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {data.categories.map((row) => (
            <CategorySettingRow
              key={`${data.city.id}-${row.category}`}
              row={row}
              departments={data.departments}
              save={save}
            />
          ))}
        </div>
      )}
    </ManagePage>
  );
}

export function CitySettings() {
  return (
    <RequireAuth permission="user:promote">
      <Settings />
    </RequireAuth>
  );
}

export default CitySettings;
