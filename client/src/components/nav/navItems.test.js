import { describe, expect, it } from "vitest";
import { navItemsFor, sideItemsFor } from "./navItems";

const paths = (items) => items.map((i) => i.to);

describe("navigation by role", () => {
  it("residents: Home, My issues, Community, Blog", () => {
    expect(paths(sideItemsFor(false))).toEqual(["/", "/issues", "/community", "/blog"]);
  });

  it("staff who can report: the Queue and My issues", () => {
    expect(paths(sideItemsFor(true, true))).toEqual([
      "/",
      "/staff",
      "/issues",
      "/community",
      "/blog",
    ]);
  });

  it("state officers and super admins: the Queue, never My issues (they have no issues of their own)", () => {
    expect(paths(sideItemsFor(true, false))).toEqual(["/", "/staff", "/community", "/blog"]);
    expect(paths(navItemsFor(true))).toEqual(["/", "/staff", "/community", "/blog"]);
  });
});
