import { ClockIcon } from "@/components/system/icons/ClockIcon";
import { PauseIcon } from "@/components/system/icons/PauseIcon";
import { SearchXIcon } from "@/components/system/icons/SearchXIcon";
import { lazy, Suspense } from "react";
import { Link, useParams } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { IssueSla } from "@/components/issues/IssueCard";
import { OPEN_STATUSES } from "@/components/issues/issueRules";
import { BeforeAfter } from "@/components/issues/BeforeAfter";
import { ResolveCard } from "@/components/issues/ResolvePrompt";
import { Tracker } from "@/components/issues/Tracker";
import { categoryOf } from "@/components/report/categories";
import { IconTile } from "@/components/system/IconTile";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { PageHeader } from "@/components/system/PageHeader";
import { StatusBadge } from "@/components/system/StatusBadge";
import { SlaCountdown } from "@/components/system/SlaCountdown";
import { StatusTimeline } from "@/components/system/StatusTimeline";
import { TicketId } from "@/components/system/TicketId";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useIssue } from "@/hooks/useIssues";
import { t } from "@/i18n/t";
import { formatDate, formatDateTime } from "@/lib/format";
import { roleName } from "@/lib/roles";

// Same centred max-w-6xl frame as every other page, so the title starts at the same x (review m12);
// the ticket itself stays a readable max-w-2xl column, aligned left.
const frame =
  "mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 *:max-w-2xl md:px-6 md:py-12 lg:px-8";

// Leaflet only loads when a ticket with a pin opens (spec §8.4); the box keeps its 200 px meanwhile.
const IssueMap = lazy(() => import("@/components/issues/IssueMap"));

// Oldest first; the last entry is where the ticket is now. Who did it is a role, never a person.
const stepsOf = (timeline) =>
  timeline.map((entry, index) => ({
    status: entry.status,
    at: entry.role
      ? t("issues.timeline.by", { date: formatDateTime(entry.at), who: roleName(entry.role) })
      : formatDateTime(entry.at),
    note: entry.note,
    state: index === timeline.length - 1 ? "current" : "done",
  }));

function NotFound() {
  return (
    <EmptyState
      icon={SearchXIcon}
      titleAs="h1"
      title={t("issues.detail.notFound")}
      hint={t("issues.detail.notFoundHint")}
      action={
        <Button asChild variant="secondary">
          <Link to="/issues">{t("issues.detail.notFoundAction")}</Link>
        </Button>
      }
    />
  );
}

/**
 * One ticket, one hierarchy (UI.md §7): the title is the only h1; the badges and category sit under it;
 * then the counterfoil strip with the ticket ID (named for the view transition from My issues and the
 * report receipt), "Is it fixed?" when it's the reporter's turn, the deadline, the history, the photos.
 */
function Ticket() {
  const { ticketId } = useParams();
  const query = useIssue(ticketId);

  if (query.isPending) return <TicketSkeleton />;
  if (query.isError) {
    if (query.error.status === 404 || query.error.status === 400) return <NotFound />;
    // The whole page failed: the page variant (announced), with Try again.
    return (
      <ErrorState
        titleAs="h1"
        title={t("issues.detail.error")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const issue = query.data;
  const open = OPEN_STATUSES.includes(issue.status);
  const category = categoryOf(issue.category);
  return (
    // fade-in: the ticket takes the skeleton's place in the same box.
    <div className="fade-in flex flex-col gap-6">
      <PageHeader
        backTo="/issues"
        backLabel={t("shell.issues.title")}
        title={issue.title}
        meta={
          <>
            <StatusBadge status={issue.status} />
            <IssueSla issue={issue} />
            <span>{t(category.label)}</span>
          </>
        }
      />

      {/* Header card (spec §9.5): the category tile, the stamped ID, where it went, and how far along it is. */}
      <div className="flex flex-col gap-5 panel p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={category.Icon} tone={category.tone} />
          <TicketId id={issue.ticketId} size="md" transitionName={`ticket-${issue.ticketId}`} />
        </div>
        <Tracker status={issue.status} />
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground">{t("report.done.department")}</dt>
            <dd>{issue.department?.name ?? t("report.done.triage")}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground">{t("issues.detail.reported")}</dt>
            <dd className="tabular-nums">{formatDate(issue.createdAt)}</dd>
          </div>
        </dl>
      </div>

      <ResolveCard issue={issue} />

      <section aria-labelledby="timeline-title" className="flex flex-col gap-4">
        <h2 id="timeline-title" className="font-display text-h3 font-semibold">
          {t("issues.detail.history")}
        </h2>
        {open && !issue.onHold && (
          <div className="flex flex-col gap-1">
            <SlaCountdown bar startAt={issue.createdAt} dueAt={issue.expectedBy} />
            <p className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
              <ClockIcon aria-hidden="true" className="size-4 shrink-0" />
              {t("issues.expectedBy", { date: formatDateTime(issue.expectedBy) })}
            </p>
          </div>
        )}
        {issue.onHold && (
          <p className="flex items-center gap-2 font-medium">
            <PauseIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            {issue.holdReason
              ? t("issues.detail.pausedFor", { reason: issue.holdReason })
              : t("issues.detail.paused")}
          </p>
        )}
        <StatusTimeline steps={stepsOf(issue.timeline ?? [])} />
      </section>

      <BeforeAfter before={issue.photos} after={issue.afterPhotos} open={open} />

      {issue.location && (
        <Suspense fallback={<div className="h-50 rounded-card bg-muted" />}>
          <IssueMap location={issue.location} category={issue.category} title={issue.title} />
        </Suspense>
      )}
    </div>
  );
}

// Shaped like the ticket: back link, title, meta, the dashed stub, then the history. After 200ms only.
function TicketSkeleton() {
  const show = useDelayedFlag(true);
  if (!show) return null;
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-44 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}

export function IssueDetail() {
  return (
    <RequireAuth>
      <div className={frame}>
        <Ticket />
      </div>
    </RequireAuth>
  );
}

export default IssueDetail;
