import { cn } from "@/lib/utils";

// Full class names so Tailwind finds them (UI.md §2 tile tokens: pale tone and deep glyph, flipped in dark).
const TONES = {
  amber: "bg-tile-amber text-tile-amber-foreground",
  green: "bg-tile-green text-tile-green-foreground",
  yellow: "bg-tile-yellow text-tile-yellow-foreground",
  blue: "bg-tile-blue text-tile-blue-foreground",
  teal: "bg-tile-teal text-tile-teal-foreground",
  violet: "bg-tile-violet text-tile-violet-foreground",
  rose: "bg-tile-rose text-tile-rose-foreground",
  slate: "bg-tile-slate text-tile-slate-foreground",
};
// UI.md §5: S 32, M 44, L 56, XL 88; squircle corners at about 30% of the side.
const SIZES = {
  sm: ["size-8 rounded-chip", "size-4.5"],
  md: ["size-11 rounded-input", "size-6"],
  lg: ["size-14 rounded-button", "size-7.5"],
  xl: ["size-22 rounded-map", "size-12"],
};

/** A Phosphor icon (two-tone where it has one) in a coloured tile (FE-5). Decorative: the label names the thing. */
export function IconTile({ icon: Icon, tone = "teal", size = "md", className }) {
  const [box, glyph] = SIZES[size] ?? SIZES.md;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        box,
        TONES[tone] ?? TONES.teal,
        className,
      )}
    >
      <Icon className={glyph} weight="duotone" />
    </span>
  );
}
