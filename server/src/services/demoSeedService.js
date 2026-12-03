// seed:demo (M6-SEED): demo cities, people, issues in every state, supports, community and blog posts, so
// screens and walkthroughs have something real-looking. Dry run by default; one transaction per place
// (a failure leaves no half place); reruns add nothing. Refuses a production database unless told.
import { config } from "../config/env.js";
import { City } from "../models/City.js";
import { Department } from "../models/Department.js";
import { Issue } from "../models/Issue.js";
import { Pincode } from "../models/Pincode.js";
import { Support } from "../models/Support.js";
import { INDIA_STATE_CODES } from "../utils/india.js";
import { inTransaction } from "./adminUserSupport.js";
import { createPosts, ensureBlog } from "./demoSeedContent.js";
import { buildIssues } from "./demoSeedIssues.js";
import {
  demoCityAdmin,
  ensureCityPeople,
  ensureDepartments,
  ensureNationalPeople,
} from "./demoSeedPeople.js";
import { photosEnabled, uploadDemoPhotos } from "./demoSeedPhotos.js";
import { createInvite } from "./inviteService.js";
import { servesReports } from "./pincodeService.js";
import { nextTicketId } from "./ticketService.js";

export const refuseProduction = (nodeEnv, allowProduction) => {
  if (nodeEnv === "production" && !allowProduction) {
    throw new Error(
      "This is the production database. Rerun with --allow-production if you mean it.",
    );
  }
};

/** The places we can seed now: served pincode, active city, not seeded yet (its first demo issue). */
async function plan(places) {
  const ready = [];
  const skipped = [];
  for (const [index, place] of places.entries()) {
    const pincode = await Pincode.findOne({ pin: place.pin }).lean();
    const city = pincode?.cityId ? await City.findById(pincode.cityId).lean() : null;
    if (!servesReports(pincode?.isServed, city)) {
      skipped.push(`${place.pin} (not served)`);
      continue;
    }
    if (await Issue.exists({ pincode: place.pin, idempotencyKey: `demo-${place.pin}-0` })) continue;
    ready.push({ index, place, pincode, city });
  }
  return { ready, skipped };
}

/** Two supporters on each of the place's first two open issues (M5-DUP), never the reporter. */
async function addSupports(issues, citizens, session) {
  let n = 0;
  for (const issue of issues
    .filter((d) => ["submitted", "assigned"].includes(d.status))
    .slice(0, 2)) {
    const fans = citizens.filter((c) => String(c._id) !== String(issue.reporterId)).slice(n, n + 2);
    await Support.create(
      fans.map((c) => ({ issueId: issue._id, userId: c._id })),
      { session, ordered: true },
    );
    await Issue.updateOne({ _id: issue._id }, { $set: { supportCount: fans.length } }, { session });
    n += fans.length;
  }
  return n;
}

/** Where an invite points: a state desk takes a state code (M7-DESK), everyone else a city and department. */
async function inviteScope(spec) {
  const [, role, area, deptCode] = spec.split(":");
  if (role === "state_officer") {
    if (!INDIA_STATE_CODES.includes(area)) throw new Error(`--invite ${spec}: unknown state`);
    return { stateCode: area };
  }
  const city = await City.findOne({ code: area }).lean();
  const dept = deptCode
    ? await Department.findOne({ cityId: city?._id, code: deptCode }).lean()
    : null;
  if (!city || (deptCode && !dept)) throw new Error(`--invite ${spec}: unknown city or department`);
  return { cityId: String(city._id), ...(dept && { departmentId: String(dept._id) }) };
}

/** --invite email:role:CITY_CODE[:DEPT_CODE] (or email:state_officer:STATE): a real invite (M6-INVITE). */
async function sendInvites(invites, root, log) {
  for (const spec of invites) {
    const [email, role] = spec.split(":");
    const scope = await inviteScope(spec);
    try {
      const actor = { id: String(root._id), role: "super_admin" };
      await createInvite(actor, { email, role, ...scope });
      log(`invite sent to ${email} as ${role}`);
    } catch (err) {
      if (err?.status !== 409) throw err;
      log(`invite to ${email} skipped: ${err.message}`);
    }
  }
}

/**
 * @returns counts of what was (or, in a dry run, would be) created.
 * ctx: { apply, places, images, content, invites, nodeEnv, allowProduction, now, fetchImpl, log }
 */
export async function seedDemo(ctx) {
  const {
    apply = false,
    places,
    images,
    content,
    invites = [],
    now = new Date(),
    log = () => {},
  } = ctx;
  refuseProduction(ctx.nodeEnv ?? config.NODE_ENV, ctx.allowProduction);
  const { ready, skipped } = await plan(places);
  const report = {
    places: ready.length,
    skipped,
    issues: ready.length * 5,
    photos: photosEnabled() ? images.length : 0,
  };
  if (!apply) return { ...report, applied: false };

  const uploaded = await uploadDemoPhotos(images, {
    fetchImpl: ctx.fetchImpl,
    log,
    pauseMs: ctx.pauseMs,
  });
  const byCategory = new Map();
  for (const img of images.filter((x) => x.kind === "issue" && uploaded.has(x.key))) {
    byCategory.set(img.category, [...(byCategory.get(img.category) ?? []), uploaded.get(img.key)]);
  }
  const national = await ensureNationalPeople(content.CITIZENS);
  const totals = { users: national.created, supports: 0, posts: 0, comments: 0, flags: 0 };

  for (const { index, place, pincode, city } of ready) {
    await ensureDepartments(city, content.AREA_DEPARTMENT);
    await inTransaction(async (session) => {
      const people = await ensureCityPeople(city, session);
      const docs = await buildIssues({
        index,
        city,
        pincode,
        people,
        citizens: national.citizens,
        photos: byCategory,
        notes: content.NOTES,
        reports: content.REPORTS,
        escalate: place.escalated,
        now,
        session,
      });
      const issues = [];
      for (const doc of docs) {
        const [issue] = await Issue.create(
          [{ ...doc, ticketId: await nextTicketId(doc.createdAt, { session }) }],
          { session },
        );
        issues.push(issue);
      }
      totals.supports += await addSupports(issues, national.citizens, session);
      const made = await createPosts({
        index,
        city,
        pin: place.pin,
        citizens: national.citizens,
        posts: content.POSTS,
        flagged: place.pin === "110001" ? content.FLAGGED_POST : null,
        now,
        session,
      });
      for (const k of ["posts", "comments", "flags"]) totals[k] += made[k];
    });
    log(`seeded ${place.name} (${place.pin})`);
  }

  // A pincode post is written by that city's demo admin, so only for places that were seeded.
  const authors = new Map();
  for (const post of content.BLOG.filter((p) => p.scope === "pincode")) {
    const place = places.find((p) => p.pin === post.pincode);
    if (place) authors.set(post.pincode, await demoCityAdmin(place.cityCode));
  }
  const blog = await ensureBlog({
    blog: content.BLOG,
    images,
    covers: uploaded,
    now,
    authorFor: (p) =>
      p.scope === "india"
        ? national.root
        : p.scope === "state"
          ? national.officers[p.stateCode]
          : authors.get(p.pincode),
  });
  await sendInvites(invites, national.root, log);
  return { ...report, applied: true, blog, photos: uploaded.size, ...totals };
}
