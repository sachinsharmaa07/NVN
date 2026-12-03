// GET /api/admin/overview (M6-HOME): open, at-risk, breached and on-hold work, fixes in 30 days and the
// median hours to fix, for the caller's area. city_admin: own city by department; dept_head: own
// department; state_officer: own state by city (or one of its cities); super_admin: national by city
// (top 20) or one city. staff work from the queue, so they get 403.
import mongoose from "mongoose";
import { City } from "../models/City.js";
import { Department } from "../models/Department.js";
import { Issue } from "../models/Issue.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { User } from "../models/User.js";
import { clock } from "../utils/clock.js";
import { stateNameFor } from "../utils/india.js";
import { OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { can } from "../utils/permissions.js";
import { citySetup, needsYou } from "./adminInboxService.js";
import { forbidden, notFound, sameId, trusted } from "./adminUserSupport.js";

const oid = (id) => new mongoose.Types.ObjectId(String(id));
const DAY = 24 * 3600_000;
const zero = () => ({ open: 0, atRisk: 0, breached: 0, onHold: 0, fixed30d: 0, medianHours: null });
const TOP_CITIES = 20;
const count = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });

/** Which area the caller sees: { kind, match, cityId?, departmentId?, stateCode? }. Aggregate gets ObjectIds. */
async function scopeOf(actor, cityId) {
  switch (actor.role) {
    case "dept_head":
      if (cityId && !sameId(cityId, actor.cityId)) throw notFound();
      return {
        kind: "department",
        cityId: actor.cityId,
        departmentId: actor.departmentId,
        match: { departmentId: oid(actor.departmentId) },
      };
    case "city_admin":
      if (cityId && !sameId(cityId, actor.cityId)) throw notFound();
      return { kind: "city", cityId: actor.cityId, match: { cityId: oid(actor.cityId) } };
    case "state_officer":
    case "super_admin": {
      const inState = actor.role === "state_officer" ? { stateCode: actor.stateCode } : {};
      if (cityId) {
        if (!(await City.exists({ _id: cityId, ...inState }))) throw notFound();
        return { kind: "city", cityId, match: { cityId: oid(cityId) } };
      }
      if (actor.role === "super_admin") return { kind: "national", match: {} };
      const ids = await City.find(inState).distinct("_id");
      return { kind: "state", stateCode: actor.stateCode, match: { cityId: { $in: ids } } };
    }
    default:
      throw forbidden(); // staff, moderator, citizen
  }
}

/** Two passes: open work by group (SLA state, hold), then fixes in the last 30 days with the median hours. */
async function tally(match, groupBy, now) {
  const [open, fixed] = await Promise.all([
    Issue.aggregate([
      { $match: { ...match, status: { $in: OPEN_STATUSES } } },
      {
        $group: {
          _id: groupBy,
          open: { $sum: 1 },
          atRisk: count({ $eq: ["$slaState", "at_risk"] }),
          breached: count({ $eq: ["$slaState", "breached"] }),
          // $gt null: a missing or null slaPausedAt sorts below every date (statsService does the same).
          onHold: count({ $gt: ["$slaPausedAt", null] }),
        },
      },
    ]),
    // Index { status, resolvedAt } (M2-7); the area filter narrows what it finds.
    Issue.aggregate([
      {
        $match: {
          ...match,
          status: { $in: ["resolved", "closed"] },
          resolvedAt: { $gte: new Date(now - 30 * DAY) },
        },
      },
      {
        $group: {
          _id: groupBy,
          fixed30d: { $sum: 1 },
          medianHours: {
            $median: {
              input: { $divide: [{ $subtract: ["$resolvedAt", "$createdAt"] }, 3_600_000] },
              method: "approximate",
            },
          },
        },
      },
    ]),
  ]);
  const rows = new Map();
  const row = (id) => {
    const key = id == null ? "null" : String(id);
    if (!rows.has(key)) {
      rows.set(key, { id, ...zero() });
    }
    return rows.get(key);
  };
  for (const { _id, ...n } of open) Object.assign(row(_id), n);
  for (const { _id, fixed30d, medianHours } of fixed) {
    Object.assign(row(_id), { fixed30d, medianHours: roundHours(medianHours) });
  }
  return rows;
}

const roundHours = (h) => (h == null ? null : Math.round(h * 10) / 10);
const sum = (rows, key) => [...rows].reduce((n, r) => n + r[key], 0);

function totalsOf(rows, triage) {
  const all = [...rows.values()];
  return {
    open: sum(all, "open"),
    atRisk: sum(all, "atRisk"),
    breached: sum(all, "breached"),
    onHold: sum(all, "onHold"),
    triage,
    fixed30d: sum(all, "fixed30d"),
  };
}

/** Active staff and dept heads per department (index { departmentId, createdAt, _id }). */
async function staffCounts(departmentIds) {
  const rows = await User.aggregate([
    {
      $match: {
        departmentId: { $in: departmentIds },
        status: "active",
        role: { $in: ["staff", "dept_head"] },
      },
    },
    { $group: { _id: "$departmentId", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

export async function getOverview(actor, { cityId } = {}) {
  const now = clock.now().getTime();
  const scope = await scopeOf(actor, cityId);
  const byCity = scope.kind === "state" || scope.kind === "national";
  const rows = await tally(scope.match, byCity ? "$cityId" : "$departmentId", now);
  // Triage belongs to the city: shown for a city, not for one department or a list of cities.
  const triage = scope.kind === "city" ? (rows.get("null")?.open ?? 0) : null;
  const base = {
    scope: { kind: scope.kind },
    totals: totalsOf(rows, triage),
    needsYou: await needsYou(actor, now), // M7-INBOX: the viewer's own area, whichever city is open
  };

  if (byCity) {
    const top = [...rows.values()].sort((a, b) => b.open - a.open).slice(0, TOP_CITIES);
    const names = new Map(
      (await City.find({ _id: trusted({ $in: top.map((r) => r.id) }) }, "name").lean()).map((c) => [
        String(c._id),
        c.name,
      ]),
    );
    if (scope.stateCode) {
      Object.assign(base.scope, {
        stateCode: scope.stateCode,
        stateName: stateNameFor(scope.stateCode),
      });
    }
    return {
      ...base,
      cities: top.map((r) => ({ ...r, id: String(r.id), name: names.get(String(r.id)) ?? "" })),
    };
  }

  const deptFilter =
    scope.kind === "department" ? { _id: scope.departmentId } : { cityId: scope.cityId };
  const [city, departments] = await Promise.all([
    City.findById(scope.cityId, "name").lean(),
    Department.find(deptFilter, "name").sort({ name: 1 }).lean(),
  ]);
  const staff = await staffCounts(departments.map((d) => d._id));
  const pendingInvites =
    scope.kind === "city"
      ? await StaffInvite.countDocuments({
          cityId: scope.cityId,
          status: "pending",
          expiresAt: trusted({ $gt: new Date(now) }),
        })
      : null;
  base.scope = {
    ...base.scope,
    cityId: String(scope.cityId),
    cityName: city?.name ?? "",
    ...(scope.departmentId && { departmentId: String(scope.departmentId) }),
  };
  // M7-INBOX: the checklist is for people who can finish it.
  const setup =
    scope.kind === "city" && can(actor.role, "user:promote")
      ? await citySetup(oid(scope.cityId), departments)
      : null;
  return {
    ...base,
    setup,
    pendingInvites,
    // Every department, also the quiet ones: an empty row is information too.
    departments: departments.map((d) => {
      const r = rows.get(String(d._id)) ?? zero();
      return { ...r, id: String(d._id), name: d.name, staff: staff.get(String(d._id)) ?? 0 };
    }),
  };
}
