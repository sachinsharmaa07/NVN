import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";

// M7-REACT: a signed-in reader's Helpful and poll vote. Not under ["blog", "mine"]: that key is the
// author's own post list, and invalidating it must not touch these.
export const readerKey = (slug) => ["blog", "reader", slug];
const postKey = (slug) => ["blog", "post", slug];

/** { helpful, vote, poll } for this reader, or nothing while signed out. */
export function useBlogReader(slug, { enabled = true } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: readerKey(slug),
    enabled: Boolean(slug) && enabled,
    queryFn: ({ signal }) => api(`/api/blog/${slug}/mine`, { signal }),
  });
}

/**
 * Helpful on or off, optimistic: the button and the count change at once and go back if the server says
 * no. The server's count wins on success.
 */
export function useToggleHelpful(slug) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (on) => api(`/api/blog/${slug}/helpful`, { method: on ? "PUT" : "DELETE" }),
    onMutate: async (on) => {
      await queryClient.cancelQueries({ queryKey: readerKey(slug) });
      const before = {
        reader: queryClient.getQueryData(readerKey(slug)),
        post: queryClient.getQueryData(postKey(slug)),
      };
      queryClient.setQueryData(readerKey(slug), (r) => ({
        vote: null,
        poll: null,
        ...r,
        helpful: on,
      }));
      queryClient.setQueryData(
        postKey(slug),
        (p) => p && { ...p, helpfulCount: Math.max(0, (p.helpfulCount ?? 0) + (on ? 1 : -1)) },
      );
      return before;
    },
    onError: (_err, _on, before) => {
      queryClient.setQueryData(readerKey(slug), before?.reader);
      queryClient.setQueryData(postKey(slug), before?.post);
    },
    onSuccess: ({ helpful, helpfulCount }) => {
      queryClient.setQueryData(readerKey(slug), (r) => ({ vote: null, poll: null, ...r, helpful }));
      queryClient.setQueryData(postKey(slug), (p) => p && { ...p, helpfulCount });
    },
  });
}

/** One vote; the answer carries the totals. Already voted or closed: refetch, so the card shows the truth. */
export function useVote(slug) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (optionId) =>
      api(`/api/blog/${slug}/poll/vote`, { method: "POST", body: { optionId } }),
    onSuccess: ({ vote, poll }) =>
      queryClient.setQueryData(readerKey(slug), (r) => ({ helpful: false, ...r, vote, poll })),
    onError: (err) => {
      if (err.code === "ALREADY_VOTED")
        queryClient.invalidateQueries({ queryKey: readerKey(slug) });
      if (err.code === "POLL_CLOSED") queryClient.invalidateQueries({ queryKey: postKey(slug) });
    },
  });
}
