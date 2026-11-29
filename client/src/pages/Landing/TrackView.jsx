import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon } from "@/components/system/icons/ArrowLeftIcon";
import { CheckIcon } from "@/components/system/icons/CheckIcon";
import { HeartIcon } from "@/components/system/icons/HeartIcon";
import { UserRoundIcon } from "@/components/system/icons/UserRoundIcon";
import { CATEGORIES } from "@/components/report/categories";
import { ErrorState } from "@/components/system/ErrorState";
import { IconTile } from "@/components/system/IconTile";
import { SlaBadge } from "@/components/system/SlaBadge";
import { StatusBadge } from "@/components/system/StatusBadge";
import { STATUS_META } from "@/components/system/statusMeta";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { usePublicIssue } from "@/hooks/usePublicIssues";
import { useSignInPrompt } from "@/hooks/useSignInPrompt";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) ?? CATEGORIES.at(-1);
// The five stops of the tracker (spec §9.5); reopened counts as working again.
const STOPS = ["submitted", "assigned", "in_progress", "resolved", "closed"];
const stageOf = (status) => (status === "reopened" ? 2 : Math.max(0, STOPS.indexOf(status)));

function Tracker({ status }) {
  const stage = stageOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label={t("landing.track.progress")}>
      {STOPS.map((s, i) => (
        <li
          key={s}
          aria-current={i === stage ? "step" : undefined}
          className={cn(
            "flex flex-col items-center gap-1 text-center text-xs font-semibold",
            i <= stage ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "h-1.5 w-full rounded-full",
              i < stage || (i === stage && status !== "in_progress" && i > 0)
                ? "bg-cat-garbage"
                : i === stage
                  ? "bg-cat-water"
                  : "bg-secondary",
            )}
          />
          {t(`landing.track.stop.${s === "in_progress" ? "inProgress" : s}`)}
        </li>
      ))}
    </ol>
  );
}

function SupportButton({ issue }) {
  const api = useApi();
  const { status } = useAuth();
  const { openSignIn } = useSignInPrompt();
  const queryClient = useQueryClient();
  const support = useMutation({
    mutationFn: () => api(`/api/issues/${issue.ticketId}/support`, { method: "POST", body: {} }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["open-issue", issue.ticketId] }),
  });
  if (support.isSuccess) {
    return (
      <p role="status" className="flex items-center gap-2 font-semibold text-celebrate">
        <CheckIcon aria-hidden="true" className="size-5" />
        {t("landing.track.supported")}
      </p>
    );
  }
  return (
    <Button
      variant="celebrate"
      loading={support.isPending}
      onClick={() => (status === "signedIn" ? support.mutate() : openSignIn({ returnTo: "/" }))}
    >
      <HeartIcon aria-hidden="true" weight="duotone" />
      {t("landing.track.support", { count: issue.supportCount ?? 0 })}
    </Button>
  );
}

/** What anyone sees after tapping a pin (spec §9.2): photo, who reported it, progress and steps. */
export function TrackView({ ticketId, onBack }) {
  const query = usePublicIssue(ticketId);
  const back = (
    <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
      <ArrowLeftIcon aria-hidden="true" />
      {t("landing.track.back")}
    </Button>
  );
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy="true">
        {back}
        <Skeleton className="aspect-video w-full rounded-card" />
        <Skeleton className="h-24 w-full rounded-card" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col gap-3">
        {back}
        <ErrorState
          variant="inline"
          title={t("landing.track.error")}
          onRetry={() => query.refetch()}
        />
      </div>
    );
  }
  const issue = query.data;
  const { Icon, label, tone } = categoryOf(issue.category);
  return (
    <article aria-labelledby="track-title" className="flex flex-col gap-4 fade-in-fast">
      <div className="flex items-center justify-between gap-2">
        {back}
        <span className="font-stamp text-sm tracking-wide text-muted-foreground">
          {issue.ticketId}
        </span>
      </div>
      {issue.afterPhoto && issue.photo ? (
        <div className="grid grid-cols-2 gap-2">
          {[
            [issue.photo, "landing.track.before"],
            [issue.afterPhoto, "landing.track.after"],
          ].map(([src, key]) => (
            <figure key={key} className="flex flex-col gap-1">
              <img
                src={src}
                alt={t(key)}
                loading="lazy"
                className="aspect-4/3 w-full rounded-input bg-muted object-cover"
              />
              <figcaption className="text-xs text-muted-foreground">{t(key)}</figcaption>
            </figure>
          ))}
        </div>
      ) : issue.photo ? (
        <img
          src={issue.photo}
          alt={t("landing.open.photoAlt")}
          loading="lazy"
          className="aspect-video w-full rounded-card bg-muted object-cover"
        />
      ) : null}
      <div className="flex items-start gap-3">
        <IconTile icon={Icon} tone={tone} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="track-title" className="text-h3">
            {issue.title}
          </h2>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <UserRoundIcon aria-hidden="true" className="size-4" />
            {issue.reporterLabel
              ? t("landing.track.reportedBy", { name: issue.reporterLabel })
              : t("landing.track.resident")}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="sr-only">{t(label)}</span>
        <StatusBadge status={issue.status} />
        <SlaBadge state={issue.onHold ? "paused" : issue.slaState} />
      </div>
      <Tracker status={issue.status} />
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">{t("landing.track.timeline")}</h3>
        <ol className="flex flex-col gap-3 border-l-2 pl-4">
          {issue.timeline.map((step, i) => (
            <li key={`${step.status}-${i}`} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-5.75 size-3 rounded-full border-3 border-primary bg-card"
              />
              <p className="font-semibold">
                {t(STATUS_META[step.status]?.labelKey ?? "system.status.submitted")}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatDate(step.at)}
                {issue.department && step.status === "assigned"
                  ? `, ${t("landing.track.department", { name: issue.department })}`
                  : ""}
              </p>
            </li>
          ))}
        </ol>
      </div>
      {!["resolved", "closed"].includes(issue.status) && <SupportButton issue={issue} />}
    </article>
  );
}
