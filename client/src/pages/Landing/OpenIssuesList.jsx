import { CATEGORIES } from "@/components/report/categories";
import { ErrorState } from "@/components/system/ErrorState";
import { IconTile } from "@/components/system/IconTile";
import { SkeletonList } from "@/components/system/SkeletonList";
import { StatusBadge } from "@/components/system/StatusBadge";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) ?? CATEGORIES.at(-1);

/** One open issue as a card (spec §7.4); choosing it opens the track view and moves the map. */
function Row({ issue, pin, onSelect }) {
  const { Icon, label, tone } = categoryOf(issue.category);
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(issue.ticketId)}
        className={cn(
          "flex w-full items-start gap-3 rounded-card border bg-card p-4 text-left transition-shadow duration-fast",
          "hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
        )}
      >
        <IconTile icon={Icon} tone={tone} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="line-clamp-2 font-semibold">{issue.title}</span>
          <span className="text-sm text-muted-foreground">
            {[t(label), pin ? null : issue.pincode, formatDate(issue.createdAt)]
              .filter(Boolean)
              .join(", ")}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={issue.status} />
            {issue.supportCount > 0 && (
              <span className="text-xs font-semibold text-muted-foreground">
                {t("landing.open.reports", { count: issue.supportCount + 1 })}
              </span>
            )}
          </span>
        </span>
        {issue.photo && (
          <img
            src={issue.photo}
            alt=""
            loading="lazy"
            className="size-18 shrink-0 rounded-input bg-muted object-cover"
          />
        )}
      </button>
    </li>
  );
}

/** The list beside (desktop) or under (phones) the map: what is open where the map is looking. */
export function OpenIssuesList({ pin, query, issues, onSelect }) {
  let body;
  if (query.isPending) body = <SkeletonList count={3} itemClassName="h-24 rounded-card" />;
  else if (query.isError)
    body = (
      <ErrorState
        variant="inline"
        title={t("landing.open.error")}
        onRetry={() => query.refetch()}
        retrying={query.isRefetching}
      />
    );
  else if (issues.length === 0)
    body = (
      <p className="rounded-card bg-tile-green p-4 text-tile-green-foreground">
        {pin ? t("landing.open.empty", { pincode: pin }) : t("landing.open.emptyAll")}
      </p>
    );
  else
    body = (
      <ul className="flex flex-col gap-3">
        {issues.map((issue) => (
          <Row key={issue.ticketId} issue={issue} pin={pin} onSelect={onSelect} />
        ))}
      </ul>
    );
  return (
    <section aria-labelledby="open-issues-title" className="flex flex-col gap-3">
      <h2 id="open-issues-title" className="text-h3">
        {pin ? t("landing.open.title", { pincode: pin }) : t("landing.open.titleAll")}
      </h2>
      {body}
      {query.hasNextPage && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {t("landing.open.more")}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">{t("landing.open.privacy")}</p>
    </section>
  );
}
