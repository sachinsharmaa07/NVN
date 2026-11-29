// m5 step 09: POST /api/pincodes/locate and GET /api/open-issues?bbox=.
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { useTestDb } from "../helpers/testDb.js";
import { makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { Pincode } from "../../src/models/Pincode.js";

const { createApp } = await import("../../src/app.js");
useTestDb();
const app = createApp();

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
  await Pincode.syncIndexes(); // the centroid 2dsphere index $nearSphere needs
  const square = (lng, lat, d) => ({
    type: "Polygon",
    coordinates: [
      [
        [lng - d, lat - d],
        [lng + d, lat - d],
        [lng + d, lat + d],
        [lng - d, lat + d],
        [lng - d, lat - d],
      ],
    ],
  });
  const base = { district: "Kapurthala", state: "Punjab", cityId: w.city._id, isServed: true };
  await Pincode.create([
    {
      ...base,
      pin: "144601",
      centroid: { type: "Point", coordinates: [75.38, 31.38] },
      radiusM: 3000,
      boundary: square(75.38, 31.38, 0.01),
      boundarySource: "manual",
    },
    {
      ...base,
      pin: "144401",
      centroid: { type: "Point", coordinates: [75.77, 31.22] },
      radiusM: 4000,
    },
  ]);
});

const locate = (lat, lng) => request(app).post("/api/pincodes/locate").send({ lat, lng });

describe("POST /api/pincodes/locate", () => {
  it("finds the polygon that contains the spot (exact)", async () => {
    const res = await locate(31.381, 75.381);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toMatchObject({
      pin: "144601",
      served: true,
      precision: "exact",
      state: "Punjab",
    });
  });

  it("falls back to the nearest centroid whose radius covers it (approx)", async () => {
    expect((await locate(31.23, 75.78)).body).toMatchObject({ pin: "144401", precision: "approx" });
  });

  it("is 404 far from everything and 400 for bad input", async () => {
    expect((await locate(12.97, 77.59)).status).toBe(404);
    expect((await request(app).post("/api/pincodes/locate").send({ lat: "x" })).status).toBe(400);
  });
});

describe("GET /api/open-issues?bbox", () => {
  it("returns only issues inside the box", async () => {
    const inside = await makeIssue(w);
    await makeIssue(w, { location: { type: "Point", coordinates: [77.59, 12.97] } });
    const res = await request(app).get("/api/open-issues?bbox=75.3,31.3,75.5,31.5");
    expect(res.status).toBe(200);
    expect(res.body.items.map((i) => i.ticketId)).toEqual([inside.ticketId]);
    expect((await request(app).get("/api/open-issues?bbox=75,31,74,32")).status).toBe(400);
  });
});
