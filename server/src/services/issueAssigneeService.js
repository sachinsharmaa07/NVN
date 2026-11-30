// M6-ASSIGNEE: who owns a department issue. dept_head and city_admin set or clear the owner; staff may
// only take an unowned issue themselves. Any staff of the department may still change its status (a
// pool with an owner, not a lock). Same path as every issue write: scope 404, version 409, one commit.
import { City } from "../models/City.js";
import { Department } from "../models/Department.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { can } from "../utils/permissions.js";
import { forbidden, notFound, sameId, trusted } from "./adminUserSupport.js";
import { issueScope } from "./issueQueryService.js";
import { commit, load } from "./issueWorkflowService.js";

const OWNER_ROLES = ["staff", "dept_head"];
const CLOSED = ["closed", "rejected"];
const badOwner = (message) => new AppError("INVALID_ASSIGNEE", 400, message);

/** PATCH /api/issues/:ticketId/assignee { assigneeId: id | null, version }. */
export async function setAssignee(actor, ticketId, { assigneeId, version }, ctx = {}) {
  if (!can(actor.role, "issue:update_status")) throw forbidden();
  const issue = await load({ ticketId, ...(await issueScope(actor)) }, version);
  if (issue.queue === "triage") {
    throw badOwner("A triage issue has no owner. Send it to a department first.");
  }
  if (CLOSED.includes(issue.status)) throw badOwner("A closed issue keeps no owner.");
  const current = issue.assigneeId ?? null;
  if (sameId(current, assigneeId) || (current == null && assigneeId == null)) {
    throw badOwner("Nothing changed.");
  }
  if (actor.role === "staff") {
    // Staff take an unowned issue for themselves; reassigning is for the dept head or city admin.
    if (!sameId(assigneeId, actor.id)) throw forbidden("You can only take an issue yourself.");
    if (current) throw new AppError("ALREADY_ASSIGNED", 409, "Someone already owns this issue.");
  }
  if (assigneeId) {
    const ok = await User.exists({
      _id: assigneeId,
      status: "active",
      role: trusted({ $in: OWNER_ROLES }),
      departmentId: issue.departmentId,
    });
    if (!ok) throw badOwner("Choose someone who works in this issue's department.");
  }
  const notifyOwner = assigneeId && !sameId(assigneeId, actor.id);
  return commit(
    actor,
    issue,
    version,
    {
      set: { assigneeId: assigneeId ?? null },
      audit: {
        action: "issue.assignee",
        before: { assigneeId: current },
        after: { assigneeId: assigneeId ?? null },
      },
      ...(notifyOwner && {
        notifyInApp: { userIds: [assigneeId], type: "issue_assigned_to_you" },
      }),
    },
    ctx,
  );
}

/**
 * GET /api/staff/members?departmentId=: who can own a department's issues (active staff and dept_head),
 * for the owner picker. dept_head: their own department (another is 404); city_admin: a department of
 * their city. At most 50, by name: a team, not a directory.
 */
export async function listMembers(actor, { departmentId }) {
  if (!can(actor.role, "issue:assign")) throw forbidden();
  let dept = departmentId;
  if (actor.role === "dept_head") {
    if (dept && !sameId(dept, actor.departmentId)) throw notFound();
    dept = actor.departmentId;
  } else {
    if (!dept) throw new AppError("VALIDATION_ERROR", 400, "Choose a department.");
    // city_admin: their city. state_officer (M7-STATE): any city of their state.
    const cityId =
      actor.role === "state_officer"
        ? trusted({ $in: await City.find({ stateCode: actor.stateCode }).distinct("_id") })
        : actor.cityId;
    if (!(await Department.exists({ _id: dept, cityId }))) throw notFound();
  }
  const rows = await User.find(
    { departmentId: dept, status: "active", role: trusted({ $in: OWNER_ROLES }) },
    "name email role",
  )
    .sort({ name: 1 })
    .limit(50)
    .lean();
  return { items: rows.map((u) => ({ id: String(u._id), name: u.name || u.email, role: u.role })) };
}
