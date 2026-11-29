import { useState } from "react";
import { useNavigate } from "react-router";
import { Trash2Icon } from "@/components/system/icons/Trash2Icon";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteBlogPost } from "@/hooks/useBlog";
import { t } from "@/i18n/t";
import { toast } from "@/lib/toast";

/** Delete with a confirm step; back to the list afterwards. */
export function DeletePostButton({ id, title }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const remove = useDeleteBlogPost(id);
  const confirm = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(t("blog.editor.deletedToast"));
        navigate("/admin/blog", { replace: true });
      },
    });
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="mr-auto text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2Icon aria-hidden="true" />
        {t("blog.editor.delete")}
      </Button>
      <AlertDialog open={open} onOpenChange={(next) => !remove.isPending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("blog.editor.deleteTitle", { title })}</AlertDialogTitle>
            <AlertDialogDescription>{t("blog.editor.deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          {remove.isError && (
            <p role="alert" className="text-sm text-destructive">
              {remove.error.message}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              {t("blog.editor.deleteCancel")}
            </AlertDialogCancel>
            <Button variant="destructive" loading={remove.isPending} onClick={confirm}>
              {t("blog.editor.deleteConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
