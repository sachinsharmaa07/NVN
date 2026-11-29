// The Home map (UI.md §0's one bold panel), lazy like PinMap so Leaflet never ships in the first download.
// No pincode yet: India at a glance. A served pincode: its outline and one dot per open issue (M4-PUB).
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { CATEGORIES } from "@/components/report/categories";
import { areaRings } from "@/lib/geo";

const INDIA = { center: [22.6, 79.2], zoom: 4.5 };
const toLatLng = ([lng, lat]) => [lat, lng];
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// A teardrop pin per issue, coloured by its category's tile hue (FE-3); the selected one is larger.
const pin = (tone, selected) => {
  const px = selected ? 44 : 34;
  return L.divIcon({
    className: "",
    html: `<svg viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" style="color:var(--tile-${tone}-foreground);filter:drop-shadow(0 2px 3px rgb(0 0 0 / .35))"><path fill="currentColor" stroke="white" stroke-width="1.5" d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.6" fill="white"/></svg>`,
    iconSize: [px, px],
    iconAnchor: [px / 2, px - 2],
  });
};
const toneOf = (category) => CATEGORIES.find((c) => c.value === category)?.tone ?? "violet";

/** area: the pincode lookup or null; issues: public rows; selected: ticketId; onSelect(ticketId). */
export default function OpenIssuesMap({ area, issues, selected, onSelect, label }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const layer = useRef(null);
  const latestSelect = useRef(onSelect);
  useEffect(() => {
    latestSelect.current = onSelect;
  });

  useEffect(() => {
    const map = L.map(el.current, { zoomSnap: 0.5, scrollWheelZoom: false }).setView(
      INDIA.center,
      INDIA.zoom,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    mapRef.current = map;
    layer.current = L.layerGroup().addTo(map);
    // The panel fades in and resizes with the window; Leaflet must re-measure or tiles leave seams.
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      map.remove();
    };
  }, []);

  // The pincode outline: fit to it, or back to India when the pincode is cleared.
  useEffect(() => {
    const map = mapRef.current;
    if (!area) {
      map.setView(INDIA.center, INDIA.zoom, { animate: false });
      return undefined;
    }
    const outline = L.polygon(
      areaRings(area).map((ring) => ring.map(toLatLng)),
      {
        color: cssVar("--primary"),
        weight: 2,
        fillOpacity: 0.06,
        interactive: false,
      },
    ).addTo(map);
    map.fitBounds(outline.getBounds(), { padding: [24, 24] });
    return () => outline.remove();
  }, [area]);

  // No pincode: frame the national pins once they arrive (several = their bounds, one = close by).
  const framed = useRef(false);
  useEffect(() => {
    if (area) {
      framed.current = false;
      return;
    }
    if (framed.current || issues.length === 0) return;
    framed.current = true;
    const points = issues.map((i) => [i.location.lat, i.location.lng]);
    if (points.length === 1) mapRef.current.setView(points[0], 12);
    else mapRef.current.fitBounds(points, { padding: [40, 40], maxZoom: 12 });
  }, [area, issues]);

  useEffect(() => {
    layer.current.clearLayers();
    for (const issue of issues) {
      const isSelected = issue.ticketId === selected;
      L.marker([issue.location.lat, issue.location.lng], {
        icon: pin(toneOf(issue.category), isSelected),
        keyboard: true,
        title: issue.title,
        alt: issue.title,
        zIndexOffset: isSelected ? 1000 : 0,
      })
        .on("click", () => latestSelect.current(issue.ticketId))
        .addTo(layer.current);
    }
  }, [issues, selected]);

  return (
    <div
      ref={el}
      role="region"
      aria-label={label}
      // isolate: Leaflet's own z-indexes stay inside the map (UI.md §3).
      className="isolate z-0 h-full min-h-72 w-full"
    />
  );
}
