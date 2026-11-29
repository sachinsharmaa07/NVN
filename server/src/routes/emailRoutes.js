// Public (m5 step 11): the one-click unsubscribe link in notification emails. The HMAC in the query is the proof;
// mail apps POST it with a form body (RFC 8058), which we neither parse nor need.
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { ipRateLimit } from "../middleware/userRateLimit.js";
import { unsubscribeEmails } from "../controllers/emailController.js";
import { unsubscribeQuery } from "../validators/me.js";

export const emailRoutes = Router();

emailRoutes.post(
  "/unsubscribe",
  ipRateLimit({ windowMs: 60_000, limit: 20 }),
  validate({ query: unsubscribeQuery }),
  unsubscribeEmails,
);
