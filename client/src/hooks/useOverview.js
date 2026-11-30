import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";

/** GET /api/admin/overview (M6-HOME): the caller's area, or one city (`cityId`) for state and national callers. */
export function useOverview(cityId) {
  const api = useApi();
  return useQuery({
    queryKey: ["admin", "overview", cityId ?? "own"],
    queryFn: ({ signal }) =>
      api(`/api/admin/overview${cityId ? `?cityId=${cityId}` : ""}`, { signal }),
    placeholderData: keepPreviousData, // drilling into a city keeps the old numbers until the new ones land
  });
}
