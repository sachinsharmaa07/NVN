import { useState } from "react";
import { IssueSla } from "@/components/issues/IssueCard";
import { categoryOf } from "@/components/report/categories";
import { IconTile } from "@/components/system/IconTile";
import { StatusBadge } from "@/components/system/StatusBadge";
import { TicketId } from "@/components/system/TicketId";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AssignPanel, HoldPanel, StatusPanel, VisibilityPanel } from "./ActionPanels";
import { DrawerSections } from "./DrawerSections";
import { OwnerPanel } from "./OwnerPanel";

/*
 * Issue quick view for staff (UI.md 6): a Sheet from the right on desktop, a bottom Drawer on phones.
 * `issue` is the row from the cached queue, so after a write or a 409 refetch it is already the latest.
 * Actions open as panels in the same overlay; `panel` is which one. The header holds the title, the
 * ticket ID with Copy and the badges; `onCloseAutoFocus` lets the page put focus back on the row.
 */
export function IssueDrawer({ issue, open, onOpenChange, onCloseAutoFocus }) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [panel, setPanel] = useState("details");
  const [initial, setInitial] = useState(undefined); // the status the next-step button chose
  const back = () => setPanel("details");
  const openPanel = (name, status) => {
    setInitial(status);
    setPanel(name);
  };
  const change = (next) => {
    if (!next) setPanel("details");
    onOpenChange(next);
  };

  const title = issue?.title ?? "";
  const description = issue?.ticketId ?? "";
  // Ticket and badges sit in the header, under the title, on both shapes.
  const meta = issue && (
    <div className="flex flex-col gap-2">
      {/* Small, so the issue's title above stays the first thing read. */}
      <div className="flex items-center gap-3">
        <IconTile
          icon={categoryOf(issue.category).Icon}
          tone={categoryOf(issue.category).tone}
          size="sm"
        />
        <TicketId id={issue.ticketId} size="sm" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={issue.status} />
        <IssueSla issue={issue} />
      </div>
    </div>
  );
  const body = issue && (
    <div className="flex flex-col gap-6 overflow-y-auto px-4 pb-6">
      {panel === "details" && <DrawerSections issue={issue} onPanel={openPanel} />}
      {panel === "status" && <StatusPanel issue={issue} onDone={back} initial={initial} />}
      {panel === "assign" && <AssignPanel issue={issue} onDone={back} />}
      {panel === "hold" && <HoldPanel issue={issue} onDone={back} />}
      {panel === "visibility" && <VisibilityPanel issue={issue} onDone={back} />}
      {panel === "owner" && <OwnerPanel issue={issue} onDone={back} />}
    </div>
  );

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={change}>
        <SheetContent className="w-full gap-0 sm:max-w-lg" onCloseAutoFocus={onCloseAutoFocus}>
          <SheetHeader>
            <SheetTitle className="font-display text-h3">{title}</SheetTitle>
            <SheetDescription className="sr-only">{description}</SheetDescription>
            {meta}
          </SheetHeader>
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent className="max-h-[90dvh]" onCloseAutoFocus={onCloseAutoFocus}>
        <DrawerHeader className="text-left">
          <DrawerTitle className="font-display text-h3">{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{description}</DrawerDescription>
          {meta}
        </DrawerHeader>
        {body}
      </DrawerContent>
    </Drawer>
  );
}
