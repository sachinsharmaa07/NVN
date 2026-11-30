// migrate:m6-indexes: dry run reports and builds nothing; --apply builds the area-aware mapping index and drops
// the one-row-per-category index it replaces; a rerun is a no-op.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import mongoose from "mongoose";
import { useTestDb } from "../helpers/testDb.js";
import { CategoryMapping } from "../../src/models/CategoryMapping.js";
import { Pincode } from "../../src/models/Pincode.js";
import { migrateM6Indexes } from "../../src/services/m6MigrationService.js";

useTestDb();

const OLD = "cityId_1_category_1";
const NEW = "cityId_1_category_1_pincode_1";
const OLD_PIN = "cityId_1_isServed_1";
const NEW_PIN = "cityId_1_isServed_1_pin_1";
const names = async (model = CategoryMapping) =>
  (await model.collection.indexes()).map((i) => i.name);

describe("migrateM6Indexes", () => {
  beforeEach(async () => {
    await CategoryMapping.createCollection();
    await CategoryMapping.collection.dropIndexes();
    await CategoryMapping.collection.createIndex({ cityId: 1, category: 1 }, { unique: true }); // production today
    await Pincode.createCollection();
    await Pincode.collection.dropIndex(NEW_PIN).catch(() => {});
    await Pincode.collection.createIndex({ cityId: 1, isServed: 1 });
  });
  afterEach(async () => {
    await CategoryMapping.collection.dropIndex(OLD).catch(() => {});
    await Pincode.collection.dropIndex(OLD_PIN).catch(() => {});
    await CategoryMapping.createIndexes();
    await Pincode.createIndexes();
  });

  it("dry run lists, --apply builds and drops the old index, rerun changes nothing", async () => {
    const dry = await migrateM6Indexes();
    expect(dry).toEqual({
      applied: false,
      missingIndexes: { CategoryMapping: [NEW, "departmentId_1_pincode_1"], Pincode: [NEW_PIN] },
      staleIndexes: [`CategoryMapping.${OLD}`, `Pincode.${OLD_PIN}`],
    });
    expect(await names()).toContain(OLD);

    expect((await migrateM6Indexes({ apply: true })).applied).toBe(true);
    expect(await names()).toContain(NEW);
    expect(await names()).not.toContain(OLD);
    expect(await names(Pincode)).toContain(NEW_PIN);
    expect(await names(Pincode)).not.toContain(OLD_PIN);
    expect(await migrateM6Indexes()).toEqual({
      applied: false,
      missingIndexes: {},
      staleIndexes: [],
    });
  });

  it("after the migration a city keeps one default and may add area rows", async () => {
    await migrateM6Indexes({ apply: true });
    const cityId = new mongoose.Types.ObjectId();
    const departmentId = new mongoose.Types.ObjectId();
    const row = { cityId, category: "pothole", departmentId, queue: "department" };
    // Rows written before M6 have no pincode field at all; they still count as the default.
    await CategoryMapping.collection.insertOne({ ...row });
    await CategoryMapping.create({ ...row, pincode: "144602" });
    await expect(CategoryMapping.create({ ...row, pincode: null })).rejects.toThrow(
      /duplicate key/,
    );
  });
});
