// Signed Cloudinary uploads for report photos. Signed-in, verified people who file or resolve reports only:
// each signature costs storage.
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import {
  loadUser,
  requireActive,
  requireAnyPermission,
  requirePermission,
  requireVerifiedEmail,
} from "../middleware/access.js";
import { userRateLimit } from "../middleware/userRateLimit.js";
import { discard, sign, signBlog } from "../controllers/uploadController.js";
import { none } from "../validators/me.js";
import { discardBody } from "../validators/uploads.js";

export const uploadRoutes = Router();

// 3 photos per report (decision 4) and some retries: 20 signatures per 10 minutes per user.
const signLimit = userRateLimit({ windowMs: 10 * 60_000, limit: 20 });
// Its own budget: discarding a draft must not use up the signatures for the next one.
const discardLimit = userRateLimit({ windowMs: 10 * 60_000, limit: 20 });

const who = [
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  authenticate,
  loadUser,
  requireActive,
  requireVerifiedEmail,
  // Filing a report, or resolving one with an "after" photo: a state desk does only the second (M7-STATE).
  requireAnyPermission("issue:create", "issue:update_status"),
];

uploadRoutes.post("/sign", ...who, signLimit, validate({ body: none, query: none }), sign);
// M5-COVER: blog covers, for authors only (blog:write), into their own folder.
uploadRoutes.post(
  "/sign-blog",
  who[0],
  authenticate,
  loadUser,
  requireActive,
  requireVerifiedEmail,
  requirePermission("blog:write"),
  signLimit,
  validate({ body: none, query: none }),
  signBlog,
);
// POST, not DELETE with a body: some proxies and clients drop a DELETE body.
uploadRoutes.post(
  "/discard",
  ...who,
  discardLimit,
  validate({ body: discardBody, query: none }),
  discard,
);
