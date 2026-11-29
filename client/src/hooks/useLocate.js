import { useCallback, useState } from "react";
import { apiPost } from "@/lib/api";

/*
 * "Use my location" (spec §8.5, M5-LOC). Asks the browser only when called (after a tap), then asks the API
 * which pincode the spot is in. The coordinates live only in this hook's state; nothing is stored.
 * status: idle | locating | found | denied | unavailable | outside
 */
export function useLocate() {
  const [state, setState] = useState({ status: "idle" });
  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ status: "unavailable" });
      return;
    }
    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const spot = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        try {
          const place = await apiPost("/api/pincodes/locate", {
            body: { lat: spot.lat, lng: spot.lng },
          });
          setState({ status: "found", spot, place });
        } catch {
          setState({ status: "outside", spot });
        }
      },
      (err) => setState({ status: err.code === 1 ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);
  return [state, locate];
}
