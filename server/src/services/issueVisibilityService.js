// M5-HIDE: take an issue off the public lists, or put it back. Anyone who can change its status in their scope.
import { forbidden } from "./adminUserSupport.js";
import { issueScope } from "./issueQueryService.js";
import { commit, invalid, load } from "./issueWorkflowService.js";
import { can } from "../utils/permissions.js";

/** POST /api/issues/:ticketId/visibility { publicHidden, reason?, version }. No notification: it's moderation. */
export async function setVisibility(actor, ticketId, { publicHidden, reason, version }, ctx = {}) {
  if (!can(actor.role, "issue:update_status")) throw forbidden();
  const issue = await load({ ticketId, ...(await issueScope(actor, { triage: true })) }, version);
  if (Boolean(issue.publicHidden) === publicHidden) {
    throw invalid(publicHidden ? "This issue is already hidden." : "This issue is already public.");
  }
  return commit(
    actor,
    issue,
    version,
    {
      set: { publicHidden },
      audit: {
        action: "issue.visibility",
        before: { publicHidden: Boolean(issue.publicHidden) },
        after: { publicHidden },
        reason: publicHidden ? reason : undefined,
      },
    },
    ctx,
  );
}
