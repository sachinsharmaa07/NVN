import { z } from "zod";
import { CATEGORIES } from "../utils/categories.js";
import { PINCODE_RE } from "../utils/india.js";
import { objectId } from "./adminUsers.js";

// The same rule as Department.code, so a bad code is a 400 here and never a model error.
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_]{2,20}$/, "2 to 20 letters, digits or _");
const name = z.string().trim().min(2).max(100);

export const departmentIdParams = z.object({ id: objectId }).strict();
// cityId: required for a super admin, optional for a city admin (always their own city).
export const createDepartmentBody = z.object({ cityId: objectId.optional(), name, code }).strict();
export const updateDepartmentBody = z.object({ name }).strict();

// M6-AREA: the whole set of a department's areas. "other" always goes to triage, so it is not a choice.
export const MAX_AREA_PAIRS = 300;
const unique = (list) => new Set(list).size === list.length;
const area = z
  .object({
    category: z.enum(CATEGORIES.filter((c) => c !== "other")),
    pincodes: z
      .array(z.string().regex(PINCODE_RE, "6 digits, not starting with 0"))
      .min(1)
      .max(MAX_AREA_PAIRS)
      .refine(unique, "Each pincode once."),
  })
  .strict();
export const coverageBody = z
  .object({
    areas: z
      .array(area)
      .refine((a) => unique(a.map((x) => x.category)), "Each category once.")
      .refine(
        (a) => a.reduce((n, x) => n + x.pincodes.length, 0) <= MAX_AREA_PAIRS,
        `At most ${MAX_AREA_PAIRS} pincode and category pairs.`,
      ),
  })
  .strict();
