// Readers act on a published post (M7-REACT): "Helpful", a poll vote, and "what did I do here".
// Copies supportService: a unique index makes it one per person, the count moves by $inc in the same
// transaction, so parallel taps never double count and a count never goes below zero.
import { BlogPollVote } from "../models/BlogPollVote.js";
import { BlogPost } from "../models/BlogPost.js";
import { BlogReaction } from "../models/BlogReaction.js";
import { AppError } from "../utils/AppError.js";
import { isClosed, pollView } from "../utils/blogPoll.js";
import { clock } from "../utils/clock.js";
import { inTransaction, notFound, trusted } from "./adminUserSupport.js";

const DUPLICATE_KEY = 11000;

async function publishedPost(slug) {
  const post = await BlogPost.findOne({ slug, status: "published" }).lean();
  if (!post) throw notFound();
  return post;
}

const countAfter = (session) => ({
  returnDocument: "after",
  session,
  projection: { helpfulCount: 1 },
});

/** PUT (on = true) / DELETE .../helpful. Repeats answer the same; returns { helpful, helpfulCount }. */
export async function setHelpful(actor, slug, on) {
  const post = await publishedPost(slug);
  const mine = { postId: post._id, userId: actor.id };
  if (on) {
    try {
      return await inTransaction(async (session) => {
        await BlogReaction.create([mine], { session });
        const after = await BlogPost.findOneAndUpdate(
          { _id: post._id },
          { $inc: { helpfulCount: 1 } },
          countAfter(session),
        ).lean();
        return { helpful: true, helpfulCount: after.helpfulCount };
      });
    } catch (err) {
      if (err?.code !== DUPLICATE_KEY) throw err;
      return { helpful: true, helpfulCount: post.helpfulCount ?? 0 }; // already on
    }
  }
  return inTransaction(async (session) => {
    const gone = await BlogReaction.deleteOne(mine, { session });
    if (gone.deletedCount === 0) return { helpful: false, helpfulCount: post.helpfulCount ?? 0 };
    const after = await BlogPost.findOneAndUpdate(
      { _id: post._id, helpfulCount: trusted({ $gt: 0 }) },
      { $inc: { helpfulCount: -1 } },
      countAfter(session),
    ).lean();
    return { helpful: false, helpfulCount: after?.helpfulCount ?? 0 };
  });
}

/** POST .../poll/vote { optionId }: one vote per person, never changed; the answer shows the totals. */
export async function vote(actor, slug, { optionId }) {
  const post = await publishedPost(slug);
  const now = clock.now();
  if (!post.poll) throw notFound();
  if (isClosed(post.poll, now)) throw new AppError("POLL_CLOSED", 409, "This poll has closed.");
  if (!post.poll.options.some((o) => o.id === optionId)) {
    throw new AppError("VALIDATION_ERROR", 400, "Choose one of the poll's options.");
  }
  try {
    return await inTransaction(async (session) => {
      await BlogPollVote.create([{ postId: post._id, userId: actor.id, optionId }], { session });
      const after = await BlogPost.findOneAndUpdate(
        { _id: post._id, "poll.options.id": optionId },
        { $inc: { "poll.options.$.votes": 1 } },
        { returnDocument: "after", session },
      ).lean();
      if (!after) throw notFound(); // the poll was removed meanwhile: the vote rolls back with it
      return { vote: optionId, poll: pollView(after.poll, now, { withVotes: true }) };
    });
  } catch (err) {
    if (err?.code !== DUPLICATE_KEY) throw err;
    throw new AppError("ALREADY_VOTED", 409, "You've already voted in this poll.");
  }
}

/** GET .../mine: did I find it helpful, how did I vote, and (once voted) the totals. */
export async function mine(actor, slug) {
  const post = await publishedPost(slug);
  const who = { postId: post._id, userId: actor.id };
  const [reaction, ballot] = await Promise.all([
    BlogReaction.exists(who),
    post.poll ? BlogPollVote.findOne(who, "optionId").lean() : null,
  ]);
  return {
    helpful: Boolean(reaction),
    vote: ballot?.optionId ?? null,
    poll: ballot ? pollView(post.poll, clock.now(), { withVotes: true }) : null,
  };
}
