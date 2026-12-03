# Nivaran: UI rules (v5)

Status: **v5, 29 Nov 2026** (decision FE-5). The full design, screen by screen, is
`docs/frontend/07-redesign-spec.md` (the spec). This file is the short rulebook every component follows. If code and
this file disagree, fix the code or change this file first; never hardcode a hex, font, radius or duration.
The previous version (Mac and Material looks) is superseded.

## 1. Direction
Cheerful, clear, civic. Colour always carries meaning: each category has one hue, deadlines are green / yellow /
red, the brand teal (Peacock) marks what you can tap, Marigold is the Report action, Rani is only for
celebrations (support, "it's fixed"). Chunky, rounded, touchable. One celebration per win. Hindi is first-class.
Never: gradients as decoration, glass or blur, ALL-CAPS labels, eyebrow text, middle-dot meta strings, `→` on buttons,
stock illustrations, emoji, confetti on every click.

Bold moments (spec §1.3), and only these: find my spot (location-first reporting), the stamped ticket, the
category-coloured map pins, the "fixed" moment.

## 2. Colour (tokens in `client/src/styles/globals.css`)
- Ramps: Peacock, Marigold, Rani, Leaf, Sky, Coral, Sunflower, Lavender, Ink (spec §3.1), as `--<ramp>-<step>`.
- Semantic tokens (spec §3.2), light and dark: `--background` page, `--card` surface, `--popover` raised,
  `--secondary`/`--muted` sunken, `--accent` tint (selected), `--foreground`, `--muted-foreground`, `--primary`
  brand, `--brand-edge`, `--report` + `--report-edge` + `--on-report` (Marigold), `--celebrate` (+ edge, on),
  `--destructive` (+ edge), `--border`, `--input` (3:1 field edges), `--ring` focus.
- Category tokens `--cat-<pothole|garbage|streetlight|water|drainage|other>` (pin/hue) with `-tile` and `-glyph`;
  tile tones for nav `--tile-<amber|green|yellow|blue|teal|violet|rose|slate>` (+ `-foreground`).
- Status and SLA tokens keep their names (`--status-*`, `--sla-*`).
- Dark mode: never pure black, lighter surfaces sit higher, foreground ramps step up (500 -> 300), photos at 92%.
- Colour is never the only signal: chips carry an icon and a word; pins have a text twin in the list.

## 3. Type (Baloo 2 + Mukta, Fontsource)
| Token | Family | Mobile / desktop | Use |
|---|---|---|---|
| `text-display` | Baloo 2 700 | 36 / 52 | Home headline only |
| `text-h1` | Baloo 2 700 | 28 / 36 | page titles |
| `text-h2` | Baloo 2 600 | 22 / 26 | section titles |
| `text-h3` | Baloo 2 600 | 19 / 20 | card and dialog titles |
| `text-stat` | Baloo 2 800, tabular | 32 / 40 | stat numbers |
| `font-stamp` | Baloo 2 800, tabular, 0.04em | | ticket IDs, PIN digits |
| `text-lg` | Mukta 400 | 18 / 30 | reading (blog, descriptions) |
| `text-base` | Mukta 400 | 16 / 26 | body, never smaller for paragraphs |
| `text-sm` | Mukta 400 | 14 / 22 | supporting text |
| `text-xs` | Mukta 500 | 13 / 18 | badges, timestamps, attribution only |
Headings `text-wrap: balance`, paragraphs `pretty`, 68ch reading measure. `:lang(hi)` line heights x1.15.

## 4. Shape, space, elevation
Spacing on the 4-pt Tailwind scale. Radius tokens: `rounded-chip` 8, `rounded-input` 12, `rounded-button`
14 (12 small, 16 large), `rounded-card` 20, `rounded-map` 24, `rounded-sheet` 28, `rounded-full` (avatars, pills,
switches, pins). Shadows: `shadow-lift` (hovered cards, menus), `shadow-float` (dialogs, sheets, FABs, map); flat
cards use a 1 px `border`. Dark mode leans on lighter surfaces, not shadows.

## 5. Components (spec §7)
- Buttons: `default` (Peacock), `report` (Marigold), `celebrate` (Rani), `secondary` (white + 2 px edge),
  `tonal`, `ghost`, `destructive`, `link`; sizes `lg` 56, `default` 48, `sm` 40, `icon` 48. Chunky press: a bottom
  edge that sinks on press (`press-edge` utility), none under reduced motion. One `default` or `report` per screen.
- Inputs 52 px, `rounded-input`, sunken fill, 2 px focus outline in `--primary`; labels above, hints and errors
  below. PIN boxes 48x60 / 56x68 in `font-stamp`.
- Chips 36 px pills (filter), status chips 28 px `rounded-chip` with icon + word.
- Cards `rounded-card`, `bg-card`, 1 px border; sizes in spec §7.4. Lists of rows are one card with dividers.
- Icons: Phosphor (`components/system/Icon.jsx` re-exports): duotone for category and decorative, regular for
  controls, fill for the active nav item. Sizes 16 / 20 / 24 / 32. Inside `IconTile` (S 32, M 44, L 56, XL 88).
- Overlays: dialog 28 px radius, bottom sheet with handle on phones, side sheet 440 px for staff, menus
  `rounded-card` + `shadow-lift`, toasts Ink 900.

## 6. Layout and navigation (spec §7.6)
< 600 px: top bar 56 + bottom nav 72 (Home, My issues, Community, Blog) + Report FAB (Marigold) above it.
600-1023: rail 88 px. >= 1024: sidebar 272 px (collapsible), top bar 64 with the page title.
Content max 1200 px, reading pages max 720 px; 16 px side gutter minimum; no horizontal scroll at 320 px.

## 7. Motion
Durations `quick` 150 ms, `base` 250 ms, `slow` 400 ms; easing `ease-out` `cubic-bezier(0.2, 0.8, 0.2, 1)`;
springs `bouncy` (presses, pins) and `smooth` (sheets) in `lib/motion.js`. Only user actions animate.
`prefers-reduced-motion`: no translate or scale, fades of 120 ms or less.

## 8. Maps (spec §8)
Tiles from `lib/mapTiles.js` (MapTiler; OSM fallback in development). Pins are category-coloured teardrops;
crowds become count bubbles; location is asked only after a tap; desktop wheel-zoom needs Ctrl/Cmd.

## 9. Copy
Friendly, short, active, second person, sentence case; buttons start with a verb; dates "Tue 3 Dec"; Indian
number grouping. Errors say what happened and what to do; no apologies. Celebration lines: one sentence each.
Every string through `t()` in English and Hindi.

## 10. Accessibility and performance
WCAG 2.2 AA; targets 48 px on touch (40 minimum on desktop); visible focus ring (`ring`, 2 px offset); reduced
motion honoured; screen reader names for icon buttons, pins and clusters; Hindi at 360 px without clipping.
Critical-path JS < 175 KB gzip (FE-PERF-4), lazy pages < 60 KB, LCP < 2.0 s, INP < 150 ms, CLS < 0.05.
