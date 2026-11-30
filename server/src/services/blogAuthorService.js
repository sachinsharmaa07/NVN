// GET /api/blog/authors/:username (M7-BLOG): an author's public page, their published posts newest first.
import { User } from "../models/User.js";
import { stateNameFor } from "../utils/india.js";
import { can } from "../utils/permissions.js";
import { notFound } from "./adminUserSupport.js";
import { page } from "./blogService.js";
import { lookupGeoNames } from "./geoNames.js";

/** Only people who may write the blog have a page; anyone else, or nobody, is the same 404. */
export async function listByAuthor(username, q) {
  const user = await User.findOne({ username }, "username name role cityId stateCode").lean();
  if (!user || !can(user.role, "blog:write")) throw notFound();
  // Where they speak for: a state desk its state, a city admin their city, a super admin nowhere in particular.
  const area = user.stateCode
    ? stateNameFor(user.stateCode)
    : ((await lookupGeoNames([user])).city(user.cityId) ?? null);
  const posts = await page({ authorId: user._id, status: "published" }, q);
  return { author: { username, name: user.name || null, role: user.role, area }, ...posts };
}
