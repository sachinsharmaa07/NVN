import { Link } from "react-router";
import { focusRing } from "@/components/nav/navStyles";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

/*
 * The overview ledgers (M6-HOME): one row per department (a city or one department) or per city (a state
 * or the whole country). The first cell is the row's one focusable element: Departments for a city admin,
 * "open this city" for state and national callers, plain text otherwise.
 */
const num = new Intl.NumberFormat("en-IN");
const NUMBERS = ["open", "atRisk", "breached", "onHold", "fixed30d"];

const hours = (h) => (h == null ? "" : t("admin.overview.hours", { count: num.format(h) }));
const numberCols = (extra = []) =>
  [...NUMBERS, "medianHours", ...extra].map((key) => ({
    key,
    header: t(`admin.overview.col.${key}`),
    align: "right",
    className: "tabular-nums",
    cell: (r) => (key === "medianHours" ? hours(r.medianHours) : num.format(r[key])),
  }));

// 48px tall on touch screens (UI.md §10), the text's own height with a mouse.
const linkClass = cn(
  "inline-flex items-center font-medium text-primary underline-offset-4 hover:underline pointer-coarse:min-h-12",
  focusRing,
);

export function departmentColumns({ linkToDepartments }) {
  return [
    {
      key: "name",
      header: t("admin.overview.col.department"),
      cell: (r) =>
        linkToDepartments ? (
          <Link to="/admin/departments" className={linkClass}>
            {r.name}
          </Link>
        ) : (
          <span className="font-medium">{r.name}</span>
        ),
    },
    ...numberCols(["staff"]),
  ];
}

export function cityColumns(onOpen) {
  return [
    {
      key: "name",
      header: t("admin.overview.col.city"),
      cell: (r) => (
        <button type="button" onClick={() => onOpen(r)} className={cn(linkClass, "text-left")}>
          {r.name}
        </button>
      ),
    },
    ...numberCols(),
  ];
}

/** The phone card: the name, then every number as a label and value. */
export function overviewCard(row, columns) {
  const [first, ...rest] = columns;
  return (
    <div className="flex flex-col gap-3 rounded-card border bg-card p-4">
      {first.cell(row)}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {rest.map((c) => (
          <div key={c.key} className="contents">
            <dt className="text-muted-foreground">{c.header}</dt>
            <dd className="text-right tabular-nums">{c.cell(row) || "–"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
