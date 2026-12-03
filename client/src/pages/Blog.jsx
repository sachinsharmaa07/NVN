import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { SearchXIcon } from "@/components/system/icons/SearchXIcon";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { BlogGrid, BlogGridSkeleton } from "@/components/blog/BlogCard";
import { AreaChips, TagChips } from "@/components/blog/BlogFilters";
import { BLOG_TAGS } from "@/components/blog/blogTags";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBlogList } from "@/hooks/useBlog";
import { useLookupPincode } from "@/hooks/useLookupPincode";
import { t } from "@/i18n/t";

const PIN_KEY = "nivaran-last-pincode";
const AREAS = ["all", "india", "state", "pincode"];
const lastPin = () => {
  try {
    return localStorage.getItem(PIN_KEY) ?? "";
  } catch {
    return "";
  }
};

/*
 * Public blog (M4-BLOG, M7-BLOG): area and topic chips, a lead card, then a card grid. The chips live in the
 * URL (?area=&tag=) so a filtered list can be shared; the pincode is the profile's, else the last one used.
 */
export function Blog() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [pin, setPin] = useState(() => user?.defaultPincode || lastPin());
  const lookup = useLookupPincode(pin);
  const place = lookup.data;
  const stateCode = place?.stateCode ?? null;
  const fromUrl = params.get("area");
  const wanted = AREAS.includes(fromUrl) ? fromUrl : pin ? "pincode" : "all";
  // A shared link can ask for "your state" or "your pincode" of a reader we can't place: show all then.
  const unplaced =
    (wanted === "pincode" && !pin) ||
    (wanted === "state" && (!pin || (!lookup.isPending && !stateCode)));
  const area = unplaced ? "all" : wanted;
  const tag = BLOG_TAGS.includes(params.get("tag")) ? params.get("tag") : "";
  // "Your state" waits for the pincode lookup; without its code the list would silently be "all".
  const query = useBlogList(
    { area, pin, state: stateCode, tag },
    { enabled: area !== "state" || Boolean(stateCode) },
  );
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];
  const set = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
        return next;
      },
      { replace: true },
    );
  const choosePin = (value) => {
    setPin(value);
    try {
      localStorage.setItem(PIN_KEY, value);
    } catch {
      // Private mode: the choice still holds for this visit.
    }
    set({ area: "pincode" });
  };

  const filtered = Boolean(tag) || area !== "all";
  let body;
  if (query.isPending) body = <BlogGridSkeleton />;
  else if (query.isError)
    body = (
      <ErrorState
        title={t("blog.error")}
        onRetry={() => query.refetch()}
        retrying={query.isRefetching}
      />
    );
  else if (posts.length === 0)
    body = filtered ? (
      <EmptyState
        icon={SearchXIcon}
        title={t("blog.emptyFilteredTitle")}
        hint={t("blog.emptyFilteredHint")}
      />
    ) : (
      <EmptyState icon={NewspaperIcon} title={t("blog.emptyTitle")} hint={t("blog.emptyHint")} />
    );
  else body = <BlogGrid posts={posts} label={t("blog.title")} />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6 md:py-10">
      <PageHeader title={t("blog.title")} description={t("blog.description")} />
      <div className="flex flex-col gap-4">
        <AreaChips
          key={pin}
          area={area}
          onArea={(value) => set({ area: value })}
          pin={pin}
          stateName={place?.state ?? null}
          onPin={choosePin}
        />
        <TagChips tag={tag} onTag={(value) => set({ tag: value })} />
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
