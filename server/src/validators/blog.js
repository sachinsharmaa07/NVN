import { z } from "zod";
import { BLOG_SCOPES, BLOG_STATUSES, SLUG_RE } from "../models/BlogPost.js";
import { INDIA_STATE_CODES, PINCODE_RE } from "../utils/india.js";

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const page = {
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
const fields = {
  title: z.string().trim().min(5).max(120),
  excerpt: z.string().trim().max(280).default(""),
  body: z.string().trim().min(20).max(20000),
  status: z.enum(BLOG_STATUSES).default("draft"),
};

// M5-COVER: a cover always comes with alt text; null removes it.
const cover = {
  coverPublicId: z.string().max(200).nullable().optional(),
  coverAlt: z.string().trim().min(5).max(200).optional(),
};
const altWithCover = [
  (b) => !b.coverPublicId || b.coverAlt,
  { message: "Describe the cover image.", path: ["coverAlt"] },
];

export const blogListQuery = z.object(page).strict();
// Public list: a pincode shows India + its state + that pincode; a state shows India + that state.
export const publicBlogQuery = z
  .object({
    ...page,
    pincode: z.string().regex(PINCODE_RE).optional(),
    state: z.enum(INDIA_STATE_CODES).optional(),
  })
  .strict();
export const slugParams = z.object({ slug: z.string().regex(SLUG_RE).max(90) }).strict();
export const blogIdParams = z.object({ id: objectId }).strict();
export const createBlogBody = z
  .object({
    ...fields,
    scope: z.enum(BLOG_SCOPES).default("india"),
    stateCode: z.enum(INDIA_STATE_CODES).optional(),
    pincode: z.string().regex(PINCODE_RE).optional(),
    ...cover,
  })
  .strict()
  .refine(...altWithCover);
export const updateBlogBody = z
  .object({
    title: fields.title.optional(),
    excerpt: z.string().trim().max(280).optional(),
    body: fields.body.optional(),
    status: z.enum(BLOG_STATUSES).optional(),
    ...cover,
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Change at least one field.")
  .refine(...altWithCover);
