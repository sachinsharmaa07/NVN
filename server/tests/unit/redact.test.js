import { describe, expect, it } from "vitest";
import { redactPii } from "../../src/utils/redact.js";

describe("redactPii", () => {
  it.each([
    ["Call me on 9876543210", "Call me on [hidden]"],
    ["call +91 98765 43210 now", "call [hidden] now"],
    ["ring 09876543210", "ring [hidden]"],
    ["phone 98765-43210", "phone [hidden]"],
    ["mail asha.r@example.in please", "mail [hidden] please"],
    ["Aadhaar 1234 5678 9012", "Aadhaar [hidden]"],
    ["id 123456789012", "id [hidden]"],
    ["Car PB 08 AB 1234 parked on drain", "Car [hidden] parked on drain"],
    ["PB08AB1234 blocks the road", "[hidden] blocks the road"],
    ["bike DL-3C-1234 dumped", "bike [hidden] dumped"],
  ])("hides %s", (input, out) => {
    expect(redactPii(input)).toBe(out);
  });

  it.each([
    "Pothole near NIV-2026-000123 site",
    "Deep pothole in 144401 since 28/11/2026",
    "2 potholes and 1 broken light",
    "Water leak at house no 12 1234 street",
    "Road 4 km long needs repair",
    "Streetlight off since 10 pm",
  ])("leaves %s alone", (input) => {
    expect(redactPii(input)).toBe(input);
  });
});
