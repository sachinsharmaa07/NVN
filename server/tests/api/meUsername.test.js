// PATCH /api/me { username } (M7-USERNAME): format, reserved, taken, the 30-day cooldown, and the audit row.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb, seedUser, tokenFor, bearer } from "../helpers/testDb.js";
import { resetMgmt } from "../helpers/mgmtMock.js";
import { AuditLog } from "../../src/models/AuditLog.js";
import { User } from "../../src/models/User.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);
vi.mock("../../src/services/auth0ManagementClient.js", async (orig) =>
  (await import("../helpers/mgmtMock.js")).clientModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
let app;
beforeEach(() => {
  app = createApp();
});
afterEach(() => vi.useRealTimers());

useFakeAuth0();
useTestDb();
beforeEach(resetMgmt);

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date("2026-12-01T06:00:00.000Z");
const at = (days) => vi.setSystemTime(new Date(T0.getTime() + days * DAY));
const patchMe = (user, body) =>
  request(app)
    .patch("/api/me")
    .set(bearer(tokenFor(user)))
    .send(body);
const row = (user) => User.collection.findOne({ _id: user._id });
const audits = () => AuditLog.find({ action: "user.username" }).lean();
const citizen = (username = "asha_k7f2", extra = {}) =>
  seedUser("citizen", {}, { username, ...extra });

describe("PATCH /api/me { username }", () => {
  it("changes the handle (trimmed, lowercased), shows it on /api/me and audits old and new", async () => {
    const user = await citizen();
    const res = await patchMe(user, { username: "  Asha_Rao " });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("asha_rao");
    const me = await request(app)
      .get("/api/me")
      .set(bearer(tokenFor(user)));
    expect(me.body.user.username).toBe("asha_rao");
    expect((await row(user)).usernameChangedAt).toBeInstanceOf(Date);
    const [a] = await audits();
    expect(a).toMatchObject({
      actorId: user._id,
      targetType: "user",
      before: { username: "asha_k7f2" },
      after: { username: "asha_rao" },
    });
  });

  it.each(["ab", "1asha", "asha rao", "asha-rao", "a".repeat(21)])(
    "%j is 400 VALIDATION_ERROR",
    async (username) => {
      const res = await patchMe(await citizen(), { username });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    },
  );

  it.each(["punjab_desk", "pb_desk", "admin", "nivaran_help", "city_admin_x"])(
    "%s is 422 USERNAME_RESERVED",
    async (username) => {
      const user = await citizen();
      const res = await patchMe(user, { username });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("USERNAME_RESERVED");
      expect((await row(user)).username).toBe("asha_k7f2");
    },
  );

  it("a taken handle is 409 USERNAME_TAKEN; nothing changes and nothing is audited", async () => {
    await citizen("meera_1a2b");
    const user = await citizen();
    const res = await patchMe(user, { username: "Meera_1a2b", name: "Asha New" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USERNAME_TAKEN");
    const after = await row(user);
    expect(after).toMatchObject({ username: "asha_k7f2", name: user.name }); // name untouched too
    expect(after.usernameChangedAt).toBeUndefined();
    expect(await audits()).toHaveLength(0);
  });

  it("the same handle again is a no-op: 200, no audit, no cooldown started", async () => {
    const user = await citizen();
    const res = await patchMe(user, { username: "asha_k7f2" });
    expect(res.status).toBe(200);
    expect((await row(user)).usernameChangedAt).toBeUndefined();
    expect(await audits()).toHaveLength(0);
  });

  it("one change per 30 days: the first after the generated one is free, day 29 waits, day 30 works", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    at(0);
    const user = await citizen();
    expect((await patchMe(user, { username: "asha_one" })).status).toBe(200);

    at(1);
    const soon = await patchMe(user, { username: "asha_two" });
    expect(soon.status).toBe(429);
    expect(soon.body.error).toMatchObject({
      code: "USERNAME_COOLDOWN",
      details: { retryAfterDays: 29 },
    });

    at(29);
    const almost = await patchMe(user, { username: "asha_two" });
    expect(almost.status).toBe(429);
    expect(almost.body.error.details).toEqual({ retryAfterDays: 1 });

    at(30);
    expect((await patchMe(user, { username: "asha_two" })).status).toBe(200);
    expect((await row(user)).username).toBe("asha_two");
    expect(await audits()).toHaveLength(2);
  });

  it("a username with other fields applies both", async () => {
    const user = await citizen();
    const res = await patchMe(user, { username: "asha_rao", preferredLanguage: "hi" });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: "asha_rao", preferredLanguage: "hi" });
    expect(await row(user)).toMatchObject({ username: "asha_rao", preferredLanguage: "hi" });
  });
});
