// M7-STATE: a state_officer works open issues of their own state (status, assign, owner, visibility),
// never resolved or closed ones and never another state's; "Escalated to you" lists only escalated issues.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { seedUser, useTestDb } from "../helpers/testDb.js";
import { as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
const { Issue } = await import("../../src/models/Issue.js");
const { AuditLog } = await import("../../src/models/AuditLog.js");

useTestDb();
useFakeAuth0();
const app = createApp();

const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};

let w;
beforeEach(async () => {
  w = await seedIssueWorld(); // Kapurthala (PB): Roads, Water; Pune (MH). w.state is PB's desk.
});

const status = (user, issue, body) =>
  as(app, user)
    .patch(`/api/issues/${issue.ticketId}/status`)
    .send({ version: 0, ...body });
const queue = (user, qs = "") => as(app, user).get(`/api/staff/issues${qs}`);
const ids = (res) => res.body.items.map((i) => i.ticketId);

describe("state desk writes (M7-STATE)", () => {
  it("moves an open issue of its state, audited with its role", async () => {
    const issue = await makeIssue(w);
    const res = await status(w.state, issue, { status: "assigned" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("assigned");
    const audit = await AuditLog.findOne({ action: "issue.status_change" }).lean();
    expect(audit).toMatchObject({ actorId: w.state._id, actorRole: "state_officer" });
  });

  // Resolving needs an "after" photo, so the desk must be able to upload one (it can't file reports).
  it("gets a photo upload signature, so it can add the after photo and resolve", async () => {
    const res = await as(app, w.state).post("/api/uploads/sign").send({});
    expect(res.status).toBe(200);
    expect(res.body.signature).toBeTruthy();
    // Still nobody without either permission.
    const root = await seedUser("super_admin");
    expect((await as(app, root).post("/api/uploads/sign").send({})).status).toBe(403);
  });

  it("rejects with a note, like a city admin", async () => {
    const issue = await makeIssue(w);
    const res = await status(w.state, issue, {
      status: "rejected",
      note: "Private land, not ours",
    });
    expect(res.status).toBe(200);
    expect((await Issue.findById(issue._id).lean()).status).toBe("rejected");
  });

  it("sends a triage issue to a department of the issue's city and sets an owner", async () => {
    const triage = await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
    const sent = await as(app, w.state)
      .patch(`/api/issues/${triage.ticketId}/assign`)
      .send({ departmentId: String(w.water._id), version: 0 });
    expect(sent.status).toBe(200);
    const owned = await as(app, w.state)
      .patch(`/api/issues/${triage.ticketId}/assignee`)
      .send({ assigneeId: String(w.waterStaff._id), version: 1 });
    expect(owned.status).toBe(200);
    // Another city's department is not a target, even inside the officer's reach.
    const other = await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
    const wrong = await as(app, w.state)
      .patch(`/api/issues/${other.ticketId}/assign`)
      .send({ departmentId: String(w.roads2._id), version: 0 });
    expect(wrong.status).toBe(404);
  });

  it("hides an open issue from the public", async () => {
    const issue = await makeIssue(w);
    const res = await as(app, w.state)
      .post(`/api/issues/${issue.ticketId}/visibility`)
      .send({ publicHidden: true, reason: "Private dispute", version: 0 });
    expect(res.status).toBe(200);
  });

  it.each(["resolved", "closed", "rejected"])(
    "a %s issue of its state is out of reach: the same 404 as a missing one",
    async (s) => {
      const issue = await makeIssue(w, { status: s });
      const res = await as(app, w.state)
        .post(`/api/issues/${issue.ticketId}/visibility`)
        .send({ publicHidden: true, reason: "Private dispute", version: 0 });
      expect(res.status).toBe(404);
      expect(res.body).toEqual(NOT_FOUND);
      // ...but it still reads it in the queue (read scope is the whole state).
      expect(ids(await queue(w.state, `?status=${s}`))).toContain(issue.ticketId);
    },
  );

  it("another state's open issue is the same 404 as a missing one", async () => {
    const pune = await makeIssue(w, { cityId: w.city2._id, departmentId: w.roads2._id });
    const res = await status(w.state, pune, { status: "assigned" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND);
    const missing = await status(w.state, { ticketId: "NIV-2026-999999" }, { status: "assigned" });
    expect(missing.body).toEqual(res.body);
  });

  it("cannot hold (dept_head only), and needs MFA like every level 4+ write", async () => {
    const issue = await makeIssue(w, { status: "assigned" });
    const hold = await as(app, w.state)
      .post(`/api/issues/${issue.ticketId}/hold`)
      .send({ reason: "Waiting for a crane", version: 0 });
    expect(hold.status).toBe(403);
    const noMfa = await as(app, w.state, { mfa: false })
      .patch(`/api/issues/${issue.ticketId}/status`)
      .send({ status: "in_progress", version: 0 });
    expect(noMfa.status).toBe(403);
    expect(noMfa.body.error.code).toBe("MFA_REQUIRED");
  });

  it("super_admin stays read-only on issues", async () => {
    const issue = await makeIssue(w);
    expect((await status(w.root, issue, { status: "assigned" })).status).toBe(403);
  });
});

describe("GET /api/staff/issues?escalated=true", () => {
  it("lists only issues escalated to the state, in its own state", async () => {
    const at = new Date();
    const escalated = await makeIssue(w, {
      breachNotifiedStateOfficerAt: at,
      slaState: "breached",
    });
    await makeIssue(w); // not escalated
    await makeIssue(w, {
      cityId: w.city2._id,
      departmentId: w.roads2._id,
      breachNotifiedStateOfficerAt: at, // escalated, but in Maharashtra
    });
    const res = await queue(w.state, "?escalated=true");
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([escalated.ticketId]);
  });

  it("is 400 for anyone but a state desk, and a value other than true is 400", async () => {
    for (const user of [w.admin, w.head, w.root]) {
      const res = await queue(user, "?escalated=true");
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
    expect((await queue(w.state, "?escalated=false")).status).toBe(400);
  });

  it("the escalated predicate can use the partial index", async () => {
    // Raw driver: the global sanitizeFilter would turn $type into a literal.
    const plan = await Issue.collection
      .find({ cityId: w.city._id, breachNotifiedStateOfficerAt: { $type: "date" } })
      .explain("queryPlanner");
    expect(JSON.stringify(plan)).toContain("cityId_1_breachNotifiedStateOfficerAt_1");
  });
});

describe("the desk's pickers (M7-STATE)", () => {
  it("lists departments of any city in its state, and 404s another state's", async () => {
    const ok = await as(app, w.state).get(`/api/departments?cityId=${w.city._id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.items.map((d) => d.name)).toEqual(["Roads", "Water"]);
    const other = await as(app, w.state).get(`/api/departments?cityId=${w.city2._id}`);
    expect(other.status).toBe(404);
  });

  it("lists a department's people in its state for the owner picker, and 404s another state's", async () => {
    const ok = await as(app, w.state).get(`/api/staff/members?departmentId=${w.water._id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.items.map((m) => m.id)).toEqual([String(w.waterStaff._id)]);
    const other = await as(app, w.state).get(`/api/staff/members?departmentId=${w.roads2._id}`);
    expect(other.status).toBe(404);
  });

  it("queue rows carry the issue's cityId, so the panel asks for the right city", async () => {
    const issue = await makeIssue(w);
    const res = await queue(w.state);
    expect(res.body.items.find((i) => i.ticketId === issue.ticketId).cityId).toBe(
      String(w.city._id),
    );
  });
});
