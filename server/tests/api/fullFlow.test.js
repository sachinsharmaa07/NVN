// M6 step 10: whole journeys through the real routes, one role after another. Each step checks only what
// that step should change; the per-route tests cover the edge cases.
import { randomUUID } from "node:crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { signToken } from "../helpers/fakeAuth0.js";
import { useTestDb } from "../helpers/testDb.js";
import { HOUR, PHOTO, as, seedIssueWorld } from "../helpers/issueWorld.js";
import { resetMgmt } from "../helpers/mgmtMock.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);
vi.mock("../../src/services/auth0ManagementClient.js", async (orig) =>
  (await import("../helpers/mgmtMock.js")).clientModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
const { Pincode } = await import("../../src/models/Pincode.js");
const { CategoryMapping } = await import("../../src/models/CategoryMapping.js");
const { User } = await import("../../src/models/User.js");
const { Issue } = await import("../../src/models/Issue.js");
const { AuditLog } = await import("../../src/models/AuditLog.js");
const { Notification } = await import("../../src/models/Notification.js");
const { clearStatsCache } = await import("../../src/services/statsService.js");
const { runSlaTick } = await import("../../src/jobs/slaJob.js");

useTestDb();
useFakeAuth0();

const T0 = new Date("2026-11-20T04:30:00Z"); // 10:00 IST
const DAY = 24 * HOUR;
const at = (ms) => vi.setSystemTime(new Date(T0.getTime() + ms));
const SPOT = { lat: 31.38, lng: 75.39 }; // inside both test pincodes' 4 km circles

let app;
let w;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  app = createApp();
  resetMgmt();
  clearStatsCache();
  w = await seedIssueWorld(); // Kapurthala (PB): Roads (staff, head), Water; Pune; a PB state officer
  const served = {
    district: "Kapurthala",
    state: "Punjab",
    cityId: w.city._id,
    isServed: true,
    centroid: { type: "Point", coordinates: [75.38, 31.38] },
    radiusM: 4000,
  };
  await Pincode.create([
    { ...served, pin: "144601" },
    { ...served, pin: "144602" },
  ]);
  await CategoryMapping.create([
    { cityId: w.city._id, category: "pothole", departmentId: w.roads._id, queue: "department" },
    { cityId: w.city._id, category: "other", queue: "triage" },
  ]);
  // The admin API's after-photo check asks Cloudinary; only our test photo exists.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      String(url).endsWith(PHOTO)
        ? new Response(JSON.stringify({ bytes: 1000, format: "jpg", width: 800, height: 600 }))
        : new Response("{}", { status: 404 }),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** One call that must succeed; returns the body. */
async function ok(res, status = 200) {
  const r = await res;
  expect(r.status, JSON.stringify(r.body)).toBe(status);
  return r.body;
}
const report = (user, body) =>
  ok(
    as(app, user)
      .post("/api/issues")
      .set("Idempotency-Key", randomUUID())
      .send({
        pincode: "144601",
        ...SPOT,
        category: "pothole",
        title: "Deep pothole",
        description: "A deep pothole outside the bus stand, two feet wide.",
        ...body,
      }),
    201,
  );
const move = (user, issue, status, extra = {}) =>
  ok(
    as(app, user)
      .patch(`/api/issues/${issue.ticketId}/status`)
      .send({ status, version: issue.version, ...extra }),
  );
const setOwner = (user, issue, owner) =>
  ok(
    as(app, user)
      .patch(`/api/issues/${issue.ticketId}/assignee`)
      .send({ assigneeId: String(owner._id), version: issue.version }),
  );
const reporterSays = (user, issue, action, extra = {}) =>
  ok(
    as(app, user)
      .post(`/api/issues/${issue.ticketId}/${action}`)
      .send({ version: issue.version, ...extra }),
  );
/** A brand-new person signs in (Auth0 email OTP, verified) and comes back as whatever the DB says. */
async function signIn(email, claims = {}) {
  const token = signToken({ sub: `email|${email}`, email, email_verified: true, ...claims });
  await ok(
    request(app)
      .get("/api/me")
      .set({ Authorization: `Bearer ${token}` }),
  );
  return User.findOne({ email }).lean();
}
const actionsOn = async (issue) =>
  (await AuditLog.collection.find({ targetId: issue._id }).sort({ at: 1, _id: 1 }).toArray()).map(
    (r) => (r.action === "issue.status_change" ? `status:${r.after.status}` : r.action),
  );

describe("full flow: a department by area, invited people, one fix", () => {
  it("routes by area, the invited crew fixes it, the reporter confirms, and it counts", async () => {
    // 1. The city admin opens Roads North for potholes in 144602 and invites its head and a crew member.
    const north = await ok(
      as(app, w.admin)
        .post("/api/admin/departments")
        .send({ name: "Roads North", code: "ROADS_N" }),
      201,
    );
    await ok(
      as(app, w.admin)
        .put(`/api/admin/departments/${north.id}/coverage`)
        .send({ areas: [{ category: "pothole", pincodes: ["144602"] }] }),
    );
    for (const [email, role] of [
      ["head.north@example.com", "dept_head"],
      ["ravi@example.com", "staff"],
    ]) {
      await ok(
        as(app, w.admin).post("/api/admin/invites").send({ email, role, departmentId: north.id }),
        201,
      );
    }

    // 2. Both sign in for the first time and get their roles; the head's sign-in has MFA.
    const head = await signIn("head.north@example.com", { mfa: true });
    const ravi = await signIn("ravi@example.com");
    expect([head.role, String(head.departmentId)]).toEqual(["dept_head", north.id]);
    expect([ravi.role, String(ravi.departmentId)]).toEqual(["staff", north.id]);

    // 3. A resident reports a pothole in 144602: it goes to Roads North, not the city's Roads.
    let issue = await report(w.reporter, { pincode: "144602" });
    expect(issue.department).toEqual({ id: north.id, name: "Roads North" });

    // 4. The head gives it to Ravi, who sees it under Assigned to me and is told in-app.
    at(1 * HOUR);
    issue = await setOwner(head, issue, ravi);
    const mine = await ok(as(app, ravi).get("/api/staff/issues?assignee=me"));
    expect(mine.items.map((i) => i.ticketId)).toEqual([issue.ticketId]);
    expect(
      await Notification.exists({ userId: ravi._id, type: "issue_assigned_to_you" }),
    ).toBeTruthy();

    // 5. Ravi works it and marks it fixed with an after photo.
    at(2 * HOUR);
    issue = await move(ravi, issue, "assigned", { note: "Crew booked for tomorrow" });
    at(20 * HOUR);
    issue = await move(ravi, issue, "in_progress");
    at(26 * HOUR);
    issue = await move(ravi, issue, "resolved", { afterPhotoPublicIds: [PHOTO] });
    expect(issue.afterPhotos).toHaveLength(1);

    // 6. The resident confirms the fix.
    at(30 * HOUR);
    issue = await reporterSays(w.reporter, issue, "confirm");
    expect(issue.status).toBe("closed");
    expect((await Issue.findOne({ ticketId: issue.ticketId }).lean()).closureType).toBe(
      "citizen_confirmed",
    );

    // 7. It counts in the public stats and the overview, and the public track view hides staff notes.
    const stats = await ok(request(app).get("/api/stats"));
    expect(stats).toMatchObject({ resolved: 1, verifiedFixes: 1, slaMetRate: 100 });
    const overview = await ok(as(app, w.admin).get("/api/admin/overview"));
    const row = overview.departments.find((d) => d.name === "Roads North");
    expect(row).toMatchObject({ open: 0, fixed30d: 1, medianHours: 26, staff: 2 });
    const track = await ok(request(app).get(`/api/open-issues/${issue.ticketId}`));
    expect(track.timeline.map((s) => s.status)).toEqual([
      "submitted",
      "assigned",
      "in_progress",
      "resolved",
      "closed",
    ]);
    expect(JSON.stringify(track)).not.toContain("Crew booked");
    expect(JSON.stringify(track)).not.toContain(String(ravi._id));

    // 8. The audit trail tells the same story, in order.
    expect(await actionsOn(await Issue.findOne({ ticketId: issue.ticketId }).lean())).toEqual([
      "issue.created",
      "issue.assignee",
      "status:assigned",
      "status:in_progress",
      "status:resolved",
      "status:closed",
    ]);
  });
});

describe("full flow: triage, a reopen, and the job closing it", () => {
  it("triage goes to a department unowned, a reopen gets a fresh deadline, the job auto-closes", async () => {
    // 1. "Something else" lands in the city's triage queue.
    let issue = await report(w.reporter, { category: "other", title: "Fallen tree branch" });
    expect(issue).toMatchObject({ queue: "triage", department: null });

    // 2. The city admin sends it to Roads; it starts unowned, then the head gives it to staff.
    at(2 * HOUR);
    issue = await ok(
      as(app, w.admin)
        .patch(`/api/issues/${issue.ticketId}/assign`)
        .send({ departmentId: String(w.roads._id), version: issue.version }),
    );
    expect(issue).toMatchObject({ status: "assigned", department: { name: "Roads" } });
    expect((await Issue.findOne({ ticketId: issue.ticketId }).lean()).assigneeId).toBeNull();
    issue = await setOwner(w.head, issue, w.staff);

    // 3. Fixed, but the resident says it isn't: reopened with a note and a fresh deadline.
    at(1 * DAY);
    issue = await move(w.staff, issue, "in_progress");
    issue = await move(w.staff, issue, "resolved", { afterPhotoPublicIds: [PHOTO] });
    const firstDue = new Date(issue.expectedBy).getTime();
    at(2 * DAY);
    issue = await reporterSays(w.reporter, issue, "reopen", {
      note: "Half the branch is still there",
    });
    expect(issue.status).toBe("reopened");
    expect(new Date(issue.expectedBy).getTime()).toBeGreaterThan(firstDue);
    expect(issue.slaState).toBe("on_track");

    // 4. Staff fix it again; the resident never answers, so the job closes it 7 days later.
    at(3 * DAY);
    issue = await move(w.staff, issue, "assigned");
    issue = await move(w.staff, issue, "in_progress");
    issue = await move(w.staff, issue, "resolved", { afterPhotoPublicIds: [PHOTO] });
    expect((await runSlaTick(new Date(T0.getTime() + 9 * DAY))).autoClosed).toBe(0);
    expect((await runSlaTick(new Date(T0.getTime() + 10 * DAY + HOUR))).autoClosed).toBe(1);
    const closed = await Issue.findOne({ ticketId: issue.ticketId }).lean();
    expect(closed).toMatchObject({ status: "closed", closureType: "auto_closed", reopenCount: 1 });
  });
});

describe("full flow: nobody acts, and the escalation climbs", () => {
  it("a breached pothole reaches the dept head, then the city admin, then the state officer", async () => {
    const issue = await report(w.reporter); // Roads, due in 168 h (national default)
    const tick = (hours) => runSlaTick(new Date(T0.getTime() + hours * HOUR));
    const told = async (user) =>
      (await Notification.find({ userId: user._id, ticketId: issue.ticketId }).lean()).map(
        (n) => n.type,
      );

    await tick(167);
    expect(await told(w.head)).not.toContain("sla_breached");
    await tick(168);
    expect(await told(w.head)).toContain("sla_breached");
    expect(await told(w.admin)).not.toContain("sla_escalated");
    await tick(168 + 24);
    expect(await told(w.admin)).toContain("sla_escalated");
    expect(await told(w.state)).toEqual([]);
    await tick(168 + 24 + 48);
    expect(await told(w.state)).toEqual(["sla_escalated_state"]);
    // Each step once, however often the job runs.
    await tick(168 + 24 + 49);
    expect(await told(w.state)).toHaveLength(1);
    expect((await Issue.findOne({ ticketId: issue.ticketId }).lean()).slaState).toBe("breached");
    // The overview shows it as overdue for the city.
    const overview = await ok(as(app, w.admin).get("/api/admin/overview"));
    expect(overview.totals).toMatchObject({ open: 1, breached: 1 });
  });
});
