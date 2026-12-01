import { t } from "@/i18n/t";
import { Chip } from "./BlogFilters";
import { BLOG_TAGS, tagLabel } from "./blogTags";

const MAX = 3; // the server's MAX_TAGS

/** Up to three topics for a post (M7-BLOG); the rest switch off once three are picked. */
export function TagPicker({ value, onChange }) {
  const full = value.length >= MAX;
  const toggle = (tag) =>
    onChange(value.includes(tag) ? value.filter((v) => v !== tag) : [...value, tag]);
  return (
    // A labelled group, not a fieldset: a legend sits on the grouped list's divider line.
    <div role="group" aria-labelledby="blog-tags-label" className="grid gap-2 p-4">
      <p id="blog-tags-label" className="text-sm font-semibold">
        {t("blog.editor.tagsLabel")}
      </p>
      <div className="flex flex-wrap gap-2">
        {BLOG_TAGS.map((tag) => {
          const on = value.includes(tag);
          return (
            <Chip key={tag} active={on} disabled={full && !on} onClick={() => toggle(tag)}>
              {tagLabel(tag)}
            </Chip>
          );
        })}
      </div>
    </div>
  );
}
