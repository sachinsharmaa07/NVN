import { categoryOf } from "@/components/report/categories";
import { IconTile } from "@/components/system/IconTile";
import { SlaBadge } from "@/components/system/SlaBadge";
import { StatusBadge } from "@/components/system/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicIssue } from "@/hooks/usePublicIssues";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";

const FIXED = ["resolved", "closed"];

/** A fixed report's before and after photos side by side; only when both are public. */
function Pair({ issue }) {
  if (!issue.photo || !issue.afterPhoto) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {[
        [issue.photo, "blog.embed.before"],
        [issue.afterPhoto, "blog.embed.after"],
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
  );
}

/**
 * A live ticket card inside a post (M7-EMBED): what the public tracker shows (GET /api/open-issues/:ticketId),
 * so a post can't reveal more than the map does. A report that is no longer public says so instead.
 */
export function TicketEmbed({ ticketId }) {
  const query = usePublicIssue(ticketId);
  const frame = "flex flex-col gap-3 rounded-card border bg-card p-4";
  if (query.isPending)
    return (
      <div role="status" aria-busy="true" className={frame}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  if (query.isError)
    return (
      <p className="rounded-card border border-dashed p-4 text-sm text-muted-foreground">
        <span className="font-stamp text-foreground">{ticketId}</span>{" "}
        {t(query.error?.status === 404 ? "blog.embed.gone" : "blog.embed.error")}
      </p>
    );
  const issue = query.data;
  const { Icon, tone } = categoryOf(issue.category);
  const fixed = FIXED.includes(issue.status);
  const fixedAt = issue.timeline?.findLast((s) => s.status === "resolved")?.at;
  const when = fixed
    ? fixedAt && t("blog.embed.fixed", { date: formatDate(fixedAt) })
    : issue.expectedBy && t("blog.embed.expected", { date: formatDate(issue.expectedBy) });
  return (
    <section aria-label={t("blog.embed.label", { ticketId })} className={frame}>
      <div className="flex items-start gap-3">
        <IconTile icon={Icon} tone={tone} size="sm" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-stamp text-sm text-muted-foreground">{issue.ticketId}</span>
          <p className="font-semibold text-pretty">{issue.title}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={issue.status} />
        {!fixed && <SlaBadge state={issue.onHold ? "paused" : issue.slaState} />}
      </div>
      <p className="text-sm text-muted-foreground">
        {[issue.department, when].filter(Boolean).join(", ")}
      </p>
      {fixed && <Pair issue={issue} />}
    </section>
  );
}

export default TicketEmbed;
