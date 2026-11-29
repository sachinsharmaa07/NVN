import { EmptyIssues } from "@/components/system/illustrations";
import { useState } from "react";
import { Link } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { IssueCard } from "@/components/issues/IssueCard";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { SkeletonList } from "@/components/system/SkeletonList";
import { Button } from "@/components/ui/button";
import { focusRing } from "@/components/nav/navStyles";
import { cn } from "@/lib/utils";
import { OPEN_STATUSES } from "@/components/issues/issueRules";
import { useMyIssues } from "@/hooks/useIssues";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";

// Open / Fixed / All (spec §9.4). shortcut: filters the pages already loaded, not the server; add a status
// query to GET /api/issues/mine if people with more than 20 reports miss older ones.
const FILTERS = {
  open: (i) => OPEN_STATUSES.includes(i.status),
  fixed: (i) => !OPEN_STATUSES.includes(i.status),
  all: () => true,
};

function MyIssues() {
  const [filter, setFilter] = useState("all");
  const query = useMyIssues();
  const [announcement, setAnnouncement] = useState("");
  const issues = query.data?.pages.flatMap((p) => p.items) ?? [];
  // The empty state's Report an issue: its own primary button, so the sidebar's Report turns outline (one primary per screen).
  useClaimPagePrimary(query.isSuccess && issues.length === 0);

  async function loadMore() {
    const result = await query.fetchNextPage();
    const after = result.data?.pages.flatMap((p) => p.items).length ?? issues.length;
    setAnnouncement(t("issues.mine.loaded", { count: after - issues.length }));
  }

  let body;
  if (query.isPending) {
    // Shaped like the cards that are coming: same grid, same height.
    body = (
      <SkeletonList
        count={4}
        itemClassName="h-32 rounded-card"
        className="grid gap-3 md:grid-cols-2"
      />
    );
  } else if (query.isError) {
    body = (
      <ErrorState
        variant="inline"
        title={t("issues.mine.error")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (issues.length === 0) {
    body = (
      <EmptyState
        illustration={<EmptyIssues />}
        title={t("shell.issues.emptyTitle")}
        hint={t("shell.issues.emptyHint")}
        action={
          <Button asChild>
            <Link to="/report">{t("shell.nav.reportLong")}</Link>
          </Button>
        }
      />
    );
  } else {
    const shown = issues.filter(FILTERS[filter]);
    body = (
      <div className="flex flex-col gap-4">
        {/* A filter, not tabs (nothing to control): toggle buttons in the segmented style. */}
        <div
          role="group"
          aria-label={t("issues.filter.label")}
          className="inline-flex w-fit gap-1 rounded-full bg-secondary p-1"
        >
          {Object.keys(FILTERS).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                "min-h-10 pointer-coarse:min-h-12 rounded-full px-4 font-semibold text-muted-foreground transition-colors duration-fast",
                "aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-lift",
                focusRing,
              )}
            >
              {t(`issues.filter.${key}`)}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="text-muted-foreground">{t("issues.filter.none")}</p>
        ) : (
          // fade-in: the cards take the skeleton's place in the same box, so nothing moves.
          <ul className="fade-in grid gap-3 md:grid-cols-2">
            {shown.map((issue) => (
              <li key={issue.ticketId}>
                <IssueCard issue={issue} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-6 md:py-12 lg:px-8">
      <PageHeader
        title={t("shell.issues.title")}
        description={t("shell.issues.description")}
        // "3 issues", or "20+ issues" while more pages are still on the server.
        meta={
          issues.length > 0 && (
            <span>
              {query.hasNextPage
                ? t("issues.mine.countMore", { count: issues.length })
                : plural(issues.length, "issues.mine.count")}
            </span>
          )
        }
      />
      {body}
      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={query.isFetchingNextPage}>
            {t("issues.mine.loadMore")}
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

export function Issues() {
  return (
    <RequireAuth>
      <MyIssues />
    </RequireAuth>
  );
}

export default Issues;
