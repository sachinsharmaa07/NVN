import { CircleHelpIcon } from "@/components/system/icons/CircleHelpIcon";
import { ConstructionIcon } from "@/components/system/icons/ConstructionIcon";
import { DropletsIcon } from "@/components/system/icons/DropletsIcon";
import { LightbulbIcon } from "@/components/system/icons/LightbulbIcon";
import { Trash2Icon } from "@/components/system/icons/Trash2Icon";
import { WavesIcon } from "@/components/system/icons/WavesIcon";

// Decision M1-6, in the server's order: the value the API takes, its icon, and its label key.
export const CATEGORIES = [
  { value: "pothole", Icon: ConstructionIcon, label: "report.category.pothole", tone: "amber" },
  { value: "garbage", Icon: Trash2Icon, label: "report.category.garbage", tone: "green" },
  {
    value: "streetlight",
    Icon: LightbulbIcon,
    label: "report.category.streetlight",
    tone: "yellow",
  },
  { value: "water_leak", Icon: DropletsIcon, label: "report.category.waterLeak", tone: "blue" },
  { value: "drainage", Icon: WavesIcon, label: "report.category.drainage", tone: "teal" },
  { value: "other", Icon: CircleHelpIcon, label: "report.category.other", tone: "violet" },
];

/** The category for a stored value; anything unknown shows as "Something else". */
export const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) ?? CATEGORIES.at(-1);
