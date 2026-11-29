// GET /api/pincodes/:pin/issues (M4-PUB): public, open only, nothing that identifies the reporter.
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { useTestDb } from "../helpers/testDb.js";
import { makeIssue, seedIssueWorld, HOUR } from "../helpers/issueWorld.js";
import { Pincode } from "../../src/models/Pincode.js";

const { createApp } = await import("../../src/app.js");

useTestDb();
const app = createApp();

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
  await Pincode.create({
    pin: "144601",
    district: "Kapurthala",
    state: "Punjab",
    cityId: w.city._id,
    isServed: true,
    centroid: { type: "Point", coordinates: [75.38, 31.38] },
    radiusM: 3000,
  });
});

describe("GET /api/pincodes/:pin/issues", () => {
  it("lists open issues newest first, without sign-in, with a coarse location", async () => {
    const t0 = Date.parse("2026-11-20T00:00:00Z");
    const a = await makeIssue(w, {
      createdAt: new Date(t0),
      location: { type: "Point", coordinates: [75.381234, 31.384567] },
    });
    const b = await makeIssue(w, { createdAt: new Date(t0 + HOUR), status: "in_progress" });
    await makeIssue(w, { createdAt: new Date(t0 + 2 * HOUR), status: "resolved" });
    await makeIssue(w, { createdAt: new Date(t0 + 3 * HOUR), status: "rejected" });
    await makeIssue(w, { createdAt: new Date(t0 + 4 * HOUR), pincode: "144602" });

    const res = await request(app).get("/api/pincodes/144601/issues");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=60");
    expect(res.body.items.map((i) => i.ticketId)).toEqual([b.ticketId, a.ticketId]);
    const row = res.body.items[1];
    expect(row.location).toEqual({ lat: 31.385, lng: 75.381 });
    for (const key of ["reporterId", "description", "timeline", "statusHistory", "version"])
      expect(row).not.toHaveProperty(key);
  });

  it("pages with a cursor and filters by category", async () => {
    const t0 = Date.parse("2026-11-20T00:00:00Z");
    const old = await makeIssue(w, { createdAt: new Date(t0) });
    const mid = await makeIssue(w, { createdAt: new Date(t0 + HOUR) });
    await makeIssue(w, { createdAt: new Date(t0 + 2 * HOUR), category: "garbage" });

    const first = await request(app).get("/api/pincodes/144601/issues?category=pothole&limit=1");
    expect(first.body.items.map((i) => i.ticketId)).toEqual([mid.ticketId]);
    const next = await request(app).get(
      `/api/pincodes/144601/issues?category=pothole&limit=1&cursor=${first.body.nextCursor}`,
    );
    expect(next.body.items.map((i) => i.ticketId)).toEqual([old.ticketId]);
  });

  it("is 404 for an unknown pincode (not cached) and 400 for a bad pin or query", async () => {
    const unknown = await request(app).get("/api/pincodes/999999/issues");
    expect(unknown.status).toBe(404);
    expect(unknown.headers["cache-control"]).not.toBe("public, max-age=60");
    for (const url of ["/api/pincodes/12/issues", "/api/pincodes/144601/issues?limit=51&x=1"]) {
      expect((await request(app).get(url)).status).toBe(400);
    }
  });

  it("GET /api/open-issues lists open issues across pincodes, newest first", async () => {
    const t0 = Date.parse("2026-11-20T00:00:00Z");
    const a = await makeIssue(w, { createdAt: new Date(t0) });
    const b = await makeIssue(w, { createdAt: new Date(t0 + HOUR), pincode: "144602" });
    await makeIssue(w, { createdAt: new Date(t0 + 2 * HOUR), status: "closed" });
    const res = await request(app).get("/api/open-issues");
    expect(res.status).toBe(200);
    expect(res.body.items.map((i) => i.ticketId)).toEqual([b.ticketId, a.ticketId]);
    expect(res.body.items[0]).not.toHaveProperty("reporterId");
  });

  it("hides phone numbers and plates in public titles (m5 step 02)", async () => {
    await makeIssue(w, { title: "Car PB 08 AB 1234 on drain, call 9876543210" });
    const res = await request(app).get("/api/pincodes/144601/issues");
    expect(res.body.items[0].title).toBe("Car [hidden] on drain, call [hidden]");
  });

  it("shows a photo only when the reporter opted in (M5-PHOTO)", async () => {
    const photo = [{ publicId: "nivaran/test/reports/p1", width: 10, height: 10 }];
    await makeIssue(w, { photos: photo, createdAt: new Date(Date.parse("2026-11-20T00:00:00Z")) });
    await makeIssue(w, { photos: photo, photosPublic: true });
    const res = await request(app).get("/api/pincodes/144601/issues");
    expect(res.body.items[0].photo).toMatch(/nivaran\/test\/reports\/p1$/);
    expect(res.body.items[1].photo).toBeNull();
  });
});
