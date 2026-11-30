// A department's areas (M6-AREA): the (category, pincode) pairs it handles ahead of the city default.
// Stored as CategoryMapping rows with a pincode. city_admin: own city; super_admin: any. Another city's
// department is the same 404 as a missing one.
import { CategoryMapping } from "../models/CategoryMapping.js";
import { Department } from "../models/Department.js";
import { Pincode } from "../models/Pincode.js";
import { AppError } from "../utils/AppError.js";
import { CATEGORIES } from "../utils/categories.js";
import { record } from "./auditService.js";
import { inTransaction, notFound, trusted } from "./adminUserSupport.js";

const AREA = trusted({ $ne: null }); // a pincode row, not the city default
const pairKey = (category, pincode) => `${category}:${pincode}`;

/** Rows -> [{ category, pincodes }] in category order, pins sorted. */
function areasOf(rows) {
  return CATEGORIES.map((category) => ({
    category,
    pincodes: rows
      .filter((r) => r.category === category)
      .map((r) => r.pincode)
      .sort(),
  })).filter((a) => a.pincodes.length);
}

/** The audit form: { category: [pincode] }, ids and enums only. */
const snapshotOf = (rows) => ({
  areas: Object.fromEntries(areasOf(rows).map((a) => [a.category, a.pincodes])),
});

async function departmentFor(actor, id) {
  const scope = actor.role === "super_admin" ? {} : { cityId: actor.cityId };
  const dept = await Department.findOne({ _id: id, ...scope }, { cityId: 1 }).lean();
  if (!dept) throw notFound();
  return dept;
}

/** GET /api/admin/departments/:id/coverage. */
export async function getCoverage(actor, id) {
  const dept = await departmentFor(actor, id);
  const rows = await CategoryMapping.find(
    { departmentId: dept._id, pincode: AREA },
    { category: 1, pincode: 1 },
  ).lean();
  return { departmentId: String(dept._id), areas: areasOf(rows) };
}

const audit = (actor, ctx, dept, before, after, session) =>
  record(
    {
      actorType: "user",
      actorId: actor.id,
      actorRole: actor.role,
      action: "department.coverage",
      targetId: dept,
      cityId: before.cityId,
      before: snapshotOf(before.rows),
      after: snapshotOf(after),
      ip: ctx.ip,
      requestId: ctx.requestId,
    },
    { session },
  );

/**
 * PUT /api/admin/departments/:id/coverage: replaces this department's areas. Every pincode must be a
 * served pincode of the department's city. A pair another department held moves here; that department
 * gets its own audit row.
 */
export async function setCoverage(actor, id, { areas }, ctx = {}) {
  const dept = await departmentFor(actor, id);
  const pairs = areas.flatMap((a) =>
    a.pincodes.map((pincode) => ({ category: a.category, pincode })),
  );
  const pins = [...new Set(pairs.map((p) => p.pincode))];
  const served = new Set(
    await Pincode.find({
      pin: trusted({ $in: pins }),
      cityId: dept.cityId,
      isServed: true,
    }).distinct("pin"),
  );
  const bad = pins.find((p) => !served.has(p));
  if (bad) {
    throw new AppError("PINCODE_NOT_IN_CITY", 400, `Pincode ${bad} is not served in this city.`);
  }
  const wanted = new Set(pairs.map((p) => pairKey(p.category, p.pincode)));

  try {
    return await replace(dept, pairs, pins, wanted, actor, ctx);
  } catch (err) {
    // Two departments claiming the same pincode at once: the unique index stops the second.
    if (err?.code !== 11000) throw err;
    throw new AppError("CONFLICT", 409, "Someone changed these areas. Reload and try again.");
  }
}

/** The transaction: drop this department's areas and the pairs it takes over, insert the new set, audit. */
function replace(dept, pairs, pins, wanted, actor, ctx) {
  return inTransaction(async (session) => {
    const own = await CategoryMapping.find({ departmentId: dept._id, pincode: AREA })
      .session(session)
      .lean();
    const others = await CategoryMapping.find({
      cityId: dept.cityId,
      pincode: trusted({ $in: pins }),
      departmentId: trusted({ $ne: dept._id }),
    })
      .session(session)
      .lean();
    const taken = others.filter((r) => wanted.has(pairKey(r.category, r.pincode)));

    await CategoryMapping.deleteMany(
      { _id: trusted({ $in: [...own, ...taken].map((r) => r._id) }) },
      { session },
    );
    await CategoryMapping.insertMany(
      pairs.map((p) => ({
        ...p,
        cityId: dept.cityId,
        departmentId: dept._id,
        queue: "department",
      })),
      { session },
    );

    await audit(actor, ctx, dept._id, { cityId: dept.cityId, rows: own }, pairs, session);
    const losers = [...new Set(taken.map((r) => String(r.departmentId)))];
    for (const loser of losers) {
      const left = await CategoryMapping.find({ departmentId: loser, pincode: AREA })
        .session(session)
        .lean();
      // Read after the delete: what this department keeps; its before is that plus what was taken.
      const lost = taken.filter((r) => String(r.departmentId) === loser);
      await audit(
        actor,
        ctx,
        loser,
        { cityId: dept.cityId, rows: [...left, ...lost] },
        left,
        session,
      );
    }
    return {
      departmentId: String(dept._id),
      areas: areasOf(pairs),
      moved: taken.map((r) => ({
        category: r.category,
        pincode: r.pincode,
        fromDepartmentId: String(r.departmentId),
      })),
    };
  });
}
