import { useCanReport } from "@/hooks/useCan";
import { useState } from "react";
import { useNavigate } from "react-router";
import { LocateFixedIcon } from "@/components/system/icons/LocateFixedIcon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";
import { PincodeInput } from "./PincodeInput";

const LOCATE_MESSAGES = {
  locating: "landing.locate.locating",
  denied: "landing.locate.denied",
  unavailable: "landing.locate.unavailable",
  outside: "landing.locate.outside",
};

/**
 * Home's opening (spec §9.2, §8.5): the promise, then location first. "Report a problem here" starts a report at
 * your spot; "Show what's open near me" moves the map; a pincode is the fallback behind a link.
 */
export function HomeHero({ locate, located, initialPin, pinKey, onServedChange }) {
  const navigate = useNavigate();
  const canReport = useCanReport(); // not for state officers and super admins (no issue:create)
  const [typing, setTyping] = useState(Boolean(initialPin));
  const message = LOCATE_MESSAGES[locate.status];
  return (
    <section aria-labelledby="landing-hero-title" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 id="landing-hero-title" className="text-display">
          {t("landing.hero.title")}
        </h1>
        <p className="max-w-[45ch] text-lg text-muted-foreground">{t("landing.hero.body")}</p>
      </div>
      <div className="flex flex-col gap-3 rounded-card border bg-card p-5">
        {canReport && (
          <Button variant="report" size="lg" onClick={() => navigate("/report?locate=1")}>
            <MapPinIcon aria-hidden="true" weight="duotone" />
            {t("landing.locate.reportHere")}
          </Button>
        )}
        <Button variant="secondary" onClick={located} loading={locate.status === "locating"}>
          <LocateFixedIcon aria-hidden="true" />
          {t("landing.locate.nearMe")}
        </Button>
        <p className="text-sm text-muted-foreground">{t("landing.locate.reason")}</p>
        {message && locate.status !== "locating" && (
          <p
            role="status"
            className="rounded-input bg-tile-amber px-3 py-2 text-sm text-tile-amber-foreground"
          >
            {t(message)}
          </p>
        )}
        {locate.status === "found" && locate.place && (
          <p role="status" className="text-sm font-semibold">
            {t("landing.locate.found", {
              pincode: locate.place.pin,
              district: locate.place.district,
            })}
          </p>
        )}
        {typing ? (
          <PincodeInput key={pinKey} initialValue={initialPin} onServedChange={onServedChange} />
        ) : (
          <Button variant="link" className="self-start px-0" onClick={() => setTyping(true)}>
            {t("landing.locate.typePin")}
          </Button>
        )}
      </div>
    </section>
  );
}
