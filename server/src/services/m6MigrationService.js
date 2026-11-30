// migrate:m6-indexes (M6): builds the M6 indexes, then drops the ones they replace. Dry run by default.
// createIndexes, never syncIndexes, so nothing we did not name is dropped.
import { CategoryMapping } from "../models/CategoryMapping.js";
import { Issue } from "../models/Issue.js";
import { Pincode } from "../models/Pincode.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { User } from "../models/User.js";
import { dropIndexIfPresent, hasIndex, indexName } from "./migrationService.js";

// StaffInvite: M6-INVITE; User: a department's people (Departments page, M6 step 05).
// Issue: the owner index (M6-ASSIGNEE).
const MODELS = [CategoryMapping, Pincode, StaffInvite, User, Issue];
// M6-AREA: one row per city and category became one per city, category and pincode; the old unique index
// would refuse every area row.
// The Pincode index is a prefix of { cityId, isServed, pin }, which serves every query it did.
const STALE = [
  [CategoryMapping, "cityId_1_category_1"],
  [Pincode, "cityId_1_isServed_1"],
];

export async function migrateM6Indexes({ apply = false } = {}) {
  const report = { applied: false, missingIndexes: {}, staleIndexes: [] };
  for (const model of MODELS) {
    const { toCreate } = await model.diffIndexes();
    if (toCreate.length) report.missingIndexes[model.modelName] = toCreate.map(indexName);
  }
  for (const [model, name] of STALE)
    if (await hasIndex(model.collection, name))
      report.staleIndexes.push(`${model.modelName}.${name}`);
  if (!apply) return report;
  for (const model of MODELS) await model.createIndexes();
  // Drop only after the replacement exists, so routing is never without a unique index.
  for (const [model, name] of STALE) await dropIndexIfPresent(model.collection, name);
  report.applied = true;
  return report;
}
