import { ClipboardListIcon } from "@/components/system/icons/ClipboardListIcon";
import { HouseIcon } from "@/components/system/icons/HouseIcon";
import { ListChecksIcon } from "@/components/system/icons/ListChecksIcon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { UsersIcon } from "@/components/system/icons/UsersIcon";

/*
 * Where people can go (UI.md §6, spec §7.6). Phones show four tabs; the rail and sidebar show the same list
 * (plus My issues for staff). Report is not a tab: it is the Marigold button (FAB on phones, the big button in
 * the sidebar). `end`: only active on an exact match ("/" would otherwise match every page). `tone`: tile hue.
 */
const home = { to: "/", labelKey: "shell.nav.home", icon: HouseIcon, end: true, tone: "teal" };
const issues = {
  to: "/issues",
  labelKey: "shell.nav.issues",
  icon: ClipboardListIcon,
  tone: "blue",
};
const community = {
  to: "/community",
  labelKey: "shell.nav.community",
  icon: UsersIcon,
  tone: "violet",
};
const blog = { to: "/blog", labelKey: "shell.nav.blog", icon: NewspaperIcon, tone: "rose" };
const queue = { to: "/staff", labelKey: "shell.nav.queue", icon: ListChecksIcon, tone: "amber" };

export const reportItem = {
  to: "/report",
  labelKey: "shell.nav.report",
  longLabelKey: "shell.nav.reportLong",
  icon: MapPinIcon,
};

export const navItems = [home, issues, community, blog];

/** The four phone tabs. Staff (issue:read_scope) get their Queue where My issues would be. */
export const navItemsFor = (staff) => (staff ? [home, queue, community, blog] : navItems);

/**
 * Rail and sidebar: room for both Queue and My issues. `reporter`: may have issues of their own (issue:read_own);
 * state officers and super admins can't, so My issues would only show them a 403.
 */
export const sideItemsFor = (staff, reporter = true) =>
  [home, staff && queue, reporter && issues, community, blog].filter(Boolean);
