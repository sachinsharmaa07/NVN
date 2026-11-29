import { LogOutIcon } from "@/components/system/icons/LogOutIcon";
import { AccountAvatar } from "@/components/auth/AccountAvatar";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PageHeader } from "@/components/system/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { t } from "@/i18n/t";

function ProfileContent() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 *:max-w-2xl md:px-6 md:py-10 lg:px-8">
      <PageHeader title={t("profile.page.title")} description={t("profile.page.description")} />
      {/* Account card, like the top of macOS System Settings: who you are, and the way out. */}
      <section aria-label={user.name || user.email} className="panel flex items-center gap-4 p-4">
        <AccountAvatar user={user} className="size-14 text-lg" />
        {/* Email and role are in the details below; the card stays a name and a face. */}
        <p className="min-w-0 flex-1 truncate text-lg font-semibold">{user.name || user.email}</p>
      </section>
      <ProfileForm user={user} />
      <div className="flex justify-end border-t pt-6">
        <Button variant="secondary" onClick={() => logout()}>
          <LogOutIcon aria-hidden="true" />
          {t("auth.account.signOut")}
        </Button>
      </div>
    </div>
  );
}

// Unverified users may edit their profile; suspended ones are redirected by RequireAuth.
export function Profile() {
  return (
    <RequireAuth>
      <ProfileContent />
    </RequireAuth>
  );
}

export default Profile;
