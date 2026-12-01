import { FileQuestionIcon } from "@/components/system/icons/FileQuestionIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { useParams } from "react-router";
import { RoleBadge } from "@/components/auth/RoleBadge";
import { BlogGrid, BlogGridSkeleton } from "@/components/blog/BlogCard";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { Button } from "@/components/ui/button";
import { useBlogAuthor } from "@/hooks/useBlog";
import { t } from "@/i18n/t";

const frame = "mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6 md:py-10";

/** An author's page (M7-BLOG): who they are and where they write for, then their posts as cards. */
export function BlogAuthor() {
  const { username } = useParams();
  const query = useBlogAuthor(username);
  if (query.isPending)
    return (
      <div className={frame}>
        <BlogGridSkeleton />
      </div>
    );
  if (query.error?.status === 404 || query.error?.status === 400)
    return (
      <div className={frame}>
        <EmptyState
          icon={FileQuestionIcon}
          title={t("blog.author.notFoundTitle")}
          hint={t("blog.author.notFoundHint")}
          titleAs="h1"
        />
      </div>
    );
  if (query.isError)
    return (
      <div className={frame}>
        <ErrorState title={t("blog.error")} onRetry={() => query.refetch()} titleAs="h1" />
      </div>
    );
  const { author } = query.data.pages[0];
  const posts = query.data.pages.flatMap((p) => p.items);
  return (
    <div className={frame}>
      <PageHeader
        title={author.name || `@${author.username}`}
        description={author.area ? t("blog.author.area", { area: author.area }) : undefined}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={author.role} />
            <span className="text-sm text-muted-foreground">@{author.username}</span>
          </div>
        }
        backTo="/blog"
        backLabel={t("blog.back")}
      />
      {posts.length === 0 ? (
        <EmptyState
          icon={NewspaperIcon}
          title={t("blog.author.emptyTitle")}
          hint={t("blog.author.emptyHint")}
        />
      ) : (
        <BlogGrid posts={posts} lead={false} label={t("blog.author.posts")} />
      )}
      {query.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {t("blog.more")}
        </Button>
      )}
    </div>
  );
}

export default BlogAuthor;
