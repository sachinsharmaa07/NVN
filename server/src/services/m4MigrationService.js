// migrate:m4-indexes (M4): the public open-issues index (M4-PUB) and the BlogPost indexes (M4-BLOG).
// Dry run by default. createIndexes, never syncIndexes, so nothing we did not name is dropped.
import { BlogPost } from "../models/BlogPost.js";
import { Issue } from "../models/Issue.js";
import { Pincode } from "../models/Pincode.js";
import { Support } from "../models/Support.js";
import { indexName } from "./migrationService.js";

const MODELS = [Issue, BlogPost, Support, Pincode]; // Support: M5-DUP; Pincode centroid: m5 step 09

export async function migrateM4Indexes({ apply = false } = {}) {
  const report = { applied: false, missingIndexes: {} };
  for (const model of MODELS) {
    const { toCreate } = await model.diffIndexes();
    if (toCreate.length) report.missingIndexes[model.modelName] = toCreate.map(indexName);
  }
  if (!apply) return report;
  for (const model of MODELS) await model.createIndexes();
  // Posts from before blog scopes (M4-SCOPE) are for everyone.
  await BlogPost.collection.updateMany({ scope: { $exists: false } }, { $set: { scope: "india" } });
  report.applied = true;
  return report;
}
