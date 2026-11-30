/*
 * The admin pages, in one list for the sidebar's "Manage" group and the account menu (UI.md §5).
 * Icons live in manageIcons.js so citizens' first download doesn't carry them.
 * - permission: shown only to people who hold it (cosmetic; the server checks every request).
 * - minLevel: Users and City settings also need level 2+, as the account menu has always required.
 * - ready: false until the page exists (steps 10-11 flip them), so nobody sees a dead link.
 */
export const manageItems = [
  {
    // M6-HOME: dept heads and up (staff hold issue:read_scope too, but work from the queue).
    to: "/admin",
    end: true, // only /admin itself, not every /admin/... page below it
    tone: "blue",
    labelKey: "shell.manage.overview",
    permission: "issue:read_scope",
    minLevel: 4,
    ready: true,
  },
  {
    to: "/moderation",
    tone: "green",
    labelKey: "shell.manage.moderation",
    permission: "post:moderate",
    ready: true,
  },
  {
    to: "/admin/users",
    tone: "blue",
    labelKey: "shell.manage.users",
    permission: "user:read_scope",
    minLevel: 2,
    ready: true,
  },
  {
    to: "/admin/city-settings",
    tone: "slate",
    labelKey: "shell.manage.citySettings",
    permission: "user:promote",
    minLevel: 2,
    ready: true,
  },
  {
    to: "/admin/departments",
    tone: "teal",
    labelKey: "shell.manage.departments",
    permission: "user:promote",
    minLevel: 2,
    ready: true,
  },
  {
    to: "/admin/cities",
    tone: "amber",
    labelKey: "shell.manage.cities",
    permission: "city:onboard",
    ready: true,
  },
  {
    to: "/admin/waitlist",
    tone: "yellow",
    labelKey: "shell.manage.waitlist",
    permission: "city:onboard",
    ready: true,
  },
  {
    to: "/admin/audit",
    tone: "slate",
    labelKey: "shell.manage.audit",
    permission: "audit:read",
    ready: true,
  },
  {
    to: "/admin/blog",
    tone: "rose",
    labelKey: "shell.manage.blog",
    permission: "blog:write",
    ready: true,
  },
];

/** The Manage items this person may open: `can` from useCan(), `level` from useAuth(). */
export function manageItemsFor(can, level = 0) {
  return manageItems.filter(
    (item) => item.ready && can(item.permission) && level >= (item.minLevel ?? 0),
  );
}
