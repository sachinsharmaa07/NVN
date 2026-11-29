// GET /api/open-issues/:ticketId (M5-NAME, m5 step 13): what anyone sees after tapping a pin. Steps and dates
// only: never notes, staff ids or roles; the reporter's short name only when they opted in.
import { Department } from "../models/Department.js";
import { Issue } from "../models/Issue.js";
import { User } from "../models/User.js";
import { clock } from "../utils/clock.js";
import { OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { notFound, trusted } from "./adminUserSupport.js";
import { photoUrl, publicItem } from "./issueView.js";

const RECENT_MS = 30 * 24 * 3600_000; // a fixed issue stays visible for 30 days

/** "Asha Rao" -> "Asha R."; one word stays as it is; no name -> null ("a resident"). */
export function shortName(name) {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return null;
  return words.length === 1 ? words[0] : `${words[0]} ${words.at(-1)[0].toUpperCase()}.`;
}

export async function getPublicIssue(ticketId) {
  const since = new Date(clock.now().getTime() - RECENT_MS);
  const issue = await Issue.findOne({
    ticketId,
    publicHidden: trusted({ $ne: true }),
    $or: [
      { status: trusted({ $in: OPEN_STATUSES }) },
      { status: trusted({ $in: ["resolved", "closed"] }), resolvedAt: trusted({ $gte: since }) },
    ],
  }).lean();
  if (!issue) throw notFound();
  const [dept, reporter] = await Promise.all([
    issue.departmentId ? Department.findById(issue.departmentId, "name").lean() : null,
    issue.showReporterName ? User.findById(issue.reporterId, "name").lean() : null,
  ]);
  const after = issue.photosPublic && issue.afterPhotos?.length ? issue.afterPhotos[0] : null;
  return {
    ...publicItem(issue),
    department: dept?.name ?? null,
    reporterLabel: reporter ? shortName(reporter.name) : null,
    afterPhoto: after ? photoUrl(after.publicId) : null,
    timeline: (issue.statusHistory ?? []).map((h) => ({ status: h.status, at: h.at })),
  };
}
