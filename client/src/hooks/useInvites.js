import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";

/*
 * Staff invites (M6-INVITE). Pessimistic like role changes: they decide who gets staff access.
 * Every write refreshes the pending list and the user lists (a department's people count among them).
 */
// state_officer: a state desk (M7-DESK); assignableRoles leaves it to a super admin (level 6 < 7).
export const INVITE_ROLES = ["moderator", "staff", "dept_head", "city_admin", "state_officer"];

export function useInvites({ enabled = true } = {}) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: ["admin", "invites"],
    enabled,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      api(`/api/admin/invites?limit=25${pageParam ? `&cursor=${pageParam}` : ""}`, { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "invites"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
    ]);
}

export function useCreateInvite() {
  const api = useApi();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body) => api("/api/admin/invites", { method: "POST", body }),
    onSuccess: refresh,
  });
}

export function useRevokeInvite() {
  const api = useApi();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id) => api(`/api/admin/invites/${id}`, { method: "DELETE" }),
    onSettled: refresh, // a 404 (someone else withdrew it) also needs the fresh list
  });
}

/** A department's people (GET /api/admin/users?departmentId=), first 50: a team, not a directory. */
export function useDepartmentPeople(departmentId) {
  const api = useApi();
  return useQuery({
    queryKey: ["admin", "users", "department", departmentId],
    queryFn: ({ signal }) =>
      api(`/api/admin/users?limit=50&departmentId=${departmentId}`, { signal }),
  });
}
