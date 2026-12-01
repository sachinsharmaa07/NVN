import { ShareIcon } from "@/components/system/icons/ShareIcon";
import { Button } from "@/components/ui/button";
import { focusRing } from "@/components/nav/navStyles";
import { t } from "@/i18n/t";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { BlogCard } from "./BlogCard";
import { headingsOf } from "./blogHeadings";

/** A thin bar at the very top that fills as you read (CSS scroll timeline; see `reading-progress`). */
export function ReadingProgress() {
  return (
    <div
      aria-hidden="true"
      className="reading-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-1 bg-primary"
    />
  );
}

/** "In this post": links to the "## " headings, only for posts with three or more. */
export function Contents({ body }) {
  const headings = headingsOf(body);
  if (headings.length < 3) return null;
  return (
    <nav aria-label={t("blog.contents")} className="rounded-card border bg-card p-4">
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{t("blog.contents")}</h2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={cn("text-primary underline-offset-4 hover:underline", focusRing)}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * Share: the phone's own share sheet where there is one (Web Share API), else copy the link. A cancelled
 * share sheet is not an error.
 */
export function ShareButton({ title }) {
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch (e) {
        if (e?.name !== "AbortError") toast.error(t("blog.shareFailed"));
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("blog.shareCopied"));
    } catch {
      toast.error(t("blog.shareFailed"));
    }
  }
  return (
    <Button variant="secondary" size="sm" className="self-start" onClick={share}>
      <ShareIcon aria-hidden="true" className="size-4" />
      {t("blog.share")}
    </Button>
  );
}

/** Posts under a heading; nothing at all when there are none. */
export function MorePosts({ title, items }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-h3">{title}</h2>
      <ul className="grid gap-3">
        {items.map((post) => (
          <li key={post.id}>
            <BlogCard post={post} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}
