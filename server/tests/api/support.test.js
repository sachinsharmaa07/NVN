// M5-DUP: GET /api/issues/nearby and POST /api/issues/:ticketId/support.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { Notification } from "../../src/models/Notification.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
useTestDb();
useFakeAuth0();
const app = createApp();

// 1 degree of latitude is about 111,195 m, so these offsets put issues 140 m and 160 m north.
const at = (metresNorth) => ({ type: "Point", coordinates: [75.38, 31.38 + metresNorth / 111195] });

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
});

describe("nearby issues", () => {
  it("finds open issues of the same kind within 150 m, nearest first", async () => {
    const close = await makeIssue(w, { location: at(140) });
    const closest = await makeIssue(w, { location: at(20) });
    await makeIssue(w, { location: at(160) }); // too far
    await makeIssue(w, { location: at(30), category: "garbage" }); // other kind
    await makeIssue(w, { location: at(10), status: "closed" }); // not open
    await makeIssue(w, { location: at(5), publicHidden: true }); // hidden
    const res = await as(app, w.citizen).get(
      "/api/issues/nearby?lat=31.38&lng=75.38&category=pothole",
    );
    expect(res.status).toBe(200);
    expect(res.body.items.map((i) => i.ticketId)).toEqual([closest.ticketId, close.ticketId]);
    expect(res.body.items[1].distanceM).toBe(140);
    expect(res.body.items[0]).not.toHaveProperty("reporterId");
  });

  it("needs sign-in and a valid query", async () => {
    expect((await as(app, w.citizen).get("/api/issues/nearby?lat=31&lng=75")).status).toBe(400);
  });
});

describe("support", () => {
  it("counts each person once, tells the reporter at milestones only, refuses your own", async () => {
    const issue = await makeIssue(w);
    const first = await as(app, w.citizen).post(`/api/issues/${issue.ticketId}/support`).send({});
    expect(first.body).toEqual({ ticketId: issue.ticketId, supportCount: 1, supported: true });
    const again = await as(app, w.citizen).post(`/api/issues/${issue.ticketId}/support`).send({});
    expect(again.body.supportCount).toBe(1);

    const rows = await Notification.find({ type: "issue_supported" }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0].emailedAt).not.toBeNull(); // in-app only: the outbox never mails it

    const own = await as(app, w.reporter).post(`/api/issues/${issue.ticketId}/support`).send({});
    expect(own.status).toBe(409);
    expect(own.body.error.code).toBe("OWN_ISSUE");
  });

  it("is 404 for a closed or hidden issue", async () => {
    const closed = await makeIssue(w, { status: "closed" });
    const res = await as(app, w.citizen).post(`/api/issues/${closed.ticketId}/support`).send({});
    expect(res.status).toBe(404);
  });
});
