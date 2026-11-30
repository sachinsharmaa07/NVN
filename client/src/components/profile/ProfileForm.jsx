import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Separator } from "@/components/ui/separator";
import { useUpdateProfile } from "@/hooks/useUpdateProfile";
import { t } from "@/i18n/t";
import { formatDate } from "@/lib/format";
import { serverFieldErrors } from "@/lib/fieldErrors";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import {
  DetailsSection,
  EmailSection,
  HomePincodeSection,
  LanguageSection,
} from "./ProfileSections";

const DAY_MS = 24 * 60 * 60 * 1000;

// Mirrors the server's strict PATCH /api/me schema: these keys and nothing else.
const schema = z.object({
  name: z.string().trim().min(1, t("profile.form.nameError")).max(100, t("profile.form.nameError")),
  // M7-USERNAME. Empty only for an account the migration hasn't reached; then nothing is sent.
  username: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z][a-z0-9_]{2,19}$/, t("profile.form.usernameError")),
  ]),
  preferredLanguage: z.enum(["en", "hi"]),
  emailNotifications: z.boolean(),
  defaultPincode: z.union([
    z.literal(""),
    z.string().regex(/^[1-9][0-9]{5}$/, t("profile.form.pincodeError")),
  ]),
});

const toValues = (user) => ({
  name: user.name ?? "",
  username: user.username ?? "",
  preferredLanguage: user.preferredLanguage ?? "en",
  defaultPincode: user.defaultPincode ?? "",
  emailNotifications: user.emailNotifications !== false,
});

// The server refuses a handle before it changes anything else, so these keep the whole form's edits.
const USERNAME_COPY = {
  USERNAME_TAKEN: () => t("profile.form.usernameTaken"),
  USERNAME_RESERVED: () => t("profile.form.usernameReserved"),
  USERNAME_COOLDOWN: (error) =>
    t("profile.form.usernameCooldown", {
      date: formatDate(new Date(Date.now() + (error.details?.retryAfterDays ?? 30) * DAY_MS)),
    }),
};

export function ProfileForm({ user }) {
  const save = useUpdateProfile();
  // Save changes: its own primary button, so the sidebar's Report turns outline (one primary per screen).
  useClaimPagePrimary();
  const [formError, setFormError] = useState("");
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: toValues(user),
    mode: "onBlur", // validate on blur, then on every change once an error shows (UI.md §6)
  });
  const { reset, setError, setFocus } = form;

  // When the server's copy of the user changes (e.g. a refetch after you switch tabs), refresh the
  // form, but never over edits in progress.
  const { isDirty } = form.formState;
  useEffect(() => {
    if (!isDirty) reset(toValues(user));
  }, [user, isDirty, reset]);

  // Server field errors become our own wording (never the server's text), keyed by field.
  const FIELD_COPY = {
    name: t("profile.form.nameError"),
    defaultPincode: t("profile.form.pincodeError"),
    username: t("profile.form.usernameError"),
  };

  async function onSubmit(values) {
    setFormError("");
    try {
      const saved = await save.mutateAsync({
        name: values.name,
        preferredLanguage: values.preferredLanguage,
        defaultPincode: values.defaultPincode || null, // empty box means "no default"
        emailNotifications: values.emailNotifications,
        // Only a new handle: sending the same one is harmless, but this keeps the request minimal.
        ...(values.username && values.username !== user.username && { username: values.username }),
      });
      reset(toValues(saved.user)); // the saved values are the new "clean" state
    } catch (error) {
      if (USERNAME_COPY[error.code]) {
        setError("username", { message: USERNAME_COPY[error.code](error) });
        setFocus("username");
        return;
      }
      const fields = serverFieldErrors(error).filter(([name]) => name in values);
      if (error.code === "VALIDATION_ERROR" && fields.length) {
        fields.forEach(([name]) =>
          setError(name, { message: FIELD_COPY[name] ?? t("errors.common.validation") }),
        );
        setFocus(fields[0][0]); // first invalid field gets focus
      }
      // Network, 5xx and other errors: shown inline; the edits stay in the form.
      setFormError(error.message);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-8">
        <DetailsSection control={form.control} user={user} />
        <Separator />
        <HomePincodeSection control={form.control} />
        <Separator />
        <LanguageSection control={form.control} />
        <Separator />
        <EmailSection control={form.control} />

        {formError && (
          <div role="alert">
            <FieldError>{formError}</FieldError>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {/* Same label while saving: the spinner joins it, so the button keeps its width. */}
          <Button type="submit" loading={save.isPending}>
            {t("profile.form.save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || save.isPending}
            onClick={() => {
              reset(toValues(user));
              setFormError("");
            }}
          >
            {t("profile.form.cancel")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
