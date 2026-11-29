// The ticket's small map (spec §8.4): 200 px, one pin, no gestures until tapped; a tap opens a full-screen
// map you can move. Lazy (IssueDetail), so Leaflet never ships in the first download.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { pinIcon } from "@/components/map/pinIcon";
import { useTileLayer } from "@/components/map/useTileLayer";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/i18n/t";

const STILL = {
  dragging: false,
  zoomControl: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  touchZoom: false,
  boxZoom: false,
  keyboard: false,
};

// One Leaflet map on `el` centred on the pin; `interactive` turns the gestures and zoom buttons on.
function PinnedMap({ location, category, interactive, label }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  useEffect(() => {
    const at = [location.lat, location.lng];
    const map = L.map(el.current, interactive ? {} : STILL).setView(at, 16);
    L.marker(at, { icon: pinIcon(category), keyboard: false, interactive: false }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [location.lat, location.lng, category, interactive]);
  // After the map exists (effects run in order).
  useTileLayer(() => mapRef.current);
  return (
    <div
      ref={el}
      role={interactive ? "region" : undefined}
      aria-label={interactive ? label : undefined}
      className="isolate z-0 size-full"
    />
  );
}

export default function IssueMap({ location, category, title }) {
  const [open, setOpen] = useState(false);
  const label = t("issues.map.label", { title });
  return (
    <section aria-labelledby="issue-map-title" className="flex flex-col gap-3">
      <h2 id="issue-map-title" className="text-h3">
        {t("issues.map.title")}
      </h2>
      <div className="relative h-50 overflow-hidden rounded-card border">
        <PinnedMap location={location} category={category} interactive={false} />
        {/* The whole map is the button: no gesture is caught by accident while scrolling the page. */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute inset-0 z-10 flex items-start justify-end p-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          <span className="flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-semibold shadow-lift">
            <MapPinIcon aria-hidden="true" className="size-4" />
            {t("issues.map.open")}
          </span>
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-dvh max-h-dvh w-full max-w-none flex-col gap-3 rounded-none p-4 sm:max-w-none">
          <DialogTitle className="pr-12 text-h3">{title}</DialogTitle>
          <DialogDescription className="sr-only">{label}</DialogDescription>
          <div className="min-h-0 flex-1 overflow-hidden rounded-map">
            {open && (
              <PinnedMap location={location} category={category} interactive label={label} />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
