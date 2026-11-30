import { PageHeader } from "@/components/system/PageHeader";

/**
 * The frame every Manage page shares (M6 step 09): one width (max 1200px), one gutter, the page title in
 * the header with an optional one-line description and the page's one main action on the right. Header
 * props go straight to PageHeader.
 */
export function ManagePage({ children, ...header }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-6 md:py-12 lg:px-8">
      <PageHeader {...header} />
      {children}
    </div>
  );
}
