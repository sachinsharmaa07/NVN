import { CheckIcon } from "@/components/system/icons/CheckIcon";
import { useState } from "react";
import { focusRing } from "@/components/nav/navStyles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";
import { BLOG_TAGS, tagLabel } from "./blogTags";

const isPin = (v) => /^[1-9][0-9]{5}$/.test(v);

/** A 36 px filter pill (UI.md §5); a check marks the chosen one, so colour is never the only sign. */
export function Chip({ active, onClick, disabled, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[0.9375rem] font-semibold transition-colors duration-fast pointer-coarse:h-12",
        active
          ? "border-transparent bg-accent text-accent-foreground"
          : "bg-card hover:bg-secondary",
        "disabled:pointer-events-none disabled:opacity-50",
        focusRing,
      )}
    >
      {active && <CheckIcon aria-hidden="true" className="size-4" />}
      {children}
    </button>
  );
}

/**
 * Whose posts (M7-BLOG): all, India-wide, your state, your pincode. State and pincode come from the
 * reader's pincode; "Change pincode" opens the box in place (a disclosure, not a popover: nothing to layer).
 */
export function AreaChips({ area, onArea, pin, stateName, onPin }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(pin);
  const save = () => {
    if (!isPin(draft)) return;
    onPin(draft);
    setEditing(false);
  };
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t("blog.area.label")} className="flex flex-wrap gap-2">
        <Chip active={area === "all"} onClick={() => onArea("all")}>
          {t("blog.area.all")}
        </Chip>
        <Chip active={area === "india"} onClick={() => onArea("india")}>
          {t("blog.scopeIndia")}
        </Chip>
        {stateName && (
          <Chip active={area === "state"} onClick={() => onArea("state")}>
            {stateName}
          </Chip>
        )}
        {pin && (
          <Chip active={area === "pincode"} onClick={() => onArea("pincode")}>
            {t("blog.scopePincode", { pincode: pin })}
          </Chip>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={editing}
          aria-controls="blog-pincode-box"
          onClick={() => setEditing((e) => !e)}
        >
          {t(pin ? "blog.area.changePin" : "blog.area.choosePin")}
        </Button>
      </div>
      {editing && (
        <form
          id="blog-pincode-box"
          className="flex max-w-sm flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid flex-1 gap-2">
            <Label htmlFor="blog-pincode">{t("blog.filterLabel")}</Label>
            <Input
              id="blog-pincode"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
              aria-describedby="blog-pincode-hint"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={!isPin(draft)}>
            {t("blog.area.pinDone")}
          </Button>
          <p id="blog-pincode-hint" className="w-full text-sm text-muted-foreground">
            {t("blog.filterHint")}
          </p>
        </form>
      )}
    </div>
  );
}

/** One topic at a time; scrolls sideways on phones rather than wrapping into a wall of pills. */
export function TagChips({ tag, onTag }) {
  return (
    <div
      role="group"
      aria-label={t("blog.tags.label")}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
    >
      <Chip active={!tag} onClick={() => onTag("")}>
        {t("blog.tags.all")}
      </Chip>
      {BLOG_TAGS.map((value) => (
        <Chip key={value} active={tag === value} onClick={() => onTag(tag === value ? "" : value)}>
          {tagLabel(value)}
        </Chip>
      ))}
    </div>
  );
}
