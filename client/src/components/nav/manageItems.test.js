import { describe, expect, it } from "vitest";
import { hasPermission, levelOf } from "@/lib/roles";
import { manageItems, manageItemsFor } from "./manageItems";

// Permissions come from the role table (no `permissions` array, which would override it).
const itemsFor = (role) => {
  const user = { role };
  return manageItemsFor((p) => hasPermission(user, p), levelOf(role)).map((item) => item.to);
};

describe("manageItemsFor", () => {
  it("gives a citizen no Manage group", () => {
    expect(itemsFor("citizen")).toEqual([]);
  });

  it("gives a moderator Moderation only", () => {
    expect(itemsFor("moderator")).toEqual(["/moderation"]);
  });

  it("gives a city admin Users, City settings and Audit log, plus Moderation (city admins moderate too)", () => {
    expect(itemsFor("city_admin")).toEqual([
      "/admin",
      "/moderation",
      "/admin/users",
      "/admin/city-settings",
      "/admin/departments",
      "/admin/audit",
      "/admin/blog",
    ]);
  });

  it("gives a super admin everything, Cities and Waitlist included; a city admin neither", () => {
    expect(itemsFor("super_admin")).toEqual(
      expect.arrayContaining(["/admin/cities", "/admin/waitlist", "/admin/audit"]),
    );
    expect(itemsFor("city_admin")).not.toContain("/admin/cities");
    expect(itemsFor("city_admin")).not.toContain("/admin/waitlist");
  });

  it("gives a dept head the Overview only, and staff no Manage group (M6-HOME)", () => {
    expect(itemsFor("dept_head")).toEqual(["/admin"]);
    expect(itemsFor("staff")).toEqual([]);
  });

  it("marks Overview active on /admin only, not on the pages under it", () => {
    expect(manageItems.find((item) => item.to === "/admin").end).toBe(true);
  });
});
