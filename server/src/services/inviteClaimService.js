// Claiming a staff invite (M6-INVITE) on a citizen's first verified sign-in, or the first refresh after
// their email becomes verified. Never fails the request: any problem leaves the person a citizen and the
// invite pending, with a log line, so the next refresh (about 15 minutes) tries again.
import { logger } from "../config/logger.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { User } from "../models/User.js";
import { clock } from "../utils/clock.js";
import { levelOf } from "../utils/permissions.js";
import { record } from "./auditService.js";
import { inTransaction, sameId, trusted } from "./adminUserSupport.js";
import { requiresMfaFlag, setFlagOrThrow } from "./mfaFlagService.js";

const log = logger.child({ component: "inviteClaim" });
// A parallel request claimed it first, or the user changed meanwhile. An Error (not a bare value),
// because the transaction helper reads error labels off whatever is thrown.
const TAKEN = "InviteTaken";

/** The inviter must still be active and above the invited role (and in that city, for a city admin). */
const inviterStillOk = (inviter, invite) =>
  inviter?.status === "active" &&
  levelOf(inviter.role) > levelOf(invite.role) &&
  (inviter.role !== "city_admin" || sameId(inviter.cityId, invite.cityId));

/** user: the lean citizen row. Returns the row after the claim, or the same row when nothing changed. */
export async function claimPendingInvite(user, ctx = {}) {
  try {
    return await claim(user, ctx);
  } catch (err) {
    (ctx.log ?? log).error({ event: "invite.claim_failed", userId: String(user._id), err });
    return user;
  }
}

async function claim(user, ctx) {
  const now = clock.now();
  const invite = await StaffInvite.findOne({
    email: user.email,
    status: "pending",
    expiresAt: trusted({ $gt: now }),
  }).lean();
  if (!invite) return user;
  const ids = { inviteId: String(invite._id), userId: String(user._id) };
  const inviter = await User.findById(invite.invitedBy, "role status cityId").lean();
  if (!inviterStillOk(inviter, invite)) {
    (ctx.log ?? log).warn({ event: "invite.inviter_invalid", ...ids });
    return user;
  }
  // MFA order (CLAUDE.md): the flag before the role. If Auth0 fails, nothing is written.
  if (requiresMfaFlag(invite.role)) {
    try {
      await setFlagOrThrow(user.auth0Ids, true, { log: ctx.log, userId: ids.userId });
    } catch {
      (ctx.log ?? log).error({ event: "invite.mfa_flag_failed", ...ids });
      return user;
    }
  }
  const actor = { actorType: "user", actorId: invite.invitedBy, actorRole: invite.invitedByRole };
  const meta = { cityId: invite.cityId, requestId: ctx.requestId };
  try {
    return await inTransaction(async (session) => {
      const claimed = await StaffInvite.findOneAndUpdate(
        { _id: invite._id, status: "pending" },
        { $set: { status: "accepted", acceptedAt: now, acceptedUserId: user._id } },
        { session },
      );
      const doc = await User.findOne({ _id: user._id, role: "citizen", status: "active" }).session(
        session,
      );
      if (!claimed || !doc) throw Object.assign(new Error(TAKEN), { name: TAKEN }); // rolls back the invite too
      doc.role = invite.role;
      doc.cityId = invite.cityId ?? undefined;
      doc.departmentId = invite.departmentId ?? undefined;
      doc.stateCode = invite.stateCode ?? undefined; // M7-DESK
      await doc.save({ session });
      const after = { status: "accepted", acceptedUserId: user._id };
      await record(
        { ...actor, ...meta, action: "invite.accept", targetId: invite._id, after },
        { session },
      );
      await record(
        {
          ...actor,
          ...meta,
          action: "user.role_change",
          targetId: doc._id,
          before: { role: "citizen" },
          after: {
            role: doc.role,
            cityId: doc.cityId ?? null,
            departmentId: doc.departmentId ?? null,
            stateCode: doc.stateCode ?? null,
          },
          reason: "Accepted a staff invite",
        },
        { session },
      );
      (ctx.log ?? log).warn({ event: "invite.accepted", role: doc.role, ...ids });
      return doc.toObject();
    });
  } catch (err) {
    if (err?.name === TAKEN) return user;
    throw err;
  }
}
