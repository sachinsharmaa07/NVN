import { ShareSwitches } from "@/components/report/ShareSwitches";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/hooks/useApi";
import { detailKey, onConflict } from "@/hooks/useIssues";
import { toast } from "@/lib/toast";
import { t } from "@/i18n/t";

/** M5-SHARE: the reporter changes "show my name" / "show my photos" later. Not optimistic; 409 refetches. */
// Here, not in hooks/useIssues.js: that file loads with the shell, this only with the ticket page.
function useSharing(ticketId) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api(`/api/issues/${ticketId}/sharing`, { method: "PATCH", body }),
    onSuccess: (issue) => {
      toast.success(t("issues.sharing.saved"));
      queryClient.setQueryData(detailKey(ticketId), issue);
    },
    onError: (error) =>
      onConflict(error, () => queryClient.invalidateQueries({ queryKey: detailKey(ticketId) })),
  });
}

/** The ticket's sharing choices, the same two switches as when reporting (M5-SHARE). Saves on each change. */
export function IssueSharing({ issue }) {
  const sharing = useSharing(issue.ticketId);
  return (
    <section aria-labelledby="sharing-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="sharing-title" className="text-h3">
          {t("issues.sharing.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("issues.sharing.hint")}</p>
      </div>
      <ShareSwitches
        hasPhotos={issue.photos.length > 0}
        photosPublic={issue.photosPublic}
        showName={issue.showReporterName}
        onChange={(key, value) =>
          !sharing.isPending && sharing.mutate({ [key]: value, version: issue.version })
        }
      />
      {sharing.isError && sharing.error.status !== 409 && (
        <p role="alert" className="text-sm text-destructive">
          {sharing.error.message}
        </p>
      )}
    </section>
  );
}
