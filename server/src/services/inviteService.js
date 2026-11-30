// Staff invites (M6-INVITE): an admin invites an email as moderator, staff, dept_head or city_admin.
// Same ladder and scope rules as a role change (adminUserScope.js), so the two can't drift. The claim on
// first verified sign-in lives in inviteClaimService.js.
import mongoose from "mongoose";
import { INVITE_TTL_MS, StaffInvite } from "../models/StaffInvite.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { clock } from "../utils/clock.js";
import { decodeCursor, pageOf } from "../utils/cursor.js";
import { stateNameFor } from "../utils/india.js";
import { levelOf } from "../utils/permissions.js";
import { record } from "./auditService.js";
import {
  assertActorScope,
  assertAssignable,
  forbidden,
  inTransaction,
  notFound,
  trusted,
} from "./adminUserSupport.js";
import { resolveScope } from "./adminUserScope.js";
import { drainSoon } from "./emailOutboxService.js";
import { lookupGeoNames } from "./geoNames.js";

const DUPLICATE_KEY = 11000;

export const audit = (actor, ctx, action, invite, after, session) =>
  record(
    {
      actorType: "user",
      actorId: actor.id,
      actorRole: actor.role,
      action,
      targetId: invite._id,
      cityId: invite.cityId,
      after,
      ip: ctx.ip,
      requestId: ctx.requestId,
    },
    { session },
  );

function view(i, names) {
  return {
    id: String(i._id),
    email: i.email,
    role: i.role,
    cityId: i.cityId ? String(i.cityId) : null, // null for a state desk
    departmentId: i.departmentId ? String(i.departmentId) : null,
    stateCode: i.stateCode ?? null,
    stateName: i.stateCode ? stateNameFor(i.stateCode) : null,
    cityName: names.city(i.cityId),
    departmentName: names.department(i.departmentId),
    status: i.status,
    expiresAt: i.expiresAt,
    createdAt: i.createdAt,
  };
}

/** POST /api/admin/invites. The ladder and scope come from the actor in the DB, never the body. */
export async function createInvite(actor, input, ctx = {}) {
  assertActorScope(actor, "user:promote");
  // M7-DESK: the ladder already stops a city_admin (level 5 < 6); said out loud for the next reader.
  if (input.role === "state_officer" && actor.role !== "super_admin") {
    throw forbidden("Only a super admin can invite a state desk.");
  }
  assertAssignable(actor, input.role);
  const scope = await resolveScope(actor, {}, input.role, input);
  const email = input.email.trim().toLowerCase();
  if (await User.exists({ email })) {
    throw new AppError(
      "USER_EXISTS",
      409,
      "This person already has an account. Change their role in Users instead.",
    );
  }
  const now = clock.now();
  let invite;
  try {
    invite = await inTransaction(async (session) => {
      // A lapsed invite for the same email must not block a new one.
      await StaffInvite.updateMany(
        { email, status: "pending", expiresAt: trusted({ $lte: now }) },
        { $set: { status: "expired" } },
        { session },
      );
      const [doc] = await StaffInvite.create(
        [
          {
            email,
            role: input.role,
            cityId: scope.cityId,
            departmentId: scope.departmentId,
            stateCode: scope.stateCode,
            invitedBy: actor.id,
            invitedByRole: actor.role,
            expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
          },
        ],
        { session },
      );
      await audit(
        actor,
        ctx,
        "invite.create",
        doc,
        {
          role: doc.role,
          cityId: doc.cityId,
          departmentId: doc.departmentId,
          stateCode: doc.stateCode,
        },
        session,
      );
      return doc.toObject();
    });
  } catch (err) {
    if (err?.code !== DUPLICATE_KEY) throw err;
    throw new AppError("CONFLICT", 409, "This email already has a pending invite.");
  }
  drainSoon(); // the invite email, after the commit
  return view(invite, await lookupGeoNames([invite]));
}

/**
 * GET /api/admin/invites: pending, unexpired, newest first. city_admin: own city (never a state desk, which
 * has no city); super_admin: all (desks included) or one city.
 */
export async function listInvites(actor, { cityId, cursor, limit = 20 }) {
  assertActorScope(actor, "user:promote");
  const city = actor.role === "super_admin" ? cityId : actor.cityId;
  const filter = { status: "pending", expiresAt: trusted({ $gt: clock.now() }) };
  if (city) filter.cityId = new mongoose.Types.ObjectId(city);
  if (cursor) {
    const c = decodeCursor(cursor);
    // trusted per operator: the global sanitizeFilter would turn each one into a literal match.
    filter.$or = [
      { createdAt: trusted({ $lt: c.createdAt }) },
      { createdAt: c.createdAt, _id: trusted({ $lt: c._id }) },
    ];
  }
  const rows = await StaffInvite.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const { items, nextCursor } = pageOf(rows, limit);
  const names = await lookupGeoNames(items);
  return { items: items.map((i) => view(i, names)), nextCursor };
}

/** DELETE /api/admin/invites/:id. Another city's or a missing invite is 404; a higher-level one is 403. */
export async function revokeInvite(actor, id, ctx = {}) {
  assertActorScope(actor, "user:promote");
  const scope = actor.role === "super_admin" ? {} : { cityId: actor.cityId };
  await inTransaction(async (session) => {
    const invite = await StaffInvite.findOne({ _id: id, status: "pending", ...scope }).session(
      session,
    );
    if (!invite) throw notFound();
    if (levelOf(invite.role) >= levelOf(actor.role))
      throw forbidden("You can't change this invite.");
    invite.status = "revoked";
    invite.revokedAt = clock.now();
    await invite.save({ session });
    await audit(actor, ctx, "invite.revoke", invite, { status: "revoked" }, session);
  });
}
