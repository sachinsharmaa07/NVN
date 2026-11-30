// Issue lists: the reporter's own and the staff queue. Scope is in the query.
import { Issue } from "../models/Issue.js";
import { City } from "../models/City.js";
import { Pincode } from "../models/Pincode.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { decodeCursor, decodeQueueCursor, encodeQueueCursor, pageOf } from "../utils/cursor.js";
import { OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { forbidden, trusted } from "./adminUserSupport.js";
import { publicItem, staffItem, summary } from "./issueView.js";

// trusted() lets our own operators through the global sanitizeFilter (adminUserList does the same).
const olderThan = ({ createdAt, _id }) => ({
  $or: [{ createdAt: trusted({ $lt: createdAt }) }, { createdAt, _id: trusted({ $lt: _id }) }],
});

const MINE_STATES = { open: OPEN_STATUSES, fixed: ["resolved", "closed"] };

/**
 * GET /api/issues/mine: newest first, index { reporterId, createdAt } (all) or
 * { reporterId, status, createdAt, _id } (state=open|fixed).
 */
export async function listMine(actor, { cursor, limit, state }) {
  const filter = { reporterId: actor.id };
  if (state) filter.status = trusted({ $in: MINE_STATES[state] });
  if (cursor) Object.assign(filter, olderThan(decodeCursor(cursor)));
  const rows = await Issue.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const { items, nextCursor } = pageOf(rows, limit);
  return { items: items.map(summary), nextCursor };
}

/**
 * Open issues, newest first (M4-PUB). With a pincode: GET /api/pincodes/:pin/issues, index
 * { pincode, status, createdAt, _id }. Without: GET /api/open-issues, the whole country, index
 * { status, createdAt, _id }, so Home's map has pins before anyone types a pincode.
 */
export async function listOpenByPincode(pincode, { cursor, limit, category, bbox }) {
  if (pincode && !(await Pincode.exists({ pin: pincode }))) {
    throw new AppError("PINCODE_NOT_FOUND", 404, "We don't know this pincode.");
  }
  const filter = { status: trusted({ $in: OPEN_STATUSES }), publicHidden: trusted({ $ne: true }) };
  if (pincode) filter.pincode = pincode;
  if (category) filter.category = category;
  if (bbox) {
    const [w, s, e, n] = bbox;
    const ring = [
      [w, s],
      [e, s],
      [e, n],
      [w, n],
      [w, s],
    ];
    filter.location = trusted({
      $geoWithin: { $geometry: { type: "Polygon", coordinates: [ring] } },
    });
  }
  if (cursor) Object.assign(filter, olderThan(decodeCursor(cursor)));
  const rows = await Issue.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const { items, nextCursor } = pageOf(rows, limit);
  return { items: items.map(publicItem), nextCursor };
}

/**
 * The issues a staff-side actor may see or work on, as a Mongo filter (scope inside the query).
 * staff and dept_head: their department. city_admin: their city, triage included.
 * state_officer: their state's cities; for writes only the open ones (M7-STATE). super_admin: all.
 * `triage: true` (queue list and assign only, decision M2-10): a dept_head also gets their city's triage.
 * `read: true` for lists and lookups. Writes leave it off, so a new write is narrow by default: a state
 * desk's write on a resolved or closed issue finds nothing and is the same 404 as a missing one.
 */
export async function issueScope(actor, { triage = false, read = false } = {}) {
  if (["staff", "dept_head"].includes(actor.role) && actor.departmentId) {
    if (triage && actor.role === "dept_head" && actor.cityId) {
      return {
        $or: [{ departmentId: actor.departmentId }, { cityId: actor.cityId, queue: "triage" }],
      };
    }
    return { departmentId: actor.departmentId };
  }
  if (actor.role === "city_admin" && actor.cityId) return { cityId: actor.cityId };
  if (actor.role === "state_officer" && actor.stateCode) {
    const cityIds = await City.find({ stateCode: actor.stateCode }).distinct("_id");
    const inState = { cityId: trusted({ $in: cityIds }) };
    return read ? inState : { ...inState, status: trusted({ $in: OPEN_STATUSES }) };
  }
  if (actor.role === "super_admin") return {};
  throw forbidden();
}

const laterInQueue = ({ expectedBy, createdAt, _id }) => ({
  $or: [
    { expectedBy: trusted({ $gt: expectedBy }) },
    { expectedBy, createdAt: trusted({ $gt: createdAt }) },
    { expectedBy, createdAt, _id: trusted({ $gt: _id }) },
  ],
});

/** Owner names for a page of staff rows: one query, names only (M6-ASSIGNEE). */
async function ownerNames(rows) {
  const ids = [
    ...new Set(
      rows
        .map((r) => r.assigneeId)
        .filter(Boolean)
        .map(String),
    ),
  ];
  if (!ids.length) return new Map();
  const users = await User.find({ _id: trusted({ $in: ids }) }, "name email").lean();
  return new Map(users.map((u) => [String(u._id), u.name || u.email]));
}

/**
 * GET /api/staff/issues: soonest due first. Without `status`, only open issues. `escalated` (state_officer):
 * only issues the SLA job escalated to the state. `assignee`: "me" uses the
 * { assigneeId, expectedBy, createdAt, _id } index; "none" narrows the scope's own index.
 */
export async function listStaffQueue(
  actor,
  { cursor, limit, status, sla, category, queue, assignee, escalated },
) {
  // M7-STATE: "Escalated to you" is the state desk's view; for anyone else it would always be empty.
  if (escalated && actor.role !== "state_officer") {
    throw new AppError("VALIDATION_ERROR", 400, "Only a state desk can list escalated issues.");
  }
  const filter = { ...(await issueScope(actor, { triage: true, read: true })) };
  if (assignee) filter.assigneeId = assignee === "me" ? actor.id : null;
  filter.status = status ?? trusted({ $in: OPEN_STATUSES });
  if (sla) filter.slaState = sla;
  if (category) filter.category = category;
  if (queue) filter.queue = queue;
  // $type, not $ne null: it matches the partial index { cityId, breachNotifiedStateOfficerAt }.
  if (escalated) filter.breachNotifiedStateOfficerAt = trusted({ $type: "date" });
  // $and: the scope may hold its own $or, which the cursor's $or must not overwrite.
  if (cursor) filter.$and = [laterInQueue(decodeQueueCursor(cursor))];
  const rows = await Issue.find(filter)
    .sort({ expectedBy: 1, createdAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();
  const items = rows.slice(0, limit);
  const nextCursor = rows.length > limit ? encodeQueueCursor(items[items.length - 1]) : null;
  const names = await ownerNames(items);
  return { items: items.map((i) => staffItem(i, names)), nextCursor };
}
