import { useEffect, useSyncExternalStore } from "react";

// The current page's title for the top bar (UI.md §6). PageHeader writes it; TopBar reads it. A tiny store, no
// provider: there is one title at a time.
let title = "";
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** PageHeader: publish this page's title while it is mounted. */
export function useSetPageTitle(next) {
  useEffect(() => {
    if (typeof next !== "string") return undefined;
    title = next;
    listeners.forEach((fn) => fn());
    return () => {
      if (title === next) {
        title = "";
        listeners.forEach((fn) => fn());
      }
    };
  }, [next]);
}

/** TopBar: the title of the page on screen, or "" (Home has none). */
export const usePageTitle = () =>
  useSyncExternalStore(
    subscribe,
    () => title,
    () => "",
  );
