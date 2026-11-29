import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { MANAGE_ICONS } from "./manageIcons";
import { SideLink } from "./SideLink";

/** The sidebar's Manage group: only what this person may open (staff and admins). */
export default function ManageNav({ items, collapsed }) {
  return (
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
        {items.map((item) => (
          <SideLink
            key={item.to}
            item={{ ...item, icon: MANAGE_ICONS[item.to] }}
            collapsed={collapsed}
          />
        ))}
      </ul>
    </nav>
  );
}
