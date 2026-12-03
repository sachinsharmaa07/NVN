import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useId, useState } from "react";
import { CheckIcon } from "@/components/system/icons/CheckIcon";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBlogReader, useVote } from "@/hooks/useBlogReader";
import { useCan } from "@/hooks/useCan";
import { useSignInPrompt } from "@/hooks/useSignInPrompt";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { plural } from "@/lib/plural";
import { cn } from "@/lib/utils";

const ERRORS = { ALREADY_VOTED: "blog.poll.errorVoted", POLL_CLOSED: "blog.poll.errorClosed" };

/** Results: a bar per option with its share in words, the reader's own vote marked. */
function Results({ poll, myVote, grow }) {
  const reduceMotion = useReducedMotion();
  const total = poll.totalVotes ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {poll.options.map((o) => {
          const pct = total ? Math.round((o.votes / total) * 100) : 0;
          return (
            <li key={o.id} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold">
                  {o.label}
                  {o.id === myVote && (
                    <span className="inline-flex items-center gap-1 text-sm text-primary">
                      <CheckIcon aria-hidden="true" className="size-4" />
                      {t("blog.poll.yourVote")}
                    </span>
                  )}
                </span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {`${pct}%, ${plural(o.votes, "blog.poll.votes")}`}
                </span>
              </div>
              {/* Decoration: the share is already in words above. */}
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-chip bg-secondary">
                <m.div
                  className="h-full origin-left rounded-chip bg-primary"
                  style={{ width: `${pct}%` }}
                  // Only right after your own vote, and never with reduced motion (UI.md §7).
                  initial={grow && !reduceMotion ? { scaleX: 0 } : false}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">{plural(total, "blog.poll.total")}</p>
    </div>
  );
}

/**
 * A post's poll (M7-REACT): pick one option and vote; then (or once it has closed, for anyone) the
 * results. Totals stay hidden before you vote, so they never sway the choice.
 */
export function PollCard({ post }) {
  const poll = post.poll;
  const { status } = useAuth();
  const can = useCan();
  const { openSignIn } = useSignInPrompt();
  const titleId = useId();
  const signedIn = status === "signedIn";
  const reader = useBlogReader(post.slug, { enabled: signedIn && Boolean(poll) });
  const vote = useVote(post.slug);
  const [choice, setChoice] = useState("");
  const [grow, setGrow] = useState(false);
  if (!poll) return null;

  const results = reader.data?.poll ?? (poll.closed ? poll : null);
  const when = poll.closed
    ? t("blog.poll.closed")
    : poll.closesAt && t("blog.poll.closes", { date: formatDate(poll.closesAt) });
  const watching = signedIn && !can("issue:create"); // a state desk or super admin reads only

  function submit(e) {
    e.preventDefault();
    if (!signedIn) return openSignIn({ returnTo: `/blog/${post.slug}` });
    vote.mutate(choice, { onSuccess: () => setGrow(true) });
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-card border bg-card p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-h3 text-balance">
          {poll.question}
        </h2>
        {when && <p className="text-sm text-muted-foreground">{when}</p>}
      </div>
      {results ? (
        <Results poll={results} myVote={reader.data?.vote} grow={grow} />
      ) : watching ? (
        <p className="text-sm text-muted-foreground">{t("blog.poll.resultsLater")}</p>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <div role="radiogroup" aria-labelledby={titleId} className="grid gap-2">
            {poll.options.map((o) => (
              <label
                key={o.id}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-input border-2 px-4 py-3 font-semibold transition-colors duration-fast",
                  "has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring",
                )}
              >
                <input
                  type="radio"
                  name={`poll-${post.slug}`}
                  value={o.id}
                  checked={choice === o.id}
                  onChange={() => setChoice(o.id)}
                  className="size-5 accent-primary"
                />
                {o.label}
              </label>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {t(signedIn ? "blog.poll.hint" : "blog.poll.signInHint")}
          </p>
          <Button
            type="submit"
            variant="secondary"
            className="self-start"
            disabled={signedIn && !choice}
            loading={vote.isPending}
          >
            {t("blog.poll.vote")}
          </Button>
          {vote.isError && (
            <div role="alert">
              <FieldError>{t(ERRORS[vote.error.code] ?? "blog.poll.errorOther")}</FieldError>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
