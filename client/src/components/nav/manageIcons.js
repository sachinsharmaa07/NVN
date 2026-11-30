import { Building2Icon } from "@/components/system/icons/Building2Icon";
import { MapPinIcon } from "@/components/system/icons/MapPinIcon";
import { ListChecksIcon } from "@/components/system/icons/ListChecksIcon";
import { ListOrderedIcon } from "@/components/system/icons/ListOrderedIcon";
import { NewspaperIcon } from "@/components/system/icons/NewspaperIcon";
import { ScrollTextIcon } from "@/components/system/icons/ScrollTextIcon";
import { Settings2Icon } from "@/components/system/icons/Settings2Icon";
import { ShieldCheckIcon } from "@/components/system/icons/ShieldCheckIcon";
import { UsersRoundIcon } from "@/components/system/icons/UsersRoundIcon";

// The Manage pages' icons, by path (manageItems.js). Imported only by lazy chunks.
export const MANAGE_ICONS = {
  "/admin": ListChecksIcon,
  "/moderation": ShieldCheckIcon,
  "/admin/users": UsersRoundIcon,
  "/admin/city-settings": Settings2Icon,
  "/admin/departments": MapPinIcon,
  "/admin/cities": Building2Icon,
  "/admin/waitlist": ListOrderedIcon,
  "/admin/audit": ScrollTextIcon,
  "/admin/blog": NewspaperIcon,
};
