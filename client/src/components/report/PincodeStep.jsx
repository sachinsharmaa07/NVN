import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { LocateFixedIcon } from "@/components/system/icons/LocateFixedIcon";
import { Button } from "@/components/ui/button";
import { useLocate } from "@/hooks/useLocate";
import { PincodeField } from "@/components/report/PincodeField";
import { pincodeError } from "@/pages/Landing/pincode";
import { PincodeResult } from "@/components/report/PincodeResult";
import { saveDraft } from "@/components/report/reportDraft";
import { StepBody } from "@/components/report/StepSlide";
import { WizardFooter } from "@/components/report/WizardFooter";
import { useLookupPincode } from "@/hooks/useLookupPincode";
import { t } from "@/i18n/t";

/**
 * Report step 1. The lookup runs on the 6th digit and is announced (aria-live); the resident moves
 * on with Next, never automatically (WCAG 3.2.2). Next only enables for a served pincode.
 */
// Leaflet only when someone asks to pick on the map.
const SpotPicker = lazy(() => import("@/components/report/SpotPicker"));

const LOCATE_MESSAGES = {
  denied: "landing.locate.denied",
  unavailable: "landing.locate.unavailable",
  outside: "landing.locate.outside",
};

/**
 * Step 1, "Where" (spec §8.5): location first. A served spot goes straight to the map with the pin dropped
 * where you stand; a pincode is the fallback. `autoLocate` (from Home's "Report a problem here", a tap) starts it.
 */
export function PincodeStep({ initialPin, onNext, autoLocate = false }) {
  const [pin, setPin] = useState(initialPin);
  const [picking, setPicking] = useState(false);
  // A spot from either way in (my location, or picked on the map).
  const found = (spot, place) => {
    setPicking(false);
    if (place.served) {
      saveDraft({ pincode: place.pin, lat: spot.lat, lng: spot.lng });
      onNext(place.pin);
    } else {
      setPin(place.pin); // not served yet: the result below offers the waitlist
    }
  };
  const [loc, runLocate] = useLocate(found);
  const started = useRef(false);
  useEffect(() => {
    if (autoLocate && !started.current) {
      started.current = true;
      runLocate();
    }
  }, [autoLocate, runLocate]);
  const message = LOCATE_MESSAGES[loc.status];

  const [error, setError] = useState("");
  const lookup = useLookupPincode(pin);
  const complete = pin.length === 6 && !pincodeError(pin);
  const canGoOn = complete && lookup.data?.served === true;

  function change(next) {
    setPin(next);
    saveDraft({ pincode: next });
    // A full 6 digits is checked at once; fewer only after blur, so typing isn't scolded.
    setError(next.length === 6 || error ? pincodeError(next) : "");
  }

  return (
    <div className="flex flex-col gap-6">
      <StepBody className="flex flex-col gap-6">
        <section
          aria-labelledby="where-locate"
          className="flex flex-col gap-3 rounded-card border bg-card p-5"
        >
          <h2 id="where-locate" className="text-h3">
            {t("report.where.title")}
          </h2>
          <Button
            variant="report"
            size="lg"
            loading={loc.status === "locating"}
            onClick={runLocate}
          >
            <LocateFixedIcon aria-hidden="true" />
            {t("report.where.useLocation")}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => setPicking(true)}>
            <MapPinIcon aria-hidden="true" />
            {t("report.where.pickOnMap")}
          </Button>
          <p className="text-sm text-muted-foreground">{t("landing.locate.reason")}</p>
          {message && (
            <p
              role="status"
              className="rounded-input bg-tile-amber px-3 py-2 text-sm text-tile-amber-foreground"
            >
              {t(message)}
            </p>
          )}
        </section>
        <p className="text-sm font-semibold text-muted-foreground">{t("report.where.orPincode")}</p>
        <PincodeField
          value={pin}
          onChange={change}
          onBlur={() => pin && setError(pincodeError(pin))}
          error={error}
        />
        <section aria-live="polite" aria-label={t("report.pincode.resultLabel")}>
          {complete && <PincodeResult pin={pin} lookup={lookup} />}
        </section>
      </StepBody>
      {picking && (
        <Suspense fallback={null}>
          <SpotPicker open={picking} onOpenChange={setPicking} onPicked={found} />
        </Suspense>
      )}
      <WizardFooter
        onNext={() => onNext(pin)}
        nextDisabled={!canGoOn}
        // Only "too short" has a hint: a full pincode we don't serve shows the waitlist above instead.
        disabledHint={complete ? undefined : t("report.wizard.hintPincode")}
      />
    </div>
  );
}
