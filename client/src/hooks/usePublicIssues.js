import { useInfiniteQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";

// M4-PUB, public, no token. With a pincode: GET /api/pincodes/:pin/issues; without: GET /api/open-issues,
// the newest open issues anywhere, so Home's map has pins before a pincode is chosen. Server caches 60 s.
export function usePublicIssues(pin) {
  const base = pin ? `/api/pincodes/${pin}/issues?limit=20` : "/api/open-issues?limit=50";
  return useInfiniteQuery({
    queryKey: ["open-issues", pin ?? "all"],
    staleTime: 60_000,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      apiGet(`${base}${pageParam ? `&cursor=${pageParam}` : ""}`, { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
