import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { BlogScopeFields } from "@/components/blog/BlogScopeFields";
import { BodyEditor } from "@/components/blog/BodyEditor";
import { CoverField } from "@/components/blog/CoverField";
import { usePhotoUploads } from "@/components/report/usePhotoUploads";
import { DeletePostButton } from "@/components/blog/DeletePostButton";
import { PollFields } from "@/components/blog/PollFields";
import { pollError, pollPayload, pollStateOf } from "@/components/blog/pollForm";
import { TagPicker } from "@/components/blog/TagPicker";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useSaveBlogPost } from "@/hooks/useBlog";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import { t } from "@/i18n/t";
import { toast } from "@/lib/toast";

const EMPTY = { title: "", excerpt: "", body: "", tags: [] };

// Which audiences each role may write for (the server enforces the same, M4-SCOPE).
const SCOPES_BY_ROLE = {
  super_admin: ["india", "state", "pincode"],
  state_officer: ["state", "pincode"],
  city_admin: ["pincode"],
};

// Same limits as the server's createBlogBody (M4-BLOG).
function errorsOf({ title, body }, where) {
  return {
    pincode:
      where?.scope === "pincode" && !/^[1-9][0-9]{5}$/.test(where.pincode ?? "")
        ? t("blog.editor.pincodeError")
        : "",
    title: title.trim().length < 5 || title.trim().length > 120 ? t("blog.editor.titleError") : "",
    body: body.trim().length < 20 ? t("blog.editor.bodyError") : "",
  };
}

/** The editor's form (M4-BLOG): audience, title, summary, cover, body with preview, and the save buttons. */
export function EditorForm({ id, loaded }) {
  useClaimPagePrimary();
  const navigate = useNavigate();
  const save = useSaveBlogPost(id);
  const [form, setForm] = useState(() =>
    loaded
      ? { title: loaded.title, excerpt: loaded.excerpt, body: loaded.body, tags: loaded.tags ?? [] }
      : EMPTY,
  );
  const [errors, setErrors] = useState({});
  const [poll, setPoll] = useState(() => pollStateOf(loaded?.poll)); // M7-REACT
  // M5-COVER: the saved cover (null once removed), a new upload, and its alt text.
  const [existingCover, setExistingCover] = useState(loaded?.cover ?? null);
  const [coverAlt, setCoverAlt] = useState(loaded?.cover?.alt ?? "");
  const coverUploads = usePhotoUploads({ signPath: "/api/uploads/sign-blog", max: 1 });
  const { user } = useAuth();
  const scopes = SCOPES_BY_ROLE[user?.role] ?? ["pincode"];
  const [where, setWhere] = useState(() => ({
    scope: scopes[0],
    stateCode: user?.stateCode ?? "",
    pincode: user?.defaultPincode ?? "",
  }));

  const published = loaded?.status === "published";
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function submit(status) {
    const next = errorsOf(form, loaded ? null : where);
    const newCover = coverUploads.publicIds[0];
    const hasCover = Boolean(newCover || existingCover);
    if (hasCover && coverAlt.trim().length < 5) next.coverAlt = t("blog.cover.altError");
    if (!coverUploads.ready) next.coverAlt = t("blog.cover.wait");
    setErrors(next);
    next.poll = pollError(poll, loaded?.poll);
    if (next.title || next.body || next.pincode || next.coverAlt || next.poll) return;
    const polled = pollPayload(poll, loaded?.poll);
    // Only what changed: a new cover with its alt, a removed one (null), or new alt text.
    const cover = newCover
      ? { coverPublicId: newCover, coverAlt: coverAlt.trim() }
      : loaded?.cover && !existingCover
        ? { coverPublicId: null }
        : existingCover && coverAlt.trim() !== loaded?.cover?.alt
          ? { coverAlt: coverAlt.trim() }
          : {};
    // Scope only on create: it never changes afterwards.
    const audience = loaded
      ? {}
      : {
          scope: where.scope,
          ...(where.scope === "state" && user?.role === "super_admin"
            ? { stateCode: where.stateCode }
            : {}),
          ...(where.scope === "pincode" ? { pincode: where.pincode } : {}),
        };
    save.mutate(
      { ...form, ...audience, ...cover, ...(polled !== undefined && { poll: polled }), status },
      {
        onSuccess: (post) => {
          const toastKey =
            status === "published"
              ? "blog.editor.publishedToast"
              : published
                ? "blog.editor.unpublishedToast"
                : "blog.editor.saved";
          toast.success(t(toastKey));
          if (!id) navigate(`/admin/blog/${post.id}`, { replace: true });
        },
        onError: (err) => {
          // M7-EMBED: too many ticket cards belongs under the body, where it can be fixed.
          if (err.code === "TOO_MANY_EMBEDS") {
            setErrors((e) => ({ ...e, body: t("blog.editor.tooManyEmbeds") }));
          } else if (err.code === "POLL_LOCKED") {
            setErrors((e) => ({ ...e, poll: t("blog.editor.poll.lockedNow") }));
          } else toast.error(err.message);
        },
      },
    );
  }

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(published ? "published" : "draft");
      }}
    >
      <div className="grouped flex flex-col">
        <BlogScopeFields
          loaded={loaded}
          scopes={scopes}
          where={where}
          setWhere={setWhere}
          superAdmin={user?.role === "super_admin"}
          error={errors.pincode}
        />
        <div className="grid gap-2 p-4">
          <Label htmlFor="blog-title">{t("blog.editor.fieldTitle")}</Label>
          <Input
            id="blog-title"
            value={form.title}
            onChange={set("title")}
            maxLength={120}
            aria-invalid={Boolean(errors.title) || undefined}
            aria-describedby={`blog-title-count${errors.title ? " blog-title-error" : ""}`}
          />
          <Counter id="blog-title-count" value={form.title} max={120} />
          <FieldError id="blog-title-error">{errors.title}</FieldError>
        </div>
        <div className="grid gap-2 p-4">
          <Label htmlFor="blog-excerpt">{t("blog.editor.fieldExcerpt")}</Label>
          <Input
            id="blog-excerpt"
            value={form.excerpt}
            onChange={set("excerpt")}
            maxLength={280}
            aria-describedby="blog-excerpt-hint blog-excerpt-count"
          />
          <p id="blog-excerpt-hint" className="text-sm text-muted-foreground">
            {t("blog.editor.fieldExcerptHint")}
          </p>
          <Counter id="blog-excerpt-count" value={form.excerpt} max={280} />
        </div>
        <TagPicker value={form.tags} onChange={(tags) => setForm((f) => ({ ...f, tags }))} />
      </div>

      <CoverField
        existing={existingCover}
        onRemove={() => setExistingCover(null)}
        uploads={coverUploads}
        alt={coverAlt}
        onAlt={setCoverAlt}
        error={errors.coverAlt}
      />

      <BodyEditor
        value={form.body}
        onChange={(body) => setForm((f) => ({ ...f, body }))}
        error={errors.body}
      />
      <PollFields value={poll} onChange={setPoll} saved={loaded?.poll} error={errors.poll} />

      <div className="flex flex-wrap justify-end gap-2">
        {id && <DeletePostButton id={id} title={loaded?.title ?? form.title} />}
        {published ? (
          <>
            <Button asChild variant="secondary">
              <Link to={`/blog/${loaded.slug}`}>{t("blog.editor.view")}</Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={save.isPending}
              onClick={() => submit("draft")}
            >
              {t("blog.editor.unpublish")}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {t("blog.editor.saveChanges")}
            </Button>
          </>
        ) : (
          <>
            <Button type="submit" variant="secondary" disabled={save.isPending}>
              {t("blog.editor.saveDraft")}
            </Button>
            <Button type="button" loading={save.isPending} onClick={() => submit("published")}>
              {t("blog.editor.publish")}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

/** "12 of 120" under a field, so the limit is never a surprise. */
function Counter({ id, value, max }) {
  return (
    <p id={id} className="text-xs text-muted-foreground tabular-nums">
      {t("blog.editor.count", { count: value.length, max })}
    </p>
  );
}
