// The routes the visual and accessibility harnesses visit, with the fixture changes and actions each needs.
import {
  ADMIN_ME,
  BLOG_POLL,
  BLOG_POLL_RESULTS,
  BLOG_POST,
  PUBLIC_ISSUE,
  PIN,
  DESK_ME,
  HEAD_ME,
  MOD_ME,
  POST,
  RESOLVED,
  STAFF_ME,
  SUPER_ME,
  expect,
  UNSUBSCRIBE_QUERY,
} from "./fixtures.js";
import { fillDetails, toDetailsStep, toMapStep } from "./steps.js";

// Must match THEME_STORAGE_KEY in src/components/theme/themeContext.js.
export const THEME_KEY = "nivaran-theme";

// Later steps extend this. `setup(api)` changes fixture answers, `act(page)` reaches a state before the shot.
export const ROUTES = [
  { name: "landing", path: "/" },
  // M4: Home with a served pincode (open issues + map), the blog, a post and the authority entry.
  {
    name: "landing-pin",
    path: "/",
    act: async (page) => {
      await page.getByRole("button", { name: "Type a pincode instead" }).click();
      await page.getByRole("textbox").first().fill(PIN);
      await expect(page.getByRole("heading", { name: `Open in ${PIN}` })).toBeVisible();
    },
  },
  { name: "blog", path: "/blog" },
  { name: "blog-post", path: `/blog/${BLOG_POST.slug}` },
  { name: "blog-author", path: "/blog/by/asha_k7f2" }, // M7-BLOG
  {
    // M7-REACT: a post with an open poll, then the same poll's results after voting.
    name: "blog-post-poll",
    path: `/blog/${BLOG_POST.slug}`,
    setup: (api) => (api.answers.blogPost = [200, { ...BLOG_POST, poll: BLOG_POLL }]),
  },
  {
    name: "blog-post-voted",
    path: `/blog/${BLOG_POST.slug}`,
    setup: (api) => {
      api.answers.blogPost = [200, { ...BLOG_POST, poll: BLOG_POLL }];
      api.answers.blogMine = [200, { helpful: true, vote: "o2", poll: BLOG_POLL_RESULTS }];
    },
  },
  {
    // M7-EMBED: a post with a live ticket card under its body.
    name: "blog-post-ticket",
    path: `/blog/${BLOG_POST.slug}`,
    setup: (api) =>
      (api.answers.blogPost = [
        200,
        { ...BLOG_POST, body: `${BLOG_POST.body}\n\n${PUBLIC_ISSUE.ticketId}` },
      ]),
  },
  { name: "authority", path: "/authority" },
  { name: "unsubscribe", path: `/unsubscribe?${UNSUBSCRIBE_QUERY}` },
  { name: "admin-blog", path: "/admin/blog", setup: (api) => (api.answers.me = ADMIN_ME) },
  { name: "blog-editor", path: "/admin/blog/new", setup: (api) => (api.answers.me = ADMIN_ME) },
  {
    name: "blog-editor-poll",
    path: "/admin/blog/new",
    setup: (api) => (api.answers.me = ADMIN_ME),
    act: async (page) => {
      await page.getByRole("button", { name: "Add a poll" }).click();
      await expect(page.getByLabel("Question")).toBeVisible();
    },
  },
  { name: "report", path: "/report" },
  // The wizard's later steps and its receipt, reached the way a person gets there.
  { name: "report-pin", path: "/report", act: toMapStep },
  { name: "report-details", path: "/report", act: toDetailsStep },
  {
    name: "report-done",
    path: "/report",
    act: async (page) => {
      await toDetailsStep(page);
      await fillDetails(page);
      await page.getByRole("button", { name: "Submit report" }).click();
      await expect(page.getByRole("heading", { name: "Report submitted" })).toBeVisible();
    },
  },
  { name: "issues", path: "/issues" },
  { name: "issue", path: `/issues/${RESOLVED.ticketId}` },
  { name: "community", path: "/community" },
  { name: "post", path: `/community/${POST.id}` },
  { name: "profile", path: "/profile" },
  { name: "notfound", path: "/nope" },
  { name: "staff", path: "/staff", setup: (api) => (api.answers.me = STAFF_ME) },
  { name: "staff-head", path: "/staff", setup: (api) => (api.answers.me = HEAD_ME) },
  { name: "staff-desk", path: "/staff", setup: (api) => (api.answers.me = DESK_ME) }, // M7-STATE
  {
    name: "staff-drawer",
    path: "/staff",
    setup: (api) => (api.answers.me = STAFF_ME),
    // Open the first issue: the Sheet on a laptop, the bottom Drawer on a phone.
    act: async (page) => {
      await page
        .getByRole("button", { name: /Deep pothole/ })
        .first()
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  { name: "moderation", path: "/moderation", setup: (api) => (api.answers.me = MOD_ME) },
  { name: "admin-overview", path: "/admin", setup: (api) => (api.answers.me = ADMIN_ME) },
  { name: "admin-overview-india", path: "/admin", setup: (api) => (api.answers.me = SUPER_ME) },
  { name: "admin-users", path: "/admin/users", setup: (api) => (api.answers.me = ADMIN_ME) },
  {
    name: "admin-invite",
    path: "/admin/users",
    setup: (api) => (api.answers.me = ADMIN_ME),
    // The Invite form (M6-INVITE): a Dialog on a laptop, the Drawer on a phone.
    act: async (page) => {
      await page.getByRole("button", { name: "Invite someone" }).click();
      await expect(page.getByRole("dialog", { name: "Invite someone" })).toBeVisible();
    },
  },
  { name: "admin-cities", path: "/admin/cities", setup: (api) => (api.answers.me = SUPER_ME) },
  {
    // M7-DESK: the invite dialog with State officer picked: a state picker, no city.
    name: "admin-invite-desk",
    path: "/admin/users",
    setup: (api) => (api.answers.me = SUPER_ME),
    act: async (page) => {
      await page.getByRole("button", { name: "Invite someone" }).click();
      const dialog = page.getByRole("dialog", { name: "Invite someone" });
      await dialog.getByLabel("Email address").fill("punjab.desk@example.com");
      await dialog.getByLabel("New role").click();
      await page.getByRole("option", { name: "State officer" }).click();
      await expect(dialog.getByLabel("State")).toBeVisible();
    },
  },
  {
    name: "admin-city-add",
    path: "/admin/cities",
    setup: (api) => (api.answers.me = SUPER_ME),
    // The Add city form: a Dialog on a laptop, the draggable Drawer on a phone.
    act: async (page) => {
      await page.getByRole("button", { name: "Add city" }).click();
      await expect(page.getByRole("dialog", { name: "Add a city" })).toBeVisible();
    },
  },
  { name: "admin-waitlist", path: "/admin/waitlist", setup: (api) => (api.answers.me = SUPER_ME) },
  { name: "admin-audit", path: "/admin/audit", setup: (api) => (api.answers.me = ADMIN_ME) },
  {
    name: "city-settings",
    path: "/admin/city-settings",
    setup: (api) => (api.answers.me = ADMIN_ME),
  },
  {
    name: "admin-departments",
    path: "/admin/departments",
    setup: (api) => (api.answers.me = ADMIN_ME),
    // The Areas sheet: a side sheet on a laptop, the bottom drawer on a phone.
    act: async (page) => {
      const open = page.getByRole("button", { name: "Set areas for Roads" });
      await expect(open).toBeEnabled();
      await open.click();
      await expect(page.getByRole("dialog", { name: "Areas for Roads" })).toBeVisible();
    },
  },
];

// Error, empty and not-found states (step 12): one shot each at 360 light, where they're tightest.
const DOWN = [503, { error: { code: "DB_UNAVAILABLE", message: "x" } }];
const GONE = [404, { error: { code: "NOT_FOUND", message: "x" } }];
const EMPTY = [200, { items: [], nextCursor: null }];
export const STATES = [
  { name: "issues-error", path: "/issues", setup: (api) => (api.answers.mine = DOWN) },
  { name: "issues-empty", path: "/issues", setup: (api) => (api.answers.mine = EMPTY) },
  {
    name: "issue-error",
    path: `/issues/${RESOLVED.ticketId}`,
    setup: (api) => (api.answers.detail = DOWN),
  },
  {
    name: "issue-404",
    path: `/issues/${RESOLVED.ticketId}`,
    setup: (api) => (api.answers.detail = GONE),
  },
  { name: "post-404", path: `/community/${POST.id}`, setup: (api) => (api.answers.post = GONE) },
  {
    name: "staff-error",
    path: "/staff",
    setup: (api) => Object.assign(api.answers, { me: STAFF_ME, staffIssues: DOWN }),
  },
  {
    name: "audit-empty",
    path: "/admin/audit",
    setup: (api) => Object.assign(api.answers, { me: ADMIN_ME, audit: EMPTY }),
  },
];
