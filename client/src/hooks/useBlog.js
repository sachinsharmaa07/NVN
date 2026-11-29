import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";
import { apiGet } from "@/lib/api";

// M4-BLOG. Public reads go without a token (apiGet); the admin side uses the signed-in api.
const withCursor = (path, cursor) => `${path}${cursor ? `&cursor=${cursor}` : ""}`;

/** pincode (optional): posts for India, that pincode's state and that pincode. */
export function useBlogList(pincode) {
  const path = `/api/blog?limit=20${pincode ? `&pincode=${pincode}` : ""}`;
  return useInfiniteQuery({
    queryKey: ["blog", "list", pincode ?? "all"],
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
