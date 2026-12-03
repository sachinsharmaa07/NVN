// seed:demo issues (M6-SEED): five per place, together covering every status and SLA state. Each one is
// built as the real flow would have left it: routed like issueService.route, timed from the category's
// SLA hours, with a history the state machine accepts (checked here, so a bad scenario fails loudly).
import { CategoryMapping } from "../models/CategoryMapping.js";
import { CATEGORIES } from "../utils/categories.js";
import { atRiskAt, expectedBy } from "../utils/expectedBy.js";
import { checkTransition, OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { trusted } from "./adminUserSupport.js";
import { SCENARIOS, TRIAGE_OK } from "./demoSeedScenarios.js";
import { slaHours } from "./issueService.js";
import { locatePoint } from "./pincodeService.js";
import { ESCALATE_AFTER_MS, STATE_ESCALATE_AFTER_MS } from "./slaJobService.js";

const HOUR = 3600_000;
// A demo ticket must never alert a real officer, nor look escalated to a state desk (M7-STATE). Its
// city-admin step is dated far ahead, so the SLA job treats it as done and never reaches the state step.
const NEVER = new Date("9999-01-01T00:00:00Z");
// How long past its deadline the one escalated demo ticket is: enough for all three steps to have happened.
const ESCALATED_OVERDUE_HOURS = 96;

/** The "who has been told" timestamps of one demo ticket. */
function toldFields(escalated, due, now) {
  if (!escalated) {
    return {
      respondNotifiedAt: now,
      breachNotifiedDeptHeadAt: now,
      breachNotifiedCityAdminAt: NEVER,
      breachNotifiedStateOfficerAt: null,
    };
  }
  const cityAdminAt = new Date(due.getTime() + ESCALATE_AFTER_MS);
  return {
    respondNotifiedAt: now,
    breachNotifiedDeptHeadAt: due,
    breachNotifiedCityAdminAt: cityAdminAt,
    breachNotifiedStateOfficerAt: new Date(cityAdminAt.getTime() + STATE_ESCALATE_AFTER_MS),
  };
}

const at = (v, R) => (typeof v === "function" ? v(R) : v);

/** issueService.route for a seeded issue: the pincode's area row, else the city default, else triage. */
async function routeFor(cityId, category, pin, session) {
  if (category === "other") return { departmentId: null, queue: "triage" };
  const rows = await CategoryMapping.find({
    cityId,
    category,
    pincode: trusted({ $in: [pin, null] }),
  })
    .session(session)
    .lean();
  const m = rows.find((r) => r.pincode === pin) ?? rows.find((r) => r.pincode == null);
  return m?.departmentId
    ? { departmentId: m.departmentId, queue: "department" }
    : { departmentId: null, queue: "triage" };
}

/** A spot near the centre, inside the pincode's own check (falls back to the centre). Deterministic. */
async function spotIn(pincode, seed) {
  const [lng, lat] = pincode.centroid.coordinates;
  const r = (pincode.radiusM ?? 3000) * (0.15 + ((seed * 37) % 40) / 100);
  const angle = (seed * 2.39996) % (2 * Math.PI); // golden angle: neighbours don't stack
  const point = {
    lat: lat + (r * Math.cos(angle)) / 111_320,
    lng: lng + (r * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180)),
  };
  return (await locatePoint(pincode, point)).inside ? point : { lat, lng };
}

/** The SLA state a clock would show at `when` (open issues), or when it stopped (finished ones). */
const slaAt = (due, risk, when) =>
  when >= due ? "breached" : when >= risk ? "at_risk" : "on_track";

/**
 * The issue documents for one place (no ticket ids yet). `ctx`: { index, city, pincode, people, citizens,
 * photos (category -> [photo]), notes, reports, escalate (this place's overdue ticket went to the state),
 * now, session }.
 */
export async function buildIssues(ctx) {
  const { index: i, city, pincode, people, citizens, now, session } = ctx;
  const docs = [];
  for (let k = 0; k < 5; k += 1) {
    // +1: each place skips category i % 6, so Mumbai (index 1) still gets a pothole in its area (M6-AREA).
    let category = CATEGORIES[(i + k + 1) % CATEGORIES.length];
    const sc = SCENARIOS[(i * 5 + k) % SCENARIOS.length];
    // "other" stays in triage, so a scenario that needs a department takes the category this place skips.
    if (category === "other" && !TRIAGE_OK.has(sc.name)) {
      category =
        CATEGORIES[i % CATEGORIES.length] === "other"
          ? "pothole"
          : CATEGORIES[i % CATEGORIES.length];
    }
    const hours = await slaHours(city._id, category, session);
    const R = hours.resolveHours;
    const escalated = Boolean(ctx.escalate) && sc.name === "breached";
    const ageHours = escalated ? R + ESCALATED_OVERDUE_HOURS : at(sc.age, R);
    const createdAt = new Date(now.getTime() - ageHours * HOUR);
    const reporter = citizens[(i * 5 + k) % citizens.length];
    const route = await routeFor(city._id, category, pincode.pin, session);
    const crew = route.departmentId ? people.crew.get(String(route.departmentId)) : null;

    // History, checked edge by edge against the state machine.
    const history = [{ status: "submitted", at: createdAt, by: reporter._id, role: "citizen" }];
    let status = "submitted";
    for (const [to, offset, kind] of sc.steps) {
      const actor = kind === "lead" ? (crew ? "dept_head" : "city_admin") : kind;
      if (checkTransition(status, to, actor) !== "ok") {
        throw new Error(`demo scenario ${sc.name}: ${status} -> ${to} by ${actor} is not allowed`);
      }
      const by = {
        reporter: reporter,
        system: null,
        staff: crew?.staff,
        dept_head: crew?.head,
        city_admin: people.admin,
      }[actor];
      const note =
        { reopened: ctx.notes.reopened, rejected: ctx.notes.rejected }[to] ??
        (to === "assigned" ? ctx.notes.assigned : undefined);
      history.push({
        status: to,
        at: new Date(createdAt.getTime() + at(offset, R) * HOUR),
        by: by?._id ?? null,
        role: actor === "reporter" ? reporter.role : actor,
        ...(note && { note }),
      });
      status = to;
    }

    const last = history.at(-1).at;
    const resolvedStep = history.findLast((h) => h.status === "resolved");
    const reopened = status === "reopened" ? last : null;
    const clockStart = reopened ?? createdAt;
    const due = expectedBy(clockStart, R);
    const risk = atRiskAt(clockStart, due);
    const pausedAt = sc.hold ? new Date(createdAt.getTime() + sc.hold(R) * HOUR) : null;
    const stoppedAt = OPEN_STATUSES.includes(status)
      ? (pausedAt ?? now)
      : (resolvedStep?.at ?? last);
    const [title, description] = ctx.reports[category][(i + k) % ctx.reports[category].length];
    const photo = ctx.photos.get(category)?.[(i + k) % (ctx.photos.get(category)?.length || 1)];
    const point = await spotIn(pincode, i * 5 + k + 1);

    docs.push({
      reporterId: reporter._id,
      cityId: city._id,
      pincode: pincode.pin,
      location: { type: "Point", coordinates: [point.lng, point.lat] },
      precision: pincode.boundary ? "exact" : "approx",
      category,
      ...route,
      assigneeId: sc.owner && crew ? crew.staff._id : null,
      title,
      description,
      photos: photo ? [photo] : [],
      photosPublic: k % 4 !== 3, // most residents share their photo; some don't
      showReporterName: k % 3 === 0,
      status,
      statusHistory: history,
      slaPausedAt: pausedAt,
      holdReason: pausedAt ? ctx.notes.hold : null,
      expectedBy: due,
      respondBy: expectedBy(clockStart, hours.respondHours),
      atRiskAt: risk,
      slaState: slaAt(due, risk, stoppedAt),
      resolvedAt: ["resolved", "closed"].includes(status) ? (resolvedStep?.at ?? null) : null,
      closureType:
        status === "closed"
          ? sc.name === "auto_closed"
            ? "auto_closed"
            : "citizen_confirmed"
          : null,
      reopenCount: reopened ? 1 : 0,
      ...toldFields(escalated, due, now),
      idempotencyKey: `demo-${pincode.pin}-${k}`,
      createdAt,
      scenario: sc.name, // dropped before insert; tests and the summary read it
    });
  }
  return docs;
}
