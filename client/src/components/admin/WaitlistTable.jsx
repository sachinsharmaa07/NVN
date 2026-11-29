import { LedgerTable } from "@/components/system/LedgerTable";
import { CircleCheckIcon } from "@/components/system/icons/CircleCheckIcon";
import { ClockIcon } from "@/components/system/icons/ClockIcon";
import { StateBadge } from "@/components/system/StateBadge";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { plural } from "@/lib/plural";

const area = (row) => [row.district, row.state].filter(Boolean).join(", ") || "–";
const Served = ({ row }) => (
  <StateBadge
    tone={row.isServed ? "good" : "neutral"}
    icon={row.isServed ? CircleCheckIcon : ClockIcon}
  >
    {served(row)}
  </StateBadge>
);
const fmt = (n) => new Intl.NumberFormat("en-IN").format(n);

// The count with a Peacock bar scaled to the busiest pincode (spec §9.15), so demand reads at a glance.
function CountBar({ count, max }) {
  return (
    <span className="flex items-center justify-end gap-3">
      <span aria-hidden="true" className="h-2 w-28 overflow-hidden rounded-full bg-secondary">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.max(4, (count / max) * 100)}%` }}
        />
      </span>
      <span className="w-12 text-right">{fmt(count)}</span>
    </span>
  );
}
const served = (row) => t(row.isServed ? "admin.waitlist.served" : "admin.waitlist.notServed");

/**
 * The waitlist as a ledger (02-lld §2): Pincode, Area, Sign-ups (right), Latest (right), Served (badge),
 * in the server's order (most sign-ups first). A top-N report, so no "Load more". Cards below 1024px.
 */
export function WaitlistTable({ rows, ...ledger }) {
  const max = Math.max(1, ...(rows ?? []).map((r) => r.count));
  const columns = [
    {
      key: "pin",
      header: t("admin.waitlist.colPincode"),
      cell: (row) => <span className="font-stamp text-xl tracking-wide">{row.pin}</span>,
    },
    { key: "area", header: t("admin.waitlist.colArea"), cell: area },
    {
      key: "count",
      header: t("admin.waitlist.colCount"),
      align: "right",
      className: "tabular-nums",
      cell: (row) => <CountBar count={row.count} max={max} />,
    },
    {
      key: "latest",
      header: t("admin.waitlist.colLatest"),
      align: "right",
      className: "tabular-nums",
      cell: (row) => formatDate(row.latestAt),
    },
    {
      key: "served",
      header: t("admin.waitlist.colServed"),
      cell: (row) => <Served row={row} />,
    },
  ];

  return (
    <LedgerTable
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.pin}
      caption={t("admin.waitlist.caption")}
      renderCard={(row) => (
        <div className="flex flex-col gap-2 panel p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-stamp text-xl tracking-wide">{row.pin}</span>
            <Served row={row} />
          </div>
          <span className="text-muted-foreground">{area(row)}</span>
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-secondary">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.max(4, (row.count / max) * 100)}%` }}
            />
          </span>
          <span className="text-sm tabular-nums">
            {plural(row.count, "admin.waitlist.cardCount", {
              count: fmt(row.count),
            })}
            {", "}
            {t("admin.waitlist.cardLatest", { date: formatDate(row.latestAt) })}
          </span>
        </div>
      )}
      {...ledger}
    />
  );
}
