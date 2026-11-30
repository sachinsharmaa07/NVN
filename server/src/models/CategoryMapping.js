// Which department of a city handles a category (decision 2). `queue: "triage"` means no department:
// a city admin sorts it by hand. "other" always goes to triage (decision M1-6).
// `pincode` null is the city default; a pincode row is an area override and always names a department (M6-AREA).
import mongoose from "mongoose";
import { CATEGORIES } from "../utils/categories.js";
import { PINCODE_RE } from "../utils/india.js";

export const QUEUES = Object.freeze(["department", "triage"]);

const categoryMappingSchema = new mongoose.Schema(
  {
    cityId: { type: mongoose.Schema.Types.ObjectId, ref: "City", required: true },
    category: { type: String, required: true, enum: CATEGORIES },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    queue: { type: String, required: true, enum: QUEUES },
    pincode: { type: String, match: PINCODE_RE, default: null },
  },
  { timestamps: true },
);

categoryMappingSchema.pre("validate", function () {
  if ((this.queue === "triage") !== (this.departmentId == null)) {
    this.invalidate("queue", 'queue is "triage" exactly when there is no departmentId');
  }
  if (this.category === "other" && this.queue !== "triage") {
    this.invalidate("queue", '"other" always goes to triage');
  }
  if (this.pincode != null && this.queue !== "department") {
    this.invalidate("pincode", "an area row always names a department");
  }
});

// One answer per city, category and area (null = the default); also the lookup index for routing an issue.
categoryMappingSchema.index({ cityId: 1, category: 1, pincode: 1 }, { unique: true });
categoryMappingSchema.index({ departmentId: 1, pincode: 1 }); // a department's coverage (M6-AREA)

export const CategoryMapping = mongoose.model("CategoryMapping", categoryMappingSchema);
