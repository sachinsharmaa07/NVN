import { t } from "@/i18n/t";
import { ROLES, roleName } from "@/lib/roles";
import { cn } from "@/lib/utils";

/** Every role, highest first (spec §9.15): the current one outlined, the chosen one filled. */
export function RoleLadder({ current, next }) {
  return (
    <ol aria-label={t("admin.role.ladder")} className="flex flex-col gap-1">
      {[...ROLES].reverse().map((role) => {
        const isNext = role === next && next !== current;
        const isNow = role === current;
        return (
          <li
            key={role}
            className={cn(
              "flex items-center justify-between rounded-chip border-2 border-transparent px-3 py-1.5 text-sm",
              isNow && "border-border font-semibold",
              isNext && "border-primary bg-primary font-semibold text-primary-foreground",
              !isNow && !isNext && "text-muted-foreground",
            )}
          >
            {roleName(role)}
            {(isNow || isNext) && (
              <span className="text-xs">
                {t(isNext ? "admin.role.ladderNew" : "admin.role.ladderNow")}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
