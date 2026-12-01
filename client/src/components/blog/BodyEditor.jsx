import { useRef, useState } from "react";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/i18n/t";
import { BlogBody } from "./BlogBody";
import { InsertTicketDialog } from "./InsertTicketDialog";

/**
 * Puts `before` + the selection + `after` where the cursor is, then puts the cursor after the inserted text
 * (inside `after` when nothing was selected, so "**|**" is ready to type into).
 */
function insertAt(textarea, value, before, after = "") {
  const start = textarea?.selectionStart ?? value.length;
  const end = textarea?.selectionEnd ?? value.length;
  const picked = value.slice(start, end);
  const next = value.slice(0, start) + before + picked + after + value.slice(end);
  const caret = start + before.length + picked.length + (picked ? after.length : 0);
  return { next, caret };
}

/** A block marker starts its own paragraph: blank line before it unless the cursor is at the very start. */
const asBlock = (value, at, marker) => {
  const head = value.slice(0, at);
  if (!head.trim()) return marker;
  return head.endsWith("\n\n") ? marker : head.endsWith("\n") ? `\n${marker}` : `\n\n${marker}`;
};

const TOOLS = ["heading", "list", "bold", "insertTicket"];

/** The post body (M4-BLOG, M7-BLOG): a small toolbar, Write / Preview, and a ticket card picker. */
export function BodyEditor({ value, onChange, error }) {
  const ref = useRef(null);
  const [ticketOpen, setTicketOpen] = useState(false);
  const put = (before, after) => {
    const { next, caret } = insertAt(ref.current, value, before, after);
    onChange(next);
    // After React writes the new value: focus back on the text, cursor where the inserted text ends.
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(caret, caret);
    });
  };
  // Event handlers only: they read the cursor from the textarea when pressed.
  function block(marker) {
    put(asBlock(value, ref.current?.selectionStart ?? value.length, marker));
  }
  function run(tool) {
    if (tool === "heading") block("## ");
    else if (tool === "list") block("- ");
    else if (tool === "bold") put("**", "**");
    else setTicketOpen(true);
  }

  return (
    <Tabs defaultValue="write">
      <TabsList>
        <TabsTrigger value="write">{t("blog.editor.fieldBody")}</TabsTrigger>
        <TabsTrigger value="preview">{t("blog.editor.preview")}</TabsTrigger>
      </TabsList>
      <TabsContent value="write" className="grid gap-2">
        <div role="toolbar" aria-label={t("blog.editor.toolbar")} className="flex flex-wrap gap-1">
          {TOOLS.map((key) => (
            <Button key={key} type="button" variant="ghost" size="sm" onClick={() => run(key)}>
              {t(`blog.editor.${key}`)}
            </Button>
          ))}
        </div>
        <Label htmlFor="blog-body" className="sr-only">
          {t("blog.editor.fieldBody")}
        </Label>
        <Textarea
          id="blog-body"
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={20000}
          className="min-h-80 leading-relaxed"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={`blog-body-hint${error ? " blog-body-error" : ""}`}
        />
        <p id="blog-body-hint" className="text-sm text-muted-foreground">
          {t("blog.editor.hint")}
        </p>
        <FieldError id="blog-body-error">{error}</FieldError>
      </TabsContent>
      {/* The same renderer as the published post, ticket cards included. */}
      <TabsContent value="preview" className="panel min-h-80 p-6">
        <BlogBody body={value} />
      </TabsContent>
      <InsertTicketDialog
        open={ticketOpen}
        onOpenChange={setTicketOpen}
        onInsert={(id) => block(`${id}\n\n`)}
      />
    </Tabs>
  );
}
