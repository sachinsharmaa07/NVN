// seed:demo people and departments (M6-SEED). Every demo person has one sign-in id `demo|<slug>` (no
// Auth0 user behind it, so nobody can sign in as them), an `example.invalid` address that can never
// receive mail, a verified flag and email notifications off. Found again by that id, so reruns add nothing.
import { CategoryMapping } from "../models/CategoryMapping.js";
import { Department } from "../models/Department.js";
import { User } from "../models/User.js";
import { stateNameFor } from "../utils/india.js";
import { suggestUsername } from "../utils/username.js";
import { trusted } from "./adminUserSupport.js";
import { setCoverage } from "./departmentCoverageService.js";
import { seedDepartments } from "./departmentSeedService.js";

export const DEMO_ID_PREFIX = "demo|";
export const STATE_OFFICERS = ["PB", "MH", "KL", "DL"]; // the states with demo blog posts
const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** A handle nobody holds yet (M7-USERNAME). Check-then-insert is fine: the seed is the only writer. */
async function freeUsername(name, email, session) {
  let username = suggestUsername(name, email);
  while (await User.exists({ username }).session(session)) username = suggestUsername(name, email);
  return username;
}

/**
 * The demo user for `slug`, created once. `scope` holds cityId / departmentId / stateCode as the role needs,
 * and a fixed `username` for the offices whose reserved handle no resident could take.
 */
export async function ensureUser(slug, name, role, scope = {}, session = null) {
  const auth0Id = `${DEMO_ID_PREFIX}${slug}`;
  const found = await User.findOne({ auth0Ids: auth0Id }).session(session).lean();
  if (found) return { user: found, created: false };
  const email = `${slug}@example.invalid`;
  const username = scope.username ?? (await freeUsername(name, email, session));
  const [user] = await User.create(
    [
      {
        auth0Ids: [auth0Id],
        email,
        emailVerified: true,
        name,
        role,
        ...scope,
        username,
        emailNotifications: false,
        lastLoginAt: new Date(),
      },
    ],
    { session },
  );
  return { user: user.toObject(), created: true };
}

/** People who aren't tied to one city: residents, the super admin (India posts), state officers. */
export async function ensureNationalPeople(citizenNames) {
  let created = 0;
  const count = (r) => ((created += r.created ? 1 : 0), r.user);
  const citizens = [];
  for (const name of citizenNames) {
    citizens.push(count(await ensureUser(`citizen-${slugify(name)}`, name, "citizen")));
  }
  const root = count(
    await ensureUser("super-admin", "Nivaran Demo Team", "super_admin", {
      username: "nivaran_team",
    }),
  );
  const officers = {};
  for (const stateCode of STATE_OFFICERS) {
    const state = stateNameFor(stateCode);
    officers[stateCode] = count(
      await ensureUser(`state-${stateCode.toLowerCase()}`, `${state} Desk`, "state_officer", {
        stateCode,
        username: `${slugify(state).replace(/-/g, "_")}_desk`,
      }),
    );
  }
  return { citizens, root, officers, created };
}

/**
 * A city's departments: the five defaults (the same seed as setup:data) and, for the showcase city, the
 * area department with its pincodes (M6-AREA) through the real coverage service. Idempotent.
 */
export async function ensureDepartments(city, area) {
  await seedDepartments({ apply: true, cityCode: city.code });
  if (area?.cityCode !== city.code) return;
  let dept = await Department.findOne({ cityId: city._id, code: area.code }).lean();
  if (!dept)
    [dept] = await Department.create([{ cityId: city._id, name: area.name, code: area.code }]);
  const covered = await CategoryMapping.exists({
    departmentId: dept._id,
    pincode: trusted({ $ne: null }),
  });
  if (!covered) {
    const { user: admin } = await ensureUser(
      `${slugify(city.code)}-admin`,
      `${city.name} City Office`,
      "city_admin",
      {
        cityId: city._id,
      },
    );
    await setCoverage(
      { id: String(admin._id), role: "city_admin", cityId: String(city._id) },
      String(dept._id),
      {
        areas: area.areas,
      },
    );
  }
}

/**
 * Inside the place's transaction: the city admin, and a staff member and a dept head for every department.
 * Returns { admin, crew: Map departmentId -> { staff, head } }.
 */
export async function ensureCityPeople(city, session) {
  const base = slugify(city.code);
  const { user: admin } = await ensureUser(
    `${base}-admin`,
    `${city.name} City Office`,
    "city_admin",
    { cityId: city._id },
    session,
  );
  const crew = new Map();
  for (const d of await Department.find({ cityId: city._id }).session(session).lean()) {
    const scope = { cityId: city._id, departmentId: d._id };
    const slug = `${base}-${slugify(d.code)}`;
    crew.set(String(d._id), {
      staff: (
        await ensureUser(`${slug}-staff`, `${d.name} Crew, ${city.name}`, "staff", scope, session)
      ).user,
      head: (
        await ensureUser(
          `${slug}-head`,
          `${d.name} Head, ${city.name}`,
          "dept_head",
          scope,
          session,
        )
      ).user,
    });
  }
  return { admin, crew };
}

/** The seeded city's demo admin, or null when that city has none (not seeded). */
export const demoCityAdmin = (cityCode) =>
  User.findOne({ auth0Ids: `${DEMO_ID_PREFIX}${slugify(cityCode)}-admin` }).lean();
