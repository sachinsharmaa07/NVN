import { useState } from "react";
import { useLocation } from "react-router";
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
        // Desktop: a floating window above the bubble, like a Mac popover; phones: a bottom sheet.
        className={cn(
          "flex flex-col gap-0 overflow-hidden",
          isDesktop
            ? "inset-y-auto top-auto right-5 bottom-20 h-[min(40rem,calc(100dvh-7rem))] w-[24rem] rounded-xl border-0 sm:max-w-[24rem]"
            : "h-[85dvh] rounded-t-xl",
        )}
        style={isDesktop ? undefined : { paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <SheetHeader className="mb-3 border-b pr-12 vibrancy-bar">
          <SheetTitle className="text-base">{t("chat.title")}</SheetTitle>
          <SheetDescription className="max-w-prose text-sm">
            {t(signedIn ? "chat.intro" : "chat.introGuest")}
          </SheetDescription>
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
