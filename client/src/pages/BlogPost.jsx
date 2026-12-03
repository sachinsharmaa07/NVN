import { FileQuestionIcon } from "@/components/system/icons/FileQuestionIcon";
import { useParams } from "react-router";
import { BlogBody } from "@/components/blog/BlogBody";
import { Byline, PostBadges } from "@/components/blog/BlogMeta";
import { HelpfulButton } from "@/components/blog/HelpfulButton";
import { PollCard } from "@/components/blog/PollCard";
import { Contents, MorePosts, ReadingProgress, ShareButton } from "@/components/blog/PostExtras";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useBlogAuthor, useBlogList, useBlogPost } from "@/hooks/useBlog";
import { t } from "@/i18n/t";
import { sizedImage } from "@/lib/imageUrl";

/** Where a post is for, as a list filter and a phrase: "All of India", "Punjab", "pincode 144401". */
const areaOf = (post) => {
  if (post.scope === "pincode")
    return { filters: { area: "pincode", pin: post.pincode }, name: post.pincode };
  if (post.scope === "state")
    return { filters: { area: "state", state: post.stateCode }, name: post.stateName };
  return { filters: { area: "india" }, name: t("blog.scopeIndia") };
};

/** Up to three posts other than this one. */
const othersThan = (posts, slug) => (posts ?? []).filter((p) => p.slug !== slug).slice(0, 3);

/** "More from @author" and "More for <area>" (M7-BLOG), from the list endpoints already cached by others. */
function More({ post }) {
  const area = areaOf(post);
  const byAuthor = useBlogAuthor(post.author?.username);
  const forArea = useBlogList({ ...area.filters, limit: 4 });
  const fromAuthor = othersThan(byAuthor.data?.pages[0]?.items, post.slug);
  const forPlace = othersThan(forArea.data?.pages[0]?.items, post.slug);
  // No divider over nothing: a first post has no others yet.
  if (fromAuthor.length === 0 && forPlace.length === 0) return null;
  return (
    <div className="flex flex-col gap-8 border-t pt-8">
      {post.author?.username && (
        <MorePosts
          title={t("blog.moreFrom", { username: post.author.username })}
          items={fromAuthor}
        />
      )}
      <MorePosts title={t("blog.moreFor", { area: area.name })} items={forPlace} />
    </div>
  );
}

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
      <ReadingProgress />
      <PageHeader
        title={post.title}
        description={post.excerpt || undefined}
        meta={
          <div className="flex flex-col gap-3">
            <PostBadges post={post} />
            <Byline post={post} linkAuthor />
            <ShareButton title={post.title} />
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
      <Contents body={post.body} />
      <BlogBody body={post.body} />
      <PollCard post={post} />
      <HelpfulButton post={post} />
      <More post={post} />
    </article>
  );
}

export default BlogPost;
