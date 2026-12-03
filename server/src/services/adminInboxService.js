// "Needs you" and the city setup checklist on /admin (M7-INBOX). Each count uses the same filter as the
// page it links to, so the number is what the reader finds there.
import { CategoryMapping } from "../models/CategoryMapping.js";
import { Comment } from "../models/Comment.js";
import { Issue } from "../models/Issue.js";
import { Post } from "../models/Post.js";
import { SlaPolicy } from "../models/SlaPolicy.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { User } from "../models/User.js";
import { CATEGORIES } from "../utils/categories.js";
import { OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { can } from "../utils/permissions.js";
import { trusted } from "./adminUserSupport.js";
import { issueScope } from "./issueQueryService.js";

export const INVITE_SOON_MS = 3 * 24 * 3600_000;

/** [{ kind, count }] for what the actor can act on, in their own area; kinds with nothing are left out. */
export async function needsYou(actor, now) {
  const rows = [];
  const add = (kind, query) => rows.push(query.then((count) => ({ kind, count })));
  if (can(actor.role, "issue:assign")) {
    const open = {
      ...(await issueScope(actor, { triage: true })),
      status: trusted({ $in: OPEN_STATUSES }),
    };
    if (actor.role === "state_officer") {
      const escalated = { breachNotifiedStateOfficerAt: trusted({ $type: "date" }) };
      add("escalated", Issue.countDocuments({ ...open, ...escalated }));
    }
    add("triage", Issue.countDocuments({ ...open, queue: "triage" }));
    add("breached", Issue.countDocuments({ ...open, slaState: "breached" }));
  }
  const ownCity = actor.role === "super_admin" ? {} : { cityId: actor.cityId };
  if (can(actor.role, "post:moderate")) {
    add("flaggedPosts", Post.countDocuments({ ...ownCity, status: "hidden" }));
    add("flaggedComments", Comment.countDocuments({ ...ownCity, status: "hidden" }));
  }
  if (can(actor.role, "user:promote")) {
    const soon = trusted({ $gt: new Date(now), $lte: new Date(now + INVITE_SOON_MS) });
    add("invites", StaffInvite.countDocuments({ ...ownCity, status: "pending", expiresAt: soon }));
  }
  return (await Promise.all(rows)).filter((r) => r.count > 0);
}

/** What a city still has to set up. `departments`: the city's department rows. */
export async function citySetup(cityId, departments) {
  const routed = CATEGORIES.filter((c) => c !== "other"); // "other" always goes to triage
  const [mapped, headed, timed] = await Promise.all([
    CategoryMapping.countDocuments({
      cityId,
      pincode: null,
      queue: "department",
      category: trusted({ $in: routed }),
    }),
    User.distinct("departmentId", {
      departmentId: trusted({ $in: departments.map((d) => d._id) }),
      role: "dept_head",
      status: "active",
    }),
    SlaPolicy.distinct("category", { cityId: trusted({ $in: [cityId, null] }) }),
  ]);
  return [
    { key: "categories", done: mapped === routed.length },
    { key: "heads", done: departments.length > 0 && headed.length === departments.length },
    // City hours or the national defaults, which apply on their own.
    { key: "hours", done: timed.length === CATEGORIES.length },
  ];
}
