import { z } from "zod";
import { CATEGORIES } from "../utils/categories.js";
import { PINCODE_RE } from "../utils/india.js";
import { ISSUE_STATUSES, MAX_PHOTOS, NOTE_MAX, SLA_STATES, TICKET_RE } from "../models/Issue.js";
import { QUEUES } from "../models/CategoryMapping.js";
import { checkPointBody } from "./pincodes.js";

// POST /api/issues. Photos are Cloudinary public_ids; photoCheckService decides whether they're ours.
export const createIssueBody = checkPointBody
  .extend({
    pincode: z.string().regex(PINCODE_RE),
    category: z.enum(CATEGORIES),
    title: z.string().trim().min(5).max(100),
    description: z.string().trim().min(20).max(1000),
    photos: z.array(z.string().max(200)).max(MAX_PHOTOS).default([]),
    photosPublic: z.boolean().default(false), // M5-PHOTO
    showReporterName: z.boolean().default(false), // M5-NAME
  })
  .strict();

// One key per draft, made by the browser with crypto.randomUUID().
export const idempotencyKey = z.uuid();

export const ticketParams = z.object({ ticketId: z.string().regex(TICKET_RE) }).strict();

const page = {
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

// GET /api/issues/mine: state open (submitted..reopened) or fixed (resolved, closed); none means all.
export const mineQuery = z
  .object({ ...page, state: z.enum(["open", "fixed"]).optional() })
  .strict();

// GET /api/issues/nearby (M5-DUP)
export const nearbyQuery = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    category: z.enum(CATEGORIES),
  })
  .strict();

// GET /api/pincodes/:pin/issues (M4-PUB): public list of open issues in one pincode.
export const publicIssuesQuery = z
  .object({ ...page, category: z.enum(CATEGORIES).optional() })
  .strict();

// GET /api/open-issues: optionally only the map's visible box, "minLng,minLat,maxLng,maxLat" (m5 step 09).
const bbox = z
  .string()
  .max(120)
  .transform((v) => v.split(",").map(Number))
  .refine(
    ([w, s, e, n, ...rest]) =>
      rest.length === 0 &&
      [w, s, e, n].every(Number.isFinite) &&
      w >= -180 &&
      e <= 180 &&
      s >= -90 &&
      n <= 90 &&
      w < e &&
      s < n,
    "bbox is minLng,minLat,maxLng,maxLat",
  );
export const openIssuesQuery = publicIssuesQuery.extend({ bbox: bbox.optional() }).strict();

// GET /api/staff/issues
export const staffQueueQuery = z
  .object({
    ...page,
    status: z.enum(ISSUE_STATUSES).optional(),
    sla: z.enum(SLA_STATES).optional(),
    category: z.enum(CATEGORIES).optional(),
    queue: z.enum(QUEUES).optional(),
    assignee: z.enum(["me", "none"]).optional(), // M6-ASSIGNEE
    escalated: z.literal("true").optional(), // M7-STATE: state_officer only (the service checks)
  })
  .strict();

// M2 writes. `version` is the issue's version the client last read (optimistic concurrency, 409 on mismatch).
const version = z.number().int().min(0);
const note = z.string().trim().min(3).max(NOTE_MAX);

export const statusBody = z
  .object({
    status: z.enum(ISSUE_STATUSES),
    note: note.optional(),
    afterPhotoPublicIds: z.array(z.string().max(200)).min(1).max(MAX_PHOTOS).optional(),
    version,
  })
  .strict();
export const assignBody = z
  .object({ departmentId: z.string().regex(/^[0-9a-f]{24}$/i), version })
  .strict();
export const versionBody = z.object({ version }).strict(); // confirm, resume
// M6-ASSIGNEE: null clears the owner.
export const assigneeBody = z
  .object({
    assigneeId: z
      .string()
      .regex(/^[0-9a-f]{24}$/i)
      .nullable(),
    version,
  })
  .strict();
export const staffMembersQuery = z
  .object({
    departmentId: z
      .string()
      .regex(/^[0-9a-f]{24}$/i)
      .optional(),
  })
  .strict();
export const reopenBody = z.object({ note, version }).strict();
export const holdBody = z.object({ reason: note, version }).strict();
// M5-SHARE: the reporter's own sharing choices, at least one of them.
export const sharingBody = z
  .object({
    showReporterName: z.boolean().optional(),
    photosPublic: z.boolean().optional(),
    version,
  })
  .strict()
  .refine((b) => b.showReporterName !== undefined || b.photosPublic !== undefined, {
    message: "Say what to change.",
    path: ["showReporterName"],
  });
// M5-HIDE: hiding needs a reason (audited); showing again doesn't.
export const visibilityBody = z
  .object({ publicHidden: z.boolean(), reason: note.optional(), version })
  .strict()
  .refine((b) => !b.publicHidden || b.reason, {
    message: "Say why it should be hidden.",
    path: ["reason"],
  });
