// GET /api/admin/overview (M6-HOME): numbers per department or city, scoped to the caller.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { HOUR, as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
const { StaffInvite } = await import("../../src/models/StaffInvite.js");

useTestDb();
useFakeAuth0();
const app = createApp();

const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};
const DAY = 24 * HOUR;

let w;
beforeEach(async () => {
  w = await seedIssueWorld(); // Kapurthala (PB): Roads (staff, head), Water (waterStaff); Pune (MH): Roads
  const now = Date.now();
  await makeIssue(w, { status: "assigned" }); // Roads, on track
  await makeIssue(w, { status: "in_progress", slaState: "at_risk" });
  await makeIssue(w, { status: "assigned", slaState: "breached", slaPausedAt: new Date() });
  await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
  await makeIssue(w, { departmentId: w.water._id, category: "water_leak" });
  // Fixed yesterday after 10 hours; one fixed 40 days ago doesn't count.
  await makeIssue(w, {
    status: "resolved",
    createdAt: new Date(now - DAY - 10 * HOUR),
    resolvedAt: new Date(now - DAY),
  });
  await makeIssue(w, {
    status: "closed",
    createdAt: new Date(now - 41 * DAY),
    resolvedAt: new Date(now - 40 * DAY),
  });
  // Pune: seven open issues, so it heads the national list.
  for (let i = 0; i < 7; i += 1) {
    await makeIssue(w, { cityId: w.city2._id, departmentId: w.roads2._id });
  }
  await StaffInvite.create({
    email: "new@example.com",
    role: "staff",
    cityId: w.city._id,
    departmentId: w.water._id,
    invitedBy: w.admin._id,
    invitedByRole: "city_admin",
    expiresAt: new Date(now + DAY),
  });
});

const get = (user, query = "") => as(app, user).get(`/api/admin/overview${query}`);
const byName = (rows) => Object.fromEntries(rows.map((r) => [r.name, r]));

describe("GET /api/admin/overview", () => {
  it("a city admin sees every department of their city, triage and pending invites", async () => {
    const res = await get(w.admin);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.scope).toEqual({
      kind: "city",
      cityId: String(w.city._id),
      cityName: "Kapurthala",
    });
    expect(res.body.totals).toEqual({
      open: 5,
      atRisk: 1,
      breached: 1,
      onHold: 1,
      triage: 1,
      fixed30d: 1,
    });
    expect(res.body.pendingInvites).toBe(1);
    const rows = byName(res.body.departments);
    expect(rows.Roads).toMatchObject({
      open: 3,
      atRisk: 1,
      breached: 1,
      onHold: 1,
      fixed30d: 1,
      medianHours: 10,
      staff: 2,
    });
    expect(rows.Water).toMatchObject({ open: 1, fixed30d: 0, medianHours: null, staff: 1 });
  });

  it("a dept head sees only their department, without triage or invites", async () => {
    const res = await get(w.head);
    expect(res.body.scope.kind).toBe("department");
    expect(res.body.departments.map((d) => d.name)).toEqual(["Roads"]);
    expect(res.body.totals).toMatchObject({ open: 3, triage: null });
    expect(res.body.pendingInvites).toBeNull();
    expect((await get(w.head, `?cityId=${w.city2._id}`)).body).toEqual(NOT_FOUND);
  });

  it("a super admin sees cities by open work, or one city", async () => {
    const national = await get(w.root);
    expect(national.body.scope).toEqual({ kind: "national" });
    expect(national.body.cities.map((c) => [c.name, c.open])).toEqual([
      ["Pune", 7],
      ["Kapurthala", 5],
    ]);
    expect(national.body.totals.open).toBe(12);
    const one = await get(w.root, `?cityId=${w.city2._id}`);
    expect(one.body.scope).toMatchObject({ kind: "city", cityName: "Pune" });
    expect((await get(w.root, `?cityId=${"0".repeat(24)}`)).body).toEqual(NOT_FOUND);
  });

  it("a state officer sees their state's cities only", async () => {
    const res = await get(w.state);
    expect(res.body.scope).toEqual({ kind: "state", stateCode: "PB", stateName: "Punjab" });
    expect(res.body.cities.map((c) => c.name)).toEqual(["Kapurthala"]);
    expect((await get(w.state, `?cityId=${w.city2._id}`)).body).toEqual(NOT_FOUND);
    expect((await get(w.state, `?cityId=${w.city._id}`)).body.scope.kind).toBe("city");
  });

  it("refuses staff and citizens, another city for a city admin, and extra query keys", async () => {
    expect((await get(w.staff)).status).toBe(403);
    expect((await get(w.citizen)).status).toBe(403);
    expect((await get(w.admin, `?cityId=${w.city2._id}`)).body).toEqual(NOT_FOUND);
    expect((await get(w.admin, "?city=x")).status).toBe(400);
  });
});
