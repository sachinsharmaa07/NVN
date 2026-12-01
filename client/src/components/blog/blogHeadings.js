// "## " headings of a post body, with stable anchor ids (M7-BLOG contents list). BlogBody uses the same ids,
// so a contents link always lands on its heading.

const blocksOf = (body) =>
  String(body ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/);

/** "Roads & **water**" -> "roads-water"; letters of any script are kept, so Hindi headings work too. */
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "section";

/** [{ index (block number), id, text }] for every "## " block; repeated titles get -2, -3. */
export function headingsOf(body) {
  const seen = new Map();
  return blocksOf(body).flatMap((block, index) => {
    if (!block.startsWith("## ")) return [];
    const text = block.slice(3).replace(/\*\*/g, "").trim();
    const base = `h-${slug(text)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return [{ index, id: n === 1 ? base : `${base}-${n}`, text }];
  });
}
