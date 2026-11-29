// Category-coloured teardrop pins (spec §8.2), shared by the Home map and the ticket map.
import L from "leaflet";
import { CATEGORIES } from "@/components/report/categories";

export const CAT_VAR = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, `--cat-${c.value === "water_leak" ? "water" : c.value}`]),
);

/** A teardrop in the category's colour with a white rim and centre; the selected one is larger. */
export function pinIcon(category, selected = false) {
  const px = selected ? 46 : 34;
  return L.divIcon({
    className: "",
    html: `<svg viewBox="0 0 30 38" width="${px}" height="${Math.round(px * 1.27)}" aria-hidden="true" style="color:var(${CAT_VAR[category] ?? "--cat-other"});filter:drop-shadow(0 2px 3px rgb(0 0 0 / .35))"><path fill="currentColor" stroke="white" stroke-width="2.4" d="M15 37s13-11.4 13-22A13 13 0 0 0 2 15c0 10.6 13 22 13 22z"/><circle cx="15" cy="15" r="7.5" fill="white"/></svg>`,
    iconSize: [px, Math.round(px * 1.27)],
    iconAnchor: [px / 2, Math.round(px * 1.27) - 2],
  });
}
