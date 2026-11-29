import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { PlusIcon } from "@/components/system/icons/PlusIcon";
import { Link } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { SkeletonList } from "@/components/system/SkeletonList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMyBlogPosts } from "@/hooks/useBlog";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";

function MyPosts() {
  useClaimPagePrimary();
  const query = useMyBlogPosts();
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];
  const newButton = (
    <Button asChild>
      <Link to="/admin/blog/new">
        <PlusIcon aria-hidden="true" />
        {t("blog.editor.new")}
      </Link>
    </Button>
  );
  let body;
  if (query.isPending) body = <SkeletonList count={3} itemClassName="h-14 rounded-lg" />;
  else if (query.isError)
    body = <ErrorState title={t("blog.error")} onRetry={() => query.refetch()} />;
  else if (posts.length === 0)
    body = (
      <EmptyState
        icon={NewspaperIcon}
        title={t("blog.editor.emptyTitle")}
        hint={t("blog.editor.emptyHint")}
      />
    );
  else
    body = (
      <ul className="grouped">
        {posts.map((post) => (
          <li key={post.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <Link
                to={`/admin/blog/${post.id}`}
                className="block truncate py-3 font-medium hover:underline focus-visible:underline focus-visible:outline-none"
              >
                {post.title}
              </Link>
              <p className="text-sm text-muted-foreground">{formatDate(post.updatedAt)}</p>
            </div>
            <Badge variant={post.status === "published" ? "default" : "secondary"}>
              {t(post.status === "published" ? "blog.editor.live" : "blog.editor.draft")}
            </Badge>
          </li>
        ))}
      </ul>
    );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-6 md:py-10">
      <PageHeader
        title={t("blog.editor.listTitle")}
        description={t("blog.editor.listDescription")}
        actions={newButton}
      />
      {body}
    </div>
  );
}

// blog:write only (city_admin, state_officer, super_admin); the server checks every request too.
export function AdminBlog() {
  return (
    <RequireAuth verified permission="blog:write">
      <MyPosts />
    </RequireAuth>
  );
}

export default AdminBlog;
