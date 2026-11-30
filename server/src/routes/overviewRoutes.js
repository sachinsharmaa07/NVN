// GET /api/admin/overview (M6-HOME). issue:read_scope gets in; the service narrows it to the caller's area
// and refuses staff (they work from the queue).
import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import {
  loadUser,
  requireActive,
  requirePermission,
  requireVerifiedEmail,
} from "../middleware/access.js";
import { adminReadLimit } from "../middleware/userRateLimit.js";
import { overview } from "../controllers/overviewController.js";
import { objectId } from "../validators/adminUsers.js";
import { none } from "../validators/me.js";

export const overviewRoutes = Router();

const overviewQuery = z.object({ cityId: objectId.optional() }).strict();

overviewRoutes.get(
  "/",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  authenticate,
  loadUser,
  requireActive,
  requireVerifiedEmail,
  requirePermission("issue:read_scope"),
  adminReadLimit,
  validate({ query: overviewQuery, body: none }),
  overview,
);
