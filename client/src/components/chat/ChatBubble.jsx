import { SparklesIcon } from "@/components/system/icons/SparklesIcon";
import { useLocation } from "react-router";
import { LazyMenu } from "@/components/system/LazyMenu";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";

// The sheet and the chat itself load lazily (LazyMenu); the bubble is here from the first paint.
const loadSheet = () => import("./ChatSheet");
/*
 * Help chat launcher (UI.md §6, spec §9.12). Desktop and tablet: the Lavender "Ask Nivaran" button at the
 * bottom right. Phones: an icon button in the top bar (`inBar`), so it never stacks with the Report button.
 * Hidden on report step 2 (/report?step=2): it would cover the map. The open sheet covers the button.
 */
export function ChatBubble({ inBar = false }) {
  const { pathname, search } = useLocation();
  if (pathname === "/report" && new URLSearchParams(search).get("step") === "2") return null;

  return (
    <LazyMenu
      load={loadSheet}
      popup="dialog"
      trigger={
        inBar ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("shell.chat.open")}
            className="md:hidden"
          >
            <SparklesIcon
              aria-hidden="true"
              weight="duotone"
              className="size-6 text-tile-violet-foreground"
            />
          </Button>
        ) : (
          <Button
            aria-label={t("shell.chat.open")}
            className="fixed right-6 bottom-6 z-chat hidden h-14 gap-3 rounded-card bg-tile-violet-foreground px-5 text-base text-tile-violet shadow-float hover:brightness-105 md:inline-flex"
          >
            <SparklesIcon aria-hidden="true" weight="duotone" className="size-6" />
            <span aria-hidden="true">{t("chat.askAi")}</span>
          </Button>
        )
      }
    />
  );
}
