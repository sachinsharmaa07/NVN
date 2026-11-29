// migrate:m4-indexes: dry run builds nothing; --apply builds the M4 indexes; a rerun is a no-op.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { useTestDb } from "../helpers/testDb.js";
import { BlogPost } from "../../src/models/BlogPost.js";
import { Issue } from "../../src/models/Issue.js";
import { migrateM4Indexes } from "../../src/services/m4MigrationService.js";

useTestDb();
const PUBLIC = "pincode_1_status_1_createdAt_-1__id_-1";
const names = async (model) => (await model.collection.indexes()).map((i) => i.name);

describe("migrateM4Indexes", () => {
  beforeEach(async () => {
    for (const model of [Issue, BlogPost]) {
      await model.createCollection();
      await model.collection.dropIndexes();
    }
  });
  afterEach(async () => {
    for (const model of [Issue, BlogPost]) await model.createIndexes();
  });

  it("dry run lists, --apply builds, rerun changes nothing", async () => {
    const dry = await migrateM4Indexes();
    expect(dry.applied).toBe(false);
    expect(dry.missingIndexes.Issue).toContain(PUBLIC);
    expect(dry.missingIndexes.BlogPost).toContain("slug_1");
    expect(await names(Issue)).not.toContain(PUBLIC);

    expect((await migrateM4Indexes({ apply: true })).applied).toBe(true);
    expect(await names(Issue)).toContain(PUBLIC);
    expect(await names(BlogPost)).toContain("status_1_createdAt_-1__id_-1");
    expect((await migrateM4Indexes()).missingIndexes).toEqual({});
  });
});
