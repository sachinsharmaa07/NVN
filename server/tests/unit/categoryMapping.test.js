import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import { CategoryMapping } from "../../src/models/CategoryMapping.js";

const cityId = new mongoose.Types.ObjectId();
const departmentId = new mongoose.Types.ObjectId();
const errorsOf = (fields) =>
  new CategoryMapping({ cityId, ...fields }).validate().then(
    () => ({}),
    (err) => err.errors,
  );

describe("CategoryMapping model", () => {
  it("accepts a department mapping and a triage mapping", async () => {
    expect(await errorsOf({ category: "pothole", departmentId, queue: "department" })).toEqual({});
    expect(await errorsOf({ category: "pothole", queue: "triage" })).toEqual({});
  });

  it("keeps queue and departmentId consistent, and other always in triage", async () => {
    expect(await errorsOf({ category: "pothole", queue: "department" })).toHaveProperty("queue");
    expect(await errorsOf({ category: "pothole", departmentId, queue: "triage" })).toHaveProperty(
      "queue",
    );
    expect(await errorsOf({ category: "other", departmentId, queue: "department" })).toHaveProperty(
      "queue",
    );
    expect(await errorsOf({ category: "stray_animals", queue: "triage" })).toHaveProperty(
      "category",
    );
  });

  it("an area row (M6-AREA) needs a valid pincode and always names a department", async () => {
    const area = { category: "pothole", departmentId, queue: "department" };
    expect(await errorsOf({ ...area, pincode: "144601" })).toEqual({});
    expect(await errorsOf({ ...area, pincode: "044601" })).toHaveProperty("pincode");
    expect(
      await errorsOf({ category: "pothole", queue: "triage", pincode: "144601" }),
    ).toHaveProperty("pincode");
    expect(new CategoryMapping({ cityId, ...area }).pincode).toBeNull(); // default row
  });
});
