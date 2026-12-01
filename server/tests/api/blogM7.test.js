// M7-BLOG and M7-EMBED: topic tags and the tag filter, reading time, an author's public page, and the
// limit on ticket cards in one post.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { rawUpdate, useTestDb } from "../helpers/testDb.js";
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
const NOT_FOUND = {
  error: { code: "NOT_FOUND", message: "The requested resource was not found." },
};

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
  await Pincode.create({
    pin: "144601",
    district: "Kapurthala",
    state: "Punjab",
    isServed: true,
    radiusM: 3000,
    cityId: w.city._id,
    centroid: { type: "Point", coordinates: [75.38, 31.38] },
  });
  await rawUpdate(w.admin, { username: "kpt_admin_1" });
  await rawUpdate(w.state, { username: "ravi_officer" });
});

const post = (user, over = {}) =>
  as(app, user, MFA)
    .post("/api/admin/blog")
    .send({
      scope: "pincode",
      pincode: "144601",
      title: "Fixing potholes faster",
      body: "## What changed\n\nEvery pothole now goes straight to Roads.",
      status: "published",
      ...over,
    });
const list = (qs = "") => request(app).get(`/api/blog${qs}`);
const titles = (res) => res.body.items.map((p) => p.title);

describe("tags (M7-BLOG)", () => {
  it("are saved, returned, and changed by an edit", async () => {
    const made = await post(w.admin, { tags: ["pothole", "fixed"] });
    expect(made.status).toBe(201);
    expect(made.body.tags).toEqual(["pothole", "fixed"]);
    const edited = await as(app, w.admin, MFA)
      .patch(`/api/admin/blog/${made.body.id}`)
      .send({ tags: ["guide"] });
    expect(edited.body.tags).toEqual(["guide"]);
    expect((await post(w.admin)).body.tags).toEqual([]); // none is fine
  });

  it.each([
    ["four tags", ["pothole", "garbage", "guide", "update"]],
    ["a repeat", ["guide", "guide"]],
    ["an unknown tag", ["cricket"]],
    ["other, which is not a topic", ["other"]],
  ])("refuses %s with 400", async (_name, tags) => {
    const res = await post(w.admin, { tags });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("?tag= filters the list, alone and with an area; page 2 keeps both", async () => {
    await post(w.admin, { title: "Old pothole news", tags: ["pothole"] });
    await post(w.admin, { title: "Garbage days", tags: ["garbage"] });
    await post(w.admin, { title: "New pothole news", tags: ["pothole", "update"] });
    await post(w.root, { scope: "india", title: "India pothole guide", tags: ["pothole"] });
    expect(titles(await list("?tag=garbage"))).toEqual(["Garbage days"]);
    expect(titles(await list("?tag=pothole&pincode=144601"))).toEqual([
      "India pothole guide",
      "New pothole news",
      "Old pothole news",
    ]);
    const first = await list("?tag=pothole&pincode=144601&limit=2");
    expect(titles(first)).toEqual(["India pothole guide", "New pothole news"]);
    const next = await list(`?tag=pothole&pincode=144601&limit=2&cursor=${first.body.nextCursor}`);
    expect(titles(next)).toEqual(["Old pothole news"]);
    expect((await list("?tag=nope")).status).toBe(400);
  });

  it("?scope=india lists only India-wide posts, and can't be mixed with an area", async () => {
    await post(w.admin, { title: "Kapurthala news" });
    await post(w.root, { scope: "india", title: "News for India", tags: ["update"] });
    expect(titles(await list("?scope=india"))).toEqual(["News for India"]);
    expect(titles(await list("?scope=india&tag=pothole"))).toEqual([]);
    expect((await list("?scope=india&pincode=144601")).status).toBe(400);
  });
});

describe("reading time", () => {
  it("is on every row, at least a minute", async () => {
    const long = Array.from({ length: 600 }, () => "word").join(" ");
    await post(w.admin, { title: "A long read", body: long });
    await post(w.admin, { title: "A short note" });
    const rows = (await list()).body.items;
    expect(Object.fromEntries(rows.map((p) => [p.title, p.readingMinutes]))).toEqual({
      "A long read": 3,
      "A short note": 1,
    });
  });
});

describe("GET /api/blog/authors/:username", () => {
  it("is the author's published posts, with who they are and where they speak for", async () => {
    await post(w.admin, { title: "Published by the admin" });
    await post(w.admin, { title: "A draft", status: "draft" });
    await post(w.root, { scope: "india", title: "Someone else's" });
    const res = await request(app).get("/api/blog/authors/KPT_ADMIN_1"); // any case
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=60");
    expect(res.body.author).toEqual({
      username: "kpt_admin_1",
      name: w.admin.name,
      role: "city_admin",
      area: "Kapurthala",
    });
    expect(titles(res)).toEqual(["Published by the admin"]);
    expect(JSON.stringify(res.body)).not.toContain(w.admin.email);
  });

  it("a state desk's area is its state", async () => {
    const res = await request(app).get("/api/blog/authors/ravi_officer");
    expect(res.body.author).toMatchObject({ role: "state_officer", area: "Punjab" });
    expect(res.body.items).toEqual([]);
  });

  it("an unknown handle, or someone who can't write the blog, is the same 404", async () => {
    await rawUpdate(w.citizen, { username: "asha_k7f2" });
    const unknown = await request(app).get("/api/blog/authors/nobody_here");
    const citizen = await request(app).get("/api/blog/authors/asha_k7f2");
    expect(unknown.status).toBe(404);
    expect(unknown.body).toEqual(NOT_FOUND);
    expect(citizen.body).toEqual(unknown.body);
    expect((await request(app).get("/api/blog/authors/1bad")).status).toBe(400);
  });
});

describe("ticket cards (M7-EMBED)", () => {
  const ids = (n) =>
    Array.from({ length: n }, (_, i) => `NIV-2026-${String(i + 1).padStart(6, "0")}`).join("\n\n");

  it("six are fine; a seventh is 422 TOO_MANY_EMBEDS, on create and on edit", async () => {
    const six = await post(w.admin, { body: `Fixed this week:\n\n${ids(6)}` });
    expect(six.status).toBe(201);
    const seven = await post(w.admin, { body: `Fixed this week:\n\n${ids(7)}` });
    expect(seven.status).toBe(422);
    expect(seven.body.error.code).toBe("TOO_MANY_EMBEDS");
    const edit = await as(app, w.admin, MFA)
      .patch(`/api/admin/blog/${six.body.id}`)
      .send({ body: `Fixed this week:\n\n${ids(7)}` });
    expect(edit.status).toBe(422);
  });
});
