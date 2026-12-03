// migrate:m7-indexes: dry run reports and changes nothing; --apply builds the username index and fills a
// handle for every user without one; a rerun is a no-op.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { useTestDb, seedUser } from "../helpers/testDb.js";
import { BlogPost } from "../../src/models/BlogPost.js";
import { Issue } from "../../src/models/Issue.js";
import { Post } from "../../src/models/Post.js";
import { User } from "../../src/models/User.js";
import { migrateM7Indexes } from "../../src/services/m7MigrationService.js";
import { USERNAME_RE } from "../../src/utils/username.js";

useTestDb();

const INDEX = "username_1";
const ESCALATED = "cityId_1_breachNotifiedStateOfficerAt_1"; // M7-STATE
const TAGS = "status_1_tags_1_createdAt_-1__id_-1"; // M7-BLOG
const HIDDEN = "status_1_createdAt_-1__id_-1"; // M7-INBOX
const indexNames = async () => (await User.collection.indexes()).map((i) => i.name);
const handles = async () => (await User.find({}, "username").lean()).map((u) => u.username);

describe("migrateM7Indexes", () => {
  beforeEach(async () => {
    await User.collection.dropIndex(INDEX).catch(() => {}); // production before M7
    await Issue.collection.dropIndex(ESCALATED).catch(() => {});
    await BlogPost.createCollection().catch(() => {});
    await BlogPost.collection.dropIndex(TAGS).catch(() => {});
    await Post.createCollection().catch(() => {});
    await Post.collection.dropIndex(HIDDEN).catch(() => {});
  });
  afterEach(async () => {
    await User.createIndexes();
    await Issue.createIndexes();
    await BlogPost.createIndexes();
    await Post.createIndexes();
  });

  it("dry run lists, --apply builds and fills, rerun changes nothing", async () => {
    await seedUser();
    await seedUser();
    await seedUser("citizen", {}, { username: "kept_name" });

    const dry = await migrateM7Indexes();
    expect(dry).toEqual({
      applied: false,
      missingIndexes: { User: [INDEX], Issue: [ESCALATED], BlogPost: [TAGS], Post: [HIDDEN] },
      usersWithoutUsername: 2,
      usernamesFilled: 0,
    });
    expect(await indexNames()).not.toContain(INDEX);
    expect(await User.collection.countDocuments({ username: { $exists: false } })).toBe(2);

    const done = await migrateM7Indexes({ apply: true });
    expect(done).toMatchObject({ applied: true, usersWithoutUsername: 2, usernamesFilled: 2 });
    expect(await indexNames()).toContain(INDEX);
    expect((await Issue.collection.indexes()).map((i) => i.name)).toContain(ESCALATED);
    expect((await BlogPost.collection.indexes()).map((i) => i.name)).toContain(TAGS);
    const all = await handles();
    expect(all).toContain("kept_name");
    for (const u of all) expect(u).toMatch(USERNAME_RE);
    expect(new Set(all).size).toBe(3);

    expect(await migrateM7Indexes()).toEqual({
      applied: false,
      missingIndexes: {},
      usersWithoutUsername: 0,
      usernamesFilled: 0,
    });
  });

  it("a taken suggestion is retried", async () => {
    await seedUser("citizen", {}, { username: "test_0000" });
    await seedUser();
    const seq = ["0000", "0001"];
    const r = await migrateM7Indexes({ apply: true, rand: () => seq.shift() });
    expect(r.usernamesFilled).toBe(1);
    expect((await handles()).sort()).toEqual(["test_0000", "test_0001"]);
  });
});
