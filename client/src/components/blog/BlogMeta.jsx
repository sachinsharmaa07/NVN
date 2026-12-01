import { GlobeIcon } from "@/components/system/icons/GlobeIcon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { focusRing } from "@/components/nav/navStyles";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { plural } from "@/lib/plural";
import { roleName } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { tagLabel } from "./blogTags";

/** Who a post is for: All of India, State: Punjab, or Pincode 144401. */
export function ScopeBadge({ post }) {
  const scope = post.scope ?? "india";
  const label =
    scope === "pincode"
      ? t("blog.scopePincode", { pincode: post.pincode })
      : scope === "state"
        ? t("blog.scopeState", { state: post.stateName ?? post.stateCode })
        : t("blog.scopeIndia");
  const Icon = scope === "india" ? GlobeIcon : MapPinIcon;
  return (
    <Badge variant="secondary" className="w-fit gap-1 rounded-chip">
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </Badge>
  );
}

/** The scope badge, then the post's topics (M7-BLOG), as one wrapping row. */
export function PostBadges({ post }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <ScopeBadge post={post} />
      {(post.tags ?? []).map((tag) => (
        <Badge key={tag} variant="outline" className="rounded-chip">
          {tagLabel(tag)}
        </Badge>
      ))}
    </div>
  );
}

/** "Published 3 Dec 2026, 2 min read" (UI.md §1: no middle dots). */
export function PublishedLine({ post, className }) {
  const parts = [t("blog.published", { date: formatDate(post.publishedAt) })];
  if (post.readingMinutes) parts.push(plural(post.readingMinutes, "blog.readingTime"));
  return <p className={cn("text-sm text-muted-foreground", className)}>{parts.join(", ")}</p>;
}

/**
 * The author: "Asha Rao, City admin, @asha_k7f2". `linkAuthor`: the handle opens their page (never inside a
 * card, which is itself a link).
 */
export function AuthorLine({ author, linkAuthor = false }) {
  if (!author) return null;
  const handle = author.username && `@${author.username}`;
  const lead = [author.name, roleName(author.role)].filter(Boolean).join(", ");
  return (
    <p className="text-sm text-muted-foreground">
      {lead}
      {handle && (lead ? ", " : "")}
      {handle && linkAuthor ? (
        <Link
          to={`/blog/by/${author.username}`}
          className={cn("font-semibold text-primary underline-offset-4 hover:underline", focusRing)}
        >
          {handle}
        </Link>
      ) : (
        handle
      )}
    </p>
  );
}

/** Published line, then the author, under a title. */
export function Byline({ post, linkAuthor = false }) {
  return (
    <div className="flex flex-col gap-0.5">
      <PublishedLine post={post} />
      <AuthorLine author={post.author} linkAuthor={linkAuthor} />
    </div>
  );
}
