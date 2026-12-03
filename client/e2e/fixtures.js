// Network fixtures for the e2e suite (ADR 0003). Every response copies a shape from docs/API.md; change both
// together. Nothing leaves localhost: any other request is aborted and fails the test at the end.
import { test as base, expect } from "@playwright/test";

export const PIN = "144601";
export const CENTROID = [75.38, 31.38]; // [lng, lat]

export const ME = {
  id: "6750e2e0e2e0e2e0e2e0e2e0",
  email: "asha@example.com",
  name: "Asha Rao",
  username: "asha_k7f2",
  avatarUrl: "",
  role: "citizen",
  level: 1,
  permissions: [
    "public:read",
    "profile:read_own",
    "profile:update_own",
    "issue:create",
    "issue:read_own",
    "post:create",
  ],
  cityId: null,
  departmentId: null,
  stateCode: null,
  status: "active",
  emailVerified: true,
  preferredLanguage: "en",
  defaultPincode: null,
};

export const KAPURTHALA = {
  pin: PIN,
  district: "Kapurthala",
  state: "Punjab",
  stateCode: "PB", // M7-BLOG
  cityName: "Kapurthala",
  localities: ["Kapurthala", "Sultanpur Road"],
  centroid: { type: "Point", coordinates: CENTROID },
  radiusM: 4000,
  boundary: null,
  precision: "approx",
  served: true,
};

export const SIGNED = {
  uploadUrl: "https://api.cloudinary.com/v1_1/nivaran-e2e/image/upload",
  apiKey: "123456789",
  allowed_formats: "jpg,png,webp,heic",
  folder: "nivaran/development/reports",
  timestamp: 1795689600,
  transformation: "c_limit,w_1600,h_1600",
  signature: "0".repeat(40),
  maxBytes: 5242880,
};

export const CREATED = {
  ticketId: "NIV-2026-000042",
  status: "submitted",
  category: "pothole",
  title: "Deep pothole",
  pincode: PIN,
  precision: "approx",
  queue: "department",
  department: { id: "6750e2e0e2e0e2e0e2e0e2e1", name: "Roads" },
  expectedBy: "2026-12-03T11:30:00.000Z", // 3 Dec, 5:00 PM IST
  createdAt: "2026-11-26T06:30:00.000Z",
};

// M2 shapes (docs/API.md "Issues", "Staff", "Notifications", "Stats").
export const PHOTO_URL = "https://res.cloudinary.com/nivaran-e2e/image/upload/nivaran/e2e/before";
const SUMMARY = {
  ticketId: CREATED.ticketId,
  status: "resolved",
  category: "pothole",
  title: "Deep pothole",
  pincode: PIN,
  queue: "department",
  expectedBy: CREATED.expectedBy,
  slaState: "on_track",
  onHold: false,
  version: 3,
  createdAt: CREATED.createdAt,
};
const photo = { publicId: "nivaran/e2e/before", width: 1, height: 1, url: PHOTO_URL };
export const RESOLVED = {
  ...SUMMARY,
  precision: "approx",
  location: { lat: CENTROID[1], lng: CENTROID[0] },
  department: CREATED.department,
  photos: [photo],
  afterPhotos: [{ ...photo, publicId: "nivaran/e2e/after" }],
  holdReason: null,
  timeline: [
    { status: "submitted", at: CREATED.createdAt, role: "citizen", note: null },
    { status: "assigned", at: "2026-11-26T08:00:00.000Z", role: "staff", note: null },
    { status: "in_progress", at: "2026-11-27T08:00:00.000Z", role: "staff", note: null },
    { status: "resolved", at: "2026-11-28T08:00:00.000Z", role: "staff", note: "Filled" },
  ],
};
export const STAFF_ROW = {
  ...SUMMARY,
  status: "in_progress",
  slaState: "at_risk",
  version: 2,
  description: "A deep pothole outside the bus stand, two feet wide.",
  cityId: "6750e2e0e2e0e2e0e2e0e2e2", // the staff and dept head's city (M7-STATE: rows carry it)
  departmentId: CREATED.department.id,
  location: { lat: CENTROID[1], lng: CENTROID[0] },
  photos: [photo],
  afterPhotos: [],
  holdReason: null,
};
export const STAFF_ME = {
  ...ME,
  id: "6750e2e0e2e0e2e0e2e0e2e9",
  email: "dev@example.com",
  name: "Dev Singh",
  role: "staff",
  level: 3,
  permissions: [
    "public:read",
    "profile:read_own",
    "profile:update_own",
    "issue:create",
    "issue:read_own",
    "issue:read_scope",
    "issue:update_status",
  ],
  cityId: "6750e2e0e2e0e2e0e2e0e2e2",
  departmentId: CREATED.department.id,
};
export const HEAD_ME = {
  ...STAFF_ME,
  id: "6750e2e0e2e0e2e0e2e0e2ea",
  email: "head@example.com",
  name: "Hari Head",
  role: "dept_head",
  level: 4,
  permissions: [...STAFF_ME.permissions, "issue:assign"],
};
// M7-STATE: the Punjab desk (state_officer), no city of its own.
export const DESK_ME = {
  ...STAFF_ME,
  id: "6750e2e0e2e0e2e0e2e0e2eb",
  email: "punjab.desk@example.com",
  name: "Punjab desk",
  username: "user_5b2e", // "punjab..." is reserved, so the generator fell back
  role: "state_officer",
  level: 6,
  // As the server's permissionsOf("state_officer"): no issue:create or issue:read_own.
  permissions: [
    "public:read",
    "profile:read_own",
    "profile:update_own",
    "issue:read_scope",
    "issue:assign",
    "issue:update_status",
    "user:read_scope",
    "blog:write",
  ],
  cityId: null,
  departmentId: null,
  stateCode: "PB",
};
export const DEPARTMENTS = [
  { id: CREATED.department.id, name: "Roads", code: "ROADS" },
  { id: "6750e2e0e2e0e2e0e2e0e2e3", name: "Water", code: "WATER" },
];

export const NOTIFICATION = {
  id: "n1",
  type: "status_changed",
  ticketId: CREATED.ticketId,
  status: "resolved",
  read: false,
  createdAt: "2026-11-28T08:00:00.000Z",
};
const listOf = (items) => [200, { items, nextCursor: null }];

// M3 community. The resident (ME with a home pincode) reads and posts in 144601.
export const POST = {
  id: "64b000000000000000000001",
  pincode: PIN,
  title: "Streetlights back on Mall Road",
  body: "All three lights near the vegetable market work again since Tuesday. Thanks to whoever reported them.",
  author: { username: "meera_1a2b" },
  mine: false,
  status: "published",
  commentCount: 2,
  createdAt: "2026-11-26T06:30:00.000Z",
};
export const MOD_ME = {
  ...ME,
  id: "6750e2e0e2e0e2e0e2e0e2e7",
  email: "nisha@example.com",
  name: "Nisha Kaur",
  role: "moderator",
  level: 2,
  permissions: [...ME.permissions, "post:create", "post:moderate"],
  cityId: "6750e2e0e2e0e2e0e2e0c001",
};
// A city admin (level 5). The fake token says MFA, so admin pages load.
export const ADMIN_ME = {
  ...MOD_ME,
  id: "6750e2e0e2e0e2e0e2e0e2e6",
  email: "meera@example.com",
  name: "Meera Iyer",
  role: "city_admin",
  level: 5,
  // audit:read: a city admin reads their city's audit log (server/src/utils/permissions.js).
  permissions: [
    ...MOD_ME.permissions,
    "user:read_scope",
    "user:promote",
    "user:suspend",
    "audit:read",
    "blog:write",
    // As the server's matrix: a city admin reads and assigns their city's queue (M6-HOME needs read_scope).
    "issue:read_scope",
    "issue:assign",
    "issue:update_status",
  ],
};
// The super admin (level 7): onboards cities and reads the waitlist (city:onboard). Shapes from API.md.
export const SUPER_ME = {
  ...ADMIN_ME,
  id: "6750e2e0e2e0e2e0e2e0e2ea",
  email: "ravi@example.com",
  name: "Ravi Menon",
  role: "super_admin",
  level: 7,
  cityId: null,
  // As the server's matrix (server/src/utils/permissions.js): a super admin reads every queue and runs the
  // platform, but never reports, posts or works issues (no issue:create/read_own/assign/update_status, post:create).
  permissions: [
    ...new Set([...ADMIN_ME.permissions, "city:onboard", "audit:read", "issue:read_scope"]),
  ].filter(
    (p) =>
      ![
        "issue:create",
        "issue:read_own",
        "issue:assign",
        "issue:update_status",
        "post:create",
      ].includes(p),
  ),
};
// Admin > Users rows (GET /api/admin/users).
export const ADMIN_USERS = [
  {
    id: "6750e2e0e2e0e2e0e2e0e301",
    name: "Asha Rao",
    username: "asha_k7f2",
    email: "asha@example.com",
    role: "citizen",
    status: "active",
    canManage: true,
    emailVerified: true,
    lastLoginAt: "2026-11-20T08:00:00.000Z",
  },
  {
    id: "6750e2e0e2e0e2e0e2e0e302",
    name: "Dev Singh",
    username: "dev_9a1c",
    email: "dev@example.com",
    role: "staff",
    status: "active",
    canManage: true,
    emailVerified: true,
    cityName: "Kapurthala",
    lastLoginAt: "2026-11-25T08:00:00.000Z",
  },
];
// Admin > Cities (GET /api/admin/cities), one active and one onboarding.
export const CITIES = [
  {
    id: "6750e2e0e2e0e2e0e2e0c001",
    name: "Kapurthala",
    code: "PB-KAPURTHALA",
    stateCode: "PB",
    status: "active",
  },
  {
    id: "6750e2e0e2e0e2e0e2e0c002",
    name: "Amritsar",
    code: "PB-AMRITSAR",
    stateCode: "PB",
    status: "onboarding",
  },
];
// Admin > Waitlist (GET /api/admin/waitlist), most sign-ups first, as the server sorts it.
export const WAITLIST = [
  {
    pin: "110001",
    count: 3,
    latestAt: "2026-11-26T08:00:00.000Z",
    district: "New Delhi",
    state: "Delhi",
    isServed: false,
  },
  {
    pin: "141001",
    count: 2,
    latestAt: "2026-11-25T08:00:00.000Z",
    district: "Ludhiana",
    state: "Punjab",
    isServed: false,
  },
  {
    pin: "144601",
    count: 1,
    latestAt: "2026-11-24T08:00:00.000Z",
    district: "Kapurthala",
    state: "Punjab",
    isServed: true,
  },
];
// Admin > Audit log (GET /api/admin/audit), two pages, so "Load more" has a cursor to send. The
// shape is auditService.listAudit's: ids and a role, never a name or email.
export const AUDIT_PAGE_1 = {
  items: [
    {
      id: "6750e2e0e2e0e2e0e2e0a001",
      at: "2026-11-27T09:30:00.000Z",
      action: "user.role_change",
      targetType: "user",
      targetId: "6750e2e0e2e0e2e0e2e0e302",
      actor: { type: "user", id: "6750e2e0e2e0e2e0e2e0e2e6", role: "city_admin" },
      before: { role: "citizen" },
      after: { role: "staff" },
      reason: null,
    },
    {
      id: "6750e2e0e2e0e2e0e2e0a002",
      at: "2026-11-27T08:00:00.000Z",
      action: "city.category_update",
      targetType: "city",
      targetId: "6750e2e0e2e0e2e0e2e0c001",
      actor: { type: "user", id: "6750e2e0e2e0e2e0e2e0e2e6", role: "city_admin" },
      before: null,
      after: { category: "pothole", resolveHours: 48 },
      reason: null,
    },
  ],
  nextCursor: "cursor-page-2",
};
export const AUDIT_PAGE_2 = {
  items: [
    {
      id: "6750e2e0e2e0e2e0e2e0a003",
      at: "2026-11-26T07:00:00.000Z",
      action: "issue.created",
      targetType: "issue",
      targetId: "6750e2e0e2e0e2e0e2e0b001",
      actor: { type: "system", label: "sla-job" },
      before: null,
      after: { ticketId: "NIV-2026-000042" },
      reason: null,
    },
  ],
  nextCursor: null,
};
// M6-HOME shapes, from docs/API.md.
const counts = (open, atRisk, breached, onHold, fixed30d, medianHours) => ({
  open,
  atRisk,
  breached,
  onHold,
  fixed30d,
  medianHours,
});
export const OVERVIEW_CITY = {
  scope: { kind: "city", cityId: MOD_ME.cityId, cityName: "Kapurthala" },
  totals: { open: 14, atRisk: 3, breached: 2, onHold: 1, triage: 2, fixed30d: 9 },
  pendingInvites: 1,
  // M7-INBOX
  needsYou: [
    { kind: "triage", count: 2 },
    { kind: "breached", count: 2 },
    { kind: "flaggedPosts", count: 1 },
  ],
  setup: [
    { key: "categories", done: true },
    { key: "heads", done: false },
    { key: "hours", done: true },
  ],
  departments: [
    { id: "6750e2e0e2e0e2e0e2e0d001", name: "Roads", ...counts(9, 2, 2, 1, 6, 41.5), staff: 4 },
    { id: "6750e2e0e2e0e2e0e2e0d002", name: "Water", ...counts(3, 1, 0, 0, 3, 18), staff: 2 },
  ],
};
export const OVERVIEW_NATIONAL = {
  scope: { kind: "national" },
  needsYou: [{ kind: "invites", count: 1 }],
  totals: { open: 61, atRisk: 9, breached: 5, onHold: 2, triage: null, fixed30d: 40 },
  cities: [
    { id: "6750e2e0e2e0e2e0e2e0c001", name: "Pune", ...counts(40, 6, 4, 1, 22, 30) },
    { id: MOD_ME.cityId, name: "Kapurthala", ...counts(14, 3, 2, 1, 9, 41.5) },
  ],
};
export const CITY_SETTINGS = {
  city: { id: MOD_ME.cityId, name: "Kapurthala" },
  departments: [
    { id: "6750e2e0e2e0e2e0e2e0d001", name: "Roads" },
    { id: "6750e2e0e2e0e2e0e2e0d002", name: "Water" },
  ],
  categories: ["pothole", "garbage", "streetlight", "water_leak", "drainage", "other"].map(
    (category, i) => ({
      category,
      departmentId: i < 2 ? `6750e2e0e2e0e2e0e2e0d00${i + 1}` : null,
      respondHours: 24,
      resolveHours: 72,
      hoursFrom: "national",
      areaCount: 0,
    }),
  ),
};
export const COMMENTS = [
  {
    id: "c1",
    parentId: null,
    body: "The one near the temple is still flickering.",
    author: { username: "ravi_3c4d" },
    mine: false,
    createdAt: "2026-11-26T08:00:00.000Z",
  },
  {
    id: "c2",
    parentId: "c1",
    body: "Reported it this morning, ticket NIV-2026-000042.",
    author: { username: "meera_1a2b" },
    mine: false,
    createdAt: "2026-11-26T09:15:00.000Z",
  },
];

const notFound = { error: { code: "PINCODE_NOT_FOUND", message: "We don't know this pincode." } };
// A transparent 1x1 PNG for every map tile.
const TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const json = (route, [status, body]) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

// M4: one public open issue in PIN, and one published blog post.
export const PUBLIC_ISSUE = {
  ticketId: "NIV-2026-000077",
  status: "in_progress",
  category: "garbage",
  title: "Overflowing bin near the market",
  slaState: "at_risk",
  onHold: false,
  createdAt: "2026-11-20T06:30:00.000Z",
  expectedBy: "2026-11-30T06:30:00.000Z",
  pincode: PIN,
  location: { lat: 31.381, lng: 75.381 },
  photo: null,
};
// A well-formed one-click unsubscribe link (the fake backend accepts any).
export const UNSUBSCRIBE_QUERY = `u=${"a".repeat(24)}&t=${"b".repeat(64)}`;

// M7-REACT: a poll as the public sees it while open, and with totals once you've voted.
export const BLOG_POLL = {
  question: "Which road should we fix first?",
  closesAt: "2026-12-20T18:29:59.000Z",
  closed: false,
  options: [
    { id: "o1", label: "Mall Road" },
    { id: "o2", label: "GT Road near the bus stand" },
  ],
};
export const BLOG_POLL_RESULTS = {
  ...BLOG_POLL,
  options: [
    { ...BLOG_POLL.options[0], votes: 3 },
    { ...BLOG_POLL.options[1], votes: 9 },
  ],
  totalVotes: 12,
};

export const BLOG_POST = {
  id: "64b0000000000000000000b1",
  slug: "fixing-potholes-faster-3fa9c1",
  title: "Fixing potholes faster",
  excerpt: "Every pothole report now goes straight to the Roads team.",
  status: "published",
  publishedAt: "2026-11-25T06:30:00.000Z",
  updatedAt: "2026-11-25T06:30:00.000Z",
  author: { name: "Asha Rao", role: "city_admin", username: "asha_k7f2" },
  tags: ["pothole", "update"], // M7-BLOG
  readingMinutes: 1,
  helpfulCount: 4, // M7-REACT
  poll: null,
  body: "## What changed\n\nReports reach Roads within the hour.\n\n- Patched **12** potholes\n- More at https://example.org/roads",
};

export const test = base.extend({
  /**
   * The fake backend. Tests change `api.answers` before acting (e.g. a 422 for /api/issues) and read
   * `api.requests` ({ method, path, body }) afterwards. Offsite requests fail the test.
   */
  // auto: every test gets the fake backend, even one that never touches `api` itself.
  api: [
    async ({ page }, use) => {
      const answers = {
        pincodes: { [PIN]: [200, KAPURTHALA], 999999: [404, notFound] },
        checkPoint: [200, { inside: true, precision: "approx" }],
        locate: [
          200,
          { pin: PIN, served: true, district: "Kapurthala", state: "Punjab", precision: "exact" },
        ],
        publicIssues: [200, { items: [PUBLIC_ISSUE], nextCursor: null }],
        blogList: [200, { items: [BLOG_POST], nextCursor: null }],
        blogPost: [200, BLOG_POST],
        // M7-REACT: GET .../mine, PUT .../helpful, POST .../poll/vote
        blogMine: [200, { helpful: false, vote: null, poll: null }],
        blogHelpful: [200, { helpful: true, helpfulCount: 5 }],
        blogVote: [200, { vote: "o2", poll: BLOG_POLL_RESULTS }],
        // M7-BLOG: GET /api/blog/authors/:username
        blogAuthor: [
          200,
          {
            author: {
              username: "asha_k7f2",
              name: "Asha Rao",
              role: "city_admin",
              area: "Kapurthala",
            },
            items: [BLOG_POST],
            nextCursor: null,
          },
        ],
        adminBlog: [200, { items: [BLOG_POST], nextCursor: null }],
        nearby: [200, { items: [] }],
        issues: [201, CREATED],
        issuesDelayMs: 0,
        me: ME,
        // M2. Each may be [status, body] or a function of the request that returns one.
        mine: listOf([SUMMARY]),
        detail: [200, RESOLVED],
        writes: {}, // { confirm: [200, {...}], status: [409, ...] }
        staffIssues: listOf([STAFF_ROW]),
        notifications: [200, { items: [], nextCursor: null, unread: 0 }],
        read: [200, { updated: 0 }],
        departments: [200, { items: DEPARTMENTS }],
        feed: listOf([POST]),
        post: [200, POST],
        comments: listOf(COMMENTS),
        newPost: [201, { ...POST, mine: true }],
        newComment: [
          201,
          { id: "c3", parentId: null, body: "", author: { username: "asha_k7f2" }, mine: true },
        ],
        flags: [200, { flagged: true }],
        queue: listOf([
          { ...POST, status: "hidden", flagCount: 3, title: "Cheap repairs, call now" },
        ]),
        moderate: [200, { id: POST.id, status: "published", flagCount: 0 }],
        chat: [200, { kind: "list", tickets: [] }],
        citySettings: [200, CITY_SETTINGS],
        // M6-AREA: a department's areas (GET answers by department id) and the city's pincode picker.
        coverage: (req) => [200, { departmentId: req.url().split("/").at(-2), areas: [] }],
        saveCoverage: (req) => [
          200,
          { departmentId: req.url().split("/").at(-2), ...JSON.parse(req.postData()), moved: [] },
        ],
        // M6-HOME: a city's overview; a super admin without cityId gets the national list.
        overview: (req) =>
          new URL(req.url()).searchParams.get("cityId") || answers.me.role !== "super_admin"
            ? [200, OVERVIEW_CITY]
            : [200, OVERVIEW_NATIONAL],
        // M6-INVITE: pending invites; POST echoes the body as a pending invite.
        invites: [200, { items: [], nextCursor: null }],
        createInvite: (req) => [
          201,
          {
            id: "6750e2e0e2e0e2e0e2e0f001",
            ...JSON.parse(req.postData()),
            cityName: "Kapurthala",
            departmentName: "Roads",
            status: "pending",
            expiresAt: "2026-12-14T08:00:00.000Z",
            createdAt: "2026-11-30T08:00:00.000Z",
          },
        ],
        revokeInvite: [204, null],
        cityPincodes: [
          200,
          { items: [{ pin: "144601", localities: ["Model Town", "Bus Stand"] }], nextCursor: null },
        ],
        adminUsers: listOf(ADMIN_USERS),
        // GET filters by the `status` query, as the server does; tests may replace any of these.
        cities: (req) => {
          const status = new URL(req.url()).searchParams.get("status") ?? "active";
          return [200, { items: CITIES.filter((c) => c.status === status), nextCursor: null }];
        },
        createCity: (req) => [
          201,
          { id: "6750e2e0e2e0e2e0e2e0c099", status: "onboarding", ...JSON.parse(req.postData()) },
        ],
        updateCity: (req) => [200, { ...CITIES[0], ...JSON.parse(req.postData()) }],
        waitlist: (req) => {
          const limit = Number(new URL(req.url()).searchParams.get("limit") ?? 20);
          return [200, { items: WAITLIST.slice(0, limit) }];
        },
        // The second page when the cursor is sent, the first otherwise.
        audit: (req) =>
          new URL(req.url()).searchParams.get("cursor") ? [200, AUDIT_PAGE_2] : [200, AUDIT_PAGE_1],
        createDepartment: (req) => [
          201,
          { id: "6750e2e0e2e0e2e0e2e0d099", cityId: MOD_ME.cityId, ...JSON.parse(req.postData()) },
        ],
        renameDepartment: (req) => [200, { ...JSON.parse(req.postData()) }],
        stats: [
          200,
          { totalReports: 0, resolved: 0, medianResolutionHours: null, openByCategory: {} },
        ],
      };
      const reply = (route, answer) =>
        json(route, typeof answer === "function" ? answer(route.request()) : answer);
      const requests = [];
      const offsite = [];

      // Registered first, so it only sees what no route below handles: the Vite dev server, or a leak.
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.hostname === "localhost") return route.continue();
        offsite.push(url.href);
        return route.abort();
      });
      await page.route("https://api.maptiler.com/**", (route) =>
        route.fulfill({ contentType: "image/png", body: TILE }),
      );
      await page.route("https://tile.openstreetmap.org/**", (route) =>
        route.fulfill({ contentType: "image/png", body: TILE }),
      );
      await page.route("**/api/me", (route) => json(route, [200, { user: answers.me }]));
      await page.route("https://res.cloudinary.com/**", (route) =>
        route.fulfill({ contentType: "image/png", body: TILE }),
      );
      await page.route(/\/api\/issues\/nearby\?.*$/, (route) => reply(route, answers.nearby));
      await page.route(/\/api\/issues\/mine(\?.*)?$/, (route) => reply(route, answers.mine));
      await page.route(/\/api\/issues\/NIV-\d{4}-\d{6}$/, (route) => reply(route, answers.detail));
      await page.route(/\/api\/issues\/NIV-\d{4}-\d{6}\/\w+$/, (route) => {
        const action = route.request().url().split("/").pop();
        return reply(
          route,
          answers.writes[action] ?? [404, { error: { code: "NOT_FOUND", message: "x" } }],
        );
      });
      await page.route(/\/api\/staff\/issues(\?.*)?$/, (route) =>
        reply(route, answers.staffIssues),
      );
      await page.route(/\/api\/notifications(\?.*)?$/, (route) =>
        reply(route, answers.notifications),
      );
      await page.route("**/api/notifications/read", (route) => reply(route, answers.read));
      await page.route(/\/api\/community\/posts(\?.*)?$/, (route) =>
        reply(route, route.request().method() === "POST" ? answers.newPost : answers.feed),
      );
      await page.route(/\/api\/community\/posts\/\w+$/, (route) => reply(route, answers.post));
      await page.route(/\/api\/community\/posts\/\w+\/comments(\?.*)?$/, (route) =>
        reply(route, route.request().method() === "POST" ? answers.newComment : answers.comments),
      );
      await page.route(/\/api\/moderation\/queue(\?.*)?$/, (route) => reply(route, answers.queue));
      await page.route(/\/api\/moderation\/(post|comment)\/\w+$/, (route) =>
        reply(route, answers.moderate),
      );
      await page.route(/\/api\/admin\/city-settings(\/\w+)?(\?.*)?$/, (route) =>
        route.request().method() === "PUT"
          ? json(route, [
              200,
              {
                ...JSON.parse(route.request().postData()),
                category: route.request().url().split("/").pop(),
                hoursFrom: "city",
              },
            ])
          : reply(route, answers.citySettings),
      );
      // Registered after city-settings, so it wins for /pincodes (Playwright tries the newest route first).
      await page.route(/\/api\/admin\/city-settings\/pincodes(\?.*)?$/, (route) =>
        reply(route, answers.cityPincodes),
      );
      await page.route(/\/api\/admin\/users(\?.*)?$/, (route) => reply(route, answers.adminUsers));
      await page.route(/\/api\/admin\/cities(\/\w+)?(\?.*)?$/, (route) => {
        const method = route.request().method();
        if (method === "POST") return reply(route, answers.createCity);
        if (method === "PATCH") return reply(route, answers.updateCity);
        return reply(route, answers.cities);
      });
      await page.route(/\/api\/admin\/waitlist(\?.*)?$/, (route) => reply(route, answers.waitlist));
      await page.route(/\/api\/admin\/audit(\?.*)?$/, (route) => reply(route, answers.audit));
      await page.route(/\/api\/admin\/departments(\/\w+)?$/, (route) =>
        reply(
          route,
          route.request().method() === "POST" ? answers.createDepartment : answers.renameDepartment,
        ),
      );
      await page.route(/\/api\/admin\/overview(\?.*)?$/, (route) => reply(route, answers.overview));
      await page.route(/\/api\/admin\/invites(\/\w+)?(\?.*)?$/, (route) => {
        const method = route.request().method();
        if (method === "POST") return reply(route, answers.createInvite);
        if (method === "DELETE") return reply(route, answers.revokeInvite);
        return reply(route, answers.invites);
      });
      await page.route(/\/api\/admin\/departments\/\w+\/coverage$/, (route) =>
        reply(route, route.request().method() === "PUT" ? answers.saveCoverage : answers.coverage),
      );
      await page.route("**/api/chat", (route) => reply(route, answers.chat));
      await page.route("**/api/community/flags", (route) => reply(route, answers.flags));
      await page.route("**/api/stats", (route) => reply(route, answers.stats));
      await page.route(/\/api\/departments\?cityId=\w+$/, (route) =>
        reply(route, answers.departments),
      );
      await page.route(/\/api\/pincodes\/\d{6}$/, (route) => {
        const pin = route.request().url().split("/").pop();
        return json(route, answers.pincodes[pin] ?? [404, notFound]);
      });
      await page.route(/\/api\/pincodes\/\d{6}\/issues(\?.*)?$/, (route) =>
        reply(route, answers.publicIssues),
      );
      await page.route(/\/api\/open-issues(\?.*)?$/, (route) => reply(route, answers.publicIssues));
      await page.route(/\/api\/open-issues\/NIV-\d{4}-\d{6}$/, (route) =>
        json(route, [
          200,
          {
            ...PUBLIC_ISSUE,
            department: "Sanitation",
            reporterLabel: null,
            afterPhoto: null,
            timeline: [
              { status: "submitted", at: "2026-11-20T06:30:00.000Z" },
              { status: "assigned", at: "2026-11-21T06:30:00.000Z" },
              { status: "in_progress", at: "2026-11-22T06:30:00.000Z" },
            ],
          },
        ]),
      );
      await page.route("**/api/help", (route) => reply(route, answers.chat));
      await page.route(/\/api\/blog(\?.*)?$/, (route) => reply(route, answers.blogList));
      await page.route(/\/api\/admin\/blog(\?.*)?$/, (route) => reply(route, answers.adminBlog));
      await page.route(/\/api\/admin\/blog\/\w{24}$/, (route) =>
        route.request().method() === "DELETE"
          ? route.fulfill({ status: 204 })
          : json(route, [200, { ...BLOG_POST, scope: "india" }]),
      );
      await page.route(/\/api\/blog\/[a-z0-9-]+$/, (route) => reply(route, answers.blogPost));
      await page.route(/\/api\/blog\/[a-z0-9-]+\/(mine|helpful|poll\/vote)$/, (route) => {
        const url = route.request().url();
        const key = url.endsWith("/mine")
          ? "blogMine"
          : url.endsWith("/helpful")
            ? "blogHelpful"
            : "blogVote";
        return reply(route, answers[key]);
      });
      await page.route(/\/api\/blog\/authors\/[a-z0-9_]+(\?.*)?$/, (route) =>
        reply(route, answers.blogAuthor),
      );
      await page.route("**/api/pincodes/locate", (route) => json(route, answers.locate));
      await page.route(/\/api\/pincodes\/\d{6}\/check-point$/, (route) =>
        json(route, answers.checkPoint),
      );
      await page.route("**/api/waitlist", (route) => json(route, [200, { joined: true }]));
      await page.route(/\/api\/email\/unsubscribe\?.*$/, (route) =>
        json(route, [200, { unsubscribed: true }]),
      );
      await page.route("**/api/uploads/sign", (route) => json(route, [200, SIGNED]));
      // M5-COVER: the same signature shape; the upload answer below stays in the reports folder, which the
      // fake backend doesn't check.
      await page.route("**/api/uploads/sign-blog", (route) => json(route, [200, SIGNED]));
      // POST /api/uploads/discard answers 204 with no body (docs/API.md).
      await page.route("**/api/uploads/discard", (route) => route.fulfill({ status: 204 }));
      await page.route(SIGNED.uploadUrl, (route) =>
        json(route, [
          200,
          {
            public_id: `${SIGNED.folder}/e2e-photo`,
            format: "jpg",
            bytes: 700,
            width: 1,
            height: 1,
          },
        ]),
      );
      await page.route("**/api/issues", async (route) => {
        if (answers.issuesDelayMs) await new Promise((r) => setTimeout(r, answers.issuesDelayMs));
        return json(route, answers.issues);
      });

      page.on("request", (req) => {
        const url = new URL(req.url());
        if (url.pathname.startsWith("/api/") || url.hostname !== "localhost") {
          requests.push({
            method: req.method(),
            url: req.url(),
            path: url.pathname,
            body: req.postData(),
          });
        }
      });

      await use({
        answers,
        requests,
        count: (method, part) =>
          requests.filter((r) => r.method === method && r.url.includes(part)).length,
      });
      expect(offsite, "requests that tried to leave localhost").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
