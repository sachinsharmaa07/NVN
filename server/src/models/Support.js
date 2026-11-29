// "I see this too" (M5-DUP): one row per person per issue. The count lives on Issue.supportCount.
import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const supportSchema = new mongoose.Schema(
  {
    issueId: { type: ObjectId, ref: "Issue", required: true, immutable: true },
    userId: { type: ObjectId, ref: "User", required: true, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

supportSchema.index({ issueId: 1, userId: 1 }, { unique: true });

export const Support = mongoose.model("Support", supportSchema);
