import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/t";

/**
 * What others may see (M5-PHOTO, M5-NAME, spec §9.3): the photo switch once a photo is added, and the name
 * switch with a live preview of the public line. Both off by default.
 */
export function ShareSwitches({ hasPhotos, photosPublic, showName, onChange }) {
  const id = useId();
  const row = (key, checked, label, hint, extra) => (
    <div className="flex items-start justify-between gap-4 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${id}-${key}`} className="font-semibold">
          {t(label)}
        </label>
        <p id={`${id}-${key}-hint`} className="text-sm text-muted-foreground">
          {t(hint)}
        </p>
        {extra}
      </div>
      <Switch
        id={`${id}-${key}`}
        checked={checked}
        onCheckedChange={(v) => onChange(key, v)}
        aria-describedby={`${id}-${key}-hint`}
      />
    </div>
  );
  return (
    <section aria-label={t("report.share.title")} className="grouped">
      {row(
        "showReporterName",
        showName,
        "report.share.nameLabel",
        "report.share.nameHint",
        <p className="text-sm" aria-live="polite">
          {t("report.share.preview")}{" "}
          <strong>
            {t(showName ? "report.share.previewName" : "report.share.previewResident")}
          </strong>
        </p>,
      )}
      {hasPhotos &&
        row(
          "photosPublic",
          photosPublic,
          "report.details.photosPublicLabel",
          "report.details.photosPublicHint",
        )}
    </section>
  );
}
