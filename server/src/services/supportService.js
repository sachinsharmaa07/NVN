// Duplicate reports (M5-DUP): before reporting, see open issues of the same kind close by and support one instead.
import { Issue } from "../models/Issue.js";
import { Support } from "../models/Support.js";
import { AppError } from "../utils/AppError.js";
import { distanceM } from "../utils/geo.js";
import { OPEN_STATUSES } from "../utils/issueStateMachine.js";
import { inTransaction, notFound, trusted } from "./adminUserSupport.js";
import { publicItem } from "./issueView.js";
import { notify } from "./notificationService.js";

export const NEARBY_M = 150;
const DUPLICATE_KEY = 11000;
// The reporter hears about support at these counts only, not on every tap.
const MILESTONES = new Set([1, 5, 10, 25, 50, 100, 250, 500]);
const openPublic = () => ({
  status: trusted({ $in: OPEN_STATUSES }),
  publicHidden: trusted({ $ne: true }),
});

/** GET /api/issues/nearby?lat&lng&category: up to 5 open, public issues of that kind within 150 m, nearest first. */
export async function nearbyIssues({ lat, lng, category }) {
  const rows = await Issue.find({
    ...openPublic(),
    category,
    location: trusted({
      $nearSphere: {
        $geometry: { type: "Point", coordinates: [lng, lat] },
        $maxDistance: NEARBY_M,
      },
    }),
  })
    .limit(5)
    .lean();
  return {
    items: rows.map((r) => ({
      ...publicItem(r),
      distanceM: Math.round(distanceM([lng, lat], r.location.coordinates) / 10) * 10,
    })),
  };
}

/** POST /api/issues/:ticketId/support. Repeat taps are fine (same answer); your own issue is 409. */
export async function addSupport(actor, ticketId) {
  const issue = await Issue.findOne({ ticketId, ...openPublic() }).lean();
  if (!issue) throw notFound();
  if (String(issue.reporterId) === String(actor.id)) {
    throw new AppError("OWN_ISSUE", 409, "You reported this one; it's already yours to follow.");
  }
  try {
    return await inTransaction(async (session) => {
      await Support.create([{ issueId: issue._id, userId: actor.id }], { session });
      const after = await Issue.findOneAndUpdate(
        { _id: issue._id },
        { $inc: { supportCount: 1 } },
        { returnDocument: "after", session },
      ).lean();
      if (MILESTONES.has(after.supportCount)) {
        await notify([issue.reporterId], "issue_supported", after, { session, inAppOnly: true });
      }
      return { ticketId, supportCount: after.supportCount, supported: true };
    });
  } catch (err) {
    if (err?.code !== DUPLICATE_KEY) throw err;
    return { ticketId, supportCount: issue.supportCount ?? 0, supported: true };
  }
}
