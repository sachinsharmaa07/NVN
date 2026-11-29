import L from "leaflet";
import { useEffect } from "react";
import { useTheme } from "@/hooks/useTheme";
import { tileConfig } from "@/lib/mapTiles";

/**
 * Keeps one tile layer on a Leaflet map that follows the light/dark theme (M5-TILES). `getMap` returns the map
 * or null; `deps` re-run it when the map is rebuilt. OSM's fallback is dimmed via the `map-dim` class.
 */
export function useTileLayer(getMap, deps = []) {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const map = getMap();
    if (!map) return undefined;
    const { url, ...options } = tileConfig(resolvedTheme);
    const layer = L.tileLayer(url, options).addTo(map);
    layer.bringToBack();
    map.getContainer().classList.toggle("map-dim", options.dim);
    return () => layer.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getMap reads a ref; deps say when it changes
  }, [resolvedTheme, ...deps]);
}
