// An invite to join as staff (M6-INVITE): an email, the role and scope it will get, and who asked.
// The first sign-in with that verified email applies it (inviteService.claimInvite). Rows are kept as
// history: accepted, revoked and expired invites are never deleted.
import mongoose from "mongoose";
import { SCOPE_RULES } from "../utils/permissions.js";

const { ObjectId } = mongoose.Schema.Types;

export const INVITE_ROLES = Object.freeze(["moderator", "staff", "dept_head", "city_admin"]);
export const INVITE_STATUSES = Object.freeze(["pending", "accepted", "revoked", "expired"]);
export const INVITE_TTL_MS = 14 * 24 * 3600_000;

const staffInviteSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    role: { type: String, enum: INVITE_ROLES, required: true },
    cityId: { type: ObjectId, ref: "City", required: true }, // every invited role works in a city
    departmentId: { type: ObjectId, ref: "Department" },
    status: { type: String, enum: INVITE_STATUSES, default: "pending", required: true },
    invitedBy: { type: ObjectId, ref: "User", required: true },
    invitedByRole: { type: String, required: true }, // the audit actor's role when the invite is claimed
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
    acceptedUserId: { type: ObjectId, ref: "User" },
    revokedAt: { type: Date },
    // Outbox (decision 6): the invite email is sent after the commit and retried by the SLA tick.
    emailedAt: { type: Date, default: null },
    emailAttempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// The department follows the role's scope rule, like User (SCOPE_RULES is the one table).
staffInviteSchema.pre("validate", function () {
  const needsDept = SCOPE_RULES[this.role]?.departmentId === "R";
  if (needsDept !== (this.departmentId != null)) {
    this.invalidate("departmentId", needsDept ? `required for ${this.role}` : "not allowed");
  }
});

// One pending invite per email; the partial filter lets history rows repeat.
staffInviteSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { status: "pending" }, name: "email_pending_unique" },
);
staffInviteSchema.index({ cityId: 1, status: 1, createdAt: -1, _id: -1 }); // an admin's pending list
staffInviteSchema.index({ status: 1, createdAt: -1, _id: -1 }); // super_admin, all cities
staffInviteSchema.index({ emailedAt: 1, emailAttempts: 1, createdAt: 1 }); // the outbox

export const StaffInvite = mongoose.model("StaffInvite", staffInviteSchema);
