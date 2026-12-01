import { z } from "zod";
import { BLOG_SCOPES, BLOG_STATUSES, BLOG_TAGS, MAX_TAGS, SLUG_RE } from "../models/BlogPost.js";
import { USERNAME_RE } from "../utils/username.js";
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
// M7-BLOG: up to 3 topics, no repeats.
const tags = z
  .array(z.enum(BLOG_TAGS))
  .max(MAX_TAGS)
  .refine((t) => new Set(t).size === t.length, "Pick each topic once.");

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
export const authorQuery = blogListQuery; // M7-BLOG: an author's page
// Public list: a pincode shows India + its state + that pincode; a state shows India + that state.
export const publicBlogQuery = z
  .object({
    ...page,
    pincode: z.string().regex(PINCODE_RE).optional(),
    state: z.enum(INDIA_STATE_CODES).optional(),
    tag: z.enum(BLOG_TAGS).optional(), // M7-BLOG
    scope: z.literal("india").optional(), // M7-BLOG: only posts for all of India
  })
  .strict()
  .refine((q) => !q.scope || (!q.pincode && !q.state), "Use scope, pincode or state, not two.");
// M7-REACT: a poll in a create or update body; null removes it. Option ids are the server's.
const poll = z
  .object({
    question: z.string().trim().min(5).max(140),
    options: z.array(z.string().trim().min(1).max(60)).min(2).max(4),
    closesAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .strict();
export const voteBody = z.object({ optionId: z.enum(["o1", "o2", "o3", "o4"]) }).strict();

// GET /api/blog/authors/:username (M7-BLOG). Lowercased: handles are stored that way.
export const authorParams = z
  .object({ username: z.string().toLowerCase().regex(USERNAME_RE) })
  .strict();
export const slugParams = z.object({ slug: z.string().regex(SLUG_RE).max(90) }).strict();
export const blogIdParams = z.object({ id: objectId }).strict();
export const createBlogBody = z
  .object({
    ...fields,
    scope: z.enum(BLOG_SCOPES).default("india"),
    stateCode: z.enum(INDIA_STATE_CODES).optional(),
    pincode: z.string().regex(PINCODE_RE).optional(),
    tags: tags.default([]),
    poll: poll.nullable().optional(),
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
    tags: tags.optional(),
    poll: poll.nullable().optional(),
    ...cover,
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Change at least one field.")
  .refine(...altWithCover);
