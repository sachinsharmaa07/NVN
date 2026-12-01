// Polls on blog posts (M7-REACT). Pure: no database. The services call these.
import { AppError } from "./AppError.js";

export const isClosed = (poll, now) => Boolean(poll?.closesAt && poll.closesAt <= now);

/** The body's { question, options: ["A", "B"], closesAt? } as stored: ids o1.. in order, no votes yet. */
export function toPoll({ question, options, closesAt }, now) {
  if (closesAt && new Date(closesAt) <= now) {
    throw new AppError("VALIDATION_ERROR", 400, "Pick a closing date in the future.");
  }
  return {
    question,
    options: options.map((label, i) => ({ id: `o${i + 1}`, label, votes: 0 })),
    closesAt: closesAt ? new Date(closesAt) : null,
  };
}

const totalOf = (poll) => poll.options.reduce((n, o) => n + o.votes, 0);
const sameDate = (a, b) =>
  (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

/** Whether a body's poll says exactly what is stored (the editor sends the poll back on every save). */
export const samePoll = (stored, input) =>
  stored != null &&
  input != null &&
  stored.question === input.question &&
  stored.options.length === input.options.length &&
  stored.options.every((o, i) => o.label === input.options[i]) &&
  sameDate(stored.closesAt, input.closesAt);

/**
 * The poll a post should hold after an edit: unchanged when the input matches, else the new one (null
 * removes it). Once anyone has voted it can't change or go: 409 POLL_LOCKED, so no vote is ever lost.
 */
export function nextPoll(stored, input, now) {
  if (input === undefined || (stored == null && input === null) || samePoll(stored, input)) {
    return undefined; // nothing to write
  }
  if (stored && totalOf(stored) > 0) {
    throw new AppError(
      "POLL_LOCKED",
      409,
      "People have voted, so this poll can't change any more.",
    );
  }
  return input === null ? null : toPoll(input, now);
}

/**
 * The poll as anyone may see it. Totals only once it has closed (or for `withVotes`, a voter's own view),
 * so an open poll never nudges how people vote.
 */
export function pollView(poll, now, { withVotes = false } = {}) {
  if (!poll) return null;
  const closed = isClosed(poll, now);
  const show = closed || withVotes;
  return {
    question: poll.question,
    closesAt: poll.closesAt ?? null,
    closed,
    options: poll.options.map((o) => ({
      id: o.id,
      label: o.label,
      ...(show && { votes: o.votes }),
    })),
    ...(show && { totalVotes: totalOf(poll) }),
  };
}
