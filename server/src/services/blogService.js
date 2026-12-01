// Blog (M4-BLOG). Anyone reads published posts; blog:write holders write. An author edits their own posts,
// super_admin any; someone else's post is the same 404 as a missing one.
import { randomBytes } from "node:crypto";
import { BlogPollVote } from "../models/BlogPollVote.js";
import { BlogPost } from "../models/BlogPost.js";
import { BlogReaction } from "../models/BlogReaction.js";
import { Pincode } from "../models/Pincode.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { nextPoll, pollView, toPoll } from "../utils/blogPoll.js";
import { countEmbeds, MAX_EMBEDS, readingMinutes } from "../utils/blogText.js";
import { clock } from "../utils/clock.js";
import { stateCodeFor, stateNameFor } from "../utils/india.js";
import { decodeCursor, pageOf } from "../utils/cursor.js";
import { record } from "./auditService.js";
import { photoUrl } from "./issueView.js";
import { verifyPhotos } from "./photoCheckService.js";
import { blogFolder } from "./uploadService.js";
import { forbidden, inTransaction, notFound, sameId, trusted } from "./adminUserSupport.js";

// "Fixing potholes faster!" -> "fixing-potholes-faster-3fa9c1". The suffix keeps slugs unique without a lookup.
export const slugify = (title) =>
  `${
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "post"
  }-${randomBytes(3).toString("hex")}`;

const summary = (p, author) => ({
  id: String(p._id),
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  status: p.status,
  publishedAt: p.publishedAt,
  updatedAt: p.updatedAt,
  author: author
    ? { name: author.name || null, role: author.role, username: author.username ?? null }
    : null,
  scope: p.scope ?? "india",
  stateCode: p.stateCode ?? null,
  stateName: p.stateCode ? stateNameFor(p.stateCode) : null,
  pincode: p.pincode ?? null,
  cover: p.coverPublicId ? { url: photoUrl(p.coverPublicId), alt: p.coverAlt } : null,
  tags: p.tags ?? [], // M7-BLOG
  readingMinutes: readingMinutes(p.body),
  helpfulCount: p.helpfulCount ?? 0, // M7-REACT
});

// M5-COVER: a new cover must be ours, in the blog folder, and a usable image (before the transaction:
// it calls Cloudinary). null removes the cover and its alt text.
async function coverFields({ coverPublicId, coverAlt }) {
  if (coverPublicId === null) return { coverPublicId: null, coverAlt: null };
  if (coverPublicId) await verifyPhotos([coverPublicId], { folder: blogFolder() });
  return {
    ...(coverPublicId && { coverPublicId }),
    ...(coverAlt !== undefined && { coverAlt }),
  };
}
// M7-REACT: the poll without totals while it is open, except for its author's editor (`withVotes`).
const full = (p, author, { withVotes = false } = {}) => ({
  ...summary(p, author),
  body: p.body,
  poll: pollView(p.poll, clock.now(), { withVotes }),
});

async function authorsOf(rows) {
  const ids = [...new Set(rows.map((r) => String(r.authorId)))];
  const users = await User.find({ _id: trusted({ $in: ids }) }, "name role username").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return (r) => byId.get(String(r.authorId));
}

// trusted(): our own operators past the global sanitizeFilter (as in issueQueryService).
const olderThan = ({ createdAt, _id }) => ({
  $or: [{ createdAt: trusted({ $lt: createdAt }) }, { createdAt, _id: trusted({ $lt: _id }) }],
});

export async function page(filter, { cursor, limit }) {
  // $and: the area filter is an $or of its own, which the cursor's $or must not overwrite.
  const where = cursor ? { $and: [filter, olderThan(decodeCursor(cursor))] } : filter;
  const rows = await BlogPost.find(where)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const { items, nextCursor } = pageOf(rows, limit);
  const author = await authorsOf(items);
  return { items: items.map((p) => summary(p, author(p))), nextCursor };
}

/**
 * GET /api/blog: published only, newest first. `pincode`: India + that pincode's state + that pincode;
 * `state`: India + that state; `scope=india`: only India-wide posts; none: everything. `tag` (M7-BLOG)
 * narrows every branch.
 */
export async function listPublished({ pincode, state, tag, scope, ...q }) {
  // shortcut: with an area, the tag is matched after each branch's area index, fine below ~10k posts;
  // add { status, scope, tags, ... } indexes per branch then.
  const withTag = tag ? { tags: tag } : {};
  let stateCode = state;
  if (pincode) {
    const pin = await Pincode.findOne({ pin: pincode }, "state").lean();
    if (!pin) throw new AppError("PINCODE_NOT_FOUND", 404, "We don't know this pincode.");
    stateCode = stateCodeFor(pin.state);
  }
  if (scope === "india") return page({ status: "published", scope, ...withTag }, q);
  if (!pincode && !state) return page({ status: "published", ...withTag }, q);
  // One branch per audience, each served by its own { status, scope, ..., createdAt } index.
  return page(
    {
      $or: [
        { status: "published", scope: "india", ...withTag },
        ...(stateCode ? [{ status: "published", scope: "state", stateCode, ...withTag }] : []),
        ...(pincode ? [{ status: "published", scope: "pincode", pincode, ...withTag }] : []),
      ],
    },
    q,
  );
}

/**
 * Who may post for whom (M4-BLOG): super_admin anything; state_officer their own state; city_admin a
 * pincode in their own city. A pincode outside the actor's area is the same 404 as an unknown one.
 */
async function scopeFor(actor, { scope, stateCode, pincode }) {
  const root = actor.role === "super_admin";
  if (scope === "india") {
    if (!root) throw forbidden("Only a super admin can post for all of India.");
    return { scope };
  }
  if (scope === "state") {
    if (actor.role === "state_officer") return { scope, stateCode: actor.stateCode };
    if (!root) throw forbidden("Only a state officer can post for a state.");
    if (!stateCode) throw new AppError("VALIDATION_ERROR", 400, "Choose the state for this post.");
    return { scope, stateCode };
  }
  if (!pincode) throw new AppError("VALIDATION_ERROR", 400, "Enter the pincode for this post.");
  const pin = await Pincode.findOne({ pin: pincode }, "state cityId").lean();
  const pinState = pin && stateCodeFor(pin.state);
  const allowed =
    pin &&
    (root ||
      (actor.role === "city_admin" && sameId(pin.cityId, actor.cityId)) ||
      (actor.role === "state_officer" && pinState === actor.stateCode));
  if (!allowed) throw notFound();
  return { scope, pincode, ...(pinState ? { stateCode: pinState } : {}) };
}

/** GET /api/blog/mine: the actor's own posts, drafts included. */
export const listMine = (actor, q) => page({ authorId: actor.id }, q);

/** GET /api/blog/:slug: a published post. */
export async function getPublished(slug) {
  const p = await BlogPost.findOne({ slug, status: "published" }).lean();
  if (!p) throw notFound();
  return full(p, (await authorsOf([p]))(p));
}

const ownScope = (actor) => (actor.role === "super_admin" ? {} : { authorId: actor.id });

/** GET /api/blog/manage/:id: for the editor, own (or any for super_admin), drafts included. */
export async function getForEdit(actor, id) {
  const p = await BlogPost.findOne({ _id: id, ...ownScope(actor) }).lean();
  if (!p) throw notFound();
  return full(p, (await authorsOf([p]))(p), { withVotes: true });
}

const audit = (actor, ctx, action, post, after, session) =>
  record(
    {
      actorType: "user",
      actorId: actor.id,
      actorRole: actor.role,
      action,
      targetId: post._id,
      after,
      ip: ctx.ip,
      requestId: ctx.requestId,
    },
    { session },
  );

/** M7-EMBED: a post may hold at most MAX_EMBEDS live ticket cards. */
function checkEmbeds(body) {
  if (body !== undefined && countEmbeds(body) > MAX_EMBEDS) {
    throw new AppError(
      "TOO_MANY_EMBEDS",
      422,
      `A post can show at most ${MAX_EMBEDS} ticket cards. Remove some ticket IDs.`,
    );
  }
}

/** POST /api/blog */
export async function createPost(
  actor,
  { scope, stateCode, pincode, coverPublicId, coverAlt, poll, ...input },
  ctx = {},
) {
  checkEmbeds(input.body);
  if (poll) input.poll = toPoll(poll, clock.now());
  const where = await scopeFor(actor, { scope, stateCode, pincode });
  Object.assign(input, await coverFields({ coverPublicId, coverAlt }));
  return inTransaction(async (session) => {
    const [p] = await BlogPost.create(
      [
        {
          ...input,
          ...where,
          slug: slugify(input.title),
          authorId: actor.id,
          publishedAt: input.status === "published" ? new Date() : null,
        },
      ],
      { session },
    );
    await audit(actor, ctx, "blog.create", p, { slug: p.slug, status: p.status }, session);
    return full(p.toObject(), (await authorsOf([p]))(p), { withVotes: true }); // the author's editor
  });
}

/** PATCH /api/blog/:id. The slug never changes, so shared links keep working. */
export async function updatePost(
  actor,
  id,
  { coverPublicId, coverAlt, poll, ...changes },
  ctx = {},
) {
  checkEmbeds(changes.body);
  Object.assign(changes, await coverFields({ coverPublicId, coverAlt }));
  return inTransaction(async (session) => {
    const p = await BlogPost.findOne({ _id: id, ...ownScope(actor) }).session(session);
    if (!p) throw notFound();
    Object.assign(p, changes);
    // M7-REACT: locked once anyone voted. A vote racing this edit writes the same post in its own
    // transaction, so one of the two retries and then sees the other (votes stay counted).
    const polled = nextPoll(p.poll?.toObject?.() ?? p.poll, poll, clock.now());
    if (polled !== undefined) p.poll = polled;
    if (p.status === "published" && !p.publishedAt) p.publishedAt = new Date();
    await p.save({ session });
    await audit(actor, ctx, "blog.update", p, { slug: p.slug, status: p.status }, session);
    return full(p.toObject(), (await authorsOf([p]))(p), { withVotes: true }); // the author's editor
  });
}

/** DELETE /api/admin/blog/:id: the author or super_admin; anyone else gets the same 404 as a missing post. */
export async function deletePost(actor, id, ctx = {}) {
  await inTransaction(async (session) => {
    const p = await BlogPost.findOneAndDelete({ _id: id, ...ownScope(actor) }, { session }).lean();
    if (!p) throw notFound();
    // M7-REACT: the post's reactions and votes go with it.
    await BlogReaction.deleteMany({ postId: p._id }, { session });
    await BlogPollVote.deleteMany({ postId: p._id }, { session });
    await audit(actor, ctx, "blog.delete", p, { slug: p.slug, status: p.status }, session);
  });
}
