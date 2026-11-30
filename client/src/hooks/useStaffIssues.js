import {
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { useApi } from "@/hooks/useApi";
import { onConflict } from "@/hooks/useIssues";
import { t } from "@/i18n/t";

export const STAFF_KEY = ["staff", "issues"];

/** Staff queue query options, shared by the hook and the nav prefetch (default filters there). */
export const staffQueueQuery = (
  api,
  { status = "", sla = "", category = "", queue = "", assignee = "", escalated = "" } = {},
) =>
  infiniteQueryOptions({
    queryKey: [...STAFF_KEY, { status, sla, category, queue, assignee, escalated }],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ limit: "25" });
      if (status) params.set("status", status);
      if (sla) params.set("sla", sla);
      if (category) params.set("category", category);
      if (queue) params.set("queue", queue);
      if (assignee) params.set("assignee", assignee);
      if (escalated) params.set("escalated", escalated); // M7-STATE: state desk only
      if (pageParam) params.set("cursor", pageParam);
      return api(`/api/staff/issues?${params}`, { signal });
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

/**
 * The staff queue, sorted by the server (expectedBy, then createdAt). Filters are part of the key.
 * keepPreviousData: a filter change keeps the old rows on screen (dimmed by the page) until the new
 * ones arrive, so the list never blanks to a skeleton.
 */
export function useStaffIssues(filters, { enabled = true } = {}) {
  const api = useApi();
  return useInfiniteQuery({
    ...staffQueueQuery(api, filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * M7-STATE: how many issues are escalated to the state desk, from the first page of that list (cursors
 * give no total): { count, more } with `more` when there is a next page, or null until loaded or when off.
 */
export function useEscalatedCount(enabled) {
  const query = useStaffIssues({ escalated: "true" }, { enabled });
  const first = query.data?.pages[0];
  return first ? { count: first.items.length, more: Boolean(first.nextCursor) } : null;
}

/**
 * One staff write on an issue: { ticketId, action: "status" | "assign" | "assignee" | "hold" | "resume",
 * body }.
 * `body` already carries the issue's `version`. Never optimistic: success toasts `done` and refetches the
 * queue; a 409 says someone else got there first and refetches too, so the drawer shows the new version.
 */
export function useStaffAction() {
  const api = useApi();
  const queryClient = useQueryClient();
  const refetch = () => queryClient.invalidateQueries({ queryKey: STAFF_KEY });
  return useMutation({
    mutationFn: ({ ticketId, action, body }) =>
      api(`/api/issues/${ticketId}/${action}`, {
        method: ["status", "assign", "assignee"].includes(action) ? "PATCH" : "POST",
        body,
      }),
    onSuccess: (_issue, { done }) => {
      toast.success(done);
      return refetch();
    },
    onError: (error) => onConflict(error, refetch),
  });
}

/** For the drawer forms: runs one write with the issue's version; `error` is the text to announce. */
export function useStaffSubmit(issue, onDone) {
  const mutation = useStaffAction();
  const [error, setError] = useState("");
  async function submit(action, body, done) {
    setError("");
    try {
      await mutation.mutateAsync({
        ticketId: issue.ticketId,
        action,
        body: { ...body, version: issue.version },
        done,
      });
      onDone();
    } catch (e) {
      setError(e.status === 409 ? t("issues.conflict") : e.message);
    }
  }
  return { submit, error, pending: mutation.isPending };
}

/** The owner picker (M6-ASSIGNEE): active staff and dept heads of the issue's department. */
export function useStaffMembers(departmentId) {
  const api = useApi();
  return useQuery({
    queryKey: ["staff", "members", departmentId],
    enabled: Boolean(departmentId),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) =>
      (await api(`/api/staff/members?departmentId=${departmentId}`, { signal })).items,
  });
}
