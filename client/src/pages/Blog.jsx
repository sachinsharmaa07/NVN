import { GlobeIcon } from "@/components/system/icons/GlobeIcon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { SkeletonList } from "@/components/system/SkeletonList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useBlogList } from "@/hooks/useBlog";
import { t } from "@/i18n/t";
import { sizedImage } from "@/lib/imageUrl";
import { formatDate } from "@/lib/format";
import { roleName } from "@/lib/roles";

const isPin = (v) => /^[1-9][0-9]{5}$/.test(v);
const lastPin = () => {
  try {
    return localStorage.getItem("nivaran-last-pincode") ?? "";
  } catch {
    return "";
  }
};

/** Who a post is for: All of India, State: PB, or Pincode 144401. */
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
    <Badge variant="secondary" className="w-fit gap-1 rounded-lg">
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </Badge>
  );
}

/** One line under a title: "Published 3 Dec 2026", then who wrote it ("Asha Rao, City admin, @asha_k7f2"). */
export function Byline({ post }) {
  return (
    <p className="text-sm text-muted-foreground">
      {t("blog.published", { date: formatDate(post.publishedAt) })}
      {post.author && (
        <>
          <br />
          {[
            post.author.name,
            roleName(post.author.role),
            post.author.username && `@${post.author.username}`,
          ]
            .filter(Boolean)
            .join(", ")}
        </>
      )}
    </p>
  );
}

/** Public blog (M4-BLOG): a reading column like Notes, newest first. */
export function Blog() {
  const { user } = useAuth();
  // Preselected area: the profile's home pincode, else the last one used on Home (M4-SCOPE).
  const [pin, setPin] = useState(() => user?.defaultPincode || lastPin());
  const query = useBlogList(isPin(pin) ? pin : undefined);
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];
  let body;
  if (query.isPending) body = <SkeletonList count={3} />;
  else if (query.isError)
    body = (
      <ErrorState
        title={t("blog.error")}
        onRetry={() => query.refetch()}
        retrying={query.isRefetching}
      />
    );
  else if (posts.length === 0)
    body = (
      <EmptyState icon={NewspaperIcon} title={t("blog.emptyTitle")} hint={t("blog.emptyHint")} />
    );
  else
    body = (
      <ul className="grouped">
        {posts.map((post) => (
          <li key={post.id}>
            <Link
              to={`/blog/${post.slug}`}
              className="flex flex-col gap-1.5 px-5 py-4 outline-none transition-colors duration-fast hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {post.cover && (
                <img
                  src={sizedImage(post.cover.url, 800)}
                  alt=""
                  loading="lazy"
                  className="mb-2 aspect-2/1 w-full rounded-input bg-muted object-cover"
                />
              )}
              <ScopeBadge post={post} />
              <h2 className="text-lg">{post.title}</h2>
              {post.excerpt && <p className="text-muted-foreground">{post.excerpt}</p>}
              <Byline post={post} />
            </Link>
          </li>
        ))}
      </ul>
    );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-6 md:py-10">
      <PageHeader title={t("blog.title")} description={t("blog.description")} />
      <div className="grid max-w-xs gap-2">
        <Label htmlFor="blog-pincode">{t("blog.filterLabel")}</Label>
        <Input
          id="blog-pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          aria-describedby="blog-pincode-hint"
        />
        <p id="blog-pincode-hint" className="text-sm text-muted-foreground">
          {t("blog.filterHint")}
        </p>
      </div>
      {body}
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

export default Blog;
