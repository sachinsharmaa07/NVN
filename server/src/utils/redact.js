// Personal data a citizen may type into a public issue title (M4-PUB, m5 step 02). Pure; used on public rows only:
// the reporter and staff always see the title as written.
const HIDDEN = "[hidden]";
const PATTERNS = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/g, // email
  /(?:\+91[\s-]?|\b91[\s-]?|\b0|\b)[6-9]\d{4}[\s-]?\d{5}\b/g, // Indian mobile, with +91 / 0 / spaces / dash
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, // Aadhaar-like 12 digits
  // Vehicle plates: PB 08 AB 1234, PB08AB1234, DL-3C-1234. Upper-case state code keeps "no 12 1234" safe.
  /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{0,3}[\s-]?\d{4}\b/g,
];

export const redactPii = (text) => PATTERNS.reduce((out, re) => out.replace(re, HIDDEN), text);
