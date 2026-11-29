import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("knows our type, radius and shadow tokens, so an override replaces its own group only", () => {
    // text-h3 is a size, not a colour: both survive, and it replaces another size.
    expect(cn("text-foreground", "text-h3")).toBe("text-foreground text-h3");
    expect(cn("text-h3", "text-foreground")).toBe("text-h3 text-foreground");
    expect(cn("text-lg text-foreground", "text-h3")).toBe("text-foreground text-h3");
    expect(cn("rounded-button", "rounded-full")).toBe("rounded-full");
    expect(cn("rounded-md", "rounded-card")).toBe("rounded-card");
    expect(cn("shadow-lift", "shadow-none")).toBe("shadow-none");
  });
});
