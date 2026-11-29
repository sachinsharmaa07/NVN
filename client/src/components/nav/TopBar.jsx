import { Link } from "react-router";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { BrandMark } from "@/components/system/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./NotificationBell";
import { focusRing } from "./navStyles";

/*
 * The app bar at the top of every page, on every screen size (docs/UI.md §5).
 * Left: the brand mark, which links home. Right: the notification bell (signed in only), the theme
 * menu (signed out only; signed in it lives in the account menu) and the account button.
 */
export function TopBar() {
  return (
    // M3 top app bar (UI.md §0): page surface, no rule. From 1024px the brand lives in the drawer.
    <header className="sticky top-0 z-sticky vibrancy-bar">
      <div className="flex h-16 items-center justify-between gap-4 px-4 md:px-6 lg:justify-end lg:px-6">
        <Link
          to="/"
          aria-label={t("shell.topBar.homeLink")}
          className={cn(
            "-mx-2 inline-flex min-h-11 items-center rounded-md px-2 text-foreground lg:hidden",
            focusRing,
          )}
        >
          <BrandMark />
        </Link>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
