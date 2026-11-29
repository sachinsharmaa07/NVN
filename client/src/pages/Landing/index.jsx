import { lazy, Suspense, useState } from "react";
import { HowItWorks } from "./HowItWorks";
import { LandingFooter } from "./LandingFooter";
import { OpenIssuesList } from "./OpenIssuesList";
import { PincodeInput } from "./PincodeInput";
import { StatsNote, StatsRow } from "./StatsRow";
import { TimelinePreview } from "./TimelinePreview";
import { TrustSection } from "./TrustSection";
import { useAuth } from "@/hooks/useAuth";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import { useLookupPincode } from "@/hooks/useLookupPincode";
import { usePublicIssues } from "@/hooks/usePublicIssues";
import { t } from "@/i18n/t";

const OpenIssuesMap = lazy(() => import("./OpenIssuesMap"));

// The last pincode looked at on Home, so a returning visitor lands on their area (a convenience only).
const LAST_PIN = "nivaran-last-pincode";
const readLastPin = () => {
  try {
    return localStorage.getItem(LAST_PIN) ?? "";
  } catch {
    return "";
  }
};
const saveLastPin = (pin) => {
  try {
    if (pin) localStorage.setItem(LAST_PIN, pin);
  } catch {
    // private mode: nothing to remember
  }
};

/**
 * Home (UI.md §0): a split view like Maps. Left, the promise and the pincode; once a served pincode is
 * in, its open issues (M4-PUB). Right, the map of those issues (India before a pincode). Below, how it
 * works, the numbers and why to trust it. One <h1>.
 */
export function Landing() {
  // Check my pincode: its own primary button, so the sidebar's Report turns outline (one primary per screen).
  useClaimPagePrimary();
  const { user, status } = useAuth();
  // Preselected area: the profile's home pincode, else the last one looked at here.
  const [initialPin] = useState(() => user?.defaultPincode || readLastPin());
  const [pin, setPin] = useState(null);
  const [selected, setSelected] = useState(null);
  const lookup = useLookupPincode(pin ?? "");
  const issuesQuery = usePublicIssues(pin);
  const issues = issuesQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-6 md:px-6 lg:gap-16 lg:px-8 lg:py-8">
        <section
          aria-labelledby="landing-hero-title"
          className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]"
        >
          <div className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h1 id="landing-hero-title" className="text-[2rem] leading-[1.15] lg:text-[2.75rem]">
                {t("landing.hero.title")}
              </h1>
              <p className="text-muted-foreground">{t("landing.hero.body")}</p>
            </div>
            <div className="panel p-5">
              <PincodeInput
                // Remount once auth settles, so a signed-in home pincode replaces the guest default.
                key={
                  status === "loading" ? "loading" : initialPin || user?.defaultPincode || "none"
                }
                initialValue={user?.defaultPincode || initialPin}
                onServedChange={(next) => {
                  setPin(next);
                  setSelected(null);
                  saveLastPin(next);
                }}
              />
            </div>
            <OpenIssuesList
              pin={pin}
              query={issuesQuery}
              selected={selected}
              onSelect={setSelected}
            />
          </div>

          {/* The one entrance on the page (UI.md §0): the map panel fades in once Leaflet arrives. */}
          <div className="relative h-80 overflow-hidden rounded-[28px] bg-card sm:h-96 lg:sticky lg:top-20 lg:h-[min(40rem,calc(100dvh-7rem))]">
            <Suspense fallback={<div className="skeleton size-full" />}>
              <div className="size-full fade-in">
                <OpenIssuesMap
                  area={pin && lookup.data?.served ? lookup.data : null}
                  issues={issues}
                  selected={selected}
                  onSelect={setSelected}
                  label={pin ? t("landing.map.label", { pincode: pin }) : t("landing.map.labelAll")}
                />
              </div>
            </Suspense>
            {!pin && (
              <p className="pointer-events-none absolute inset-x-3 bottom-3 z-10 w-fit rounded-full bg-popover px-4 py-2 text-sm font-medium shadow-lg">
                {t("landing.map.idle")}
              </p>
            )}
          </div>
        </section>

        <HowItWorks>
          <StatsNote />
        </HowItWorks>
        <StatsRow />
        <TimelinePreview />
        <TrustSection />
      </div>
      <LandingFooter />
    </div>
  );
}

export default Landing;
