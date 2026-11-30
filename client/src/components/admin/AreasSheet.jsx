import { useState } from "react";
import { AreaCategories, AreaPincodes } from "@/components/admin/AreaFields";
import { areasProblem, categoriesOf, pincodesOf } from "@/components/admin/areas";
import { FieldError } from "@/components/system/FieldError";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSaveCoverage } from "@/hooks/useDepartmentCoverage";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { t } from "@/i18n/t";
import { plural } from "@/lib/plural";
import { toast } from "@/lib/toast";

/**
 * Set a department's areas (spec §9.15): a side sheet on desktop, a bottom drawer on phones, like the
 * staff issue drawer. Save sends the whole set; pincodes taken from another department are named in a toast.
 */
export function AreasSheet({ department, areas, cityId, sendCityId, open, onOpenChange }) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [categories, setCategories] = useState(() => categoriesOf(areas));
  const [pincodes, setPincodes] = useState(() => pincodesOf(areas));
  const [error, setError] = useState("");
  const save = useSaveCoverage(department.id);

  async function submit(event) {
    event.preventDefault();
    const problem = areasProblem(categories, pincodes);
    setError(problem);
    if (problem) return;
    try {
      const res = await save.mutateAsync(categories.map((category) => ({ category, pincodes })));
      toast.success(t("admin.departments.areas.saved", { name: department.name }));
      if (res.moved.length) {
        toast.success(plural(res.moved.length, "admin.departments.areas.moved"));
      }
      onOpenChange(false);
    } catch (err) {
      const key = err?.code === "PINCODE_NOT_IN_CITY" ? "notInCity" : "failed";
      setError(t(`admin.departments.areas.${key}`));
    }
  }

  const title = t("admin.departments.areas.title", { name: department.name });
  const description = t("admin.departments.areas.description");
  const body = (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6 overflow-y-auto px-4 pb-6">
      <AreaCategories value={categories} onChange={setCategories} />
      <AreaPincodes
        cityId={cityId}
        sendCityId={sendCityId}
        value={pincodes}
        onChange={setPincodes}
      />
      <div role="alert">
        <FieldError>{error}</FieldError>
      </div>
      <Button type="submit" loading={save.isPending} className="self-start">
        {t("admin.departments.areas.save")}
      </Button>
    </form>
  );

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full gap-0 sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="font-display text-h3">{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </SheetHeader>
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[90dvh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="font-display text-h3">{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>
        {body}
      </DrawerContent>
    </Drawer>
  );
}
