import { describe, it, expect } from "vitest";
import { countEmbeds, readingMinutes } from "../../src/utils/blogText.js";

describe("countEmbeds", () => {
  it("counts paragraphs that are exactly a ticket ID", () => {
    const body = "Intro.\n\nNIV-2026-000123\n\n  NIV-2026-000124  \r\n\r\nMore text.";
    expect(countEmbeds(body)).toBe(2);
  });
  it("ignores IDs inside text, wrong shapes and single line breaks", () => {
    expect(countEmbeds("See NIV-2026-000123 for details.")).toBe(0);
    expect(countEmbeds("NIV-26-000123\n\nNIV-2026-12345\n\nniv-2026-000123")).toBe(0);
    expect(countEmbeds("NIV-2026-000123\nNIV-2026-000124")).toBe(0); // one paragraph, two lines
  });
});

describe("readingMinutes", () => {
  const words = (n) => Array.from({ length: n }, () => "word").join(" ");
  it.each([
    [0, 1],
    [20, 1],
    [299, 1],
    [300, 2],
    [1000, 5],
  ])("%i words -> %i min", (n, min) => expect(readingMinutes(words(n))).toBe(min));
});
