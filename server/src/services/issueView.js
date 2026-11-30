// What the API shows of an issue. Fields picked one by one: never reporterId, actor ids or emails.
import { config } from "../config/env.js";
import { Department } from "../models/Department.js";
import { redactPii } from "../utils/redact.js";

// `url` is Cloudinary's public delivery URL (the client has no cloud name); null when uploads aren't set up.
export const photoUrl = (publicId) =>
  config.CLOUDINARY_CLOUD_NAME
    ? `https://res.cloudinary.com/${config.CLOUDINARY_CLOUD_NAME}/image/upload/${publicId}`
    : null;
const photos = (list = []) =>
  list.map(({ publicId, width, height }) => ({ publicId, width, height, url: photoUrl(publicId) }));

/** List row for "my issues". `version` is what a write must send back (optimistic concurrency). */
export const summary = (issue) => ({
  ticketId: issue.ticketId,
  status: issue.status,
  category: issue.category,
  title: issue.title,
  pincode: issue.pincode,
  queue: issue.queue,
  expectedBy: issue.expectedBy,
  slaState: issue.slaState ?? "on_track",
  onHold: issue.slaPausedAt != null,
  version: issue.__v ?? 0,
  createdAt: issue.createdAt,
});

const timeline = (history = []) =>
  history.map((h) => ({ status: h.status, at: h.at, role: h.role ?? null, note: h.note ?? null }));

/** Staff queue row: what staff need to find and fix it, still without the reporter's identity. */
export const staffItem = (issue, ownerNames = new Map()) => ({
  ...summary(issue),
  description: issue.description,
  cityId: String(issue.cityId), // M7-STATE: a state desk assigns within the issue's own city
  departmentId: issue.departmentId ? String(issue.departmentId) : null,
  location: { lat: issue.location.coordinates[1], lng: issue.location.coordinates[0] },
  photos: photos(issue.photos),
  afterPhotos: photos(issue.afterPhotos),
  holdReason: issue.holdReason ?? null,
  publicHidden: issue.publicHidden ?? false,
  supportCount: issue.supportCount ?? 0,
  timeline: timeline(issue.statusHistory), // the drawer's History tab; roles, never people
  // M6-ASSIGNEE: the owner's name, staff-side only (never in public rows or the reporter's view).
  assignee: issue.assigneeId
    ? {
        id: String(issue.assigneeId),
        name: ownerNames.get(String(issue.assigneeId)) ?? "",
      }
    : null,
});

// ~110 m: enough to show the street on a map, not the doorstep (M4-PUB).
const coarse = (n) => Math.round(n * 1000) / 1000;

/** Public row (M4-PUB): no reporter, no description, no history, a rounded location and one photo. */
export const publicItem = (issue) => ({
  ticketId: issue.ticketId,
  status: issue.status,
  category: issue.category,
  title: redactPii(issue.title), // m5 step 02: no phone numbers, emails, Aadhaar or plates in public
  pincode: issue.pincode,
  slaState: issue.slaState ?? "on_track",
  onHold: issue.slaPausedAt != null,
  createdAt: issue.createdAt,
  expectedBy: issue.expectedBy,
  location: {
    lat: coarse(issue.location.coordinates[1]),
    lng: coarse(issue.location.coordinates[0]),
  },
  // M5-PHOTO: only when the reporter opted in.
  supportCount: issue.supportCount ?? 0,
  photo:
    issue.photosPublic && issue.photos?.length ? photos(issue.photos.slice(0, 1))[0].url : null,
});

/** Status history with the actor's role only (M1 rows have no role: null). */
/** The reporter's tracking page (and every write's answer). */
export async function detail(issue) {
  const dept = issue.departmentId
    ? await Department.findById(issue.departmentId, "name").lean()
    : null;
  return {
    ...summary(issue),
    precision: issue.precision,
    // The reporter's own pin (and staff in scope): exact, unlike the public row's rounded one.
    location: { lat: issue.location.coordinates[1], lng: issue.location.coordinates[0] },
    photosPublic: issue.photosPublic ?? false,
    showReporterName: issue.showReporterName ?? false,
    department: dept ? { id: String(dept._id), name: dept.name } : null,
    photos: photos(issue.photos),
    afterPhotos: photos(issue.afterPhotos),
    holdReason: issue.holdReason ?? null,
    timeline: timeline(issue.statusHistory),
  };
}
