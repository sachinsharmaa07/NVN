import { UserIdentity } from "@/components/admin/UserParts";
import { ErrorState } from "@/components/system/ErrorState";
import { SkeletonList } from "@/components/system/SkeletonList";
import { ResponsiveDialog } from "@/components/system/ResponsiveDialog";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";
import { roleName } from "@/lib/roles";

/** A department's people (name, email, role) and "Invite to this department". `people` is the query. */
export function PeopleDialog({ department, people, open, onOpenChange, onInvite }) {
  const items = people.data?.items ?? [];
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("admin.departments.peopleTitle", { name: department.name })}
      footer={<Button onClick={onInvite}>{t("admin.departments.invite")}</Button>}
    >
      {people.isPending && <SkeletonList count={3} itemClassName="h-14 rounded-card" />}
      {people.isError && (
        <ErrorState
          variant="inline"
          title={t("admin.users.error")}
          onRetry={() => people.refetch()}
        />
      )}
      {people.data && !items.length && (
        <p className="text-muted-foreground">{t("admin.departments.noPeople")}</p>
      )}
      {items.length > 0 && (
        <ul className="divide-y rounded-card border">
          {items.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <UserIdentity user={u} />
              <span className="shrink-0 text-sm text-muted-foreground">{roleName(u.role)}</span>
            </li>
          ))}
        </ul>
      )}
    </ResponsiveDialog>
  );
}
