import { useState } from "react";
import { MailIcon } from "@/components/system/icons/MailIcon";
import { EmptyState } from "@/components/system/EmptyState";
import { ErrorState } from "@/components/system/ErrorState";
import { SkeletonList } from "@/components/system/SkeletonList";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useInvites, useRevokeInvite } from "@/hooks/useInvites";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { roleName } from "@/lib/roles";
import { toast } from "@/lib/toast";

/** "Staff, Roads, Ludhiana" */
// "Staff, Roads, Ludhiana", or "Punjab desk" for a state desk (M7-DESK).
const whereOf = (i) =>
  i.role === "state_officer"
    ? t("admin.invite.desk", { state: i.stateName ?? i.stateCode })
    : [roleName(i.role), i.departmentName, i.cityName].filter(Boolean).join(", ");

/** Pending invites (M6-INVITE): one card of rows, each with Withdraw behind a confirm step. */
export function InvitesList() {
  const query = useInvites();
  const revoke = useRevokeInvite();
  const [confirm, setConfirm] = useState(null); // the invite being withdrawn
  const invites = query.data?.pages.flatMap((p) => p.items) ?? [];

  const withdraw = () =>
    revoke.mutate(confirm.id, {
      onSuccess: () => toast.success(t("admin.invite.withdrawn", { email: confirm.email })),
      // 404: someone else withdrew it or it was just accepted; the list refreshes either way.
      onError: (e) => e.code === "NOT_FOUND" && toast.success(t("admin.invite.gone")),
      onSettled: () => setConfirm(null),
    });

  if (query.isPending) return <SkeletonList count={3} itemClassName="h-16 rounded-card" />;
  if (query.isError) {
    return (
      <ErrorState
        variant="inline"
        title={t("admin.invite.error")}
        onRetry={() => query.refetch()}
      />
    );
  }
  if (!invites.length) {
    return (
      <EmptyState
        icon={MailIcon}
        title={t("admin.invite.empty")}
        hint={t("admin.invite.emptyHint")}
      />
    );
  }
  return (
    <>
      <ul className="divide-y rounded-card border bg-card">
        {invites.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{i.email}</span>
              <span className="text-sm text-muted-foreground">{whereOf(i)}</span>
              <span className="text-xs text-muted-foreground">
                {t("admin.invite.expires", { date: formatDate(i.expiresAt) })}
              </span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("admin.invite.withdrawLabel", { email: i.email })}
              onClick={() => setConfirm(i)}
            >
              {t("admin.invite.withdraw")}
            </Button>
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {t("admin.users.loadMore")}
        </Button>
      )}
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(o) => !o && !revoke.isPending && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("admin.invite.withdrawTitle", { email: confirm?.email ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("admin.invite.withdrawBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoke.isPending}>
              {t("admin.invite.cancel")}
            </AlertDialogCancel>
            <Button variant="destructive" loading={revoke.isPending} onClick={withdraw}>
              {t("admin.invite.withdraw")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
