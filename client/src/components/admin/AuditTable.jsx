import { Building2Icon } from "@/components/system/icons/Building2Icon";
import { ClipboardListIcon } from "@/components/system/icons/ClipboardListIcon";
import { MessageSquareIcon } from "@/components/system/icons/MessageSquareIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { ScrollTextIcon } from "@/components/system/icons/ScrollTextIcon";
import { UserRoundIcon } from "@/components/system/icons/UserRoundIcon";
import { UsersRoundIcon } from "@/components/system/icons/UsersRoundIcon";
import { IconTile } from "@/components/system/IconTile";
import { CopyIcon } from "@/components/system/icons/CopyIcon";
import { toast } from "sonner";
import { actionLabel, shortId, targetLabel } from "@/components/admin/auditText";
import { LedgerTable } from "@/components/system/LedgerTable";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";
import { formatDateTime } from "@/lib/format";
import { roleName } from "@/lib/roles";

// Spec §9.15: a tile per row. The icon is what changed (the target), the tone how much (the verb).
const TARGET_ICON = {
  user: UserRoundIcon,
  issue: ClipboardListIcon,
  post: MessageSquareIcon,
  comment: MessageSquareIcon,
  city: Building2Icon,
  department: UsersRoundIcon,
  blog: NewspaperIcon,
};
const toneOf = (verb) =>
  /delete|suspend|failed/.test(verb)
    ? "rose"
    : /hide|hold|visibility/.test(verb)
      ? "amber"
      : /create|restore|reactivate|resume/.test(verb)
        ? "green"
        : "slate";

// A known action reads as words; one this client doesn't know yet shows its raw code, muted.
function Action({ action }) {
  const label = actionLabel(action);
  const [target, verb = ""] = action.split(".");
  return (
    <span className="flex items-center gap-3">
      <IconTile icon={TARGET_ICON[target] ?? ScrollTextIcon} tone={toneOf(verb)} size="sm" />
      {label ? <span>{label}</span> : <span className="text-muted-foreground">{action}</span>}
    </span>
  );
}

// Target type and a short id, with Copy for the full id (to paste into a search or a support note).
function Target({ row }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(row.targetId);
      toast.success(t("admin.audit.copied"));
    } catch {
      toast.error(t("admin.audit.copyFailed"));
    }
  }
  return (
    <span className="flex items-center gap-1">
      <span>{targetLabel(row.targetType)}</span>
      <span className="text-muted-foreground tabular-nums">{shortId(row.targetId)}</span>
      <Button
        variant="ghost"
        size="icon"
        onClick={copy}
        aria-label={t("admin.audit.copyId", { id: row.targetId })}
        // -my-3: the 44px tap target overhangs the line instead of pushing the text below the row's others.
        className="-my-3 text-muted-foreground"
      >
        <CopyIcon aria-hidden="true" />
      </Button>
    </span>
  );
}

// Who did it: a role (never a name or email, the server returns none), or the system job's label.
// The server's system actor labels (actorLabel in server/src/services) as words; anything else is "System".
const SYSTEM_BY = {
  "auth:link": "admin.audit.by.authLink",
  "script:bootstrap-super-admin": "admin.audit.by.bootstrap",
  "community-flags": "admin.audit.by.communityFlags",
  "sla-job": "admin.audit.by.slaJob",
};
const actorText = (actor) =>
  actor?.type === "system"
    ? t(SYSTEM_BY[actor.label] ?? "admin.audit.system")
    : roleName(actor?.role);

/**
 * The audit feed as a ledger: When (IST), Action, Target, Actor. Newest first, as the server sends it.
 * Below 1024px, one card per change with the same facts.
 */
export function AuditTable({ rows, ...ledger }) {
  const columns = [
    {
      key: "when",
      header: t("admin.audit.colWhen"),
      className: "whitespace-nowrap tabular-nums",
      cell: (row) => formatDateTime(row.at),
    },
    {
      key: "action",
      header: t("admin.audit.colAction"),
      cell: (row) => <Action action={row.action} />,
    },
    { key: "target", header: t("admin.audit.colTarget"), cell: (row) => <Target row={row} /> },
    { key: "actor", header: t("admin.audit.colActor"), cell: (row) => actorText(row.actor) },
  ];

  return (
    <LedgerTable
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      caption={t("admin.audit.caption")}
      renderCard={(row) => (
        <div className="flex flex-col gap-1 panel p-4">
          <span className="text-sm text-muted-foreground tabular-nums">
            {formatDateTime(row.at)}
          </span>
          <span className="font-medium">
            <Action action={row.action} />
          </span>
          <Target row={row} />
          <span className="text-sm text-muted-foreground">{actorText(row.actor)}</span>
        </div>
      )}
      {...ledger}
    />
  );
}
