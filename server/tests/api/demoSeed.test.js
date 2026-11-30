// seed:demo (M6-SEED) on the test database with Cloudinary stubbed: dry run, apply, rerun, remove.
import { readFileSync } from "node:fs";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useTestDb, seedUser } from "../helpers/testDb.js";

const { seedDemo } = await import("../../src/services/demoSeedService.js");
const { removeDemo } = await import("../../src/services/demoSeedRemove.js");
const content = await import("../../scripts/seed/content.js");
const { City } = await import("../../src/models/City.js");
const { Pincode } = await import("../../src/models/Pincode.js");
const { Department } = await import("../../src/models/Department.js");
const { CategoryMapping } = await import("../../src/models/CategoryMapping.js");
const { User } = await import("../../src/models/User.js");
const { Issue } = await import("../../src/models/Issue.js");
const { Post } = await import("../../src/models/Post.js");
const { Flag } = await import("../../src/models/Flag.js");
const { Support } = await import("../../src/models/Support.js");
const { BlogPost } = await import("../../src/models/BlogPost.js");
const { TRANSITIONS } = await import("../../src/utils/issueStateMachine.js");

useTestDb();

const images = JSON.parse(readFileSync(new URL("../../scripts/seed/images.json", import.meta.url)));
const PLACES = content.PLACES.filter((p) => ["110001", "400001"].includes(p.pin)); // Delhi (flagged post), Mumbai (area)
const NOW = new Date("2026-11-30T06:30:00Z");

/** Commons answers a thumbnail (429 once, to exercise the backoff); Cloudinary answers its public_id. */
const cloudinary = () => {
  let limited = false;
  return vi.fn(async (url, init = {}) => {
    if (String(url).startsWith("https://upload.wikimedia.org/")) {
      expect(url).toMatch(/\/thumb\/.+\/1280px-/);
      expect(init.headers["User-Agent"]).toMatch(/^NivaranDemoSeed/);
      if (!limited) {
        limited = true;
        return new Response("slow down", { status: 429 });
      }
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        headers: { "content-type": "image/jpeg" },
      });
    }
    if (init.method === "DELETE") {
      return new Response(JSON.stringify({ deleted: { a: "deleted", b: "deleted" } }));
    }
    const body = new URLSearchParams(init.body);
    expect(body.get("file")).toBe("data:image/jpeg;base64,/9j/");
    expect(body.get("overwrite")).toBe("false");
    expect(body.get("tags")).toBe("nivaran_demo");
    const publicId = `${body.get("folder")}/${body.get("public_id")}`;
    return new Response(JSON.stringify({ public_id: publicId, width: 1200, height: 900 }));
  });
};

const run = (over = {}) =>
  seedDemo({
    apply: true,
    places: PLACES,
    images,
    content,
    now: NOW,
    fetchImpl: cloudinary(),
    pauseMs: 0, // no real waiting between photos in tests
    ...over,
  });

beforeEach(async () => {
  const base = { status: "active" };
  const [delhi, mumbai] = await City.create([
    { ...base, name: "Central Delhi", code: "DL-CENTRAL-DELHI", stateCode: "DL" },
    { ...base, name: "Mumbai", code: "MH-MUMBAI", stateCode: "MH" },
  ]);
  const served = (pin, cityId, [lng, lat]) => ({
    pin,
    cityId,
    district: "x",
    state: "x",
    isServed: true,
    centroid: { type: "Point", coordinates: [lng, lat] },
    radiusM: 3000,
  });
  await Pincode.create([
    served("110001", delhi._id, [77.22, 28.63]),
    served("400001", mumbai._id, [72.835, 18.94]),
  ]);
});

describe("seed:demo", () => {
  it("refuses production unless told, and a dry run writes nothing", async () => {
    await expect(run({ nodeEnv: "production" })).rejects.toThrow(/production/);
    const dry = await run({ apply: false });
    expect(dry).toMatchObject({ applied: false, places: 2, issues: 10, photos: images.length });
    expect(await User.countDocuments()).toBe(0);
    expect(await Issue.countDocuments()).toBe(0);
  });

  it("seeds people, issues in many states with legal histories, posts and blog, then adds nothing on a rerun", async () => {
    const first = await run();
    expect(first).toMatchObject({
      applied: true,
      places: 2,
      photos: images.length,
      blog: 7,
      posts: 5,
      flags: 3,
    });
    const issues = await Issue.find().lean();
    expect(issues).toHaveLength(10);
    for (const issue of issues) {
      await Issue.hydrate(issue).validate(); // every field the model checks
      const steps = issue.statusHistory.map((h) => h.status);
      expect(steps[0]).toBe("submitted");
      for (let s = 1; s < steps.length; s += 1)
        expect(TRANSITIONS[steps[s - 1]]).toHaveProperty(steps[s]);
      expect(steps.at(-1)).toBe(issue.status);
      expect(issue.photos[0].publicId).toMatch(/^nivaran\/test\/reports\/demo_/);
    }
    expect(new Set(issues.map((i) => i.status)).size).toBeGreaterThanOrEqual(5);
    expect(issues.some((i) => i.slaState === "breached")).toBe(true);

    // M6-AREA: Mumbai's pothole in 400001 went to Roads South, which has its own crew.
    const south = await Department.findOne({ code: "ROADS_S" }).lean();
    const pothole = issues.find((i) => i.pincode === "400001" && i.category === "pothole");
    expect(String(pothole.departmentId)).toBe(String(south._id));
    expect(await User.exists({ departmentId: south._id, role: "staff" })).toBeTruthy();

    // Demo people can never sign in or be mailed.
    const people = await User.find().lean();
    expect(
      people.every(
        (u) => u.auth0Ids[0].startsWith("demo|") && u.email.endsWith("@example.invalid"),
      ),
    ).toBe(true);
    expect(people.every((u) => u.emailNotifications === false)).toBe(true);

    expect(await Post.countDocuments({ status: "hidden", flagCount: 3 })).toBe(1);
    expect(await Support.countDocuments()).toBeGreaterThan(0);
    const blog = await BlogPost.findOne({ slug: "kerala-sort-your-waste" }).lean();
    expect(blog.coverPublicId).toMatch(/^nivaran\/test\/blog\/demo_/);
    expect(blog.body).toMatch(/Photo: .+, CC BY-SA 4\.0, Wikimedia Commons/);

    const counts = async () =>
      Promise.all([User, Issue, Post, Flag, Support, BlogPost].map((m) => m.countDocuments()));
    const before = await counts();
    expect(await run()).toMatchObject({ places: 0, blog: 0 });
    expect(await counts()).toEqual(before);
  });

  it("--remove deletes only demo data and its photos, and keeps a real resident's report", async () => {
    await run();
    const realUser = await seedUser("citizen");
    const mumbai = await City.findOne({ code: "MH-MUMBAI" }).lean();
    const demoCrew = await User.findOne({ role: "staff", cityId: mumbai._id }).lean();
    const real = (await Issue.find({ pincode: "400001" }).lean())[0];
    const kept = await Issue.create({
      ...real,
      _id: undefined,
      ticketId: "NIV-2026-999999",
      reporterId: realUser._id,
      idempotencyKey: "real-1",
      assigneeId: demoCrew.departmentId?.equals(real.departmentId) ? demoCrew._id : null,
    });

    const dry = await removeDemo({ area: content.AREA_DEPARTMENT });
    expect(dry).toMatchObject({ applied: false, issues: 10, blogPosts: 7 });
    expect(await Issue.countDocuments()).toBe(11);

    const done = await removeDemo({
      apply: true,
      area: content.AREA_DEPARTMENT,
      fetchImpl: cloudinary(),
    });
    expect(done).toMatchObject({ applied: true, issues: 10, photos: 2 });
    expect(await User.countDocuments({ auth0Ids: /^demo\|/ })).toBe(0);
    expect(await Post.countDocuments()).toBe(0);
    expect(await BlogPost.countDocuments()).toBe(0);
    expect(await Flag.countDocuments()).toBe(0);
    const survivor = await Issue.findById(kept._id).lean();
    expect(survivor.assigneeId).toBeNull();
    expect(await User.exists({ _id: realUser._id })).toBeTruthy();
    // The real report sits in Roads South only if that's where its copy came from; then the department stays.
    const southLeft = await Department.exists({ code: "ROADS_S" });
    expect(Boolean(southLeft)).toBe(
      String(survivor.departmentId) === String(real.departmentId) && done.areaDepartment === 0,
    );
    if (!southLeft) expect(await CategoryMapping.countDocuments({ pincode: "400001" })).toBe(0);
  });
});
