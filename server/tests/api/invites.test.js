// M6-INVITE: create, list and revoke invites (ladder, scope, duplicates), the claim on first verified
// sign-in (MFA order, both audit rows, inviter as actor), and the invite email through the outbox.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { signToken } from "../helpers/fakeAuth0.js";
import { bearer, seedUser, seedWorld, tokenFor, useTestDb } from "../helpers/testDb.js";
import { failNext, mfaCalls, resetMgmt } from "../helpers/mgmtMock.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);
vi.mock("../../src/services/auth0ManagementClient.js", async (orig) =>
  (await import("../helpers/mgmtMock.js")).clientModule(await orig()),
);
vi.mock("../../src/services/emailService.js", async (orig) => ({
  ...(await orig()),
  sendEmail: vi.fn(async () => {}),
}));

const { createApp } = await import("../../src/app.js");
const { StaffInvite } = await import("../../src/models/StaffInvite.js");
const { User } = await import("../../src/models/User.js");
const { AuditLog } = await import("../../src/models/AuditLog.js");
const { sendEmail } = await import("../../src/services/emailService.js");
const { drainInviteEmails } = await import("../../src/services/inviteEmailService.js");

useTestDb();
useFakeAuth0();
let app;
let w;
beforeEach(async () => {
  app = createApp(); // a fresh per-IP limiter per test
  resetMgmt();
  vi.mocked(sendEmail).mockClear();
  w = await seedWorld(); // Ludhiana (Roads, Water), Amritsar (Roads), Pune
  w.admin = await seedUser("city_admin", { cityId: w.cityA._id });
  w.adminB = await seedUser("city_admin", { cityId: w.cityB._id });
  w.head = await seedUser("dept_head", { cityId: w.cityA._id, departmentId: w.deptA1._id });
  w.root = await seedUser("super_admin");
});
afterEach(() => vi.useRealTimers());

const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};
const as = (user) => ({
  post: (body) =>
    request(app)
      .post("/api/admin/invites")
      .set(bearer(tokenFor(user)))
      .send(body),
  list: (query = {}) =>
    request(app)
      .get("/api/admin/invites")
      .query(query)
      .set(bearer(tokenFor(user))),
  revoke: (id) =>
    request(app)
      .delete(`/api/admin/invites/${id}`)
      .set(bearer(tokenFor(user))),
});
const staffInvite = (over = {}) => ({
  email: "Ravi@Example.com",
  role: "staff",
  departmentId: String(w.deptA1._id),
  ...over,
});
/** A brand-new person's first request: no user row yet. */
const firstSignIn = (email, claims = {}) =>
  request(app)
    .get("/api/me")
    .set(
      bearer(
        signToken({ sub: `auth0|${email}`, email, name: "Ravi", email_verified: true, ...claims }),
      ),
    );

describe("POST /api/admin/invites", () => {
  it("a city admin invites staff to their own city's department, audited without the email", async () => {
    const res = await as(w.admin).post(staffInvite());
    expect(res.status).toBe(201);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toMatchObject({
      email: "ravi@example.com",
      role: "staff",
      cityId: String(w.cityA._id),
      departmentId: String(w.deptA1._id),
      cityName: "Ludhiana",
      departmentName: "Roads",
      status: "pending",
    });
    const audit = await AuditLog.findOne({ action: "invite.create" }).lean();
    expect(audit).toMatchObject({ targetType: "invite", actorRole: "city_admin" });
    expect(String(audit.cityId)).toBe(String(w.cityA._id));
    expect(JSON.stringify(audit)).not.toContain("ravi@");
  });

  it("follows the ladder: a city admin can't invite a city admin, a dept head can't invite", async () => {
    expect(
      (await as(w.admin).post(staffInvite({ role: "city_admin", departmentId: undefined }))).status,
    ).toBe(403);
    expect((await as(w.head).post(staffInvite())).status).toBe(403);
    const root = await as(w.root).post({
      email: "new-admin@example.com",
      role: "city_admin",
      cityId: String(w.cityB._id),
    });
    expect(root.status).toBe(201);
    expect((await as(w.root).post({ email: "x@example.com", role: "moderator" })).status).toBe(400);
  });

  it("keeps a city admin in their own city and its departments", async () => {
    const otherCity = await as(w.admin).post(staffInvite({ cityId: String(w.cityB._id) }));
    expect(otherCity.status).toBe(403);
    const otherDept = await as(w.admin).post(staffInvite({ departmentId: String(w.deptB1._id) }));
    expect(otherDept.status).toBe(403);
    expect(await StaffInvite.countDocuments()).toBe(0);
  });

  it("refuses an existing account and a second pending invite; a lapsed one doesn't block", async () => {
    const user = await seedUser("citizen");
    const existing = await as(w.admin).post(staffInvite({ email: user.email }));
    expect(existing.status).toBe(409);
    expect(existing.body.error.code).toBe("USER_EXISTS");

    expect((await as(w.admin).post(staffInvite())).status).toBe(201);
    const again = await as(w.admin).post(staffInvite());
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("CONFLICT");

    await StaffInvite.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await as(w.admin).post(staffInvite())).status).toBe(201);
    expect(await StaffInvite.countDocuments({ status: "expired" })).toBe(1);
  });

  it("refuses bad bodies: email, role, extra keys, staff without a department", async () => {
    for (const body of [
      staffInvite({ email: "not-an-email" }),
      staffInvite({ role: "super_admin" }),
      { ...staffInvite(), note: "hi" },
      staffInvite({ departmentId: undefined }),
    ]) {
      expect((await as(w.admin).post(body)).status).toBe(400);
    }
  });
});

describe("GET and DELETE /api/admin/invites", () => {
  it("lists pending, unexpired invites of the admin's city only, newest first, with a cursor", async () => {
    await as(w.admin).post(staffInvite({ email: "a@example.com" }));
    await as(w.admin).post(staffInvite({ email: "b@example.com" }));
    await as(w.adminB).post(
      staffInvite({ email: "c@example.com", departmentId: String(w.deptB1._id) }),
    );
    const page1 = await as(w.admin).list({ limit: 1 });
    expect(page1.body.items.map((i) => i.email)).toEqual(["b@example.com"]);
    const page2 = await as(w.admin).list({ limit: 1, cursor: page1.body.nextCursor });
    expect(page2.body).toMatchObject({ items: [{ email: "a@example.com" }], nextCursor: null });
    expect((await as(w.root).list()).body.items).toHaveLength(3);
    expect((await as(w.root).list({ cityId: String(w.cityB._id) })).body.items).toHaveLength(1);
  });

  it("revokes in scope (204, audited); another city's is 404, a higher invite 403", async () => {
    const mine = (await as(w.admin).post(staffInvite())).body;
    const theirs = (
      await as(w.adminB).post(
        staffInvite({ email: "c@example.com", departmentId: String(w.deptB1._id) }),
      )
    ).body;
    const admin = (
      await as(w.root).post({
        email: "boss@example.com",
        role: "city_admin",
        cityId: String(w.cityA._id),
      })
    ).body;

    const other = await as(w.admin).revoke(theirs.id);
    expect(other.status).toBe(404);
    expect(other.body).toEqual(NOT_FOUND);
    expect((await as(w.admin).revoke(admin.id)).status).toBe(403);

    expect((await as(w.admin).revoke(mine.id)).status).toBe(204);
    expect((await StaffInvite.findById(mine.id).lean()).status).toBe("revoked");
    expect(await AuditLog.countDocuments({ action: "invite.revoke" })).toBe(1);
    expect((await as(w.admin).revoke(mine.id)).status).toBe(404); // no longer pending
    expect((await as(w.admin).list()).body.items.map((i) => i.id)).toEqual([admin.id]);
  });
});

describe("claiming an invite on first sign-in", () => {
  it("never claims for a stored email the token didn't just verify", async () => {
    // The stored address stays old@ because another account already holds new@ verified.
    const old = await seedUser("citizen", {}, { email: "old@example.com", lastLoginAt: null });
    await seedUser("citizen", {}, { email: "new@example.com" });
    await StaffInvite.create({
      email: "old@example.com",
      role: "staff",
      cityId: w.cityA._id,
      departmentId: w.deptA1._id,
      invitedBy: w.admin._id,
      invitedByRole: "city_admin",
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    });
    const res = await request(app)
      .get("/api/me")
      .set(bearer(tokenFor(old, { email: "new@example.com", email_verified: true })));
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("citizen");
    expect(await StaffInvite.countDocuments({ status: "pending" })).toBe(1);
  });

  it("a verified first sign-in becomes staff in one transaction, audited as the inviter", async () => {
    const invite = (await as(w.admin).post(staffInvite())).body;
    const res = await firstSignIn("ravi@example.com");
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      role: "staff",
      cityId: String(w.cityA._id),
      departmentId: String(w.deptA1._id),
    });
    expect(await StaffInvite.findById(invite.id).lean()).toMatchObject({ status: "accepted" });
    const rows = await AuditLog.collection
      .find({ action: { $in: ["invite.accept", "user.role_change"] } })
      .toArray();
    expect(rows.map((r) => r.action).sort()).toEqual(["invite.accept", "user.role_change"]);
    for (const r of rows) expect(String(r.actorId)).toBe(String(w.admin._id));
    expect(mfaCalls()).toEqual([]); // staff is below the MFA level
  });

  it("does nothing for an unverified email, an expired invite, or a suspended inviter", async () => {
    await as(w.admin).post(staffInvite());
    expect((await firstSignIn("ravi@example.com", { email_verified: false })).body.user.role).toBe(
      "citizen",
    );

    await as(w.admin).post(staffInvite({ email: "late@example.com" }));
    await StaffInvite.updateOne(
      { email: "late@example.com" },
      { $set: { expiresAt: new Date(Date.now() - 1) } },
    );
    expect((await firstSignIn("late@example.com")).body.user.role).toBe("citizen");

    await as(w.admin).post(staffInvite({ email: "gone@example.com" }));
    await User.updateOne(
      { _id: w.admin._id },
      {
        $set: {
          status: "suspended",
          suspendedReason: "test",
          suspendedAt: new Date(),
          suspendedBy: w.root._id,
        },
      },
      { scopeWrite: true },
    );
    expect((await firstSignIn("gone@example.com")).body.user.role).toBe("citizen");
    expect(await StaffInvite.countDocuments({ status: "pending" })).toBe(3);
  });

  it("a dept head invite sets the MFA flag first; if Auth0 fails the person stays a citizen", async () => {
    await as(w.root).post({
      email: "head@example.com",
      role: "dept_head",
      cityId: String(w.cityA._id),
      departmentId: String(w.deptA2._id),
    });
    await failNext();
    expect((await firstSignIn("head@example.com")).body.user.role).toBe("citizen");
    expect(await StaffInvite.countDocuments({ status: "pending" })).toBe(1);

    resetMgmt();
    // The next refresh (15 minutes later) tries again and succeeds.
    await User.updateOne({ email: "head@example.com" }, { $set: { lastLoginAt: null } });
    const res = await firstSignIn("head@example.com", { mfa: true });
    expect(res.body.user.role).toBe("dept_head");
    expect(mfaCalls()).toEqual([{ auth0Id: "auth0|head@example.com", flag: true }]);
  });
});

describe("invite email", () => {
  it("is sent once by the outbox, to the invited address, in English and Hindi", async () => {
    await as(w.admin).post(staffInvite());
    // SMTP is off in tests, so drainEmails stops early; run the invite part of the outbox directly.
    expect(await drainInviteEmails()).toEqual({ sent: 1, failed: 0 });
    const [mail] = vi.mocked(sendEmail).mock.calls[0];
    expect(mail.to).toBe("ravi@example.com");
    expect(mail.text).toContain("staff for Roads, Ludhiana");
    expect(mail.text).toContain("बुलाया गया");
    expect(mail.text).toContain("/authority");
    expect(await drainInviteEmails()).toEqual({ sent: 0, failed: 0 }); // claimed: never twice
  });

  it("releases a failed send for a retry", async () => {
    await as(w.admin).post(staffInvite());
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("smtp down"));
    expect(await drainInviteEmails()).toEqual({ sent: 0, failed: 1 });
    expect(await drainInviteEmails()).toEqual({ sent: 1, failed: 0 });
  });
});

describe("a state desk invite (M7-DESK)", () => {
  const desk = (over = {}) => ({
    email: "Punjab.Desk@Example.com",
    role: "state_officer",
    stateCode: "PB",
    ...over,
  });

  it("a super admin invites a state desk with its state, audited with the state", async () => {
    const res = await as(w.root).post(desk());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      email: "punjab.desk@example.com",
      role: "state_officer",
      cityId: null,
      departmentId: null,
      stateCode: "PB",
      stateName: "Punjab",
    });
    const audit = await AuditLog.findOne({ action: "invite.create" }).lean();
    expect(audit.after).toEqual({ role: "state_officer", stateCode: "PB" });
    expect(JSON.stringify(audit)).not.toContain("punjab.desk@");
  });

  it("only a super admin may: a city admin gets 403, and nothing is written", async () => {
    const res = await as(w.admin).post(desk());
    expect(res.status).toBe(403);
    expect(await StaffInvite.countDocuments({})).toBe(0);
  });

  it("needs a state, and a city or department is not allowed", async () => {
    const noState = await as(w.root).post(desk({ stateCode: undefined }));
    expect(noState.status).toBe(400);
    expect(noState.body.error.details.fields).toEqual([
      { path: "stateCode", message: "required for state_officer" },
    ]);
    const withCity = await as(w.root).post(desk({ cityId: String(w.cityA._id) }));
    expect(withCity.status).toBe(400);
    expect((await as(w.root).post(desk({ stateCode: "XX" }))).status).toBe(400);
  });

  it("a super admin lists and revokes it; a city admin never sees it and gets 404", async () => {
    const made = (await as(w.root).post(desk())).body;
    expect((await as(w.root).list()).body.items.map((i) => i.id)).toContain(made.id);
    expect((await as(w.admin).list()).body.items).toEqual([]);
    const theirs = await as(w.admin).revoke(made.id);
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual(NOT_FOUND);
    expect((await as(w.root).revoke(made.id)).status).toBe(204);
  });

  it("the first verified sign-in becomes the desk: MFA flag first, state set, both audit rows", async () => {
    await as(w.root).post(desk());
    const res = await firstSignIn("punjab.desk@example.com", { mfa: true });
    expect(res.body.user).toMatchObject({ role: "state_officer", stateCode: "PB", cityId: null });
    expect(mfaCalls()).toEqual([{ auth0Id: "auth0|punjab.desk@example.com", flag: true }]);
    const change = await AuditLog.findOne({ action: "user.role_change" }).lean();
    expect(change).toMatchObject({
      actorId: w.root._id,
      after: { role: "state_officer", stateCode: "PB" },
    });
    expect(await AuditLog.countDocuments({ action: "invite.accept" })).toBe(1);
  });

  it("emails the desk with its state's name, in English and Hindi", async () => {
    await as(w.root).post(desk());
    expect(await drainInviteEmails()).toEqual({ sent: 1, failed: 0 });
    const [mail] = vi.mocked(sendEmail).mock.calls[0];
    expect(mail.text).toContain("as the state desk for Punjab");
    expect(mail.text).toContain("राज्य डेस्क");
  });
});
