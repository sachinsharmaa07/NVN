// Blog (M4-BLOG): public reads of published posts; blog:write for authorities; another's post is 404.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { useTestDb } from "../helpers/testDb.js";
import { as, seedIssueWorld } from "../helpers/issueWorld.js";
import { AuditLog } from "../../src/models/AuditLog.js";
import { Pincode } from "../../src/models/Pincode.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();
const MFA = { mfa: true };
const draft = {
  scope: "pincode",
  pincode: "144601",
  title: "Fixing potholes faster",
  excerpt: "How the Roads team clears reports.",
  body: "## What changed\n\nEvery pothole now goes straight to Roads.",
};

let w;
beforeEach(async () => {
  w = await seedIssueWorld();
  const base = { district: "Kapurthala", state: "Punjab", isServed: true, radiusM: 3000 };
  const at = { type: "Point", coordinates: [75.38, 31.38] };
  await Pincode.create([
    { ...base, pin: "144601", cityId: w.city._id, centroid: at },
    {
      ...base,
      pin: "411001",
      district: "Pune",
      state: "Maharashtra",
      cityId: w.city2._id,
      centroid: at,
    },
  ]);
});

describe("blog", () => {
  it("an admin drafts, publishes, and the public reads it; drafts stay private", async () => {
    const made = await as(app, w.admin, MFA).post("/api/admin/blog").send(draft);
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ status: "draft", publishedAt: null });
    expect(made.body.slug).toMatch(/^fixing-potholes-faster-[a-f0-9]{6}$/);

    expect((await request(app).get(`/api/blog/${made.body.slug}`)).status).toBe(404);
    expect((await request(app).get("/api/blog")).body.items).toEqual([]);

    const pub = await as(app, w.admin, MFA)
      .patch(`/api/admin/blog/${made.body.id}`)
      .send({ status: "published" });
    expect(pub.status).toBe(200);
    expect(pub.body.publishedAt).not.toBeNull();

    const list = await request(app).get("/api/blog");
    expect(list.headers["cache-control"]).toBe("public, max-age=60");
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).not.toHaveProperty("body");
    expect(list.body.items[0].author).toEqual({
      name: w.admin.name,
      role: "city_admin",
      username: null, // seeded before M7: no handle yet
    });
    const read = await request(app).get(`/api/blog/${made.body.slug}`);
    expect(read.body.body).toContain("What changed");

    const audit = await AuditLog.find({ targetType: "blog" }).sort({ at: 1 }).lean();
    expect(audit.map((a) => a.action)).toEqual(["blog.create", "blog.update"]);
    expect(JSON.stringify(audit)).not.toContain("potholes faster"); // never the title or body
  });

  it("a citizen or staff cannot write (403); another admin's post is 404; super_admin may edit", async () => {
    for (const who of [w.citizen, w.staff]) {
      expect((await as(app, who, MFA).post("/api/admin/blog").send(draft)).status).toBe(403);
    }
    const made = await as(app, w.admin, MFA).post("/api/admin/blog").send(draft);
    const other = await as(app, w.admin2, MFA)
      .patch(`/api/admin/blog/${made.body.id}`)
      .send({ title: "Taken over" });
    expect(other.status).toBe(404);
    expect((await as(app, w.admin2, MFA).get(`/api/admin/blog/${made.body.id}`)).status).toBe(404);
    const root = await as(app, w.root, MFA)
      .patch(`/api/admin/blog/${made.body.id}`)
      .send({ title: "Edited by root" });
    expect(root.status).toBe(200);
  });

  it("refuses unknown keys, an empty patch and a short body", async () => {
    const extra = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, authorId: String(w.root._id) });
    expect(extra.status).toBe(400);
    const short = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, body: "too short" });
    expect(short.status).toBe(400);
    const made = await as(app, w.admin, MFA).post("/api/admin/blog").send(draft);
    expect(
      (await as(app, w.admin, MFA).patch(`/api/admin/blog/${made.body.id}`).send({})).status,
    ).toBe(400);
  });

  it("scopes: a pincode post shows for that pincode, its state and everyone; a state post only nearby", async () => {
    const pub = { status: "published" };
    const local = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, ...pub });
    expect(local.body).toMatchObject({ scope: "pincode", pincode: "144601", stateCode: "PB" });
    const state = await as(app, w.state, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, ...pub, scope: "state", pincode: undefined, title: "Punjab roads" });
    expect(state.body).toMatchObject({ scope: "state", stateCode: "PB" });
    const india = await as(app, w.root, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, ...pub, scope: "india", pincode: undefined, title: "Nivaran is live" });
    expect(india.status).toBe(201);

    const titles = async (q) =>
      (await request(app).get(`/api/blog${q}`)).body.items.map((p) => p.title).sort();
    expect(await titles("?pincode=144601")).toEqual(
      ["Fixing potholes faster", "Nivaran is live", "Punjab roads"].sort(),
    );
    expect(await titles("?pincode=411001")).toEqual(["Nivaran is live"]);
    expect(await titles("?state=PB")).toEqual(["Nivaran is live", "Punjab roads"]);
    expect(await titles("")).toHaveLength(3);
  });

  it("refuses scopes outside the author's area", async () => {
    const india = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, scope: "india", pincode: undefined });
    expect(india.status).toBe(403);
    const otherCity = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, pincode: "411001" });
    expect(otherCity.status).toBe(404);
    const unknown = await as(app, w.admin, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, pincode: "999999" });
    expect(unknown.status).toBe(404);
  });

  it("keeps the area filter on the next page (cursor and area both apply)", async () => {
    const pub = { status: "published" };
    const statePost = (title) =>
      as(app, w.state, MFA)
        .post("/api/admin/blog")
        .send({ ...draft, ...pub, scope: "state", pincode: undefined, title });
    // Oldest to newest: Punjab one, the Pune-only post, Punjab two.
    await statePost("Punjab one");
    await as(app, w.admin2, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, ...pub, pincode: "411001", title: "Pune only post" });
    await statePost("Punjab two");
    const first = await request(app).get("/api/blog?pincode=144601&limit=1");
    const next = await request(app).get(
      `/api/blog?pincode=144601&limit=1&cursor=${first.body.nextCursor}`,
    );
    expect(first.body.items.map((p) => p.title)).toEqual(["Punjab two"]);
    expect(next.body.items.map((p) => p.title)).toEqual(["Punjab one"]);
  });

  it("deletes your own post (audited), not someone else's; shows state names", async () => {
    const made = await as(app, w.state, MFA)
      .post("/api/admin/blog")
      .send({ ...draft, status: "published", scope: "state", pincode: undefined });
    expect(made.body.stateName).toBe("Punjab");
    expect((await as(app, w.admin, MFA).delete(`/api/admin/blog/${made.body.id}`)).status).toBe(
      404,
    );
    expect((await as(app, w.state, MFA).delete(`/api/admin/blog/${made.body.id}`)).status).toBe(
      204,
    );
    expect((await request(app).get(`/api/blog/${made.body.slug}`)).status).toBe(404);
    expect(await AuditLog.exists({ action: "blog.delete" })).toBeTruthy();
  });
});
