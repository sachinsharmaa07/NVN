import { Building2Icon } from "@/components/system/icons/Building2Icon";
import { Link, Navigate } from "react-router";
import { BrandMark } from "@/components/system/BrandMark";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useCan } from "@/hooks/useCan";
import { t } from "@/i18n/t";
import { EMAIL_CONNECTION, GOOGLE_CONNECTION } from "@/lib/authConfig";

/** Where an authority lands after sign-in. Role comes from GET /api/me (MongoDB), never the token. */
function workspaceFor(can) {
  if (can("user:promote")) return "/admin"; // city_admin, super_admin: the overview (M6-HOME, M4-AUTH)
  if (can("user:read_scope")) return "/admin/users";
  if (can("issue:read_scope")) return "/staff";
  if (can("post:moderate")) return "/moderation";
  return null;
}

/*
 * /authority (M4-AUTH): the entry for department staff, heads, city offices and state officers. Same
 * Auth0 login as residents; it comes back here and sends the person to their workspace by role.
 */
export function Authority() {
  const auth = useAuth();
  const can = useCan();
  const go = (connection) => auth.login("/authority", { connection });

  if (auth.status === "signedIn") {
    const to = workspaceFor(can);
    if (to) return <Navigate to={to} replace />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4 py-10">
      <section
        aria-labelledby="authority-title"
        className="panel flex w-full max-w-md flex-col items-center gap-5 px-6 py-8 text-center sm:px-10"
      >
        <span className="relative">
          <BrandMark iconOnly className="[&_svg]:size-16" />
          <span className="absolute -right-2 -bottom-2 flex size-8 items-center justify-center rounded-full bg-card text-foreground shadow-md">
            <Building2Icon aria-hidden="true" className="size-4" />
          </span>
        </span>
        <div className="flex flex-col gap-2">
          <h1 id="authority-title" className="text-2xl">
            {t("auth.authority.title")}
          </h1>
          <p className="text-muted-foreground">{t("auth.authority.body")}</p>
        </div>

        {auth.status === "loading" && <Skeleton className="h-20 w-full" />}

        {auth.status === "signedIn" && (
          // Signed in, but the database gives this account no authority role.
          <div className="flex w-full flex-col gap-3" role="status">
            <p className="rounded-md bg-secondary px-3 py-2 text-sm">
              {t("auth.authority.signedInAs", { name: auth.user.name || auth.user.email })}
              <br />
              {t("auth.authority.notAuthority")}
            </p>
            <Button asChild variant="secondary">
              <Link to="/">{t("shell.common.goHome")}</Link>
            </Button>
          </div>
        )}

        {(auth.status === "signedOut" || auth.status === "error") && (
          <div className="flex w-full flex-col gap-2">
            <Button size="lg" onClick={() => go(GOOGLE_CONNECTION)}>
              {t("auth.signIn.google")}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => go(EMAIL_CONNECTION)}>
              {t("auth.signIn.email")}
            </Button>
            <p className="text-sm text-muted-foreground">{t("auth.authority.mfa")}</p>
          </div>
        )}

        <p className="border-t pt-4 text-sm text-muted-foreground">
          {t("auth.authority.resident")}{" "}
          <Link to="/" className="text-primary underline underline-offset-4">
            {t("auth.authority.residentLink")}
          </Link>
        </p>
      </section>
    </div>
  );
}

export default Authority;
