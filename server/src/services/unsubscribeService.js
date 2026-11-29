// One-click unsubscribe from report emails (m5 step 11, RFC 8058). The token is an HMAC of the user id, so a
// link works without sign-in but can't be forged for someone else.
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

export const unsubscribeToken = (userId) =>
  createHmac("sha256", config.HMAC_SECRET ?? "")
    .update(`${userId}:unsubscribe`)
    .digest("hex");

/** The client page that confirms it, and the API URL mail clients POST to directly. */
export function unsubscribeLinks(userId) {
  const q = `u=${userId}&t=${unsubscribeToken(userId)}`;
  return {
    page: `${config.CLIENT_URL}/unsubscribe?${q}`,
    oneClick: config.PUBLIC_API_URL ? `${config.PUBLIC_API_URL}/api/email/unsubscribe?${q}` : null,
  };
}

/** POST /api/email/unsubscribe?u&t. A bad token is the same 404 as an unknown user. */
export async function unsubscribe({ u, t }) {
  const good = Buffer.from(unsubscribeToken(u), "hex");
  const given = Buffer.from(t, "hex");
  if (!config.HMAC_SECRET || good.length !== given.length || !timingSafeEqual(good, given)) {
    throw new AppError(
      "NOT_FOUND",
      404,
      "This link doesn't work. Change emails from your profile.",
    );
  }
  const res = await User.updateOne({ _id: u }, { $set: { emailNotifications: false } });
  if (res.matchedCount === 0) {
    throw new AppError(
      "NOT_FOUND",
      404,
      "This link doesn't work. Change emails from your profile.",
    );
  }
  return { unsubscribed: true };
}
