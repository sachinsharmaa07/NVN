import { FileQuestionIcon } from "@/components/system/icons/FileQuestionIcon";
import { useParams } from "react-router";
import { BlogBody } from "@/components/blog/BlogBody";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useBlogPost } from "@/hooks/useBlog";
import { t } from "@/i18n/t";
import { sizedImage } from "@/lib/imageUrl";
import { Byline, ScopeBadge } from "./Blog";

/** One published post, in a 65ch reading column. */
export function BlogPost() {
  const { slug } = useParams();
  const query = useBlogPost(slug);
  const frame = "mx-auto flex w-full max-w-[44rem] flex-col gap-6 px-4 py-8 md:px-6 md:py-10";
  if (query.isPending)
    return (
      <div className={frame} role="status" aria-busy="true">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  if (query.error?.status === 404)
    return (
      <div className={frame}>
        <EmptyState
          icon={FileQuestionIcon}
          title={t("blog.notFoundTitle")}
          hint={t("blog.notFoundHint")}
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
  const post = query.data;
  return (
    <article className={frame}>
      <PageHeader
        title={post.title}
        description={post.excerpt || undefined}
        meta={
          <div className="flex flex-col gap-2">
            <ScopeBadge post={post} />
            <Byline post={post} />
          </div>
        }
        backTo="/blog"
        backLabel={t("blog.back")}
      />
      {post.cover && (
        <img
          src={sizedImage(post.cover.url, 1200)}
          alt={post.cover.alt}
          className="aspect-2/1 w-full rounded-card bg-muted object-cover"
        />
      )}
      <BlogBody body={post.body} />
    </article>
  );
}

export default BlogPost;
