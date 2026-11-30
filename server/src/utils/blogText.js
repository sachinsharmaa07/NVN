// Pure helpers for blog bodies (M7-BLOG, M7-EMBED). No database.

// A paragraph that is exactly a ticket ID becomes a live ticket card on the client (M7-EMBED).
export const TICKET_EMBED_RE = /^NIV-\d{4}-\d{6}$/;
export const MAX_EMBEDS = 6;

/** Paragraphs (blank-line separated) that are exactly a ticket ID. */
export const countEmbeds = (body) =>
  String(body ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .filter((block) => TICKET_EMBED_RE.test(block.trim())).length;

/** Minutes to read at 200 words a minute, never less than 1. */
export const readingMinutes = (body) => {
  const words = String(body ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};
