import { XIcon } from "@/components/system/icons/XIcon";
import { useState } from "react";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";
import { pollVotes, toDateInput } from "./pollForm";

const EMPTY = { question: "", options: ["", ""], closesOn: "" };

/**
 * "Add a poll" in the editor (M7-REACT): a question, 2-4 options and an optional closing day. `saved` is the
 * poll as last saved; once it has votes it is shown read-only, because the server won't change it.
 */
export function PollFields({ value, onChange, saved, error }) {
  // Read the clock once (a lazy initial state), not on every render.
  const [tomorrow] = useState(() => toDateInput(Date.now() + 24 * 3600_000));
  const votes = pollVotes(saved);
  if (votes > 0) {
    return (
      <section aria-labelledby="poll-title" className="panel grid gap-2 p-4">
        <h2 id="poll-title" className="text-h3">
          {t("blog.editor.poll.title")}
        </h2>
        <p className="font-semibold">{saved.question}</p>
        <ul className="list-disc pl-5">
          {saved.options.map((o) => (
            <li key={o.id}>{o.label}</li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{plural(votes, "blog.editor.poll.locked")}</p>
      </section>
    );
  }
  if (!value) {
    return (
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() => onChange(EMPTY)}
      >
        {t("blog.editor.poll.add")}
      </Button>
    );
  }
  const set = (patch) => onChange({ ...value, ...patch });
  const setOption = (i, label) =>
    set({ options: value.options.map((o, k) => (k === i ? label : o)) });
  return (
    <section aria-labelledby="poll-title" className="panel grid gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="poll-title" className="text-h3">
          {t("blog.editor.poll.title")}
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
          {t("blog.editor.poll.remove")}
        </Button>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="poll-question">{t("blog.editor.poll.question")}</Label>
        <Input
          id="poll-question"
          value={value.question}
          maxLength={140}
          onChange={(e) => set({ question: e.target.value })}
        />
      </div>
      {value.options.map((label, i) => (
        <div key={i} className="grid gap-2">
          <Label htmlFor={`poll-option-${i}`}>{t("blog.editor.poll.option", { n: i + 1 })}</Label>
          <div className="flex gap-2">
            <Input
              id={`poll-option-${i}`}
              value={label}
              maxLength={60}
              onChange={(e) => setOption(i, e.target.value)}
            />
            {value.options.length > 2 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("blog.editor.poll.removeOption", { n: i + 1 })}
                onClick={() => set({ options: value.options.filter((_, k) => k !== i) })}
              >
                <XIcon aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      ))}
      {value.options.length < 4 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => set({ options: [...value.options, ""] })}
        >
          {t("blog.editor.poll.addOption")}
        </Button>
      )}
      <div className="grid max-w-xs gap-2">
        <Label htmlFor="poll-closes">{t("blog.editor.poll.closes")}</Label>
        <Input
          id="poll-closes"
          type="date"
          min={tomorrow}
          value={value.closesOn}
          onChange={(e) => set({ closesOn: e.target.value })}
          aria-describedby="poll-closes-hint"
        />
        <p id="poll-closes-hint" className="text-sm text-muted-foreground">
          {t("blog.editor.poll.closesHint")}
        </p>
      </div>
      <FieldError>{error}</FieldError>
    </section>
  );
}
