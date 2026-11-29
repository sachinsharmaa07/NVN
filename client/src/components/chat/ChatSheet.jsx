import { useState } from "react";
import { useLocation } from "react-router";
import { IconTile } from "@/components/system/IconTile";
import { SparklesIcon } from "@/components/system/icons/SparklesIcon";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSignInPrompt } from "@/hooks/useSignInPrompt";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { ChatPanel } from "./ChatPanel";

/** The help chat sheet, loaded lazily by ChatBubble (components/system/LazyMenu.jsx). */
export default function ChatSheet({ trigger, defaultOpen }) {
  const { pathname, search } = useLocation();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { status } = useAuth();
  const { openSignIn } = useSignInPrompt();
  const [open, setOpen] = useState(defaultOpen);
  const signedIn = status === "signedIn";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      {/* Bottom sheet on phones (no Vaul drawer yet), side panel on desktop. */}
      <SheetContent
        side={isDesktop ? "right" : "bottom"}
        // Spec §9.12. Desktop: a 400x600 floating panel above the button (capped to the screen); phones: full screen.
        className={cn(
          "flex flex-col gap-0 overflow-hidden",
          isDesktop
            ? "inset-y-auto top-auto right-5 bottom-24 h-150 max-h-[calc(100dvh-8rem)] w-100 rounded-sheet border-0 shadow-float sm:max-w-100"
            : "h-dvh rounded-none",
        )}
        style={isDesktop ? undefined : { paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <SheetHeader className="mb-3 flex-row items-center gap-3 border-b pr-12">
          <IconTile icon={SparklesIcon} tone="violet" size="sm" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <SheetTitle className="text-h3">{t("chat.title")}</SheetTitle>
            <SheetDescription className="max-w-prose text-sm">
              {t(signedIn ? "chat.intro" : "chat.introGuest")}
            </SheetDescription>
          </div>
        </SheetHeader>
        {/* Everyone can ask general questions (POST /api/help); tickets need sign-in. */}
        <ChatPanel signedIn={signedIn} />
        {!signedIn && (
          <SheetFooter className="pt-0">
            {/* One overlay at a time (UI.md §6): this sheet closes before the sign-in one opens. */}
            <Button
              onClick={() => {
                setOpen(false);
                openSignIn({ returnTo: pathname + search });
              }}
            >
              {t("chat.signIn")}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
