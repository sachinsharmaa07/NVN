// A blog post by an authority (M4-BLOG). Body is markdown-lite text; the client renders it, never as HTML.
import mongoose from "mongoose";
import { CATEGORIES } from "../utils/categories.js";
import { INDIA_STATE_CODES, PINCODE_RE } from "../utils/india.js";

const { ObjectId } = mongoose.Schema.Types;
export const BLOG_STATUSES = Object.freeze(["draft", "published"]);
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Who a post is for (M4-BLOG): everyone, one state, or one pincode (which also records its state).
export const BLOG_SCOPES = Object.freeze(["india", "state", "pincode"]);
// M7-BLOG: topics a reader filters by. The issue categories (not "other") plus kinds of post.
export const BLOG_TAGS = Object.freeze([
  ...CATEGORIES.filter((c) => c !== "other"),
  "announcement",
  "guide",
  "update",
  "fixed",
]);
export const MAX_TAGS = 3;
// M7-REACT: a poll is a question and 2-4 options; ids o1..o4 are set by the server, in order.
export const POLL_OPTIONS = Object.freeze({ min: 2, max: 4 });

const pollOptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, match: /^o[1-4]$/ },
    label: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
    votes: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);
const pollSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, minlength: 5, maxlength: 140 },
    options: {
      type: [pollOptionSchema],
      validate: {
        validator: (v) => v.length >= POLL_OPTIONS.min && v.length <= POLL_OPTIONS.max,
        message: "a poll has 2 to 4 options",
      },
    },
    closesAt: { type: Date, default: null }, // null: open until the author removes it
  },
  { _id: false },
);

const blogPostSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, match: SLUG_RE, maxlength: 90, immutable: true },
    authorId: { type: ObjectId, ref: "User", required: true, immutable: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    excerpt: { type: String, trim: true, maxlength: 280, default: "" },
    body: { type: String, required: true, trim: true, minlength: 20, maxlength: 20000 },
    coverPublicId: { type: String, default: null }, // M5-COVER, checked against Cloudinary on write
    coverAlt: { type: String, trim: true, maxlength: 200, default: null },
    status: { type: String, enum: BLOG_STATUSES, default: "draft" },
    publishedAt: { type: Date, default: null }, // first publish; unpublishing keeps it
    scope: { type: String, enum: BLOG_SCOPES, default: "india", immutable: true },
    stateCode: { type: String, enum: INDIA_STATE_CODES, immutable: true }, // state and pincode posts
    pincode: { type: String, match: PINCODE_RE, immutable: true }, // pincode posts only
    helpfulCount: { type: Number, default: 0, min: 0 }, // M7-REACT
    poll: { type: pollSchema, default: null }, // M7-REACT
    tags: {
      type: [{ type: String, enum: BLOG_TAGS }],
      default: [],
      validate: {
        validator: (v) => v.length <= MAX_TAGS && new Set(v).size === v.length,
        message: `tags: at most ${MAX_TAGS}, no repeats`,
      },
    },
  },
  { timestamps: true },
);

blogPostSchema.index({ slug: 1 }, { unique: true });
blogPostSchema.index({ status: 1, createdAt: -1, _id: -1 }); // public list, no area
// The area filter's three $or branches (m5 step 10): India, a state, a pincode.
blogPostSchema.index({ status: 1, scope: 1, createdAt: -1, _id: -1 });
blogPostSchema.index({ status: 1, scope: 1, stateCode: 1, createdAt: -1, _id: -1 });
blogPostSchema.index({ status: 1, scope: 1, pincode: 1, createdAt: -1, _id: -1 });
blogPostSchema.index({ authorId: 1, createdAt: -1, _id: -1 }); // "my posts", an author's page (M7-BLOG)
blogPostSchema.index({ status: 1, tags: 1, createdAt: -1, _id: -1 }); // the tag filter (M7-BLOG)

export const BlogPost = mongoose.model("BlogPost", blogPostSchema);
