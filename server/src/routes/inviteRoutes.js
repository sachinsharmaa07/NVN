// Staff invites (M6-INVITE), for user:promote holders: city_admin in their own city, super_admin in any.
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import {
  loadUser,
  requireActive,
  requirePermission,
  requireVerifiedEmail,
} from "../middleware/access.js";
import { adminReadLimit, adminWriteLimit } from "../middleware/userRateLimit.js";
import { create, list, revoke } from "../controllers/inviteController.js";
import { none } from "../validators/me.js";
import { createInviteBody, inviteIdParams, inviteListQuery } from "../validators/invites.js";

export const inviteRoutes = Router();

// Invites hold email addresses: never cached by a browser or proxy.
inviteRoutes.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const who = [
  authenticate,
  loadUser,
  requireActive,
  requireVerifiedEmail,
  requirePermission("user:promote"),
];

inviteRoutes.get(
  "/",
  ...who,
  adminReadLimit,
  validate({ query: inviteListQuery, body: none }),
  list,
);
inviteRoutes.post(
  "/",
  ...who,
  adminWriteLimit,
  validate({ body: createInviteBody, query: none }),
  create,
);
inviteRoutes.delete(
  "/:id",
  ...who,
  adminWriteLimit,
  validate({ params: inviteIdParams, query: none, body: none }),
  revoke,
);
