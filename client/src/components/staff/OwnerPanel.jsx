import { useState } from "react";
import { Panel } from "@/components/staff/ActionPanels";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStaffMembers, useStaffSubmit } from "@/hooks/useStaffIssues";
import { t } from "@/i18n/t";
import { roleName } from "@/lib/roles";

const NOBODY = "none"; // Radix Select items can't have an empty value

/**
 * M6-ASSIGNEE: a dept head or city admin picks who owns the issue, or nobody. Only the department's
 * active staff and dept heads are offered (the server checks the same rule).
 */
export function OwnerPanel({ issue, onDone }) {
  const members = useStaffMembers(issue.departmentId);
  const [ownerId, setOwnerId] = useState(issue.assignee?.id ?? NOBODY);
  const { submit, error, pending } = useStaffSubmit(issue, onDone);
  const changed = ownerId !== (issue.assignee?.id ?? NOBODY);
  const name = members.data?.find((m) => m.id === ownerId)?.name;
  return (
    <Panel
      title={t("staff.owner.title")}
      onBack={onDone}
      pending={pending}
      error={error || (members.isError ? t("staff.owner.loadError") : "")}
      canSubmit={changed}
      submitLabel={t("staff.owner.save")}
      onSubmit={() =>
        submit(
          "assignee",
          { assigneeId: ownerId === NOBODY ? null : ownerId },
          ownerId === NOBODY ? t("staff.owner.cleared") : t("staff.owner.saved", { name }),
        )
      }
    >
      <div className="grid gap-2">
        <Label htmlFor="owner-pick">{t("staff.owner.pick")}</Label>
        <Select value={ownerId} onValueChange={setOwnerId}>
          <SelectTrigger id="owner-pick">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NOBODY}>{t("staff.owner.none")}</SelectItem>
            {(members.data ?? []).map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {`${m.name} (${roleName(m.role)})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">{t("staff.owner.hint")}</p>
      </div>
    </Panel>
  );
}
