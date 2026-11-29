import { t } from "@/i18n/t";
import { formatDateTime } from "@/lib/format";
import { roleName } from "@/lib/roles";

// Oldest first; the last entry is where the ticket is now. Who did it is a role, never a person.
/** StatusTimeline steps from an issue's `timeline` (ticket page and the staff drawer's History tab). */
export const stepsOf = (timeline) =>
  timeline.map((entry, index) => ({
    status: entry.status,
    at: entry.role
      ? t("issues.timeline.by", { date: formatDateTime(entry.at), who: roleName(entry.role) })
      : formatDateTime(entry.at),
    note: entry.note,
    state: index === timeline.length - 1 ? "current" : "done",
  }));
