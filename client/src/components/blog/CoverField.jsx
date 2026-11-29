import { useId } from "react";
import { PhotoPicker } from "@/components/report/PhotoPicker";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/t";
import { sizedImage } from "@/lib/imageUrl";

/**
 * The post's cover (M5-COVER): the current one with Remove, or a one-image picker signed into the blog
 * folder; alt text is required whenever there is a cover. The editor owns the state and builds the request.
 * existing: { url, alt } or null; onRemove clears it; uploads: usePhotoUploads({ signPath, max: 1 }).
 */
export function CoverField({ existing, onRemove, uploads, alt, onAlt, error }) {
  const altId = useId();
  const hasCover = Boolean(existing) || uploads.photos.length > 0;
  return (
    <div className="flex flex-col gap-3">
      {existing ? (
        <figure className="flex flex-col gap-2">
          <img
            src={sizedImage(existing.url, 800)}
            alt={existing.alt}
            className="aspect-2/1 w-full rounded-card bg-muted object-cover"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={onRemove}
          >
            {t("blog.cover.remove")}
          </Button>
        </figure>
      ) : (
        <PhotoPicker uploads={uploads} label={t("blog.cover.label")} hint={t("blog.cover.hint")} />
      )}
      {hasCover && (
        <div className="grid gap-2">
          <Label htmlFor={altId}>{t("blog.cover.alt")}</Label>
          <Input
            id={altId}
            value={alt}
            maxLength={200}
            onChange={(e) => onAlt(e.target.value)}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={`${altId}-hint`}
          />
          <p id={`${altId}-hint`} className="text-sm text-muted-foreground">
            {t("blog.cover.altHint")}
          </p>
          <FieldError>{error}</FieldError>
        </div>
      )}
    </div>
  );
}
