import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our design tokens (UI.md §3-4), so tailwind-merge sorts them into the right group: without this it took
// `text-h3` for a colour (dropping `text-foreground`, or the size) and kept `rounded-button` next to an override.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["display", "h1", "h2", "h3", "stat"],
      radius: ["chip", "input", "button", "card", "map", "sheet"],
      shadow: ["lift", "float", "edge"],
    },
  },
});

// Joins class names and lets later Tailwind classes override earlier ones (e.g. "p-4" then "p-6").
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
