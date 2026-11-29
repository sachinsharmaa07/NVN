import { Building2Icon } from "@/components/system/icons/Building2Icon";
import { ListOrderedIcon } from "@/components/system/icons/ListOrderedIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { ScrollTextIcon } from "@/components/system/icons/ScrollTextIcon";
import { Settings2Icon } from "@/components/system/icons/Settings2Icon";
import { ShieldCheckIcon } from "@/components/system/icons/ShieldCheckIcon";
import { UsersRoundIcon } from "@/components/system/icons/UsersRoundIcon";

/*
 * The admin pages, in one list for the sidebar's "Manage" group and the account menu (UI.md §5).
 * - permission: shown only to people who hold it (cosmetic; the server checks every request).
 * - minLevel: Users and City settings also need level 2+, as the account menu has always required.
 * - ready: false until the page exists (steps 10-11 flip them), so nobody sees a dead link.
 */
export const manageItems = [
  {
    to: "/moderation",
    tone: "green",
    labelKey: "shell.manage.moderation",
    icon: ShieldCheckIcon,
    permission: "post:moderate",
    ready: true,
  },
  {
    to: "/admin/users",
    tone: "blue",
    labelKey: "shell.manage.users",
    icon: UsersRoundIcon,
    permission: "user:read_scope",
    minLevel: 2,
    ready: true,
  },
  {
    to: "/admin/city-settings",
    tone: "slate",
    labelKey: "shell.manage.citySettings",
    icon: Settings2Icon,
    permission: "user:promote",
    minLevel: 2,
    ready: true,
  },
  {
    to: "/admin/cities",
    tone: "amber",
    labelKey: "shell.manage.cities",
    icon: Building2Icon,
    permission: "city:onboard",
    ready: true,
  },
  {
    to: "/admin/waitlist",
    tone: "yellow",
    labelKey: "shell.manage.waitlist",
    icon: ListOrderedIcon,
    permission: "city:onboard",
    ready: true,
  },
  {
    to: "/admin/audit",
    tone: "slate",
    labelKey: "shell.manage.audit",
    icon: ScrollTextIcon,
    permission: "audit:read",
    ready: true,
  },
  {
    to: "/admin/blog",
    tone: "rose",
    labelKey: "shell.manage.blog",
    icon: NewspaperIcon,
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
