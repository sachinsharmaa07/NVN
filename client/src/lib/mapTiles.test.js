import { describe, expect, it, vi } from "vitest";
import { tileConfig } from "./mapTiles";

describe("tileConfig", () => {
  it("uses MapTiler light and dark styles when a key is set", () => {
    expect(tileConfig("light", { key: "k1" }).url).toContain("/maps/streets-v2/256/");
    const dark = tileConfig("dark", { key: "k1" });
    expect(dark.url).toContain("/maps/streets-v2-dark/256/");
    expect(dark.url).toContain("key=k1");
    expect(dark.dim).toBe(false);
  });

  it("falls back to OpenStreetMap without a key, dimmed in dark", () => {
    const osm = tileConfig("dark", { key: "", production: false });
    expect(osm.url).toContain("tile.openstreetmap.org");
    expect(osm.dim).toBe(true);
  });

  it("warns once in a production build without a key", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    tileConfig("light", { key: "", production: true });
    tileConfig("light", { key: "", production: true });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
