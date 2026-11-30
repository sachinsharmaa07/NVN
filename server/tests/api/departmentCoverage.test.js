// M6-AREA admin API: a city's pincode list, a department's areas (read and replace), areaCount in city settings.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, seedIssueWorld } from "../helpers/issueWorld.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");
const { Pincode } = await import("../../src/models/Pincode.js");
const { CategoryMapping } = await import("../../src/models/CategoryMapping.js");
const { AuditLog } = await import("../../src/models/AuditLog.js");

useTestDb();
useFakeAuth0();
const app = createApp();

const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};
const centroid = { type: "Point", coordinates: [75.38, 31.38] };

let w;
beforeEach(async () => {
  w = await seedIssueWorld(); // Kapurthala: Roads, Water; Pune: Roads
  const served = {
    district: "Kapurthala",
    state: "Punjab",
    isServed: true,
    centroid,
    radiusM: 4000,
  };
  await Pincode.create([
    {
      ...served,
      pin: "144601",
      cityId: w.city._id,
      localities: ["Model Town", "Bus Stand", "Mall Road", "Civil Lines"],
    },
    { ...served, pin: "144602", cityId: w.city._id, localities: ["Sultanpur Lodhi"] },
    { ...served, pin: "144701", cityId: w.city._id, localities: ["Begowal"] },
    { pin: "144603", district: "Kapurthala", state: "Punjab", cityId: w.city._id }, // not served
    { ...served, pin: "411001", district: "Pune", state: "Maharashtra", cityId: w.city2._id },
  ]);
});

const pincodes = (user, query = {}) =>
  as(app, user).get("/api/admin/city-settings/pincodes").query(query);
const read = (user, id = w.roads._id) => as(app, user).get(`/api/admin/departments/${id}/coverage`);
const put = (user, body, id = w.roads._id) =>
  as(app, user).put(`/api/admin/departments/${id}/coverage`).send(body);

describe("GET /api/admin/city-settings/pincodes", () => {
  it("lists the city's served pincodes in pin order, three localities each, with a pin cursor", async () => {
    const first = await pincodes(w.admin, { limit: 2 });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      items: [
        { pin: "144601", localities: ["Model Town", "Bus Stand", "Mall Road"] },
        { pin: "144602", localities: ["Sultanpur Lodhi"] },
      ],
      nextCursor: "144602",
    });
    const next = await pincodes(w.admin, { limit: 2, cursor: "144602" });
    expect(next.body).toEqual({
      items: [{ pin: "144701", localities: ["Begowal"] }],
      nextCursor: null,
    });
  });

  it("searches by pin prefix or locality prefix", async () => {
    expect((await pincodes(w.admin, { q: "1447" })).body.items.map((p) => p.pin)).toEqual([
      "144701",
    ]);
    expect((await pincodes(w.admin, { q: "sultan" })).body.items.map((p) => p.pin)).toEqual([
      "144602",
    ]);
  });

  it("is the admin's own city only; a super admin names one", async () => {
    const other = await pincodes(w.admin, { cityId: String(w.city2._id) });
    expect(other.status).toBe(404);
    expect(other.body).toEqual(NOT_FOUND);
    const root = await pincodes(w.root, { cityId: String(w.city2._id) });
    expect(root.body.items.map((p) => p.pin)).toEqual(["411001"]);
  });

  it("refuses bad queries and roles without user:promote", async () => {
    expect((await pincodes(w.admin, { cursor: "abc" })).status).toBe(400);
    expect((await pincodes(w.admin, { q: "a[b" })).status).toBe(400);
    expect((await pincodes(w.admin, { limit: 51 })).status).toBe(400);
    expect((await pincodes(w.head)).status).toBe(403);
  });
});

describe("PUT /api/admin/departments/:id/coverage", () => {
  const areas = [
    { category: "pothole", pincodes: ["144602", "144601"] },
    { category: "garbage", pincodes: ["144602"] },
  ];

  it("replaces the areas, routes them, and audits before and after", async () => {
    const res = await put(w.admin, { areas });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      departmentId: String(w.roads._id),
      areas: [
        { category: "pothole", pincodes: ["144601", "144602"] },
        { category: "garbage", pincodes: ["144602"] },
      ],
      moved: [],
    });
    expect((await read(w.admin)).body.areas).toEqual(res.body.areas);

    const again = await put(w.admin, { areas: [{ category: "pothole", pincodes: ["144701"] }] });
    expect(again.body.areas).toEqual([{ category: "pothole", pincodes: ["144701"] }]);
    expect(await CategoryMapping.countDocuments({ departmentId: w.roads._id })).toBe(1);

    const rows = await AuditLog.find({ action: "department.coverage" }).sort({ at: 1 }).lean();
    expect(rows).toHaveLength(2);
    expect(String(rows[1].cityId)).toBe(String(w.city._id));
    expect(rows[1].before).toEqual({
      areas: { pothole: ["144601", "144602"], garbage: ["144602"] },
    });
    expect(rows[1].after).toEqual({ areas: { pothole: ["144701"] } });
  });

  it("moves a pair another department held, and audits that department too", async () => {
    await put(w.admin, { areas: [{ category: "pothole", pincodes: ["144601", "144602"] }] });
    const res = await put(
      w.admin,
      { areas: [{ category: "pothole", pincodes: ["144602"] }] },
      w.water._id,
    );
    expect(res.body.moved).toEqual([
      { category: "pothole", pincode: "144602", fromDepartmentId: String(w.roads._id) },
    ]);
    expect((await read(w.admin)).body.areas).toEqual([
      { category: "pothole", pincodes: ["144601"] },
    ]);
    const loser = await AuditLog.findOne({ action: "department.coverage", targetId: w.roads._id })
      .sort({ at: -1 })
      .lean();
    expect(loser.before).toEqual({ areas: { pothole: ["144601", "144602"] } });
    expect(loser.after).toEqual({ areas: { pothole: ["144601"] } });
  });

  it("an empty set clears the areas", async () => {
    await put(w.admin, { areas });
    const res = await put(w.admin, { areas: [] });
    expect(res.body.areas).toEqual([]);
    expect(await CategoryMapping.countDocuments({ departmentId: w.roads._id })).toBe(0);
  });

  it("refuses a pincode outside the city or not served, and writes nothing", async () => {
    for (const pin of ["411001", "144603", "560001"]) {
      const res = await put(w.admin, { areas: [{ category: "pothole", pincodes: [pin] }] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("PINCODE_NOT_IN_CITY");
    }
    expect(await CategoryMapping.countDocuments()).toBe(0);
    expect(await AuditLog.countDocuments({ action: "department.coverage" })).toBe(0);
  });

  it("refuses other, repeats, too many pairs and extra keys", async () => {
    const bad = [
      { areas: [{ category: "other", pincodes: ["144601"] }] },
      { areas: [{ category: "pothole", pincodes: ["144601", "144601"] }] },
      { areas: [...areas, { category: "pothole", pincodes: ["144701"] }] },
      {
        areas: [
          {
            category: "pothole",
            pincodes: Array.from({ length: 301 }, (_, i) => String(110001 + i)),
          },
        ],
      },
      { areas, version: 1 },
    ];
    for (const body of bad) expect((await put(w.admin, body)).status).toBe(400);
  });

  it("is 404 for another city's department (same body as missing), 403 without user:promote", async () => {
    const other = await put(w.admin, { areas: [] }, w.roads2._id);
    expect(other.status).toBe(404);
    expect(other.body).toEqual(NOT_FOUND);
    expect((await read(w.admin, w.roads2._id)).body).toEqual(NOT_FOUND);
    expect((await put(w.admin, { areas: [] }, "0".repeat(24))).body).toEqual(NOT_FOUND);
    expect((await put(w.head, { areas: [] })).status).toBe(403);
    expect((await read(w.staff)).status).toBe(403);
    const root = await put(
      w.root,
      { areas: [{ category: "pothole", pincodes: ["411001"] }] },
      w.roads2._id,
    );
    expect(root.status).toBe(200);
  });
});

describe("GET /api/admin/city-settings areaCount", () => {
  it("counts the area rows per category", async () => {
    await put(w.admin, { areas: [{ category: "pothole", pincodes: ["144601", "144602"] }] });
    const res = await as(app, w.admin).get("/api/admin/city-settings");
    const byCat = Object.fromEntries(res.body.categories.map((c) => [c.category, c.areaCount]));
    expect(byCat).toMatchObject({ pothole: 2, garbage: 0, other: 0 });
  });
});
