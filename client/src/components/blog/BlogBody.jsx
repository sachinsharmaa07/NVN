import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { headingsOf } from "./blogHeadings";

// M7-EMBED: a paragraph that is exactly a ticket ID. The card's code loads only when a post has one.
const TICKET_RE = /^NIV-\d{4}-\d{6}$/;
const TicketEmbed = lazy(() => import("./TicketEmbed"));

/*
 * Markdown-lite for blog posts (M4-BLOG): blocks split on blank lines; "## " and "### " headings;
 * lines starting "- " make a list; http(s) URLs become links; **bold**. Everything is React text, never
 * HTML, so a post can't inject markup. Anything else stays as written.
 */
const URL_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;
const BOLD_RE = /\*\*([^*\n]+)\*\*/g;

/** Splits text into strings, <strong> and <a> nodes. */
function inline(text, keyPrefix = "") {
  const parts = [];
  let i = 0;
  for (const [j, chunk] of text.split(URL_RE).entries()) {
    if (j % 2 === 1) {
      parts.push(
        <a
          key={`${keyPrefix}a${i++}`}
          href={chunk}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
        >
          {chunk}
        </a>,
      );
      continue;
    }
    for (const [k, piece] of chunk.split(BOLD_RE).entries()) {
      if (!piece) continue;
      parts.push(k % 2 === 1 ? <strong key={`${keyPrefix}b${i++}`}>{piece}</strong> : piece);
    }
  }
  return parts;
}

export function BlogBody({ body }) {
  const blocks = body.replace(/\r\n/g, "\n").split(/\n{2,}/);
  // M7-BLOG: "## " headings carry the ids the contents list links to.
  const ids = new Map(headingsOf(body).map((h) => [h.index, h.id]));
  return (
    <div className="flex flex-col gap-5 text-[1.0625rem] leading-[1.7]">
      {blocks.map((block, n) => {
        const lines = block.split("\n");
        if (TICKET_RE.test(block.trim()))
          return (
            <Suspense key={n} fallback={<Skeleton className="h-28 w-full rounded-card" />}>
              <TicketEmbed ticketId={block.trim()} />
            </Suspense>
          );
        if (block.startsWith("### "))
          return (
            <h3 key={n} className="mt-2 text-xl">
              {inline(block.slice(4), n)}
            </h3>
          );
        if (block.startsWith("## "))
          return (
            <h2 key={n} id={ids.get(n)} className="mt-4 scroll-mt-24 text-2xl">
              {inline(block.slice(3), n)}
            </h2>
          );
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={n} className="flex list-disc flex-col gap-1.5 pl-6">
              {lines.map((l, k) => (
                <li key={k}>{inline(l.slice(2), `${n}-${k}`)}</li>
              ))}
            </ul>
          );
        return (
          <p key={n} className="whitespace-pre-line">
            {inline(block, n)}
          </p>
        );
      })}
    </div>
  );
}
