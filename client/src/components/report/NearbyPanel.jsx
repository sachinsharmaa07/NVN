import { useMutation, useQuery } from "@tanstack/react-query";
import { HeartIcon } from "@/components/system/icons/HeartIcon";
import { CATEGORIES } from "@/components/report/categories";
import { IconTile } from "@/components/system/IconTile";
import { StatusBadge } from "@/components/system/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { t } from "@/i18n/t";

/**
 * "Already reported nearby" (M5-DUP, spec §9.3): open issues of the chosen kind within 150 m. Supporting one
 * ends the flow (onSupported) instead of filing a duplicate; "Mine is different" just carries on.
 */
export function NearbyPanel({ lat, lng, category, onSupported }) {
  const api = useApi();
  const nearby = useQuery({
    queryKey: ["nearby", lat, lng, category],
    enabled: Boolean(category && lat != null && lng != null),
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      api(`/api/issues/nearby?lat=${lat}&lng=${lng}&category=${category}`, { signal }),
  });
  const support = useMutation({
    mutationFn: (ticketId) => api(`/api/issues/${ticketId}/support`, { method: "POST", body: {} }),
    onSuccess: (res) => onSupported(res.ticketId),
  });
  const items = nearby.data?.items ?? [];
  if (items.length === 0) return null;
  const { Icon, tone } = CATEGORIES.find((c) => c.value === category) ?? CATEGORIES.at(-1);
  return (
    <section
      aria-labelledby="nearby-title"
      className="flex flex-col gap-3 rounded-card bg-tile-rose p-4"
    >
      <div>
        <h2 id="nearby-title" className="text-h3 text-tile-rose-foreground">
          {t("report.nearby.title")}
        </h2>
        <p className="text-sm text-tile-rose-foreground">{t("report.nearby.hint")}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {items.slice(0, 3).map((issue) => (
          <li
            key={issue.ticketId}
            className="flex flex-col gap-3 rounded-card border bg-card p-3 sm:flex-row sm:items-center"
          >
            <IconTile icon={Icon} tone={tone} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="line-clamp-2 font-semibold">{issue.title}</p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <StatusBadge status={issue.status} />
                {t("report.nearby.away", { distance: issue.distanceM })}
              </p>
            </div>
            <Button
              variant="celebrate"
              size="sm"
              loading={support.isPending && support.variables === issue.ticketId}
              onClick={() => support.mutate(issue.ticketId)}
            >
              <HeartIcon aria-hidden="true" weight="duotone" />
              {t("report.nearby.support")}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-tile-rose-foreground">{t("report.nearby.different")}</p>
    </section>
  );
}
