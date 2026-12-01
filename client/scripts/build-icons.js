// Generates src/components/system/icons.jsx from @phosphor-icons/react (FE-5). Each Phosphor icon ships six
// weights (~1 KB gzip); we copy only the weights we use, so icons cost about what lucide did and the 167 KB
// critical-path budget holds. Run after changing ICONS:  node scripts/build-icons.js
// Exported names keep the old lucide names (XIcon, MapPinIcon...) so callers didn't change.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const defs = join(here, "../../node_modules/@phosphor-icons/react/dist/defs");
const outDir = join(here, "../src/components/system/icons");

// Shell icons (nav, manage, bell, chat) stay single-weight: they load with the first page (FE-PERF-2).
const UI = ["regular"]; // controls, inline icons and the shell
const TILE = ["regular", "duotone"]; // inside IconTiles: categories, statuses, nav and empty states

// Our export name -> [Phosphor name, weights].
const ICONS = {
  ArrowDownIcon: ["ArrowDown", UI],
  ArrowLeftIcon: ["ArrowLeft", UI],
  BanIcon: ["Prohibit", UI],
  BellIcon: ["Bell", UI],
  Building2Icon: ["Buildings", UI],
  Camera: ["Camera", UI],
  Check: ["Check", UI],
  CheckIcon: ["Check", UI],
  ChevronDownIcon: ["CaretDown", UI],
  ChevronLeft: ["CaretLeft", UI],
  ChevronRightIcon: ["CaretRight", UI],
  CircleAlert: ["WarningCircle", UI],
  CircleCheck: ["CheckCircle", TILE],
  CircleCheckIcon: ["CheckCircle", TILE],
  CircleHelpIcon: ["Question", TILE],
  CircleIcon: ["Circle", ["fill"]],
  CirclePause: ["PauseCircle", TILE],
  CirclePauseIcon: ["PauseCircle", TILE],
  CircleX: ["XCircle", TILE],
  CircleXIcon: ["XCircle", TILE],
  ClipboardListIcon: ["ClipboardText", UI],
  Clock: ["Clock", TILE],
  ClockIcon: ["Clock", TILE],
  ConstructionIcon: ["Barricade", TILE],
  Copy: ["Copy", UI],
  CopyIcon: ["Copy", UI],
  DropletsIcon: ["Drop", TILE],
  EllipsisIcon: ["DotsThree", UI],
  EllipsisVerticalIcon: ["DotsThreeVertical", UI],
  EyeOffIcon: ["EyeSlash", UI],
  FileQuestionIcon: ["FileMagnifyingGlass", TILE],
  FileText: ["FileText", UI],
  FlagIcon: ["Flag", UI],
  GlobeIcon: ["Globe", TILE],
  HeartIcon: ["Heart", TILE],
  Hourglass: ["Hourglass", TILE],
  HouseIcon: ["House", UI],
  ImageIcon: ["Image", UI],
  ImagePlusIcon: ["ImageSquare", UI],
  InboxIcon: ["Tray", TILE],
  InfoIcon: ["Info", UI],
  LightbulbIcon: ["Lightbulb", TILE],
  ListChecksIcon: ["ListChecks", UI],
  ListOrderedIcon: ["ListNumbers", UI],
  Loader2: ["CircleNotch", UI],
  Loader2Icon: ["CircleNotch", UI],
  LocateFixedIcon: ["Crosshair", UI],
  LockIcon: ["Lock", TILE],
  LogInIcon: ["SignIn", UI],
  LogOutIcon: ["SignOut", UI],
  MailCheckIcon: ["EnvelopeOpen", TILE],
  MailIcon: ["EnvelopeSimple", UI],
  MailWarningIcon: ["Envelope", TILE],
  MapPinIcon: ["MapPin", UI],
  MessageSquareIcon: ["ChatText", UI],
  MonitorIcon: ["Monitor", UI],
  MoonIcon: ["Moon", UI],
  NewspaperIcon: ["Newspaper", UI],
  OctagonXIcon: ["Octagon", TILE],
  PanelLeftCloseIcon: ["SidebarSimple", UI],
  PanelLeftOpenIcon: ["SidebarSimple", UI],
  PauseIcon: ["Pause", UI],
  PenLineIcon: ["PencilLine", UI],
  PlusIcon: ["Plus", UI],
  ReplyIcon: ["ArrowBendUpLeft", UI],
  RotateCcw: ["ArrowCounterClockwise", TILE],
  RotateCwIcon: ["ArrowClockwise", UI],
  ScrollTextIcon: ["Scroll", UI],
  Search: ["MagnifyingGlass", UI],
  SearchXIcon: ["MagnifyingGlassMinus", TILE],
  SealCheckIcon: ["SealCheck", TILE],
  SendIcon: ["PaperPlaneTilt", TILE],
  ShareIcon: ["ShareNetwork", UI], // M7-BLOG: share a post
  Settings2Icon: ["GearSix", UI],
  ShieldCheckIcon: ["ShieldCheck", UI],
  SlidersHorizontalIcon: ["SlidersHorizontal", UI],
  SparklesIcon: ["Sparkle", UI],
  SunIcon: ["Sun", UI],
  Trash2Icon: ["Trash", TILE],
  TriangleAlert: ["Warning", TILE],
  TriangleAlertIcon: ["Warning", TILE],
  UserCheck: ["UserCircleCheck", TILE],
  UserRoundIcon: ["User", UI],
  UsersIcon: ["Users", UI],
  UsersRoundIcon: ["UsersThree", UI],
  WavesIcon: ["Waves", TILE],
  WifiOffIcon: ["WifiSlash", UI], // offline banner only, regular weight (shell)
  Wrench: ["Wrench", TILE],
  XIcon: ["X", UI],
};

// One decimal on a 256-unit grid is invisible at icon sizes and keeps the shell's icons in budget.
const round = (d) => d.replace(/\d+\.\d{2,}/g, (n) => String(Math.round(Number(n) * 10) / 10));

// Each weight block holds createElement("tag", { attr: "value", ... }) calls; keep tag and string attributes.
function shapesOf(source, weight) {
  const start = source.indexOf(`"${weight}",`);
  if (start < 0) throw new Error(`no ${weight}`);
  const next = source.indexOf("\n  [\n", start + 1);
  const block = source.slice(start, next < 0 ? undefined : next);
  return [...block.matchAll(/createElement\(\s*"(\w+)",\s*\{([^}]*)\}/g)].map(([, tag, body]) => [
    tag,
    Object.fromEntries(
      [...body.matchAll(/(\w+):\s*"([^"]*)"/g)].map(([, k, v]) => [k, k === "d" ? round(v) : v]),
    ),
  ]);
}

// One module per icon (like lucide), imported by path (\`@/components/system/icons/XIcon\`), so each page's chunk
// carries only its own icons. No barrel: Vite treats our modules as having side effects and would bundle them all.
const make = `// GENERATED by scripts/build-icons.js. Do not edit by hand.
import { createElement, forwardRef } from "react";

// lucide's strokeWidth props are swallowed (unused) so they never reach the DOM. Phosphor's 256-unit grid; 24 px by default like the lucide icons these replaced; \`weight\` picks the drawing.
export function make(name, weights) {
  const Icon = forwardRef(function Icon(
    { weight, size = 24, strokeWidth: _sw, absoluteStrokeWidth: _asw, color = "currentColor", ...rest },
    ref,
  ) {
    const shapes = weights[weight] ?? weights.regular ?? Object.values(weights)[0];
    return createElement(
      "svg",
      { ref, xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 256 256", width: size, height: size, fill: color, ...rest },
      shapes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs })),
    );
  });
  Icon.displayName = name;
  return Icon;
}
`;
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) rmSync(join(outDir, f));
writeFileSync(join(outDir, "make.js"), make);
for (const [ours, [phosphor, weights]] of Object.entries(ICONS)) {
  const source = readFileSync(join(defs, `${phosphor}.es.js`), "utf8");
  const data = Object.fromEntries(weights.map((w) => [w, shapesOf(source, w)]));
  writeFileSync(
    join(outDir, `${ours}.js`),
    `// GENERATED by scripts/build-icons.js. Do not edit by hand.\nimport { make } from "./make.js";\n\nexport const ${ours} = /* @__PURE__ */ make("${ours}", ${JSON.stringify(data)});\n`,
  );
}
console.log(`Wrote ${Object.keys(ICONS).length} icons to ${outDir}`);
