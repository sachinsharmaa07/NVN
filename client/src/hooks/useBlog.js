import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";
import { apiGet } from "@/lib/api";

// M4-BLOG. Public reads go without a token (apiGet); the admin side uses the signed-in api.
const withCursor = (path, cursor) => `${path}${cursor ? `&cursor=${cursor}` : ""}`;

/**
 * The public list (M7-BLOG). `area`: "all", "india" (India-wide only), "state" (India + `state`) or "pincode"
 * (India + its state + `pin`); `tag` one topic. Each combination is its own cache entry.
 */
export const blogListPath = ({ area = "all", pin, state, tag, limit = 20 } = {}) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (area === "india") params.set("scope", "india");
  if (area === "state" && state) params.set("state", state);
  if (area === "pincode" && pin) params.set("pincode", pin);
  if (tag) params.set("tag", tag);
  return `/api/blog?${params}`;
};

export function useBlogList(filters = {}, { enabled = true } = {}) {
  const path = blogListPath(filters);
  return useInfiniteQuery({
    queryKey: ["blog", "list", path],
    enabled,
    staleTime: 60_000,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => apiGet(withCursor(path, pageParam), { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** An author's page (M7-BLOG): { author, items, nextCursor } per page. */
export function useBlogAuthor(username, { enabled = true } = {}) {
  const path = `/api/blog/authors/${encodeURIComponent(username ?? "")}?limit=20`;
  return useInfiniteQuery({
    queryKey: ["blog", "author", username],
    enabled: Boolean(username) && enabled,
    staleTime: 60_000,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => apiGet(withCursor(path, pageParam), { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useBlogPost(slug) {
  return useQuery({
    queryKey: ["blog", "post", slug],
    staleTime: 60_000,
    queryFn: ({ signal }) => apiGet(`/api/blog/${slug}`, { signal }),
  });
}

export function useMyBlogPosts() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: ["blog", "mine"],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      api(withCursor("/api/admin/blog?limit=50", pageParam), { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useBlogDraft(id) {
  const api = useApi();
  return useQuery({
    queryKey: ["blog", "edit", id],
    enabled: Boolean(id),
    queryFn: ({ signal }) => api(`/api/admin/blog/${id}`, { signal }),
  });
}

/** Create (no id) or update. Not optimistic: the server sets the slug and publish date. */
export function useSaveBlogPost(id) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      id
        ? api(`/api/admin/blog/${id}`, { method: "PATCH", body })
        : api("/api/admin/blog", { method: "POST", body }),
    onSuccess: (post) => {
      queryClient.setQueryData(["blog", "edit", post.id], post);
      queryClient.invalidateQueries({ queryKey: ["blog", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["blog", "list"] });
      queryClient.removeQueries({ queryKey: ["blog", "post", post.slug] });
    },
  });
}

/** DELETE (M5-BLOG2): the server writes an audit row; every cached list drops the post. */
export function useDeleteBlogPost(id) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/api/admin/blog/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["blog"] }),
  });
}
