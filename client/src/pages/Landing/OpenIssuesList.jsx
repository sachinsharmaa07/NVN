import { ChevronDownIcon } from "@/components/system/icons/ChevronDownIcon";
import { useEffect, useRef } from "react";
import { CATEGORIES } from "@/components/report/categories";
import { ErrorState } from "@/components/system/ErrorState";
import { IconTile } from "@/components/system/IconTile";
import { SkeletonList } from "@/components/system/SkeletonList";
import { SlaBadge } from "@/components/system/SlaBadge";
import { StatusBadge } from "@/components/system/StatusBadge";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) ?? CATEGORIES.at(-1);

/** One open issue: a row that expands in place (photo, due date). Selecting it also moves the map. */
function Row({ issue, open, onToggle, pin }) {
  const { Icon, label, tone } = categoryOf(issue.category);
  const ref = useRef(null);
  // Picked on the map: bring the row into view.
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  return (
    <li ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "flex w-full items-start gap-3 px-4 py-3 text-left outline-none transition-colors duration-fast",
          "hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          open && "bg-accent/50",
        )}
      >
        <IconTile icon={Icon} tone={tone} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-medium">{issue.title}</span>
          {!pin && (
            <span className="text-sm text-muted-foreground tabular-nums">{issue.pincode}</span>
          )}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {t(label)}
            <StatusBadge status={issue.status} />
          </span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={cn(
            "mt-2 size-4 shrink-0 text-muted-foreground transition-transform duration-fast",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-4 pb-4 pl-17 text-sm fade-in-fast">
          {issue.photo && (
            <img
              src={issue.photo}
              alt={t("landing.open.photoAlt")}
              loading="lazy"
              className="aspect-[4/3] w-full max-w-72 rounded-md bg-muted object-cover"
            />
          )}
          <p className="text-muted-foreground">
            {t("landing.open.reported", { date: formatDate(issue.createdAt) })}
            <br />
            {t("landing.open.expected", { date: formatDate(issue.expectedBy) })}
          </p>
          <SlaBadge state={issue.onHold ? "paused" : issue.slaState} className="self-start" />
        </div>
      )}
    </li>
  );
}

/** The left pane under the pincode once a served pincode is known. */
export function OpenIssuesList({ pin, query, selected, onSelect }) {
  const issues = query.data?.pages.flatMap((p) => p.items) ?? [];
  let body;
  if (query.isPending) body = <SkeletonList count={3} itemClassName="h-14 rounded-md" />;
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
      <p className="px-1 text-muted-foreground">
        {pin ? t("landing.open.empty", { pincode: pin }) : t("landing.open.emptyAll")}
      </p>
    );
  else
    body = (
      <ul className="grouped overflow-hidden">
        {issues.map((issue) => (
          <Row
            key={issue.ticketId}
            issue={issue}
            pin={pin}
            open={issue.ticketId === selected}
            onToggle={() => onSelect(issue.ticketId === selected ? null : issue.ticketId)}
          />
        ))}
      </ul>
    );
  return (
    <section aria-labelledby="open-issues-title" className="flex flex-col gap-3">
      <h2 id="open-issues-title" className="text-lg">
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
