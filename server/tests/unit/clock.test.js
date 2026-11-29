import { describe, expect, it } from "vitest";
import { istDate } from "../../src/utils/clock.js";

describe("istDate", () => {
  it("rolls over at midnight in India, not UTC", () => {
    expect(istDate(new Date("2026-11-28T18:29:00Z"))).toBe("2026-11-28");
    expect(istDate(new Date("2026-11-28T18:31:00Z"))).toBe("2026-11-29");
  });
});
