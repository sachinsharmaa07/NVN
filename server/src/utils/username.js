// Usernames (M7-USERNAME): public handles like @asha_k7f2. Pure module: no Express, no database.
import { randomBytes } from "node:crypto";
import { INDIA_STATE_CODES, STATE_NAMES } from "./india.js";
import { ROLES } from "./permissions.js";

// Lowercase, starts with a letter, 3 to 20 characters of a-z, 0-9 and "_".
export const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;

// Words a handle may not start with, compared without underscores ("pun_jab_desk" is still "punjab...").
const RESERVED_WORDS = [
  ...ROLES,
  ...["admin", "nivaran", "nvn", "official", "support", "help", "desk"],
  ...Object.values(STATE_NAMES).flat(),
].map((w) => w.replace(/[^a-z0-9]/g, ""));
// State codes are two letters, so as a prefix they would block "asha" (AS) or "upasana" (UP). They are
// reserved as the first part before an underscore instead: "pb_desk", "up_admin".
const STATE_CODES = new Set(INDIA_STATE_CODES.map((c) => c.toLowerCase()));

/** True when a (lowercase) handle could pass for an official or the platform. */
export function isReserved(name) {
  const bare = name.replace(/_/g, "");
  return RESERVED_WORDS.some((w) => bare.startsWith(w)) || STATE_CODES.has(name.split("_")[0]);
}

// "Āsha" -> "asha"; letters a-z and digits only, leading digits dropped (a handle starts with a letter).
const slug = (v) =>
  String(v ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .slice(0, 14);

const fourHex = () => randomBytes(2).toString("hex");

/**
 * A free-to-try handle for a new account: the first name, else the email's local part, else "user",
 * then "_" and 4 random hex digits ("Asha Rao" -> "asha_k7f2"). Never reserved; always matches USERNAME_RE.
 * `rand` is for tests.
 */
export function suggestUsername(name, email, rand = fourHex) {
  const firstName = String(name ?? "")
    .trim()
    .split(/\s+/)[0];
  const base = slug(firstName) || slug(String(email ?? "").split("@")[0]);
  const suffix = rand();
  const candidate = base ? `${base}_${suffix}` : "";
  // A reserved base ("Admin"), or one the suffix completes ("punj" + "ab12" reads "punjab12"), falls back.
  return candidate && !isReserved(candidate) ? candidate : `user_${suffix}`;
}
