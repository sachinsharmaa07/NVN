---
paths:
  - "client/**"
---

# Client rules (load when working in client/)

- Follow `docs/UI.md` (v6, "Nivaran Glass", decision FE-6) for every screen. Until FE-6 step 12 is done, new
  screens use the FE-6 tokens and primitives; after it, the design is frozen: fix and polish, never restyle.
- Polish lives in tokens, CSS and the presets in `lib/motion.js`, never in component logic. Three.js only in the
  Home hero (`components/home/PunjabScene.jsx`), lazy.
- Liquid Glass (`.liquid-glass`, `--thin`, `--thick`, `--pressable`; highlight via `lib/glow.js`) only on controls
  that float over content: tab bar, scrolled top bar, status pill, segmented thumb, map buttons, Home pincode field,
  command palette. Never on cards, rows, tables or long text; never glass on glass; at most three on screen.
- JavaScript only (no TypeScript). Components `PascalCase.jsx`, everything else `camelCase.js`.
- Server data goes through TanStack Query hooks in `src/hooks/` that call `lib/api`. No `fetch` in components.
  Filtered lists use `placeholderData: keepPreviousData` so they don't blank while refetching.
- Forms: react-hook-form + Zod resolver. Show the server's error `code` as a translated message, never raw text.
- Every UI string goes through `t()` with keys in `src/i18n/en/*` **and** `src/i18n/hi/*`. Admin and staff strings
  stay in their deferred areas.
- Auth tokens live in memory only. Never localStorage or sessionStorage (the `nivaran.signedIn` flag is the one
  documented exception, decision AUTH-RESTORE).
- Role checks in the UI (`useCan`) are cosmetic; the server decides.
- Every query has a loading state (a skeleton the same height as the content), an empty state and an error state.
- Critical-path JS budget is 175 KB gzip (FE-PERF-4). Run `npm run build` and read the budget line before you
  finish. New pages are lazy (`app/lazyPages.js`).
- Icons come from `scripts/build-icons.js` (Phosphor, regular weight; fill for the selected tab), one module per icon.
- Tests: Vitest + Testing Library next to the component; Playwright e2e in `client/e2e/` against
  `e2e/fixtures.js`. Select by role, label or text, never by CSS class. No `waitForTimeout`.
- To see a change for real: with `npm run dev` running, use the playwright plugin on `http://localhost:5173` at
  390 px and 1440 px wide, light and dark.
