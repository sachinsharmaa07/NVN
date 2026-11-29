import { lazy, Suspense } from "react";
import { PanelLeftCloseIcon } from "@/components/system/icons/PanelLeftCloseIcon";
import { PanelLeftOpenIcon } from "@/components/system/icons/PanelLeftOpenIcon";
import * as m from "motion/react-m";
import { Link, NavLink } from "react-router";
import { BrandMark } from "@/components/system/BrandMark";
import { IconTile } from "@/components/system/IconTile";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useCan } from "@/hooks/useCan";
import { useNavIntent } from "@/hooks/useNavIntent";
import { usePagePrimaryClaimed } from "@/hooks/usePagePrimary";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { t } from "@/i18n/t";
import { springs, useMotionSafe } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { manageItemsFor } from "./manageItems";
import { navItemsFor, sidebarExtras } from "./navItems";
import { focusRing } from "./navStyles";
import { loadSidebarTooltip, useSidebarTooltip } from "./useSidebarTooltip";

const SidebarTooltip = lazy(loadSidebarTooltip);

/*
 * Desktop navigation (1024px and up, docs/UI.md §5). Hidden below that by CSS, where the bottom
 * bar takes over. 16rem wide, or 3rem with icons only; the choice is saved (useSidebarCollapsed).
 * Top to bottom: the primary button, the pages, the "Manage" group (only what this person may open,
 * absent when nothing) and the collapse toggle at the foot. No brand here: the top bar already has it
 * (UI.md §1.2 limits the mark to TopBar, SuspendedLayout and the Landing footer).
 */
export function Sidebar() {
  const [collapsed, toggle] = useSidebarCollapsed();
  const can = useCan();
  const { level } = useAuth();
  const navItems = navItemsFor(can("issue:read_scope"));
  const primary = navItems.find((item) => item.primary);
  const links = [...navItems.filter((item) => !item.primary), ...sidebarExtras];
  const manage = manageItemsFor(can, level);
  const ToggleIcon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon;

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        // M3 navigation drawer (UI.md §0): full height, its own surface tone, brand at the top.
        "sticky top-0 z-sticky hidden h-dvh shrink-0 vibrancy text-sidebar-foreground lg:block",
        collapsed ? "w-20" : "w-68",
      )}
    >
      {/* Sticks under the 64px top bar and fills the rest of the screen, so the toggle sits at the foot. */}
      <div className={cn("flex h-full flex-col gap-1 pb-3", collapsed ? "items-center" : "px-3")}>
        <Link
          to="/"
          aria-label={t("shell.topBar.homeLink")}
          className={cn(
            "flex h-16 shrink-0 items-center rounded-full text-foreground",
            collapsed ? "justify-center" : "px-3",
            focusRing,
          )}
        >
          <BrandMark iconOnly={collapsed} />
        </Link>
        <nav aria-label={t("shell.nav.label")} className="flex flex-col gap-2">
          <PrimaryLink item={primary} collapsed={collapsed} />
          <ul className="mt-4 flex flex-col gap-1">
            {links.map((item) => (
              <SideLink key={item.to} item={item} collapsed={collapsed} />
            ))}
          </ul>
        </nav>

        {manage.length > 0 && (
          <nav aria-labelledby="sidebar-manage" className="mt-5 flex flex-col gap-0.5">
            {/* A label, not a heading: the page's h1 should be the first heading on the page. */}
            <p
              id="sidebar-manage"
              className={cn(
                "px-4 pt-2 pb-2 text-sm font-medium text-muted-foreground",
                collapsed && "sr-only",
              )}
            >
              {t("shell.manage.label")}
            </p>
            <ul className="flex flex-col gap-1">
              {manage.map((item) => (
                <SideLink key={item.to} item={item} collapsed={collapsed} />
              ))}
            </ul>
          </nav>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={t(collapsed ? "shell.sidebar.expand" : "shell.sidebar.collapse")}
          className={cn("mt-auto text-muted-foreground", !collapsed && "self-end")}
        >
          <ToggleIcon aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </aside>
  );
}

function PrimaryLink({ item, collapsed }) {
  const intent = useNavIntent(item.to);
  // Outline while the page shows its own primary, so each screen has one filled button (UI.md §6).
  const pageHasPrimary = usePagePrimaryClaimed();
  return (
    <WithTooltip show={collapsed} label={t(item.longLabelKey)}>
      <Button
        asChild
        variant={pageHasPrimary ? "outline" : "default"}
        size={collapsed ? "icon-lg" : "lg"}
        // M3 extended FAB: 16px corners, elevated, the one big action in the drawer.
        className={cn(
          "h-14 justify-start rounded-2xl shadow-md hover:shadow-lg",
          collapsed ? "size-14" : "self-start px-5",
        )}
      >
        <NavLink to={item.to} aria-label={collapsed ? t(item.longLabelKey) : undefined} {...intent}>
          <item.icon aria-hidden="true" className="size-6" />
          {!collapsed && t(item.longLabelKey)}
        </NavLink>
      </Button>
    </WithTooltip>
  );
}

// One page link. The active background is a shared layout element, so it slides between items.
function SideLink({ item, collapsed }) {
  const intent = useNavIntent(item.to);
  const transition = useMotionSafe(springs.snappy);
  return (
    <li>
      <WithTooltip show={collapsed} label={t(item.labelKey)}>
        <NavLink
          to={item.to}
          end={item.end}
          aria-label={collapsed ? t(item.labelKey) : undefined}
          {...intent}
          className={({ isActive }) =>
            cn(
              // isolate: the sliding pill sits behind the label. M3 drawer item: 48px, full pill.
              "relative isolate flex h-12 items-center gap-3 rounded-full text-sm font-medium transition-colors duration-fast ease-standard",
              collapsed ? "w-14 justify-center" : "pr-4 pl-2",
              isActive
                ? "text-sidebar-accent-foreground"
                : "text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground",
              focusRing,
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <m.span
                  aria-hidden="true"
                  layoutId="sidebar-active"
                  transition={transition}
                  className="absolute inset-0 -z-10 rounded-full bg-sidebar-accent"
                />
              )}
              <IconTile icon={item.icon} tone={item.tone} size="sm" />
              {!collapsed && t(item.labelKey)}
            </>
          )}
        </NavLink>
      </WithTooltip>
    </li>
  );
}

// Icon-only items show their name in a tooltip on hover and keyboard focus. The aria-label above
// carries the name for screen readers, so the tooltip is only a visual hint (UI.md §6 Tooltip).
function WithTooltip({ show, label, children }) {
  const ready = useSidebarTooltip(show);
  if (!show || !ready) return children;
  return (
    <Suspense fallback={children}>
      <SidebarTooltip label={label}>{children}</SidebarTooltip>
    </Suspense>
  );
}
