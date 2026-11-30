import { useRef, useState } from "react";
import { adminErrorMessage } from "@/components/admin/adminErrors";
import { RoleFormFields } from "@/components/admin/RoleFormFields";
import { FieldError } from "@/components/system/FieldError";
import { ResponsiveDialog } from "@/components/system/ResponsiveDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCities } from "@/hooks/useCities";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useDepartments } from "@/hooks/useDepartments";
import { INVITE_ROLES, useCreateInvite } from "@/hooks/useInvites";
import { t } from "@/i18n/t";
import { serverFieldErrors } from "@/lib/fieldErrors";
import { assignableRoles, isCityBound, levelOf, roleNeeds } from "@/lib/roles";
import { toast } from "@/lib/toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_COPY = {
  USER_EXISTS: "admin.invite.userExists",
  CONFLICT: "admin.invite.alreadyPending",
};

/*
 * Invite someone who has no account yet (M6-INVITE; a super admin also a state desk, M7-DESK): email, role
 * and the scope it needs, the same fields
 * as a role change without the reason. `preset` = { role, cityId, departmentId } from a department card.
 * Pessimistic; the page gives each opening a new `key`, so it always starts fresh.
 */
export function InviteDialog({ actor, open, onOpenChange, preset = {}, returnFocusRef }) {
  const create = useCreateInvite();
  const roleRef = useRef(null);
  const cityFixed = isCityBound(actor);
  const [form, setForm] = useState({
    email: "",
    role: preset.role ?? "",
    cityId: cityFixed ? (actor.cityId ?? "") : (preset.cityId ?? ""),
    departmentId: preset.departmentId ?? "",
    stateCode: "",
  });
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const needs = roleNeeds(form.role);
  const [cityQuery, setCityQuery] = useState("");
  const cities = useCities({ enabled: needs.city && !cityFixed, q: useDebouncedValue(cityQuery) });
  const departments = useDepartments(needs.department ? form.cityId : "");
  const email = form.email.trim();
  const valid =
    EMAIL_RE.test(email) &&
    form.role &&
    (!needs.city || form.cityId) &&
    (!needs.department || form.departmentId) &&
    (!needs.state || form.stateCode);
  const requestClose = (next) => !(!next && create.isPending) && onOpenChange(next);

  async function submit(event) {
    event?.preventDefault();
    setError("");
    setFieldErrors({});
    try {
      await create.mutateAsync({
        email,
        role: form.role,
        ...(needs.city && { cityId: form.cityId }),
        ...(needs.department && { departmentId: form.departmentId }),
        ...(needs.state && { stateCode: form.stateCode }), // M7-DESK
      });
      toast.success(t("admin.invite.sent", { email }));
      onOpenChange(false);
    } catch (e) {
      if (e.code === "VALIDATION_ERROR") setFieldErrors(Object.fromEntries(serverFieldErrors(e)));
      setError(CODE_COPY[e.code] ? t(CODE_COPY[e.code]) : adminErrorMessage(e, "role"));
    }
  }

  const options = assignableRoles(actor.role).filter((r) => INVITE_ROLES.includes(r));
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={requestClose}
      title={t("admin.invite.title")}
      description={t("admin.invite.description")}
      contentProps={{
        onCloseAutoFocus: (event) => {
          if (!returnFocusRef?.current) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        },
      }}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => requestClose(false)}
            disabled={create.isPending}
          >
            {t("admin.invite.cancel")}
          </Button>
          <Button onClick={submit} disabled={!valid} loading={create.isPending}>
            {t("admin.invite.send")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="invite-email">{t("admin.invite.email")}</Label>
          <Input
            id="invite-email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            aria-describedby="invite-email-hint"
          />
          <p id="invite-email-hint" className="text-sm text-muted-foreground">
            {t("admin.invite.emailHint")}
          </p>
        </div>
        <RoleFormFields
          name={email || t("admin.invite.them")}
          options={options}
          form={form}
          setForm={setForm}
          needs={needs}
          needsMfa={levelOf(form.role) >= 4}
          cities={cities}
          cityQuery={cityQuery}
          onCityQuery={setCityQuery}
          departments={departments}
          cityFixed={cityFixed}
          fieldErrors={fieldErrors}
          roleRef={roleRef}
          withReason={false}
        />
        {error && (
          <div role="alert">
            <FieldError>{error}</FieldError>
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}
