// The Home map (spec §8.2), lazy so Leaflet never ships in the first download. Category-coloured pins, count
// bubbles where pins crowd, the pincode's outline when one is chosen, and the visible box reported on pan.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { useTileLayer } from "@/components/map/useTileLayer";
import { CATEGORIES } from "@/components/report/categories";
import { t } from "@/i18n/t";
import { clusterPoints, shareBy } from "@/lib/cluster";
import { areaRings } from "@/lib/geo";

const INDIA = { center: [22.6, 79.2], zoom: 4.5 };
const toLatLng = ([lng, lat]) => [lat, lng];
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const CAT_VAR = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, `--cat-${c.value === "water_leak" ? "water" : c.value}`]),
);
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// A teardrop in the category's colour with a white rim and centre; the selected one is larger.
function pinIcon(category, selected) {
  const px = selected ? 46 : 34;
  return L.divIcon({
    className: "",
    html: `<svg viewBox="0 0 30 38" width="${px}" height="${Math.round(px * 1.27)}" aria-hidden="true" style="color:var(${CAT_VAR[category] ?? "--cat-other"});filter:drop-shadow(0 2px 3px rgb(0 0 0 / .35))"><path fill="currentColor" stroke="white" stroke-width="2.4" d="M15 37s13-11.4 13-22A13 13 0 0 0 2 15c0 10.6 13 22 13 22z"/><circle cx="15" cy="15" r="7.5" fill="white"/></svg>`,
    iconSize: [px, Math.round(px * 1.27)],
    iconAnchor: [px / 2, Math.round(px * 1.27) - 2],
  });
}

// A count bubble whose ring shows the mix of categories inside it.
function clusterIcon(members) {
  let at = 0;
  const stops = shareBy(members, "category").map(([cat, share]) => {
    const from = at;
    at += share * 100;
    return `var(${CAT_VAR[cat] ?? "--cat-other"}) ${from}% ${at}%`;
  });
  const px = Math.min(56, 36 + members.length);
  return L.divIcon({
    className: "",
    html: `<span style="display:grid;place-items:center;width:${px}px;height:${px}px;border-radius:9999px;background:conic-gradient(${stops.join(",")});box-shadow:0 3px 8px rgb(0 0 0 / .3)"><span style="display:grid;place-items:center;width:${px - 10}px;height:${px - 10}px;border-radius:9999px;background:white;color:#152025;font:700 15px var(--font-display)">${members.length}</span></span>`,
    iconSize: [px, px],
    iconAnchor: [px / 2, px / 2],
  });
}

/**
 * area: pincode lookup or null; issues: public rows; selected: ticketId; onSelect(ticketId);
 * onBounds([w, s, e, n]) after a pan or zoom; flyTo: { lat, lng, zoom } to move to (a located spot).
 */
export default function OpenIssuesMap({
  area,
  issues,
  selected,
  onSelect,
  onBounds,
  flyTo,
  label,
}) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const layer = useRef(null);
  const latest = useRef({ onSelect, onBounds });
  const [zoom, setZoom] = useState(INDIA.zoom);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    latest.current = { onSelect, onBounds };
  });

  useEffect(() => {
    const map = L.map(el.current, { zoomSnap: 0.5, scrollWheelZoom: false }).setView(
      INDIA.center,
      INDIA.zoom,
    );
    mapRef.current = map;
    layer.current = L.layerGroup().addTo(map);
    let timer;
    const report = () => {
      setZoom(map.getZoom());
      clearTimeout(timer);
      timer = setTimeout(() => {
        const b = map.getBounds();
        latest.current.onBounds?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      }, 300);
    };
    map.on("moveend zoomend", report);
    // Desktop: the wheel scrolls the page unless Ctrl/Cmd is held (spec §8.2), with a short hint.
    let hintTimer;
    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        map.setZoom(map.getZoom() + (e.deltaY < 0 ? 0.5 : -0.5));
      } else {
        setHint(true);
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => setHint(false), 1500);
      }
    };
    el.current.addEventListener("wheel", onWheel, { passive: false });
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current);
    const node = el.current;
    return () => {
      clearTimeout(timer);
      clearTimeout(hintTimer);
      node.removeEventListener("wheel", onWheel);
      resize.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);
  // After the map exists (effects run in order; React's dev double-run rebuilds the map first).
  useTileLayer(() => mapRef.current);

  // The pincode outline: fit to it; cleared, nothing (the list and pins follow the map's box).
  useEffect(() => {
    const map = mapRef.current;
    if (!area) return undefined;
    const outline = L.polygon(
      areaRings(area).map((ring) => ring.map(toLatLng)),
      { color: cssVar("--primary"), weight: 2, fillOpacity: 0.06, interactive: false },
    ).addTo(map);
    map.fitBounds(outline.getBounds(), { padding: [24, 24], animate: !reduced() });
    return () => outline.remove();
  }, [area]);

  useEffect(() => {
    if (!flyTo) return;
    const map = mapRef.current;
    if (reduced()) map.setView([flyTo.lat, flyTo.lng], flyTo.zoom ?? 15);
    else map.flyTo([flyTo.lat, flyTo.lng], flyTo.zoom ?? 15, { duration: 0.8 });
  }, [flyTo]);

  // Pins and bubbles, regrouped whenever the issues, the selection or the zoom change.
  useEffect(() => {
    const map = mapRef.current;
    layer.current.clearLayers();
    const points = issues.map((i) => ({
      ...i,
      id: i.ticketId,
      lat: i.location.lat,
      lng: i.location.lng,
    }));
    const groups = clusterPoints(points, (ll) => map.project(ll, zoom), zoom >= 16 ? 1 : 56);
    for (const g of groups) {
      if (g.count === 1) {
        const isSelected = g.id === selected;
        L.marker([g.lat, g.lng], {
          icon: pinIcon(g.category, isSelected),
          keyboard: true,
          title: g.title,
          alt: g.title,
          zIndexOffset: isSelected ? 1000 : 0,
        })
          .on("click", () => latest.current.onSelect(g.id))
          .addTo(layer.current);
      } else {
        const name = t("landing.map.cluster", { count: g.count });
        L.marker([g.lat, g.lng], {
          icon: clusterIcon(g.members),
          keyboard: true,
          title: name,
          alt: name,
        })
          .on("click", () =>
            map.fitBounds(L.latLngBounds(g.members.map((m) => [m.lat, m.lng])), {
              padding: [40, 40],
              maxZoom: 17,
            }),
          )
          .addTo(layer.current);
      }
    }
  }, [issues, selected, zoom]);

  return (
    <div className="relative size-full">
      <div
        ref={el}
        role="region"
        aria-label={label}
        // isolate: Leaflet's own z-indexes stay inside the map (UI.md §3).
        className="isolate z-0 size-full"
      />
      {hint && (
        <p className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-1/2 rounded-full bg-toast px-4 py-2 text-sm font-semibold text-on-toast">
          {t("landing.map.wheelHint")}
        </p>
      )}
    </div>
  );
}
