import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "motion/react";
import { HeartIcon } from "@/components/system/icons/HeartIcon";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBlogReader, useToggleHelpful } from "@/hooks/useBlogReader";
import { useCan } from "@/hooks/useCan";
import { useSignInPrompt } from "@/hooks/useSignInPrompt";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";
import { toast } from "@/lib/toast";

/**
 * "Helpful" under a post (M7-REACT): a toggle with its count. Signed out, it asks you to sign in; signed in
 * without issue:create (a state desk, a super admin) you see the count only.
 */
export function HelpfulButton({ post }) {
  const { status } = useAuth();
  const can = useCan();
  const { openSignIn } = useSignInPrompt();
  const reduceMotion = useReducedMotion();
  const signedIn = status === "signedIn";
  const reader = useBlogReader(post.slug, { enabled: signedIn });
  const toggle = useToggleHelpful(post.slug);
  const count = post.helpfulCount ?? 0;
  const on = Boolean(reader.data?.helpful);

  if (signedIn && !can("issue:create")) {
    return <p className="text-sm text-muted-foreground">{plural(count, "blog.helpful.count")}</p>;
  }
  function press() {
    if (!signedIn) return openSignIn({ returnTo: `/blog/${post.slug}` });
    toggle.mutate(!on, { onError: () => toast.error(t("blog.helpful.failed")) });
  }
  return (
    <Button
      variant={on ? "celebrate" : "secondary"}
      className="self-start"
      aria-pressed={on}
      disabled={signedIn && reader.isPending}
      onClick={press}
    >
      <HeartIcon aria-hidden="true" weight={on ? "duotone" : "regular"} />
      {t("blog.helpful.button")}{" "}
      {/* The digits animate; screen readers get the plain number ("Helpful 3"). */}
      <span className="sr-only">{count}</span>
      <NumberFlow
        aria-hidden="true"
        value={count}
        locales="en-IN"
        animated={!reduceMotion}
        className="tabular-nums"
      />
    </Button>
  );
}
