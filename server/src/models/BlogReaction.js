// "Helpful" on a blog post (M7-REACT): one row per person per post. The count lives on BlogPost.helpfulCount.
import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const blogReactionSchema = new mongoose.Schema(
  {
    postId: { type: ObjectId, ref: "BlogPost", required: true, immutable: true },
    userId: { type: ObjectId, ref: "User", required: true, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The unique index is what makes "one per person" true under parallel taps; it also serves "did I?".
blogReactionSchema.index({ postId: 1, userId: 1 }, { unique: true });

export const BlogReaction = mongoose.model("BlogReaction", blogReactionSchema);
