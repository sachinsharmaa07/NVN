// M6-ASSIGNEE: PATCH /api/issues/:ticketId/assignee, the staff queue's assignee filter and owner names,
// and GET /api/staff/members for the owner picker.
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
const { Notification } = await import("../../src/models/Notification.js");

useTestDb();
useFakeAuth0();
const app = createApp();

const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};

let w;
let issue;
beforeEach(async () => {
  w = await seedIssueWorld(); // Kapurthala: Roads (staff, head), Water (waterStaff); Pune
  w.staff2 = await seedUser("staff", { cityId: w.city._id, departmentId: w.roads._id });
  issue = await makeIssue(w, { status: "assigned" });
});

const setOwner = (user, assigneeId, version = 0, ticketId = issue.ticketId) =>
  as(app, user).patch(`/api/issues/${ticketId}/assignee`).send({ assigneeId, version });
const id = (u) => String(u._id);

describe("PATCH /api/issues/:ticketId/assignee", () => {
  it("a dept head sets the owner: audited, the owner told in-app only, version bumped", async () => {
    const res = await setOwner(w.head, id(w.staff));
    expect(res.status).toBe(200);
    expect(res.body.version).toBe(1);
    expect((await Issue.findById(issue._id).lean()).assigneeId).toEqual(w.staff._id);
    const audit = await AuditLog.findOne({ action: "issue.assignee" }).lean();
    expect(audit.before).toEqual({ ticketId: issue.ticketId, assigneeId: null });
    expect(audit.after.ticketId).toBe(issue.ticketId);
    expect(String(audit.after.assigneeId)).toBe(id(w.staff));
    const note = await Notification.findOne({ type: "issue_assigned_to_you" }).lean();
    expect(String(note.userId)).toBe(id(w.staff));
    expect(note.emailedAt).not.toBeNull(); // in-app only: the outbox never mails it
    expect(res.body).not.toHaveProperty("assignee"); // the reporter-shaped answer never names staff
  });

  it("staff can take an unowned issue, but not give it away or take an owned one", async () => {
    expect((await setOwner(w.staff, id(w.staff2))).status).toBe(403);
    const take = await setOwner(w.staff, id(w.staff));
    expect(take.status).toBe(200);
    expect(await Notification.countDocuments()).toBe(0); // nobody to tell: they took it themselves
    const again = await setOwner(w.staff2, id(w.staff2), 1);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("ALREADY_ASSIGNED");
    expect((await setOwner(w.staff, null, 1)).status).toBe(403); // clearing is for the dept head
  });

  it("a city admin reassigns and clears; the owner must work in the issue's department", async () => {
    expect((await setOwner(w.admin, id(w.staff))).status).toBe(200);
    expect((await setOwner(w.admin, id(w.staff2), 1)).status).toBe(200);
    const wrong = await setOwner(w.admin, id(w.waterStaff), 2);
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe("INVALID_ASSIGNEE");
    expect((await setOwner(w.admin, id(w.citizen), 2)).body.error.code).toBe("INVALID_ASSIGNEE");
    expect((await setOwner(w.admin, null, 2)).status).toBe(200);
    expect((await setOwner(w.admin, null, 3)).body.error.code).toBe("INVALID_ASSIGNEE"); // nothing changed
  });

  it("refuses a triage or closed issue, a stale version, and out-of-scope callers with the same 404", async () => {
    const triage = await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
    expect((await setOwner(w.admin, id(w.staff), 0, triage.ticketId)).body.error.code).toBe(
      "INVALID_ASSIGNEE",
    );
    const closed = await makeIssue(w, { status: "closed" });
    expect((await setOwner(w.head, id(w.staff), 0, closed.ticketId)).status).toBe(400);
    expect((await setOwner(w.head, id(w.staff), 5)).status).toBe(409);
    for (const outsider of [w.waterStaff, w.admin2]) {
      const res = await setOwner(outsider, id(w.staff));
      expect(res.status).toBe(404);
      expect(res.body).toEqual(NOT_FOUND);
    }
    expect((await setOwner(w.reporter, id(w.staff))).status).toBe(403);
    expect((await setOwner(w.root, id(w.staff))).status).toBe(403); // super_admin: read-only on issues
  });

  it("sending a triage issue to a department starts it without an owner", async () => {
    const triage = await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
    const res = await as(app, w.admin)
      .patch(`/api/issues/${triage.ticketId}/assign`)
      .send({ departmentId: id(w.roads), version: 0 });
    expect(res.status).toBe(200);
    expect((await Issue.findById(triage._id).lean()).assigneeId).toBeNull();
  });
});

describe("the staff queue and public rows", () => {
  it("filters by me or none and names the owner on staff rows only", async () => {
    const other = await makeIssue(w);
    await setOwner(w.head, id(w.staff));
    const queue = (user, query) => as(app, user).get(`/api/staff/issues?${query}`);
    const mine = await queue(w.staff, "assignee=me");
    expect(mine.body.items.map((i) => i.ticketId)).toEqual([issue.ticketId]);
    expect(mine.body.items[0].assignee).toEqual({ id: id(w.staff), name: w.staff.name });
    const none = await queue(w.staff, "assignee=none");
    expect(none.body.items.map((i) => i.ticketId)).toEqual([other.ticketId]);
    expect(none.body.items[0].assignee).toBeNull();
    expect((await queue(w.staff, "assignee=them")).status).toBe(400);

    const pub = await as(app, w.citizen).get(`/api/open-issues/${issue.ticketId}`);
    expect(JSON.stringify(pub.body)).not.toContain(id(w.staff));
  });
});

describe("GET /api/staff/members", () => {
  const members = (user, departmentId) =>
    as(app, user).get(`/api/staff/members${departmentId ? `?departmentId=${departmentId}` : ""}`);

  it("a dept head gets their own department's active staff and heads", async () => {
    await seedUser(
      "staff",
      { cityId: w.city._id, departmentId: w.roads._id },
      {
        status: "suspended",
        suspendedReason: "test",
        suspendedAt: new Date(),
        suspendedBy: w.root._id,
      },
    );
    const res = await members(w.head);
    expect(res.status).toBe(200);
    expect(res.body.items.map((m) => m.id).sort()).toEqual(
      [id(w.head), id(w.staff), id(w.staff2)].sort(),
    );
    expect((await members(w.head, id(w.water))).body).toEqual(NOT_FOUND);
  });

  it("a city admin names a department of their city; another city's is 404; staff can't ask", async () => {
    expect((await members(w.admin, id(w.water))).body.items.map((m) => m.id)).toEqual([
      id(w.waterStaff),
    ]);
    expect((await members(w.admin)).status).toBe(400);
    expect((await members(w.admin, id(w.roads2))).body).toEqual(NOT_FOUND);
    expect((await members(w.staff)).status).toBe(403);
  });
});
