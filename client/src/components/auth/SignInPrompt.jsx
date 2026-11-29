import { MailIcon } from "@/components/system/icons/MailIcon";
import { ResponsiveDialog } from "@/components/system/ResponsiveDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { t } from "@/i18n/t";
import { EMAIL_CONNECTION, GOOGLE_CONNECTION } from "@/lib/authConfig";
import { safePath } from "@/lib/safePath";

// Which wording each opener gets: the header button, a gated action, or an ended session.
const COPY = {
  default: { title: "auth.signIn.title", body: "auth.signIn.body" },
  gated: { title: "auth.signIn.titleGated", body: "auth.signIn.body" },
  expired: { title: "auth.signIn.titleExpired", body: "auth.signIn.bodyExpired" },
  signup: { title: "auth.signIn.titleSignup", body: "auth.signIn.bodySignup" },
};

// Google's "G" in its own colours, as Google's sign-in branding asks; decorative.
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

/*
 * The sign-in sheet: a bottom drawer on phones, a dialog on desktop. Both buttons start the
 * Auth0 redirect and come back to `returnTo` (cleaned by safePath so it can only be a page on
 * this site). Google is the primary choice; email (a 6-digit code, no password) is the quiet second one.
 */
export function SignInPrompt({ open, onOpenChange, returnTo = "/", variant = "default" }) {
  const auth = useAuth();
  const copy = COPY[variant] ?? COPY.default;
  const screenHint = variant === "signup" ? "signup" : undefined;
  const go = (connection) => auth.login(safePath(returnTo), { connection, screenHint });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(copy.title)}
      description={t(copy.body)}
      footer={
        // Own column so the hint sits under both buttons (the dialog footer is a row on desktop).
        <div className="flex w-full flex-col gap-2">
          <Button
            size="lg"
            variant="outline"
            className="text-foreground"
            onClick={() => go(GOOGLE_CONNECTION)}
          >
            <GoogleG />
            {t("auth.signIn.google")}
          </Button>
          <Button size="lg" onClick={() => go(EMAIL_CONNECTION)}>
            <MailIcon aria-hidden="true" />
            {t("auth.signIn.email")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">{t("auth.signIn.emailHint")}</p>
          {/* Staff and officers have their own entry (M4-AUTH). A plain link: this sheet sits outside the router. */}
          <a
            href="/authority"
            className="mt-2 self-center text-sm text-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          >
            {t("auth.authority.link")}
          </a>
        </div>
      }
    />
  );
}
