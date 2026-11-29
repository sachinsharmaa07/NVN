import { Link } from "react-router";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { ChatBubble } from "@/components/chat/ChatBubble";
import { BrandMark } from "@/components/system/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { usePageTitle } from "@/hooks/usePageTitle";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./NotificationBell";
import { focusRing } from "./navStyles";

/*
 * The top bar (UI.md §6): 56px on phones with the brand, 64px from 768px with the page's title (the brand lives
 * in the rail or sidebar there). Right: help chat (phones only), notifications, theme, account.
 */
export function TopBar() {
  const title = usePageTitle();
  return (
    <header className="sticky top-0 z-sticky border-b bg-card">
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:h-16 md:px-6">
        <Link
          to="/"
          aria-label={t("shell.topBar.homeLink")}
          className={cn(
            "-mx-2 inline-flex min-h-12 items-center rounded-input px-2 md:hidden",
            focusRing,
          )}
        >
          <BrandMark iconOnly="narrow" />
        </Link>
        {/* Visual only: the page's own h1 is the heading; this repeats it for orientation when scrolled. */}
        <p
          aria-hidden="true"
          className="hidden min-w-0 truncate font-display text-lg font-semibold md:block"
        >
          {title}
        </p>
        <div className="flex items-center gap-1">
          <ChatBubble inBar />
          <NotificationBell />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
