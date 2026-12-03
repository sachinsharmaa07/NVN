// migrate:m7-indexes (M7): builds the M7 indexes, then gives every user from before M7 a username.
// Dry run by default. createIndexes, never syncIndexes, so nothing we did not name is dropped.
import { BlogPollVote } from "../models/BlogPollVote.js";
import { BlogPost } from "../models/BlogPost.js";
import { BlogReaction } from "../models/BlogReaction.js";
import { Comment } from "../models/Comment.js";
import { Issue } from "../models/Issue.js";
import { Post } from "../models/Post.js";
import { User } from "../models/User.js";
import { suggestUsername } from "../utils/username.js";
import { indexName } from "./migrationService.js";

// User: the unique username index (M7-USERNAME). Issue: the escalated-to-state list (M7-STATE).
// BlogPost: the tag filter (M7-BLOG). BlogReaction, BlogPollVote: one per person (M7-REACT).
// Post, Comment: hidden content across all cities (M7-INBOX).
const MODELS = [User, Issue, BlogPost, BlogReaction, BlogPollVote, Post, Comment];
const NO_USERNAME = { username: { $exists: false } };
const TRIES = 3; // fresh suggestions per user when one is taken

/** Gives one user a handle; a taken one is retried. Raw driver calls, so the operators pass sanitizeFilter. */
async function fill(user, rand) {
  for (let i = 0; i < TRIES; i += 1) {
    try {
      const username = suggestUsername(user.name, user.email, rand);
      const r = await User.collection.updateOne(
        { _id: user._id, ...NO_USERNAME },
        { $set: { username } },
      );
      return r.modifiedCount === 1;
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  throw new Error(`No free username for user ${user._id} after ${TRIES} tries`);
}

export async function migrateM7Indexes({ apply = false, rand } = {}) {
  const report = {
    applied: false,
    missingIndexes: {},
    usersWithoutUsername: 0,
    usernamesFilled: 0,
  };
  for (const model of MODELS) {
    const { toCreate } = await model.diffIndexes();
    if (toCreate.length) report.missingIndexes[model.modelName] = toCreate.map(indexName);
  }
  report.usersWithoutUsername = await User.collection.countDocuments(NO_USERNAME);
  if (!apply) return report;
  // Index first: it is partial, so rows without a username fit, and every handle written below (and any
  // first sign-in meanwhile) is checked for uniqueness by the database, not by a lookup.
  for (const model of MODELS) await model.createIndexes();
  const users = User.collection.find(NO_USERNAME, { projection: { name: 1, email: 1 } });
  for await (const user of users) if (await fill(user, rand)) report.usernamesFilled += 1;
  report.applied = true;
  return report;
}
