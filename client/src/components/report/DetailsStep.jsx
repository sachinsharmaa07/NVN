import { useId, useRef, useState } from "react";
import { CategoryCards } from "@/components/report/CategoryCards";
import { CATEGORIES } from "@/components/report/categories";
import { PhotoPicker } from "@/components/report/PhotoPicker";
import { saveDraft } from "@/components/report/reportDraft";
import { StepBody } from "@/components/report/StepSlide";
import { WizardFooter } from "@/components/report/WizardFooter";
import { FieldError } from "@/components/system/FieldError";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/i18n/t";

const LIMITS = { titleMin: 5, titleMax: 100, descMin: 20, descMax: 1000 };

function problemsOf({ category, title, description }) {
  const p = {};
  if (!category) p.category = t("report.details.categoryRequired");
  if (title.trim().length < LIMITS.titleMin) p.title = t("report.details.titleShort");
  if (description.trim().length < LIMITS.descMin) p.description = t("report.details.descShort");
  return p;
}

/**
 * Report step 3: what, a few words, photos, then a review and Submit. Text lives in the session
 * draft; photos only in memory (`uploads` from usePhotoUploads). `submit` is the parent's mutation.
 */
export function DetailsStep({ draft, uploads, submit, onBack, onSubmit }) {
  const id = useId();
  const [fields, setFields] = useState({
    category: draft.category ?? "",
    title: draft.title ?? "",
    description: draft.description ?? "",
    photosPublic: draft.photosPublic ?? false, // M5-PHOTO, off by default
  });
  const [tried, setTried] = useState(false);
  const titleRef = useRef(null);
  const descRef = useRef(null);
  const problems = tried ? problemsOf(fields) : {};
  const set = (key) => (value) => {
    setFields((f) => ({ ...f, [key]: value }));
    saveDraft({ [key]: value });
  };
  const count = fields.description.trim().length;

  function send(e) {
    e.preventDefault();
    setTried(true);
    const found = problemsOf(fields);
    if (Object.keys(found).length) {
      // Focus the first field that needs fixing (UI.md §7, inline validation).
      const first = ["category", "title", "description"].find((k) => found[k]);
      if (first === "category") document.getElementsByName("category")[0]?.focus();
      else (first === "title" ? titleRef : descRef).current?.focus();
      return;
    }
    onSubmit({ ...fields, title: fields.title.trim(), description: fields.description.trim() });
  }

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-8">
      <StepBody className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <CategoryCards
            value={fields.category}
            onChange={set("category")}
            invalid={Boolean(problems.category)}
            errorId={`${id}-category`}
          />
          <FieldError id={`${id}-category`}>{problems.category}</FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-title`}>{t("report.details.titleLabel")}</Label>
          <Input
            id={`${id}-title`}
            ref={titleRef}
            value={fields.title}
            maxLength={LIMITS.titleMax}
            onChange={(e) => set("title")(e.target.value)}
            aria-invalid={Boolean(problems.title) || undefined}
            aria-describedby={problems.title ? `${id}-title-error` : undefined}
            placeholder={t("report.details.titlePlaceholder")}
          />
          <FieldError id={`${id}-title-error`}>{problems.title}</FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-desc`}>{t("report.details.descLabel")}</Label>
          <Textarea
            id={`${id}-desc`}
            ref={descRef}
            rows={5}
            value={fields.description}
            maxLength={LIMITS.descMax}
            onChange={(e) => set("description")(e.target.value)}
            aria-invalid={Boolean(problems.description) || undefined}
            aria-describedby={`${id}-count ${problems.description ? `${id}-desc-error` : ""}`.trim()}
          />
          <p id={`${id}-count`} className="text-sm text-muted-foreground tabular-nums">
            {/* Before any typing, a neutral hint: "0 characters" on arrival reads like an error. */}
            {count === 0
              ? t("report.details.countEmpty", { min: LIMITS.descMin })
              : count < LIMITS.descMin
                ? t("report.details.countShort", { count, min: LIMITS.descMin })
                : t("report.details.count", { count, max: LIMITS.descMax })}
          </p>
          <FieldError id={`${id}-desc-error`}>{problems.description}</FieldError>
        </div>

        <PhotoPicker uploads={uploads} />
        {uploads.publicIds.length > 0 && (
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id={`${id}-photos-public`}
              checked={fields.photosPublic}
              onChange={(e) => set("photosPublic")(e.target.checked)}
              aria-describedby={`${id}-photos-public-hint`}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-photos-public`} className="font-medium">
                {t("report.details.photosPublicLabel")}
              </label>
              <p id={`${id}-photos-public-hint`} className="text-sm text-muted-foreground">
                {t("report.details.photosPublicHint")}
              </p>
            </div>
          </div>
        )}

        <section aria-labelledby={`${id}-review`} className="panel flex flex-col gap-3 p-4 md:p-6">
          <h2 id={`${id}-review`} className="font-display text-xl font-semibold">
            {t("report.review.title")}
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t("report.review.pincode")}</dt>
            <dd>{draft.pincode}</dd>
            <dt className="text-muted-foreground">{t("report.review.location")}</dt>
            <dd>
              {t(
                draft.precision === "exact" ? "report.review.pinExact" : "report.review.pinApprox",
              )}
            </dd>
            <dt className="text-muted-foreground">{t("report.review.category")}</dt>
            <dd>
              {fields.category ? t(CATEGORIES.find((c) => c.value === fields.category).label) : "–"}
            </dd>
            <dt className="text-muted-foreground">{t("report.review.photos")}</dt>
            <dd>{t("report.review.photoCount", { count: uploads.publicIds.length })}</dd>
          </dl>
        </section>

        <p role="alert" className="text-sm text-destructive empty:hidden">
          {submit.error}
        </p>
      </StepBody>
      <WizardFooter
        onBack={onBack}
        nextType="submit"
        nextLabel={t(submit.pending ? "report.review.submitting" : "report.review.submit")}
        nextDisabled={!uploads.ready}
        disabledHint={t("report.wizard.hintPhotos")}
        submitting={submit.pending}
      />
    </form>
  );
}
