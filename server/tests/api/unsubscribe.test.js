// m5 step 11: email preference, one-click unsubscribe, outbox skips opted-out users.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { User } from "../../src/models/User.js";
import { unsubscribeToken } from "../../src/services/unsubscribeService.js";
import { renderNotificationEmail } from "../../src/services/emailTemplates.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);
const { createApp } = await import("../../src/app.js");
useTestDb();
useFakeAuth0();
const app = createApp();

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
});

describe("email preferences", () => {
  it("PATCH /api/me turns emails off and GET /api/me shows it", async () => {
    const res = await as(app, w.citizen).patch("/api/me").send({ emailNotifications: false });
    expect(res.status).toBe(200);
    expect(res.body.user.emailNotifications).toBe(false);
    expect((await User.findById(w.citizen._id).lean()).emailNotifications).toBe(false);
  });

  it("the signed link unsubscribes without sign-in; a forged token is 404", async () => {
    const u = String(w.citizen._id);
    const bad = await request(app).post(`/api/email/unsubscribe?u=${u}&t=${"0".repeat(64)}`);
    expect(bad.status).toBe(404);
    const ok = await request(app).post(`/api/email/unsubscribe?u=${u}&t=${unsubscribeToken(u)}`);
    expect(ok.body).toEqual({ unsubscribed: true });
    expect((await User.findById(u).lean()).emailNotifications).toBe(false);
  });

  it("every email links to the unsubscribe page", async () => {
    const issue = await makeIssue(w);
    const mail = renderNotificationEmail(
      { type: "status_changed", ticketId: issue.ticketId, status: "assigned" },
      {
        appUrl: "https://nivaran.test",
        unsubscribeUrl: "https://nivaran.test/unsubscribe?u=1&t=2",
      },
    );
    expect(mail.text).toContain("Stop these emails: https://nivaran.test/unsubscribe?u=1&t=2");
    expect(mail.html).toContain('href="https://nivaran.test/unsubscribe?u=1&amp;t=2"');
  });
});
