import { z } from "zod";
import { PINCODE_RE } from "../utils/india.js";
import { USERNAME_RE } from "../utils/username.js";

/** For routes that take no body, params or query: any extra key is a 400. */
export const none = z.object({}).strict();

/** PATCH /api/me: only these fields can ever change, and at least one must be sent. */
export const patchMeBody = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    username: z.string().trim().toLowerCase().regex(USERNAME_RE).optional(), // M7-USERNAME
    preferredLanguage: z.enum(["en", "hi"]).optional(),
    defaultPincode: z.string().regex(PINCODE_RE).nullable().optional(), // null clears it
    emailNotifications: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "Send at least one field." });

// POST /api/email/unsubscribe?u=<userId>&t=<hmac> (m5 step 11): the link in every notification email.
export const unsubscribeQuery = z
  .object({ u: z.string().regex(/^[a-f0-9]{24}$/), t: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
