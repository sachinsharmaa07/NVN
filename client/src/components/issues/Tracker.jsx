import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

// The five stops of the tracker (spec §9.5); reopened counts as working again.
const STOPS = ["submitted", "assigned", "in_progress", "resolved", "closed"];
const stageOf = (status) => (status === "reopened" ? 2 : Math.max(0, STOPS.indexOf(status)));

/** Order-tracking style progress (spec §9.5), on Home's track view and the ticket page. */
export function Tracker({ status }) {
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
