// GET /api/open-issues/:ticketId (M5-NAME): the public track view.
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { useTestDb } from "../helpers/testDb.js";
import { makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { User } from "../../src/models/User.js";
import { shortName } from "../../src/services/publicIssueService.js";

const { createApp } = await import("../../src/app.js");
useTestDb();
const app = createApp();
const get = (id) => request(app).get(`/api/open-issues/${id}`);

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
  await User.updateOne({ _id: w.reporter._id }, { $set: { name: "Asha Rao" } });
});

describe("public track view", () => {
  it("shows steps and dates, never notes, roles or the reporter unless they opted in", async () => {
    const at = new Date("2026-11-20T00:00:00Z");
    const issue = await makeIssue(w, {
      status: "assigned",
      statusHistory: [
        { status: "submitted", at, by: w.reporter._id, role: "citizen" },
        { status: "assigned", at, by: w.staff._id, role: "staff", note: "Crew booked" },
      ],
    });
    const res = await get(issue.ticketId);
    expect(res.status).toBe(200);
    expect(res.body.timeline).toEqual([
      { status: "submitted", at: at.toISOString() },
      { status: "assigned", at: at.toISOString() },
    ]);
    expect(res.body.department).toBe("Roads");
    expect(res.body.reporterLabel).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain("Crew booked");

    const named = await makeIssue(w, { showReporterName: true });
    expect((await get(named.ticketId)).body.reporterLabel).toBe("Asha R.");
  });

  it("is 404 when hidden, rejected, or fixed more than 30 days ago", async () => {
    const hidden = await makeIssue(w, { publicHidden: true });
    const rejected = await makeIssue(w, { status: "rejected" });
    const old = await makeIssue(w, { status: "closed", resolvedAt: new Date("2025-01-01") });
    for (const i of [hidden, rejected, old]) expect((await get(i.ticketId)).status).toBe(404);
  });

  it("shortens names", () => {
    expect(shortName("Asha Rao")).toBe("Asha R.");
    expect(shortName("Meena Devi Sharma")).toBe("Meena S.");
    expect(shortName("Kavya")).toBe("Kavya");
    expect(shortName("  ")).toBeNull();
  });
});
