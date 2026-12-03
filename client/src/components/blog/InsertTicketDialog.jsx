import { useState } from "react";
import { FieldError } from "@/components/system/FieldError";
import { ResponsiveDialog } from "@/components/system/ResponsiveDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/t";
import { apiGet } from "@/lib/api";

const TICKET_RE = /^NIV-\d{4}-\d{6}$/;

/**
 * "Insert ticket" (M7-EMBED): checks the ID is a public report (the same endpoint the card reads) before it
 * goes into the post, so a typo never becomes a card that says "no longer public".
 */
export function InsertTicketDialog({ open, onOpenChange, onInsert }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const id = value.trim().toUpperCase();

  async function submit(event) {
    event?.preventDefault();
    // The dialog is a portal, yet React still bubbles this submit to the editor's form, which would save.
    event?.stopPropagation();
    if (!TICKET_RE.test(id)) return setError(t("blog.editor.ticketFormat"));
    setChecking(true);
    setError("");
    try {
      await apiGet(`/api/open-issues/${id}`);
      onInsert(id);
      setValue("");
      onOpenChange(false);
    } catch (e) {
      setError(t(e.status === 404 ? "blog.editor.ticketMissing" : "blog.editor.ticketError"));
    } finally {
      setChecking(false);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("blog.editor.ticketTitle")}
      description={t("blog.editor.ticketDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={checking}>
            {t("blog.editor.ticketCancel")}
          </Button>
          <Button onClick={submit} loading={checking}>
            {t("blog.editor.ticketInsert")}
          </Button>
        </>
      }
    >
      <form className="grid gap-2" onSubmit={submit} noValidate>
        <Label htmlFor="blog-ticket">{t("blog.editor.ticketLabel")}</Label>
        <Input
          id="blog-ticket"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={`blog-ticket-hint${error ? " blog-ticket-error" : ""}`}
        />
        <p id="blog-ticket-hint" className="text-sm text-muted-foreground">
          {t("blog.editor.ticketHint")}
        </p>
        <FieldError id="blog-ticket-error">{error}</FieldError>
      </form>
    </ResponsiveDialog>
  );
}
