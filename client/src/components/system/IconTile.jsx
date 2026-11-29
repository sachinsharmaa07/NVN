import { cn } from "@/lib/utils";

// Full class names so Tailwind finds them (UI.md §0 tile tokens: pale tone, deep icon; flipped in dark).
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
const SIZES = {
  sm: ["size-7 rounded-[9px]", "size-4"],
  md: ["size-10 rounded-[12px]", "size-5"],
  lg: ["size-14 rounded-[16px]", "size-7"],
};

/** A lucide icon in a coloured tonal tile (FE-3). Decorative: the label next to it names the thing. */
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
      <Icon className={glyph} strokeWidth={2.25} />
    </span>
  );
}
