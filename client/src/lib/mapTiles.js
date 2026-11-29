// Map tiles for every Leaflet map (M5-TILES). MapTiler when VITE_MAP_TILE_KEY is set; otherwise OpenStreetMap's
// own tiles, which their usage policy allows for development only, so a production build warns once.
const KEY = import.meta.env.VITE_MAP_TILE_KEY;
const MAPTILER_STYLE = { light: "streets-v2", dark: "streets-v2-dark" };
let warned = false;

/** theme: "light" | "dark". `dim` asks the caller to darken OSM's light tiles in dark mode (no dark OSM style). */
export function tileConfig(theme, { key = KEY, production = import.meta.env.PROD } = {}) {
  if (key) {
    return {
      url: `https://api.maptiler.com/maps/${MAPTILER_STYLE[theme] ?? MAPTILER_STYLE.light}/256/{z}/{x}/{y}.png?key=${key}`,
      attribution:
        '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      dim: false,
    };
  }
  if (production && !warned) {
    warned = true;
    console.warn(
      "VITE_MAP_TILE_KEY is not set: using OpenStreetMap tiles, which are not for production use.",
    );
  }
  return {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    dim: theme === "dark",
  };
}
