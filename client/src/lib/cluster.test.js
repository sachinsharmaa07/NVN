import { describe, expect, it } from "vitest";
import { clusterPoints, shareBy } from "./cluster";

// A flat projection: 1 degree = 100 px, so 60 px cells are 0.6 degrees.
const project = ([lat, lng]) => ({ x: lng * 100, y: lat * 100 });

describe("clusterPoints", () => {
  it("groups points in the same cell and keeps lone points as pins", () => {
    const out = clusterPoints(
      [
        { id: "a", lat: 0.1, lng: 0.1, category: "pothole" },
        { id: "b", lat: 0.2, lng: 0.2, category: "garbage" },
        { id: "c", lat: 5, lng: 5, category: "pothole" },
      ],
      project,
    );
    const group = out.find((c) => c.count === 2);
    expect(group.members.map((m) => m.id)).toEqual(["a", "b"]);
    expect(group.lat).toBeCloseTo(0.15);
    expect(out.find((c) => c.id === "c").count).toBe(1);
  });

  it("splits groups as the cell shrinks (zooming in)", () => {
    const pts = [
      { id: "a", lat: 0.1, lng: 0.1 },
      { id: "b", lat: 0.4, lng: 0.4 },
    ];
    expect(clusterPoints(pts, project, 60)).toHaveLength(1);
    expect(clusterPoints(pts, project, 20)).toHaveLength(2);
  });
});

describe("shareBy", () => {
  it("returns each key's share, largest first", () => {
    const m = [{ c: "x" }, { c: "y" }, { c: "x" }, { c: "x" }];
    expect(shareBy(m, "c")).toEqual([
      ["x", 0.75],
      ["y", 0.25],
    ]);
  });
});
