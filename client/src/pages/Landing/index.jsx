import { lazy, Suspense, useState } from "react";
import { HomeHero } from "./HomeHero";
import { CategoryChips } from "./CategoryChips";
import { HowItWorks } from "./HowItWorks";
import { LandingFooter } from "./LandingFooter";
import { OpenIssuesList } from "./OpenIssuesList";
import { StatsNote, StatsRow } from "./StatsRow";
import { TrackView } from "./TrackView";
import { useAuth } from "@/hooks/useAuth";
import { useLocate } from "@/hooks/useLocate";
import { useLookupPincode } from "@/hooks/useLookupPincode";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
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
 * Home (spec §9.2): location first on the left, the map of open issues on the right (on phones, the map then
 * the list). Tapping a pin or a card swaps the list for that issue's track view. One <h1>.
 */
export function Landing() {
  useClaimPagePrimary();
  const { user, status } = useAuth();
  const [initialPin] = useState(() => user?.defaultPincode || readLastPin());
  const [pin, setPin] = useState(null);
  const [bbox, setBbox] = useState(null);
  const [category, setCategory] = useState(null);
  const [selected, setSelected] = useState(null);
  const [locate, runLocate] = useLocate();
  const lookup = useLookupPincode(pin ?? "");
  const query = usePublicIssues(pin, bbox);
  const all = query.data?.pages.flatMap((p) => p.items) ?? [];
  const issues = category ? all.filter((i) => i.category === category) : all;
  const counts = all.reduce((acc, i) => ({ ...acc, [i.category]: (acc[i.category] ?? 0) + 1 }), {});
  // The map follows a tapped issue, else a located spot.
  const chosen = selected && all.find((i) => i.ticketId === selected);
  const flyTo = chosen
    ? { lat: chosen.location.lat, lng: chosen.location.lng, zoom: 15 }
    : locate.status === "found"
      ? { ...locate.spot, zoom: 15 }
      : null;

  const choosePin = (next) => {
    setPin(next);
    setSelected(null);
    saveLastPin(next);
  };

  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <HomeHero
              locate={locate}
              located={() => {
                runLocate();
                setSelected(null);
              }}
              initialPin={user?.defaultPincode || initialPin}
              // Remount once auth settles, so a signed-in home pincode replaces the guest default.
              pinKey={
                status === "loading" ? "loading" : user?.defaultPincode || initialPin || "none"
              }
              onServedChange={choosePin}
            />
            <div className="hidden lg:block">
              {selected ? (
                <TrackView ticketId={selected} onBack={() => setSelected(null)} />
              ) : (
                <OpenIssuesList pin={pin} query={query} issues={issues} onSelect={setSelected} />
              )}
            </div>
          </div>

          {/* The one entrance on the page (UI.md §7): the map fades in once Leaflet arrives. */}
          <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24 lg:h-[min(44rem,calc(100dvh-8rem))]">
            <CategoryChips value={category} onChange={setCategory} counts={counts} />
            <div className="relative h-[60dvh] min-h-80 overflow-hidden rounded-map bg-muted shadow-float lg:h-auto lg:flex-1">
              <Suspense fallback={<div className="skeleton size-full" />}>
                <div className="size-full fade-in">
                  <OpenIssuesMap
                    area={pin && lookup.data?.served ? lookup.data : null}
                    issues={issues}
                    selected={selected}
                    onSelect={setSelected}
                    onBounds={pin ? undefined : setBbox}
                    flyTo={flyTo}
                    label={
                      pin ? t("landing.map.label", { pincode: pin }) : t("landing.map.labelAll")
                    }
                  />
                </div>
              </Suspense>
              {!pin && !selected && (
                <p className="pointer-events-none absolute bottom-3 left-3 z-10 w-fit max-w-[calc(100%-1.5rem)] rounded-full bg-card px-4 py-2 text-sm font-semibold shadow-lift">
                  {t("landing.map.idle")}
                </p>
              )}
            </div>
          </div>

          {/* Phones and tablets: the list or the chosen issue under the map, in a sheet-like card. */}
          <div className="-mt-10 rounded-t-sheet bg-background px-1 pt-5 lg:hidden">
            {selected ? (
              <TrackView ticketId={selected} onBack={() => setSelected(null)} />
            ) : (
              <OpenIssuesList pin={pin} query={query} issues={issues} onSelect={setSelected} />
            )}
          </div>
        </div>

        <HowItWorks>
          <StatsNote />
        </HowItWorks>
        <StatsRow />
      </div>
      <LandingFooter />
    </div>
  );
}

export default Landing;
