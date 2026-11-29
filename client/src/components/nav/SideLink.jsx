import { lazy, Suspense } from "react";
import * as m from "motion/react-m";
import { NavLink } from "react-router";
import { IconTile } from "@/components/system/IconTile";
import { useNavIntent } from "@/hooks/useNavIntent";
import { t } from "@/i18n/t";
import { springs, useMotionSafe } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { focusRing } from "./navStyles";
import { loadSidebarTooltip, useSidebarTooltip } from "./useSidebarTooltip";

const SidebarTooltip = lazy(loadSidebarTooltip);

// One page link. The active background is a shared layout element, so it slides between items.
export function SideLink({ item, collapsed }) {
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
export function WithTooltip({ show, label, children }) {
  const ready = useSidebarTooltip(show);
  if (!show || !ready) return children;
  return (
    <Suspense fallback={children}>
      <SidebarTooltip label={label}>{children}</SidebarTooltip>
    </Suspense>
  );
}
