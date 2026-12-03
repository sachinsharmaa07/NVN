// M7-INBOX: "Needs you" counts per role and scope on GET /api/admin/overview, and a city's setup checklist.
import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { seedUser, useTestDb } from "../helpers/testDb.js";
import { HOUR, as, makeIssue, seedIssueWorld } from "../helpers/issueWorld.js";
import { CategoryMapping } from "../../src/models/CategoryMapping.js";
import { Comment } from "../../src/models/Comment.js";
import { Issue } from "../../src/models/Issue.js";
import { Post } from "../../src/models/Post.js";
import { SlaPolicy } from "../../src/models/SlaPolicy.js";
import { StaffInvite } from "../../src/models/StaffInvite.js";
import { CATEGORIES } from "../../src/utils/categories.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
const app = createApp();
const DAY = 24 * HOUR;

let w;
beforeEach(async () => {
  w = await seedIssueWorld(); // Kapurthala (PB): Roads (staff, head), Water (waterStaff); Pune (MH): Roads
  await Promise.all([Post.deleteMany({}), Comment.deleteMany({}), StaffInvite.deleteMany({})]);
  await CategoryMapping.deleteMany({});
});

const overview = async (user, qs = "") =>
  (await as(app, user).get(`/api/admin/overview${qs}`)).body;
const needs = async (user) =>
  Object.fromEntries((await overview(user)).needsYou.map((r) => [r.kind, r.count]));
const pune = () => ({ cityId: w.city2._id, departmentId: w.roads2._id });

async function seedWork() {
  await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
  await makeIssue(w, { status: "assigned", slaState: "breached" });
  await makeIssue(w, {
    status: "in_progress",
    slaState: "breached",
    breachNotifiedStateOfficerAt: new Date(),
  });
  await makeIssue(w, { status: "closed", slaState: "breached" }); // finished: needs nobody
  await makeIssue(w, { ...pune(), slaState: "breached" });
  const text = {
    authorId: w.citizen._id,
    title: "Hidden notice",
    body: "Hidden notice body text.",
  };
  for (const cityId of [w.city._id, w.city2._id]) {
    await Post.create({ ...text, cityId, pincode: "144601", status: "hidden" });
  }
  const postId = new mongoose.Types.ObjectId();
  await Comment.create({
    postId,
    cityId: w.city._id,
    authorId: w.citizen._id,
    body: "Hidden",
    status: "hidden",
  });
  const invite = (email, inDays) =>
    StaffInvite.create({
      email,
      role: "staff",
      cityId: w.city._id,
      departmentId: w.roads._id,
      invitedBy: w.admin._id,
      invitedByRole: "city_admin",
      expiresAt: new Date(Date.now() + inDays * DAY),
    });
  await invite("soon@example.com", 2);
  await invite("later@example.com", 10);
}

describe("needs you", () => {
  it("is empty when nothing waits, and a row goes once its work is done", async () => {
    expect((await overview(w.admin)).needsYou).toEqual([]);
    await makeIssue(w, { departmentId: null, queue: "triage", category: "other" });
    expect(await needs(w.admin)).toEqual({ triage: 1 });
    await Issue.updateMany({}, { $set: { status: "rejected" } });
    expect((await overview(w.admin)).needsYou).toEqual([]);
  });

  it("counts each viewer's own area and only what they can act on", async () => {
    await seedWork();
    expect(await needs(w.admin)).toEqual({
      triage: 1,
      breached: 2,
      flaggedPosts: 1,
      flaggedComments: 1,
      invites: 1,
    });
    expect(await needs(w.head)).toEqual({ triage: 1, breached: 2 });
    expect(await needs(w.state)).toEqual({ escalated: 1, triage: 1, breached: 2 }); // PB only
    // super_admin: read-only on issues, so none of those; moderation and invites everywhere.
    expect(await needs(w.root)).toEqual({ flaggedPosts: 2, flaggedComments: 1, invites: 1 });
    // Opening one city changes the numbers on the page, not what needs the viewer.
    expect((await overview(w.root, `?cityId=${w.city2._id}`)).needsYou).toHaveLength(3);
  });
});

describe("city setup checklist", () => {
  const done = async (user, qs) =>
    Object.fromEntries((await overview(user, qs)).setup.map((s) => [s.key, s.done]));

  it("each item flips as the city is set up", async () => {
    await SlaPolicy.deleteMany({});
    expect(await done(w.admin)).toEqual({ categories: false, heads: false, hours: false });
    for (const category of CATEGORIES.filter((c) => c !== "other")) {
      await CategoryMapping.create({
        cityId: w.city._id,
        category,
        departmentId: w.roads._id,
        queue: "department",
      });
    }
    expect((await done(w.admin)).categories).toBe(true);
    await seedUser("dept_head", { cityId: w.city._id, departmentId: w.water._id });
    expect((await done(w.admin)).heads).toBe(true);
    for (const category of CATEGORIES) {
      await SlaPolicy.create({ category, cityId: null, respondHours: 24, resolveHours: 48 });
    }
    expect(await done(w.admin)).toEqual({ categories: true, heads: true, hours: true });
  });

  it("is for one city and people who can finish it", async () => {
    expect((await overview(w.head)).setup).toBeNull();
    expect((await overview(w.state)).setup).toBeUndefined(); // a list of cities
    expect((await overview(w.state, `?cityId=${w.city._id}`)).setup).toBeNull();
    expect((await overview(w.root, `?cityId=${w.city._id}`)).setup).toHaveLength(3);
  });
});
