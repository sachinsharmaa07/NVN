// GET /api/admin/users?departmentId= (M6 step 05): a department's people, still inside the actor's scope.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { bearer, seedUser, seedWorld, tokenFor, useTestDb } from "../helpers/testDb.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();

let w;
beforeEach(async () => {
  w = await seedWorld(); // Ludhiana (Roads A1, Water A2), Amritsar (Roads B1)
  w.admin = await seedUser("city_admin", { cityId: w.cityA._id });
  w.staff = await seedUser("staff", { cityId: w.cityA._id, departmentId: w.deptA1._id });
  w.head = await seedUser("dept_head", { cityId: w.cityA._id, departmentId: w.deptA1._id });
  await seedUser("staff", { cityId: w.cityA._id, departmentId: w.deptA2._id });
  w.otherStaff = await seedUser("staff", { cityId: w.cityB._id, departmentId: w.deptB1._id });
  w.root = await seedUser("super_admin");
});

const list = (user, query) =>
  request(app)
    .get("/api/admin/users")
    .query(query)
    .set(bearer(tokenFor(user)));
const emails = (res) => res.body.items.map((u) => u.email).sort();

describe("GET /api/admin/users?departmentId=", () => {
  it("lists only that department's people", async () => {
    const res = await list(w.admin, { departmentId: String(w.deptA1._id) });
    expect(res.status).toBe(200);
    expect(emails(res)).toEqual([w.head.email, w.staff.email].sort());
  });

  it("another city's department lists nobody for a city admin, everyone for a super admin", async () => {
    const mine = await list(w.admin, { departmentId: String(w.deptB1._id) });
    expect(mine.body.items).toEqual([]);
    const root = await list(w.root, { departmentId: String(w.deptB1._id) });
    expect(emails(root)).toEqual([w.otherStaff.email]);
  });

  it("refuses a malformed id", async () => {
    expect((await list(w.admin, { departmentId: "x" })).status).toBe(400);
  });
});
