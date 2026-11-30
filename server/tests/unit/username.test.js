import { describe, it, expect } from "vitest";
import { USERNAME_RE, isReserved, suggestUsername } from "../../src/utils/username.js";

const fixed = (hex) => () => hex;

describe("USERNAME_RE", () => {
  it.each(["asha_k7f2", "abc", "a1_", "a2345678901234567890".slice(0, 20)])("accepts %s", (v) =>
    expect(USERNAME_RE.test(v)).toBe(true),
  );
  it.each(["ab", "1asha", "_asha", "Asha", "asha-rao", "asha rao", "a".repeat(21), ""])(
    "refuses %j",
    (v) => expect(USERNAME_RE.test(v)).toBe(false),
  );
});

describe("isReserved", () => {
  it.each([
    "admin",
    "admin_2",
    "nivaran_help",
    "nvn",
    "super_admin",
    "superadmin9",
    "state_officer",
    "city_admin_pb",
    "official",
    "support_team",
    "help",
    "desk_1",
    "punjab",
    "punjab_desk",
    "pun_jab_desk", // underscores don't hide a word
    "uttarpradesh",
    "uttar_pradesh_x",
    "orissa_desk", // an older spelling counts too
    "pb_desk", // a state code as the first part
    "up_admin",
  ])("%s is reserved", (v) => expect(isReserved(v)).toBe(true));

  it.each(["asha_k7f2", "upasana", "gurpreet", "pbx_fan", "rahul_up", "user_ab12"])(
    "%s is free",
    (v) => expect(isReserved(v)).toBe(false),
  );
});

describe("suggestUsername", () => {
  it("first name plus 4 hex digits", () => {
    expect(suggestUsername("Asha Rao", "a@example.com", fixed("k7f2"))).toBe("asha_k7f2");
  });

  it("strips accents and keeps only a-z and digits", () => {
    expect(suggestUsername("Āsha-Mae Rao", "x@example.com", fixed("0a1b"))).toBe("ashamae_0a1b");
  });

  it("a Hindi or emoji name falls back to the email's local part", () => {
    expect(suggestUsername("आशा राव", "asha.rao@example.com", fixed("1234"))).toBe("asharao_1234");
    expect(suggestUsername("🙂", "ravi+test@example.com", fixed("1234"))).toBe("ravitest_1234");
  });

  it("nothing usable gives user_<hex>", () => {
    expect(suggestUsername("", "1234@example.com", fixed("beef"))).toBe("user_beef");
    expect(suggestUsername(undefined, undefined, fixed("beef"))).toBe("user_beef");
  });

  it("leading digits are dropped so the handle starts with a letter", () => {
    expect(suggestUsername("99asha", "", fixed("0000"))).toBe("asha_0000");
  });

  it("a reserved base, or one the suffix completes, falls back to user_<hex>", () => {
    expect(suggestUsername("Admin", "", fixed("1a2b"))).toBe("user_1a2b");
    expect(suggestUsername("PB", "", fixed("1a2b"))).toBe("user_1a2b");
    expect(suggestUsername("Punj", "", fixed("ab12"))).toBe("user_ab12"); // "punjab12"
  });

  it("long names are cut to 14 characters before the suffix", () => {
    expect(suggestUsername("Venkatanarasimharajuvaripeta", "", fixed("abcd"))).toBe(
      "venkatanarasim_abcd",
    );
  });

  it("every suggestion matches the rule and is not reserved (real randomness)", () => {
    const names = ["Asha Rao", "admin", "Punjab Desk", "", "आशा", "O'Brien", "x", "Up", "Help Me"];
    for (const name of names) {
      for (let i = 0; i < 50; i += 1) {
        const u = suggestUsername(name, "someone@example.com");
        expect(u).toMatch(USERNAME_RE);
        expect(isReserved(u)).toBe(false);
      }
    }
  });
});
