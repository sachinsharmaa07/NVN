// The editor's poll (M7-REACT): its form state, checks and what to send. Display only; the server decides.
import { t } from "@/i18n/t";

const pad = (n) => String(n).padStart(2, "0");
/** A Date as the local "YYYY-MM-DD" a date input holds. */
export const toDateInput = (value) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** The saved poll as form fields, or null for none. */
export const pollStateOf = (poll) =>
  poll
    ? {
        question: poll.question,
        options: poll.options.map((o) => o.label),
        closesOn: poll.closesAt ? toDateInput(poll.closesAt) : "",
      }
    : null;

/** Once anyone has voted the server refuses changes (409 POLL_LOCKED), so the editor shows it read-only. */
export const pollVotes = (poll) => poll?.totalVotes ?? 0;

// An untouched poll is neither checked nor sent: its closing day may be past, and resending it would move
// the closing time to this browser's midnight.
const untouched = (state, saved) => JSON.stringify(state) === JSON.stringify(pollStateOf(saved));

/** Same limits as the server: question 5-140, 2-4 options of 1-60, a closing day after today. */
export function pollError(state, saved, today = toDateInput(new Date())) {
  if (!state || untouched(state, saved)) return "";
  const q = state.question.trim();
  const options = state.options.map((o) => o.trim());
  if (
    q.length < 5 ||
    q.length > 140 ||
    options.length < 2 ||
    options.some((o) => !o || o.length > 60)
  )
    return t("blog.editor.poll.error");
  if (state.closesOn && state.closesOn <= today) return t("blog.editor.poll.dateError");
  return "";
}

/**
 * What the save sends: undefined (leave it), null (remove it) or the changed poll. The closing day ends at
 * local midnight.
 */
export function pollPayload(state, saved) {
  if (pollVotes(saved) > 0 || untouched(state, saved)) return undefined;
  if (!state) return null;
  return {
    question: state.question.trim(),
    options: state.options.map((o) => o.trim()),
    closesAt: state.closesOn ? new Date(`${state.closesOn}T23:59:59`).toISOString() : null,
  };
}
