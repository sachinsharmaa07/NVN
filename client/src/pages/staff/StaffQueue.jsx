import { InboxIcon } from "@/components/system/icons/InboxIcon";
import { SearchXIcon } from "@/components/system/icons/SearchXIcon";
import { startTransition, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IssueDrawer } from "@/components/staff/IssueDrawer";
import { QueueFilters } from "@/components/staff/QueueFilters";
import { QueueCard } from "@/components/staff/QueueList";
import { queueColumns } from "@/components/staff/queueColumns";
import { QUEUE_FILTER_KEYS } from "@/components/staff/queueFilterKeys";
import { EmptyState } from "@/components/system/EmptyState";
import { LedgerTable } from "@/components/system/LedgerTable";
import { PageHeader } from "@/components/system/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { useEscalatedCount, useStaffIssues } from "@/hooks/useStaffIssues";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";

function Queue() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const filters = Object.fromEntries(QUEUE_FILTER_KEYS.map((k) => [k, params.get(k) ?? ""]));
  // M7-STATE: a state desk opens on "Escalated to you"; ?view=all is everything open in its state.
  const desk = user?.role === "state_officer";
  const view = desk && params.get("view") !== "all" ? "escalated" : "all";
  const query = useStaffIssues({ ...filters, escalated: view === "escalated" ? "true" : "" });
  const escalated = useEscalatedCount(desk);
  const issues = query.data?.pages.flatMap((p) => p.items) ?? [];
  // The drawer keeps only the ticket ID; the row comes from the cache, so refetches keep it current.
  // When the issue leaves this view (e.g. resolved), the drawer closes.
  const [selected, setSelected] = useState(null);
  const issue = issues.find((i) => i.ticketId === selected) ?? null;
  // The row button that opened the drawer: focus goes back to it on close.
  const [openedFrom, setOpenedFrom] = useState(null);
  const [announcement, setAnnouncement] = useState("");

  const setFilters = useCallback(
    (patch) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  async function loadMore() {
    const result = await query.fetchNextPage();
    const after = result.data?.pages.flatMap((p) => p.items).length ?? issues.length;
    setAnnouncement(t("issues.mine.loaded", { count: after - issues.length }));
  }

  // A transition: the press paints at once and the drawer (the heavy render) follows in yieldable slices,
  // which keeps this interaction's INP down on slow phones (UI.md §5.2).
  function open(row, button) {
    startTransition(() => {
      setOpenedFrom(button);
      setSelected(row.ticketId);
    });
  }

  // J / K move between rows (spec §9.13); Enter opens the focused row and Esc closes the sheet already.
  useEffect(() => {
    if (selected) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== "j" && e.key !== "k")) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], [role=listbox]")) return;
      // Only the visible shape: the table from 1024px, the cards below it.
      const rows = [...document.querySelectorAll("[data-queue-row]")].filter(
        (el) => el.offsetParent,
      );
      if (rows.length === 0) return;
      e.preventDefault();
      const at = rows.indexOf(document.activeElement);
      const next =
        at < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, at + (e.key === "j" ? 1 : -1)));
      rows[next].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const filtered = QUEUE_FILTER_KEYS.some((k) => filters[k]);
  // Cursors give no total: count what is loaded; "Load more" follows when there is more.
  const countLabel = plural(
    issues.length,
    filters.status ? "staff.queue.count" : "staff.queue.countOpen",
  );

  const emptyKey = view === "escalated" ? "staff.queue.escalatedEmpty" : "staff.queue.empty";
  const list = (
    <>
      <QueueFilters filters={filters} onChange={setFilters} />
      <LedgerTable
        columns={queueColumns(open)}
        rows={issues}
        getRowKey={(row) => row.ticketId}
        renderCard={(row, isSelected) => (
          <QueueCard issue={row} selected={isSelected} onOpen={open} />
        )}
        caption={t("staff.queue.caption")}
        countLabel={countLabel}
        selectedKey={selected}
        busy={query.isPlaceholderData}
        isLoading={query.isPending}
        isError={query.isError}
        errorTitle={t("staff.queue.error")}
        onRetry={() => query.refetch()}
        empty={
          <EmptyState
            icon={filtered ? SearchXIcon : InboxIcon}
            title={filtered ? t("staff.queue.noMatch") : t(emptyKey)}
            hint={filtered ? t("staff.queue.noMatchHint") : t(`${emptyKey}Hint`)}
          />
        }
        hasMore={query.hasNextPage}
        onLoadMore={loadMore}
        loadingMore={query.isFetchingNextPage}
      />
    </>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-6 md:py-12 lg:px-8">
      <PageHeader
        title={t("staff.queue.title")}
        description={t(desk ? "staff.queue.deskDescription" : "staff.queue.description")}
      />
      {desk ? (
        <Tabs
          value={view}
          // Filters stay as they are; only the view changes ("" = the default, Escalated).
          onValueChange={(v) => setFilters({ view: v === "all" ? "all" : "" })}
          className="gap-6"
        >
          <TabsList aria-label={t("staff.queue.views")}>
            <TabsTrigger value="escalated">
              {t("staff.queue.tabEscalated")}
              {escalated && (
                <Badge variant="secondary" className="ms-2 rounded-lg tabular-nums">
                  {escalated.count}
                  {escalated.more && "+"}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="all">{t("staff.queue.tabAll")}</TabsTrigger>
          </TabsList>
          <TabsContent value={view} className="flex flex-col gap-6">
            {list}
          </TabsContent>
        </Tabs>
      ) : (
        list
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <IssueDrawer
        issue={issue}
        open={Boolean(issue)}
        onOpenChange={(o) => !o && setSelected(null)}
        onCloseAutoFocus={(e) => {
          // Back to the row that opened it; if that row has left the list, let Radix decide.
          if (openedFrom?.isConnected) {
            e.preventDefault();
            openedFrom.focus();
          }
        }}
      />
    </div>
  );
}

// Staff, department heads, city admins and above (issue:read_scope). Others see the 403 in place.
export function StaffQueue() {
  return (
    <RequireAuth verified permission="issue:read_scope">
      <Queue />
    </RequireAuth>
  );
}

export default StaffQueue;
