import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BlogBody } from "@/components/blog/BlogBody";
import { DeletePostButton } from "@/components/blog/DeletePostButton";
import { ErrorState } from "@/components/system/ErrorState";
import { FieldError } from "@/components/system/FieldError";
import { PageHeader } from "@/components/system/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useBlogDraft, useSaveBlogPost } from "@/hooks/useBlog";
import { STATE_CODES } from "@/lib/stateCodes";
import { useClaimPagePrimary } from "@/hooks/usePagePrimary";
import { t } from "@/i18n/t";
import { toast } from "@/lib/toast";

const EMPTY = { title: "", excerpt: "", body: "" };

// Which audiences each role may write for (the server enforces the same, M4-SCOPE).
const SCOPES_BY_ROLE = {
  super_admin: ["india", "state", "pincode"],
  state_officer: ["state", "pincode"],
  city_admin: ["pincode"],
};
const SCOPE_LABEL = {
  india: "blog.editor.scopeIndia",
  state: "blog.editor.scopeState",
  pincode: "blog.editor.scopePincode",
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

function Editor({ id }) {
  const draft = useBlogDraft(id);
  if (id && draft.isPending) return <Skeleton className="h-96 w-full" />;
  if (id && draft.isError)
    return <ErrorState title={t("blog.error")} onRetry={() => draft.refetch()} />;
  return <EditorForm id={id} loaded={draft.data} />;
}

function EditorForm({ id, loaded }) {
  useClaimPagePrimary();
  const navigate = useNavigate();
  const save = useSaveBlogPost(id);
  const [form, setForm] = useState(() =>
    loaded ? { title: loaded.title, excerpt: loaded.excerpt, body: loaded.body } : EMPTY,
  );
  const [errors, setErrors] = useState({});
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
    setErrors(next);
    if (next.title || next.body || next.pincode) return;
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
      { ...form, ...audience, status },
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
        onError: (err) => toast.error(err.message),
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
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="blog-scope">{t("blog.editor.scopeLabel")}</Label>
            <Select
              value={loaded ? (loaded.scope ?? "india") : where.scope}
              onValueChange={(scope) => setWhere((w) => ({ ...w, scope }))}
              disabled={Boolean(loaded) || scopes.length === 1}
            >
              <SelectTrigger
                id="blog-scope"
                aria-describedby={loaded ? "blog-scope-hint" : undefined}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(loaded ? [loaded.scope ?? "india"] : scopes).map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(SCOPE_LABEL[s])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {loaded && (
              <p id="blog-scope-hint" className="text-sm text-muted-foreground">
                {t("blog.editor.scopeLocked")}
              </p>
            )}
          </div>
          {!loaded && where.scope === "state" && user?.role === "super_admin" && (
            <div className="grid gap-2">
              <Label htmlFor="blog-state">{t("blog.editor.stateLabel")}</Label>
              <Select
                value={where.stateCode}
                onValueChange={(stateCode) => setWhere((w) => ({ ...w, stateCode }))}
              >
                <SelectTrigger id="blog-state">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATE_CODES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {!loaded && where.scope === "pincode" && (
            <div className="grid gap-2">
              <Label htmlFor="blog-pin">{t("blog.editor.pincodeLabel")}</Label>
              <Input
                id="blog-pin"
                inputMode="numeric"
                maxLength={6}
                value={where.pincode}
                onChange={(e) =>
                  setWhere((w) => ({ ...w, pincode: e.target.value.replace(/\D/g, "") }))
                }
                aria-invalid={Boolean(errors.pincode) || undefined}
                aria-describedby={errors.pincode ? "blog-pin-error" : undefined}
              />
              <FieldError id="blog-pin-error">{errors.pincode}</FieldError>
            </div>
          )}
        </div>
        <div className="grid gap-2 p-4">
          <Label htmlFor="blog-title">{t("blog.editor.fieldTitle")}</Label>
          <Input
            id="blog-title"
            value={form.title}
            onChange={set("title")}
            maxLength={120}
            aria-invalid={Boolean(errors.title) || undefined}
            aria-describedby={errors.title ? "blog-title-error" : undefined}
          />
          <FieldError id="blog-title-error">{errors.title}</FieldError>
        </div>
        <div className="grid gap-2 p-4">
          <Label htmlFor="blog-excerpt">{t("blog.editor.fieldExcerpt")}</Label>
          <Input
            id="blog-excerpt"
            value={form.excerpt}
            onChange={set("excerpt")}
            maxLength={280}
            aria-describedby="blog-excerpt-hint"
          />
          <p id="blog-excerpt-hint" className="text-sm text-muted-foreground">
            {t("blog.editor.fieldExcerptHint")}
          </p>
        </div>
      </div>

      <Tabs defaultValue="write">
        <TabsList>
          <TabsTrigger value="write">{t("blog.editor.fieldBody")}</TabsTrigger>
          <TabsTrigger value="preview">{t("blog.editor.preview")}</TabsTrigger>
        </TabsList>
        <TabsContent value="write" className="grid gap-2">
          <Label htmlFor="blog-body" className="sr-only">
            {t("blog.editor.fieldBody")}
          </Label>
          <Textarea
            id="blog-body"
            value={form.body}
            onChange={set("body")}
            maxLength={20000}
            className="min-h-80 leading-relaxed"
            aria-invalid={Boolean(errors.body) || undefined}
            aria-describedby={`blog-body-hint${errors.body ? " blog-body-error" : ""}`}
          />
          <p id="blog-body-hint" className="text-sm text-muted-foreground">
            {t("blog.editor.hint")}
          </p>
          <FieldError id="blog-body-error">{errors.body}</FieldError>
        </TabsContent>
        <TabsContent value="preview" className="panel min-h-80 p-6">
          <BlogBody body={form.body} />
        </TabsContent>
      </Tabs>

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

export function BlogEditor() {
  const { id } = useParams();
  const editId = id === "new" ? undefined : id;
  return (
    <RequireAuth verified permission="blog:write">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-6 md:py-10">
        <PageHeader
          title={t(editId ? "blog.editor.editTitle" : "blog.editor.newTitle")}
          backTo="/admin/blog"
          backLabel={t("blog.editor.backToList")}
        />
        <Editor key={editId ?? "new"} id={editId} />
      </div>
    </RequireAuth>
  );
}

export default BlogEditor;
