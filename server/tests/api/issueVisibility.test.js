// POST /api/issues/:ticketId/visibility (M5-HIDE): staff in scope hide an issue from the public lists.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { AuditLog } from "../../src/models/AuditLog.js";
import { Pincode } from "../../src/models/Pincode.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();
const MFA = { mfa: true };

let w;
let issue;
beforeEach(async () => {
  w = await seedIssueWorld();
  await Pincode.create({
    pin: "144601",
    district: "Kapurthala",
    state: "Punjab",
    cityId: w.city._id,
    isServed: true,
    centroid: { type: "Point", coordinates: [75.38, 31.38] },
    radiusM: 3000,
  });
  issue = await makeIssue(w);
});

const hide = (user, body) =>
  as(app, user, MFA).post(`/api/issues/${issue.ticketId}/visibility`).send(body);
const publicIds = async () =>
  (await request(app).get("/api/pincodes/144601/issues")).body.items.map((i) => i.ticketId);

describe("issue visibility", () => {
  it("staff in the department hide it (reason audited), then show it again", async () => {
    const res = await hide(w.staff, { publicHidden: true, reason: "Private dispute", version: 0 });
    expect(res.status).toBe(200);
    expect(await publicIds()).toEqual([]);
    expect((await request(app).get("/api/open-issues")).body.items).toEqual([]);

    const row = await AuditLog.findOne({ action: "issue.visibility" }).lean();
    expect(row.after).toEqual({ ticketId: issue.ticketId, publicHidden: true });
    expect(row.reason).toBe("Private dispute");

    const back = await hide(w.staff, { publicHidden: false, version: 1 });
    expect(back.status).toBe(200);
    expect(await publicIds()).toEqual([issue.ticketId]);
  });

  it("needs a reason to hide; another department is 404; a citizen 403; a stale version 409", async () => {
    expect((await hide(w.staff, { publicHidden: true, version: 0 })).status).toBe(400);
    expect(
      (await hide(w.waterStaff, { publicHidden: true, reason: "Not ours", version: 0 })).status,
    ).toBe(404);
    expect(
      (await hide(w.citizen, { publicHidden: true, reason: "Hide it please", version: 0 })).status,
    ).toBe(403);
    expect(
      (await hide(w.staff, { publicHidden: true, reason: "Private dispute", version: 7 })).status,
    ).toBe(409);
  });
});
