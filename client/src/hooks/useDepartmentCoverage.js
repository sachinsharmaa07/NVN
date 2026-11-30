import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";

/*
 * A department's areas (M6-AREA): the (category, pincode) pairs it handles ahead of the city default.
 * Saving replaces the whole set; a pair another department held moves, so every department's coverage
 * and the City settings counts refetch. Pessimistic: it changes where new reports go.
 */
export const coverageKey = (departmentId) => ["admin", "coverage", departmentId];

export function useCoverage(departmentId) {
  const api = useApi();
  return useQuery({
    queryKey: coverageKey(departmentId),
    queryFn: ({ signal }) => api(`/api/admin/departments/${departmentId}/coverage`, { signal }),
  });
}

export function useSaveCoverage(departmentId) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (areas) =>
      api(`/api/admin/departments/${departmentId}/coverage`, { method: "PUT", body: { areas } }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "coverage"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "city-settings"] }),
      ]),
  });
}

/** The city's served pincodes matching `q` (pin or locality prefix), first page only: a picker, not a list. */
export function useCityPincodes(cityId, q, { sendCityId = false } = {}) {
  const api = useApi();
  const params = new URLSearchParams({ limit: "8" });
  if (q) params.set("q", q);
  if (sendCityId) params.set("cityId", cityId);
  return useQuery({
    queryKey: ["admin", "city-pincodes", cityId, q],
    enabled: Boolean(q),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) =>
      (await api(`/api/admin/city-settings/pincodes?${params}`, { signal })).items,
  });
}
