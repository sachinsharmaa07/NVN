import { useEffect, useState, ViewTransition } from "react";
import { Check } from "@/components/system/icons/Check";
import { Copy } from "@/components/system/icons/Copy";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/t";

const SIZES = {
  sm: "text-sm", // list cards (My issues)
  md: "text-xl",
  lg: "text-2xl sm:text-3xl md:text-4xl",
  // The counterfoil (UI.md §1: 39px). 24px below 640px, so Copy stays on the same line at 375.
  xl: "text-2xl sm:text-4xl",
};

/**
 * A ticket ID such as NIV-2026-000123, always in full (UI.md §8), in the display font with
 * tabular figures so the digits line up like a stamped counterfoil. Not monospace (UI.md §1).
 * The copy button is a 44px target with a translated aria-label; success and failure both toast.
 * `transitionName` (e.g. "ticket-" + id, unique on the page) makes the ID travel between pages.
 */
export function TicketId({ id, size = "md", copyable = true, transitionName, className }) {
  const [copied, setCopied] = useState(false);

  // Swap the icon back to "copy" two seconds after a successful copy.
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      // navigator.clipboard is missing on plain http and in some in-app browsers.
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(id);
      setCopied(true);
      toast.success(t("system.ticket.copied"));
    } catch {
      toast.error(t("system.ticket.copyFailed"));
    }
  }

  const Icon = copied ? Check : Copy;
  const text = (
    <span
      className={cn(
        // nowrap: an ID never breaks at its hyphens; on a narrow screen the button wraps instead.
        "font-stamp font-bold tracking-wide whitespace-nowrap text-foreground tabular-nums",
        SIZES[size] ?? SIZES.md,
      )}
    >
      {id}
    </span>
  );

  return (
    <span
      data-slot="ticket-id"
      className={cn("inline-flex flex-wrap items-center gap-2", className)}
    >
      {transitionName ? <ViewTransition name={transitionName}>{text}</ViewTransition> : text}
      {copyable && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={copy}
          aria-label={t("system.ticket.copy", { id })}
          className="text-muted-foreground hover:text-accent-foreground"
        >
          <Icon aria-hidden="true" />
        </Button>
      )}
    </span>
  );
}
