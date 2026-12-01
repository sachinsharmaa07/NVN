// One vote per person per poll (M7-REACT). Totals live on BlogPost.poll.options[].votes.
import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const blogPollVoteSchema = new mongoose.Schema(
  {
    postId: { type: ObjectId, ref: "BlogPost", required: true, immutable: true },
    userId: { type: ObjectId, ref: "User", required: true, immutable: true },
    optionId: { type: String, required: true, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Unique per post and person: a second vote, even two at once, fails on the index (no changing a vote).
blogPollVoteSchema.index({ postId: 1, userId: 1 }, { unique: true });

export const BlogPollVote = mongoose.model("BlogPollVote", blogPollVoteSchema);
