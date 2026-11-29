// PATCH /api/issues/:ticketId/sharing (M5-SHARE): the reporter changes "show my name" and "show my photos"
// after submitting. Own issue only, with version; audited.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { AuditLog } from "../../src/models/AuditLog.js";
import { User } from "../../src/models/User.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();

let w;
let issue;
beforeEach(async () => {
  w = await seedIssueWorld();
  await User.updateOne({ _id: w.reporter._id }, { $set: { name: "Asha Rani" } });
  issue = await makeIssue(w);
});

const share = (user, body) =>
  as(app, user).patch(`/api/issues/${issue.ticketId}/sharing`).send(body);
const publicView = async () => (await request(app).get(`/api/open-issues/${issue.ticketId}`)).body;

describe("issue sharing", () => {
  it("the reporter turns their name on later: the public view shows it, and the change is audited", async () => {
    expect((await publicView()).reporterLabel ?? null).toBeNull();
    const res = await share(w.reporter, { showReporterName: true, version: 0 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ showReporterName: true, photosPublic: false, version: 1 });
    expect((await publicView()).reporterLabel).toBe("Asha R.");

    const row = await AuditLog.findOne({ action: "issue.sharing" }).lean();
    expect(row.before).toEqual({ ticketId: issue.ticketId, showReporterName: false });
    expect(row.after).toEqual({ ticketId: issue.ticketId, showReporterName: true });
  });

  it("someone else's issue is 404, a stale version 409, nothing to change 400", async () => {
    expect((await share(w.citizen, { showReporterName: true, version: 0 })).status).toBe(404);
    expect((await share(w.reporter, { photosPublic: true, version: 5 })).status).toBe(409);
    expect((await share(w.reporter, { version: 0 })).status).toBe(400);
    expect((await share(w.reporter, { showReporterName: "yes", version: 0 })).status).toBe(400);
  });
});
