import * as m from "motion/react-m";
import { Link, NavLink, useLocation } from "react-router";
import { t } from "@/i18n/t";
import { springs, useMotionSafe } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useCan, useCanReport } from "@/hooks/useCan";
import { useNavIntent } from "@/hooks/useNavIntent";
import { navItemsFor, reportItem } from "./navItems";
import { focusRing } from "./navStyles";

/*
 * Phone navigation (below 768px, UI.md §6): four tabs in a 72px bar plus the safe area, the current tab's icon
 * in a tint pill. Report is the Marigold floating button above the bar (ReportFab), never a tab.
 */
export function BottomBar() {
  const can = useCan();
  const canReport = useCanReport();
  const items = navItemsFor(can("issue:read_scope"));
  return (
    <>
      {canReport && <ReportFab />}
      <nav
        data-slot="bottom-bar"
        aria-label={t("shell.nav.label")}
        className="fixed inset-x-0 bottom-0 z-bottombar border-t bg-card md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid h-18 grid-cols-4">
          {items.map((item) => (
            <li key={item.to} className="flex justify-center">
              <Item item={item} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function Item({ item }) {
  const Icon = item.icon;
  const intent = useNavIntent(item.to);
  const transition = useMotionSafe(springs.snappy);
  return (
    <NavLink
      to={item.to}
      end={item.end}
      {...intent}
      className={({ isActive }) =>
        cn(
          "flex h-full w-full flex-col items-center justify-center gap-1 rounded-input text-xs font-semibold transition-colors duration-fast ease-standard",
          isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          focusRing,
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative isolate flex h-8 w-16 items-center justify-center">
            {isActive && (
              <m.span
                aria-hidden="true"
                layoutId="bottombar-active"
                transition={transition}
                className="absolute inset-0 -z-10 rounded-full bg-accent"
              />
            )}
            <Icon
              aria-hidden="true"
              weight={isActive ? "duotone" : "regular"}
              className={cn("size-6", isActive && "text-primary")}
            />
          </span>
          {t(item.labelKey)}
        </>
      )}
    </NavLink>
  );
}

/** The Marigold Report button, 16px above the tab bar on phones; hidden on the report page itself. */
function ReportFab() {
  const { pathname } = useLocation();
  const intent = useNavIntent(reportItem.to);
  if (pathname.startsWith("/report")) return null;
  const Icon = reportItem.icon;
  return (
    <Link
      to={reportItem.to}
      {...intent}
      className={cn(
        "press-edge edge-report fixed right-4 bottom-[calc(72px+env(safe-area-inset-bottom)+16px)] z-bottombar flex h-14 items-center gap-2 rounded-card bg-report px-5 text-base font-bold text-on-report shadow-float md:hidden",
        focusRing,
      )}
    >
      <Icon aria-hidden="true" weight="duotone" className="size-6" />
      {t(reportItem.labelKey)}
    </Link>
  );
}
