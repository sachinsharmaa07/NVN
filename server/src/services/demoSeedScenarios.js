// seed:demo scenarios (M6-SEED): the ten states a demo issue can be left in. Data only.
const W = "staff"; // the worker who moves a department issue

/*
 * Scenarios: steps are [status, hours after the report (or a function of R = resolve hours), actor kind].
 * `age` is how long ago it was reported. Actor kinds are the state machine's ("reporter", "system", roles).
 */
export const SCENARIOS = [
  { name: "new", age: (R) => 0.2 * R, steps: [] },
  { name: "assigned", age: (R) => 0.4 * R, owner: true, steps: [["assigned", 2, W]] },
  {
    name: "at_risk",
    age: (R) => 0.8 * R,
    owner: true,
    steps: [
      ["assigned", 2, W],
      ["in_progress", 6, W],
    ],
  },
  { name: "on_hold", age: (R) => 0.5 * R, hold: (R) => 0.3 * R, steps: [["assigned", 3, W]] },
  {
    name: "breached",
    age: (R) => 1.3 * R,
    steps: [
      ["assigned", 4, W],
      ["in_progress", 24, W],
    ],
  },
  {
    name: "resolved",
    age: (R) => 0.7 * R,
    owner: true,
    steps: [
      ["assigned", 2, W],
      ["in_progress", 6, W],
      ["resolved", (R) => 0.5 * R, W],
    ],
  },
  {
    name: "confirmed",
    age: () => 480,
    owner: true,
    steps: [
      ["assigned", 2, W],
      ["in_progress", 6, W],
      ["resolved", (R) => 0.5 * R, W],
      ["closed", (R) => 0.5 * R + 24, "reporter"],
    ],
  },
  {
    name: "auto_closed",
    age: () => 960,
    steps: [
      ["assigned", 2, W],
      ["in_progress", 6, W],
      ["resolved", (R) => 0.5 * R, W],
      ["closed", (R) => 0.5 * R + 168, "system"],
    ],
  },
  {
    name: "reopened",
    age: () => 360,
    steps: [
      ["assigned", 2, W],
      ["in_progress", 6, W],
      ["resolved", (R) => 0.5 * R, W],
      ["reopened", (R) => 0.5 * R + 48, "reporter"],
    ],
  },
  { name: "rejected", age: () => 240, steps: [["rejected", 6, "lead"]] },
];
export const TRIAGE_OK = new Set(["new", "rejected"]); // "other" stays in the city's triage queue
