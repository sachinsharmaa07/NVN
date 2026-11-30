// M7-USERNAME on first sign-in: a generated handle, a taken one retried, and the unique index behind it.
import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { signToken } from "../helpers/fakeAuth0.js";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb, seedUser, bearer } from "../helpers/testDb.js";
import { resetMgmt } from "../helpers/mgmtMock.js";
import { User } from "../../src/models/User.js";

// Handles the generator hands out next; empty means the real generator.
const next = vi.hoisted(() => ({ names: [] }));
vi.mock("../../src/utils/username.js", async (orig) => {
  const real = await orig();
  return { ...real, suggestUsername: (...a) => next.names.shift() ?? real.suggestUsername(...a) };
});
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
  next.names = [];
});

useFakeAuth0();
useTestDb();
beforeAll(resetMgmt);

const firstSignIn = (sub = "auth0|new") =>
  request(app)
    .get("/api/me")
    .set(
      bearer(
        signToken({
          sub,
          email: `${sub.split("|")[1]}@example.com`,
          name: "Asha Rao",
          email_verified: true,
        }),
      ),
    );
const usernameOf = async (sub) => (await User.findOne({ auth0Ids: sub }).lean())?.username;

describe("username on first sign-in", () => {
  it("a new citizen gets a generated handle from their first name", async () => {
    expect((await firstSignIn()).status).toBe(200);
    expect(await usernameOf("auth0|new")).toMatch(/^asha_[0-9a-f]{4}$/);
  });

  it("a taken handle is retried with a fresh suggestion", async () => {
    await seedUser("citizen", {}, { username: "asha_0000" });
    next.names = ["asha_0000", "asha_0001"];
    expect((await firstSignIn()).status).toBe(200);
    expect(await usernameOf("auth0|new")).toBe("asha_0001");
  });

  it("three taken handles in a row fail closed (503, retryable) and create no row", async () => {
    await seedUser("citizen", {}, { username: "asha_0000" });
    next.names = ["asha_0000", "asha_0000", "asha_0000"];
    const res = await firstSignIn();
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(JSON.stringify(res.body)).not.toMatch(/E11000|username_1|stack/);
    expect(await User.countDocuments({})).toBe(1);
  });

  it("the index refuses a second row with the same handle, and allows many without one", async () => {
    await seedUser("citizen", {}, { username: "asha_k7f2" });
    await expect(seedUser("citizen", {}, { username: "asha_k7f2" })).rejects.toThrow(
      /duplicate key/,
    );
    await seedUser(); // rows from before M7 have no username
    await seedUser();
    expect(await User.collection.countDocuments({ username: { $exists: false } })).toBe(2);
  });

  it("the model refuses a handle that breaks the rule", async () => {
    await expect(seedUser("citizen", {}, { username: "1asha" })).rejects.toThrow(/username/);
  });
});
