import ManageNav from "./ManageNav";
import { SideLink, WithTooltip } from "./SideLink";
import { PanelLeftCloseIcon } from "@/components/system/icons/PanelLeftCloseIcon";
import { PanelLeftOpenIcon } from "@/components/system/icons/PanelLeftOpenIcon";
import { Link, NavLink } from "react-router";
import { BrandMark } from "@/components/system/BrandMark";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useCan, useCanReport } from "@/hooks/useCan";
import { useNavIntent } from "@/hooks/useNavIntent";
import { usePagePrimaryClaimed } from "@/hooks/usePagePrimary";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { manageItemsFor } from "./manageItems";
import { reportItem, sideItemsFor } from "./navItems";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { focusRing } from "./navStyles";

/*
 * Navigation from 768px (UI.md §6): the rail (icons with tooltips) up to 1023px, the sidebar from 1024px,
 * where the person can collapse it (saved by useSidebarCollapsed). Phones use the bottom bar instead.
 * Top to bottom: the primary button, the pages, the "Manage" group (only what this person may open,
 * absent when nothing) and the collapse toggle at the foot. No brand here: the top bar already has it
 * (UI.md §1.2 limits the mark to TopBar, SuspendedLayout and the Landing footer).
 */
export function Sidebar() {
  const [userCollapsed, toggle] = useSidebarCollapsed();
  // 768-1023px is the rail (UI.md §6): always icons only; from 1024px the person chooses.
  const wide = useMediaQuery("(min-width: 1024px)");
  const collapsed = userCollapsed || !wide;
  const can = useCan();
  const { level } = useAuth();
  const primary = reportItem;
  const canReport = useCanReport();
  const links = sideItemsFor(can("issue:read_scope"), canReport);
  const manage = manageItemsFor(can, level);
  const ToggleIcon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon;

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        // M3 navigation drawer (UI.md §0): full height, its own surface tone, brand at the top.
        "sticky top-0 z-sticky hidden h-dvh shrink-0 border-r bg-sidebar text-sidebar-foreground md:block",
        collapsed ? "w-22" : "w-68",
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
          {canReport && <PrimaryLink item={primary} collapsed={collapsed} />}
          <ul className="mt-4 flex flex-col gap-1">
            {links.map((item) => (
              <SideLink key={item.to} item={item} collapsed={collapsed} />
            ))}
          </ul>
        </nav>

        {manage.length > 0 && <ManageNav items={manage} collapsed={collapsed} />}

        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={t(collapsed ? "shell.sidebar.expand" : "shell.sidebar.collapse")}
          className={cn(
            "mt-auto hidden text-muted-foreground lg:inline-flex",
            !collapsed && "self-end",
          )}
        >
          <ToggleIcon aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </aside>
  );
}

function PrimaryLink({ item, collapsed }) {
  const intent = useNavIntent(item.to);
  // Marigold Report (UI.md §5); white while the page shows its own main button, so each screen has one.
  const pageHasPrimary = usePagePrimaryClaimed();
  return (
    <WithTooltip show={collapsed} label={t(item.longLabelKey)}>
      <Button
        asChild
        variant={pageHasPrimary ? "secondary" : "report"}
        size={collapsed ? "icon-lg" : "lg"}
        className={cn("h-14 justify-start rounded-card", collapsed ? "size-14" : "w-full px-5")}
      >
        <NavLink to={item.to} aria-label={collapsed ? t(item.longLabelKey) : undefined} {...intent}>
          <item.icon aria-hidden="true" weight="duotone" className="size-6" />
          {!collapsed && t(item.longLabelKey)}
        </NavLink>
      </Button>
    </WithTooltip>
  );
}
