// PATCH /api/me { username } (M7-USERNAME): a user changes their own handle, at most once per 30 days.
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { clock } from "../utils/clock.js";
import { isReserved } from "../utils/username.js";
import { record } from "./auditService.js";
import { inTransaction, notFound } from "./adminUserSupport.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const USERNAME_COOLDOWN_DAYS = 30;

/** Whole days left before `changedAt` allows another change (0 when free). Never fewer than 1 while waiting. */
export const cooldownDaysLeft = (changedAt, now) =>
  changedAt
    ? Math.max(0, Math.ceil((changedAt.getTime() + USERNAME_COOLDOWN_DAYS * DAY_MS - now) / DAY_MS))
    : 0;

/**
 * actor: req.user; username: already lowercase and matching USERNAME_RE (validator). Returns
 * { username }. The same handle again changes nothing (no audit, no cooldown). Uniqueness is the
 * index's job: a taken handle fails the save, never a "check then write" race.
 */
export async function changeUsername(actor, username, ctx = {}) {
  if (isReserved(username)) {
    throw new AppError("USERNAME_RESERVED", 422, "That username is reserved. Choose another.");
  }
  return inTransaction(async (session) => {
    const user = await User.findOne({ _id: actor.id, status: "active" }).session(session);
    if (!user) throw notFound();
    if (user.username === username) return { username };
    const now = clock.now();
    // The generated handle never set usernameChangedAt, so the first change is free.
    const daysLeft = cooldownDaysLeft(user.usernameChangedAt, now.getTime());
    if (daysLeft > 0) {
      throw new AppError(
        "USERNAME_COOLDOWN",
        429,
        `You can change your username again in ${daysLeft} days.`,
        { retryAfterDays: daysLeft },
      );
    }
    const before = user.username;
    user.username = username;
    user.usernameChangedAt = now;
    try {
      await user.save({ session });
    } catch (err) {
      if (err?.code === 11000 && err.keyPattern?.username) {
        throw new AppError("USERNAME_TAKEN", 409, "That username is taken. Choose another.");
      }
      throw err;
    }
    await record(
      {
        actorType: "user",
        actorId: actor.id,
        actorRole: actor.role,
        action: "user.username",
        targetId: user._id,
        before: { username: before },
        after: { username },
        ip: ctx.ip,
        requestId: ctx.requestId,
      },
      { session },
    );
    return { username };
  });
}
