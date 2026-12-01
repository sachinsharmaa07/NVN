import { t } from "@/i18n/t";

// M7-BLOG: the server's BLOG_TAGS, in its order (display only; the server validates).
export const BLOG_TAGS = [
  "pothole",
  "garbage",
  "streetlight",
  "water_leak",
  "drainage",
  "announcement",
  "guide",
  "update",
  "fixed",
];

/** "water_leak" -> the label for blog.tag.waterLeak. */
export const tagLabel = (tag) => t(`blog.tag.${tag.replace(/_(\w)/g, (_, c) => c.toUpperCase())}`);
