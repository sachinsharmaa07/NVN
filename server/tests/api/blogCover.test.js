// Blog cover images (M5-COVER): signed into their own folder, checked like report photos, alt text required.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, seedIssueWorld } from "../helpers/issueWorld.js";
import { Pincode } from "../../src/models/Pincode.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();
const MFA = { mfa: true };
const COVER = "nivaran/test/blog/cover123";
// A city admin writes for a pincode in their city (M4-SCOPE).
const post = {
  scope: "pincode",
  pincode: "144601",
  title: "Fixing potholes faster",
  body: "## What changed\n\nEvery pothole now goes straight to Roads.",
  status: "published",
};

// Cloudinary's Admin API knows our cover; anything else is a 404.
const cloudinaryHas = (asset) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      url.endsWith(COVER)
        ? new Response(JSON.stringify(asset), { status: 200 })
        : new Response("{}", { status: 404 }),
    ),
  );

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
  cloudinaryHas({ bytes: 1000, format: "jpg", width: 1600, height: 900 });
});
afterEach(() => vi.unstubAllGlobals());

describe("blog covers", () => {
  it("signs into the blog folder for blog:write only", async () => {
    const res = await as(app, w.admin, MFA).post("/api/uploads/sign-blog").send({});
    expect(res.status).toBe(200);
    expect(res.body.folder).toBe("nivaran/test/blog");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect((await as(app, w.reporter).post("/api/uploads/sign-blog").send({})).status).toBe(403);
  });

  it("a post with a checked cover and alt text shows both; removing it clears them", async () => {
    const made = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...post, coverPublicId: COVER, coverAlt: "A filled pothole on Mall Road" });
    expect(made.status).toBe(201);
    expect(made.body.cover).toEqual({
      url: expect.stringContaining(COVER),
      alt: "A filled pothole on Mall Road",
    });
    const list = await request(app).get("/api/blog?pincode=144601");
    expect(list.body.items[0].cover.alt).toBe("A filled pothole on Mall Road");

    const off = await as(app, w.admin, MFA)
      .patch(`/api/admin/blog/${made.body.id}`)
      .send({ coverPublicId: null });
    expect(off.status).toBe(200);
    expect(off.body.cover).toBeNull();
  });

  it("refuses a cover without alt text, from the reports folder, or unknown to Cloudinary", async () => {
    const send = (extra) =>
      as(app, w.admin, MFA)
        .post("/api/admin/blog")
        .send({ ...post, ...extra });
    expect((await send({ coverPublicId: COVER })).status).toBe(400);
    const reports = await send({ coverPublicId: "nivaran/test/reports/x1", coverAlt: "A street" });
    expect(reports.status).toBe(400);
    const unknown = await send({ coverPublicId: "nivaran/test/blog/nope", coverAlt: "A street" });
    expect(unknown.status).toBe(400);
  });
});
