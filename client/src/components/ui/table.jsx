import { cn } from "@/lib/utils";

// shadcn Table (UI.md §6: staff queue and admin lists at 1024px and up). Real <table> elements,
// so screen readers get row and column navigation. The wrapper scrolls sideways if it must.
function Table({ className, ...props }) {
  return (
    // M3 data table inside a filled card (UI.md §0).
    <div data-slot="table-container" className="panel relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}
// Not sticky: inside the overflow-x-auto wrapper, `sticky top-16` pinned the header 64px down over the
// first rows (the wrapper, not the page, is its scroll container), which also blocked clicks on them.
function TableHeader({ className, ...props }) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}
function TableBody({ className, ...props }) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}
function TableRow({ className, ...props }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border/70 transition-colors duration-fast hover:bg-foreground/[0.05]",
        className,
      )}
      {...props}
    />
  );
}
function TableHead({ className, scope = "col", ...props }) {
  return (
    <th
      data-slot="table-head"
      scope={scope}
      className={cn(
        "h-11 px-3 text-left align-middle font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
function TableCell({ className, ...props }) {
  return <td data-slot="table-cell" className={cn("p-3 align-middle", className)} {...props} />;
}
function TableCaption({ className, ...props }) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}
export { Table, TableHeader, TableBody, TableHead, TableRow, TableCell, TableCaption };
