import { categoryLabel, nextStatuses, OPEN_STATUSES } from "@/components/issues/issueRules";
import { PhotoGrid } from "@/components/issues/PhotoGrid";
import { stepsOf } from "@/components/issues/timelineSteps";
import { StatusTimeline } from "@/components/system/StatusTimeline";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useCan } from "@/hooks/useCan";
import { useStaffSubmit } from "@/hooks/useStaffIssues";
import { t } from "@/i18n/t";
import { formatDateTime } from "@/lib/format";
import { canHoldIssues } from "@/lib/roles";

/** Details / Photos / History (spec §9.13), then the action area. `onPanel(name, status?)` opens a panel. */
export function DrawerSections({ issue, onPanel }) {
  const photos = issue.photos.length + issue.afterPhotos.length;
  return (
    <>
      <Tabs defaultValue="details" className="gap-4">
        <TabsList aria-label={t("staff.tab.label")}>
          <TabsTrigger value="details">{t("staff.tab.details")}</TabsTrigger>
          <TabsTrigger value="photos">
            {t("staff.tab.photos")}
            {photos > 0 && <span className="tabular-nums">{photos}</span>}
          </TabsTrigger>
          <TabsTrigger value="history">{t("staff.tab.history")}</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="flex flex-col gap-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t("staff.col.category")}</dt>
            <dd>{categoryLabel(issue.category)}</dd>
            <dt className="text-muted-foreground">{t("staff.col.due")}</dt>
            <dd className="tabular-nums">{formatDateTime(issue.expectedBy)}</dd>
            <dt className="text-muted-foreground">{t("staff.detail.pincode")}</dt>
            <dd className="tabular-nums">{issue.pincode}</dd>
            {issue.queue === "department" && (
              <>
                <dt className="text-muted-foreground">{t("staff.col.owner")}</dt>
                <dd>{issue.assignee?.name ?? t("staff.owner.none")}</dd>
              </>
            )}
            {issue.onHold && (
              <>
                <dt className="text-muted-foreground">{t("issues.detail.paused")}</dt>
                <dd>{issue.holdReason}</dd>
              </>
            )}
          </dl>
          {issue.description && (
            <p className="max-w-prose whitespace-pre-line">{issue.description}</p>
          )}
        </TabsContent>
        <TabsContent value="photos" className="flex flex-col gap-4">
          {photos === 0 && <p className="text-muted-foreground">{t("staff.tab.noPhotos")}</p>}
          <PhotoGrid
            photos={issue.photos}
            title={t("issues.photos.before")}
            label={t("issues.photos.before")}
          />
          <PhotoGrid
            photos={issue.afterPhotos}
            title={t("issues.photos.after")}
            label={t("issues.photos.after")}
          />
        </TabsContent>
        <TabsContent value="history">
          <StatusTimeline steps={stepsOf(issue.timeline ?? [])} />
        </TabsContent>
      </Tabs>
      <Actions issue={issue} onPanel={onPanel} />
    </>
  );
}

// The action area: the next step as the one primary button ("Start work"), the rest secondary.
function Actions({ issue, onPanel }) {
  const { user } = useAuth();
  const can = useCan();
  const resume = useStaffSubmit(issue, () => {});
  const take = useStaffSubmit(issue, () => {});
  // M7-STATE: the state desk writes only on open issues; the rest of its state it reads.
  if (user.role === "state_officer" && !OPEN_STATUSES.includes(issue.status)) return null;
  const isHead = canHoldIssues(user);
  const options = can("issue:update_status") ? nextStatuses(issue, user.role) : [];
  const next = options.find((s) => s !== "rejected");
  const canAssign = can("issue:assign") && issue.queue === "triage" && !issue.onHold;
  const canHold = isHead && !issue.onHold && OPEN_STATUSES.includes(issue.status);
  // M6-ASSIGNEE: department issues that aren't finished can have an owner.
  const ownable = issue.queue === "department" && !["closed", "rejected"].includes(issue.status);
  const canTake = ownable && user.role === "staff" && !issue.assignee;
  const canSetOwner = ownable && can("issue:assign");

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-wrap gap-3">
        {next && (
          <Button onClick={() => onPanel("status", next)}>
            {t(`staff.next.${next === "in_progress" ? "inProgress" : next}`)}
          </Button>
        )}
        {options.length > 1 && (
          <Button variant="secondary" onClick={() => onPanel("status")}>
            {t("staff.action.status")}
          </Button>
        )}
        {canAssign && (
          <Button variant={next ? "secondary" : "default"} onClick={() => onPanel("assign")}>
            {t("staff.action.assign")}
          </Button>
        )}
        {canTake && (
          <Button
            variant="secondary"
            loading={take.pending}
            disabled={take.pending}
            onClick={() => take.submit("assignee", { assigneeId: user.id }, t("staff.owner.taken"))}
          >
            {t("staff.owner.take")}
          </Button>
        )}
        {canSetOwner && (
          <Button variant="secondary" onClick={() => onPanel("owner")}>
            {t(issue.assignee ? "staff.owner.change" : "staff.owner.set")}
          </Button>
        )}
        {canHold && (
          <Button variant="secondary" onClick={() => onPanel("hold")}>
            {t("staff.action.hold")}
          </Button>
        )}
        {isHead && issue.onHold && (
          <Button
            variant="secondary"
            loading={resume.pending}
            disabled={resume.pending}
            onClick={() => resume.submit("resume", {}, t("staff.resume.done"))}
          >
            {t("staff.action.resume")}
          </Button>
        )}
        {can("issue:update_status") && (
          <Button variant="ghost" onClick={() => onPanel("visibility")}>
            {t(issue.publicHidden ? "staff.visibility.show" : "staff.visibility.hide")}
          </Button>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-sm text-destructive empty:hidden">
        {resume.error || take.error}
      </p>
    </div>
  );
}
