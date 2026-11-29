import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";

// M4-PUB / M5-LOC, public, no token. A pincode: its open issues. Otherwise the map's box (bbox) or, before the
// map reports one, the newest nationally. The previous pins stay while a pan loads (no flicker).
export function usePublicIssues(pin, bbox) {
  const area = bbox ? `&bbox=${bbox.map((n) => n.toFixed(3)).join(",")}` : "";
  const base = pin ? `/api/pincodes/${pin}/issues?limit=50` : `/api/open-issues?limit=50${area}`;
  return useInfiniteQuery({
    queryKey: ["open-issues", pin ?? "all", pin ? "" : area],
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      apiGet(`${base}${pageParam ? `&cursor=${pageParam}` : ""}`, { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** GET /api/open-issues/:ticketId (M5-NAME): the track view after tapping a pin. */
export function usePublicIssue(ticketId) {
  return useQuery({
    queryKey: ["open-issue", ticketId],
    enabled: Boolean(ticketId),
    staleTime: 60_000,
    queryFn: ({ signal }) => apiGet(`/api/open-issues/${ticketId}`, { signal }),
  });
}
