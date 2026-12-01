import { Link } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { focusRing } from "@/components/nav/navStyles";
import { sizedImage } from "@/lib/imageUrl";
import { cn } from "@/lib/utils";
import { AuthorLine, PostBadges, PublishedLine } from "./BlogMeta";

const cardClass = cn(
  "group flex h-full flex-col overflow-hidden rounded-card border bg-card transition-shadow duration-fast hover:shadow-lift",
  focusRing,
);

/** One post as a card (the whole card is the link). `compact`: no cover or excerpt, for "More from". */
export function BlogCard({ post, compact = false }) {
  return (
    <Link to={`/blog/${post.slug}`} className={cardClass}>
      {post.cover && !compact && (
        <img
          src={sizedImage(post.cover.url, 800)}
          alt=""
          loading="lazy"
          className="aspect-2/1 w-full bg-muted object-cover"
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        {!compact && <PostBadges post={post} />}
        <h3 className="text-h3 text-balance">{post.title}</h3>
        {post.excerpt && !compact && (
          <p className="line-clamp-3 text-pretty text-muted-foreground">{post.excerpt}</p>
        )}
        <div className="mt-auto flex flex-col gap-0.5 pt-1">
          <PublishedLine post={post} />
          {!compact && <AuthorLine author={post.author} />}
        </div>
      </div>
    </Link>
  );
}

/** The newest post with a cover, large: cover beside the text from 768px, above it on phones. */
export function LeadCard({ post }) {
  return (
    <Link to={`/blog/${post.slug}`} className={cn(cardClass, "md:grid md:grid-cols-2")}>
      <img
        src={sizedImage(post.cover.url, 1200)}
        alt=""
        className="aspect-2/1 h-full w-full bg-muted object-cover md:aspect-auto"
      />
      <div className="flex flex-col gap-3 p-5 md:p-6">
        <PostBadges post={post} />
        <h2 className="text-h2 text-balance">{post.title}</h2>
        {post.excerpt && (
          <p className="text-lg text-pretty text-muted-foreground">{post.excerpt}</p>
        )}
        <div className="mt-auto flex flex-col gap-0.5">
          <PublishedLine post={post} />
          <AuthorLine author={post.author} />
        </div>
      </div>
    </Link>
  );
}

/**
 * The list: the first post as a lead card when it has a cover (M7-BLOG), the rest in a grid of one column
 * below 768px and two above. `lead: false` keeps every post a card (an author's page).
 */
export function BlogGrid({ posts, lead = true, label }) {
  const first = lead && posts[0]?.cover ? posts[0] : null;
  const rest = first ? posts.slice(1) : posts;
  return (
    <div className="flex flex-col gap-4">
      {first && <LeadCard post={first} />}
      {rest.length > 0 && (
        <ul aria-label={label} className="grid gap-4 md:grid-cols-2">
          {rest.map((post) => (
            <li key={post.id}>
              <BlogCard post={post} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Loading shape of the grid: a lead block, then four cards. */
export function BlogGridSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <Skeleton className="h-64 w-full rounded-card" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56 w-full rounded-card" />
        ))}
      </div>
    </div>
  );
}
