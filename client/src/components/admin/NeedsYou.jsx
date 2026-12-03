import { ChevronRightIcon } from "@/components/system/icons/ChevronRightIcon";
import { CircleCheckIcon } from "@/components/system/icons/CircleCheckIcon";
import { Link } from "react-router";
import { focusRing } from "@/components/nav/navStyles";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";
import { cn } from "@/lib/utils";

// M7-INBOX: where each kind of work is done. A state desk's queue opens on "Escalated to you", so its
// other counts name the "All open" view.
const queue = (role, filter) => `/staff?${role === "state_officer" ? "view=all&" : ""}${filter}`;
const WHERE = {
  escalated: () => "/staff",
  triage: (role) => queue(role, "queue=triage"),
  breached: (role) => queue(role, "sla=breached"),
  flaggedPosts: () => "/moderation",
  flaggedComments: () => "/moderation?type=comment",
  invites: () => "/admin/users?tab=invites",
};
const SETUP = {
  categories: "/admin/city-settings",
  heads: "/admin/departments",
  hours: "/admin/city-settings",
};

const rowClass = cn(
  "flex min-h-12 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-secondary/60",
  focusRing,
  "focus-visible:ring-inset",
);

function Section({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-h2">
        {title}
      </h2>
      <ul className="grouped">{children}</ul>
    </section>
  );
}

/** What waits for this viewer, each row a link to where it is done. Nothing waiting, no section. */
export function NeedsYou({ items = [], role }) {
  const known = items.filter((i) => WHERE[i.kind]);
  if (known.length === 0) return null;
  return (
    <Section id="needs-you" title={t("admin.needs.title")}>
      {known.map(({ kind, count }) => (
        <li key={kind}>
          <Link to={WHERE[kind](role)} className={rowClass}>
            <span className="flex-1 font-semibold">{plural(count, `admin.needs.${kind}`)}</span>
            <ChevronRightIcon aria-hidden="true" className="size-5 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </Section>
  );
}

/** A city's setup steps (M7-INBOX), until all are done. Done and to-do differ by icon and word. */
export function SetupChecklist({ items }) {
  if (!items || items.every((i) => i.done)) return null;
  return (
    <Section id="city-setup" title={t("admin.setup.title")}>
      {items.map(({ key, done }) => (
        <li key={key}>
          <Link to={SETUP[key]} className={rowClass}>
            {done ? (
              <CircleCheckIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            ) : (
              <span
                aria-hidden="true"
                className="size-5 shrink-0 rounded-full border-2 border-muted-foreground"
              />
            )}
            <span className="flex-1">{t(`admin.setup.${key}`)}</span>
            <span className="text-sm text-muted-foreground">
              {t(done ? "admin.setup.done" : "admin.setup.todo")}
            </span>
          </Link>
        </li>
      ))}
    </Section>
  );
}
