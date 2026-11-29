// "Pick on the map" (spec §8.5): the pin stays fixed in the centre and the map moves under it, by drag or by
// arrow keys and +/-; "Use this spot" asks which pincode it is in (POST /api/pincodes/locate). Lazy (Leaflet).
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { useTileLayer } from "@/components/map/useTileLayer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/i18n/t";
import { apiPost } from "@/lib/api";

const INDIA = { center: [22.6, 79.2], zoom: 5 };
const PICK_ZOOM = 15; // street level: closer than this, the pin could be anywhere in a neighbourhood

/** open/onOpenChange: the dialog; onPicked(spot, place) with the locate answer. */
export default function SpotPicker({ open, onOpenChange, onPicked }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const [zoom, setZoom] = useState(INDIA.zoom);
  const [state, setState] = useState({ status: "idle" });
  const [mapReady, setMapReady] = useState(0); // bumps when a new map exists, so the tiles follow it

  useEffect(() => {
    if (!open) return undefined;
    // The dialog's content mounts with it; wait a frame so the box has its size.
    let map;
    const id = requestAnimationFrame(() => {
      map = L.map(el.current, { zoomSnap: 0.5 }).setView(INDIA.center, INDIA.zoom);
      map.on("zoomend", () => setZoom(map.getZoom()));
      mapRef.current = map;
      setMapReady((n) => n + 1);
    });
    return () => {
      cancelAnimationFrame(id);
      map?.remove();
      mapRef.current = null;
    };
  }, [open]);
  useTileLayer(() => mapRef.current, [mapReady]);

  async function pick() {
    const c = mapRef.current.getCenter();
    const spot = { lat: c.lat, lng: c.lng };
    setState({ status: "checking" });
    try {
      const place = await apiPost("/api/pincodes/locate", { body: spot });
      setState({ status: "idle" });
      onPicked(spot, place);
    } catch {
      setState({ status: "outside" });
    }
  }

  const closeEnough = zoom >= PICK_ZOOM;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-dvh max-h-dvh w-full max-w-none flex-col gap-3 rounded-none p-4 sm:max-w-none">
        <DialogTitle className="pr-12 text-h3">{t("report.picker.title")}</DialogTitle>
        <DialogDescription>{t("report.picker.hint")}</DialogDescription>
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-map">
          <div
            ref={el}
            role="region"
            aria-label={t("report.picker.label")}
            // Leaflet makes the container focusable itself (keyboard: true): arrows pan, +/- zoom.
            className="isolate z-0 size-full"
          />
          {/* The fixed pin: its tip is the map's centre, which is the spot that gets sent. */}
          <svg
            viewBox="0 0 30 38"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 z-10 h-12 w-10 -translate-x-1/2 -translate-y-full text-report drop-shadow-md"
          >
            <path
              fill="currentColor"
              stroke="white"
              strokeWidth="2.4"
              d="M15 37s13-11.4 13-22A13 13 0 0 0 2 15c0 10.6 13 22 13 22z"
            />
            <circle cx="15" cy="15" r="7.5" fill="white" />
          </svg>
        </div>
        <p role="status" className="min-h-6 text-sm text-muted-foreground">
          {state.status === "outside"
            ? t("landing.locate.outside")
            : closeEnough
              ? ""
              : t("report.picker.zoomIn")}
        </p>
        <Button
          variant="report"
          size="lg"
          disabled={!closeEnough}
          loading={state.status === "checking"}
          onClick={pick}
        >
          {t("report.picker.use")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
