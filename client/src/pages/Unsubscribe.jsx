import { useMutation } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { MailCheckIcon } from "@/components/system/icons/MailCheckIcon";
import { MailIcon } from "@/components/system/icons/MailIcon";
import { MailWarningIcon } from "@/components/system/icons/MailWarningIcon";
import { EmptyState } from "@/components/system/EmptyState";
import { Button } from "@/components/ui/button";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import { t } from "@/i18n/t";
import { apiPost } from "@/lib/api";

const ID = /^[a-f0-9]{24}$/;
const TOKEN = /^[a-f0-9]{64}$/;

/**
 * The page behind the "Stop these emails" link (M5-MAIL). No sign-in: the HMAC in the link is the proof.
 * It POSTs only on the button press, so a mail scanner opening the link never unsubscribes anyone.
 */
export function Unsubscribe() {
  useClaimPagePrimary();
  const [params] = useSearchParams();
  const u = params.get("u") ?? "";
  const tk = params.get("t") ?? "";
  const stop = useMutation({
    mutationFn: () =>
      apiPost(`/api/email/unsubscribe?u=${encodeURIComponent(u)}&t=${encodeURIComponent(tk)}`, {
        body: {},
      }),
  });
  const profile = (
    <Button asChild variant="secondary">
      <Link to="/profile">{t("profile.unsubscribe.toProfile")}</Link>
    </Button>
  );
  let state;
  if (!ID.test(u) || !TOKEN.test(tk) || stop.isError)
    state = {
      icon: MailWarningIcon,
      title: t("profile.unsubscribe.badTitle"),
      hint: t("profile.unsubscribe.badBody"),
      action: profile,
    };
  else if (stop.isSuccess)
    state = {
      icon: MailCheckIcon,
      title: t("profile.unsubscribe.doneTitle"),
      hint: t("profile.unsubscribe.doneBody"),
      action: profile,
    };
  else
    state = {
      icon: MailIcon,
      title: t("profile.unsubscribe.title"),
      hint: t("profile.unsubscribe.body"),
      action: (
        <Button loading={stop.isPending} onClick={() => stop.mutate()}>
          {t("profile.unsubscribe.confirm")}
        </Button>
      ),
    };
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 *:max-w-160 md:px-6 md:py-12 lg:px-8">
      <div role="status" aria-live="polite">
        <EmptyState titleAs="h1" {...state} />
      </div>
    </div>
  );
}

export default Unsubscribe;
