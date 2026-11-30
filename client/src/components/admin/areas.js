import { t } from "@/i18n/t";

export const MAX_PAIRS = 300; // the server's limit (M6-AREA)

/*
 * shortcut: the sheet edits one set of categories and one set of pincodes (every category in every
 * pincode). The API allows different pincodes per category; a department saved that way elsewhere
 * opens here as the union of both. Upgrade to per-category pincode lists if admins ask for it.
 */
export const categoriesOf = (areas) => areas.map((a) => a.category);
export const pincodesOf = (areas) => [...new Set(areas.flatMap((a) => a.pincodes))].sort();

/** What's wrong with this choice, or "" when it can be saved. Both empty clears the areas. */
export function areasProblem(categories, pincodes) {
  if (!categories.length !== !pincodes.length) return t("admin.departments.areas.needBoth");
  if (categories.length * pincodes.length > MAX_PAIRS) {
    return t("admin.departments.areas.tooMany", { max: MAX_PAIRS });
  }
  return "";
}
