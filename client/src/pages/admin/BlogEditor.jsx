import { useParams } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EditorForm } from "@/components/blog/BlogEditorForm";
import { ErrorState } from "@/components/system/ErrorState";
import { PageHeader } from "@/components/system/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useBlogDraft } from "@/hooks/useBlog";
import { t } from "@/i18n/t";

function Editor({ id }) {
  const draft = useBlogDraft(id);
  if (id && draft.isPending) return <Skeleton className="h-96 w-full" />;
  if (id && draft.isError)
    return <ErrorState title={t("blog.error")} onRetry={() => draft.refetch()} />;
  return <EditorForm id={id} loaded={draft.data} />;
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
