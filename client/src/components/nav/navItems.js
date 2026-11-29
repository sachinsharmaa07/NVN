import { ClipboardListIcon } from "@/components/system/icons/ClipboardListIcon";
import { HouseIcon } from "@/components/system/icons/HouseIcon";
import { ListChecksIcon } from "@/components/system/icons/ListChecksIcon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { UsersIcon } from "@/components/system/icons/UsersIcon";

/*
 * The four places a citizen can go (docs/UI.md §5: max 4 items in the bottom bar).
 * One list feeds both the mobile bottom bar and the desktop sidebar, so they never disagree.
 * - labelKey: short label for the bottom bar; longLabelKey (optional): fuller label in the sidebar.
 * - primary: the one main action (Report). The bottom bar raises it; the sidebar shows it as a button.
 * - end: only active on an exact match ("/" would otherwise match every page).
 * Staff roles (issue:read_scope) get "Queue" in place of Report: navItemsFor(true).
 */
export const navItems = [
  { to: "/", labelKey: "shell.nav.home", icon: HouseIcon, end: true, tone: "teal" },
  { to: "/issues", labelKey: "shell.nav.issues", icon: ClipboardListIcon, tone: "blue" },
  {
    to: "/report",
    labelKey: "shell.nav.report",
    longLabelKey: "shell.nav.reportLong",
    icon: MapPinIcon,
    primary: true,
  },
  { to: "/community", labelKey: "shell.nav.community", icon: UsersIcon, tone: "violet" },
];

const queueItem = {
  to: "/staff",
  labelKey: "shell.nav.queue",
  longLabelKey: "shell.nav.queue",
  icon: ListChecksIcon,
  primary: true,
};

export const navItemsFor = (staff) =>
  staff ? navItems.map((item) => (item.primary ? queueItem : item)) : navItems;

// Sidebar only (the bottom bar holds four): public reading for everyone (M4-BLOG).
export const sidebarExtras = [
  { to: "/blog", labelKey: "shell.nav.blog", icon: NewspaperIcon, tone: "rose" },
];
