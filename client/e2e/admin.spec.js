// Admin screens end to end against the fake backend: Cities and Waitlist (super admin), Departments with
// their areas, City settings and the Audit log (city admin).
import { SMALL_PHOTO } from "./steps.js";
import {
  ADMIN_ME,
  BLOG_POST,
  AUDIT_PAGE_1,
  CITIES,
  CITY_SETTINGS,
  DEPARTMENTS,
  ME,
  SUPER_ME,
  WAITLIST,
  expect,
  test,
} from "./fixtures.js";

const FORBIDDEN = "You don't have access to this page";
const sentBody = (api, method, part) =>
  JSON.parse(api.requests.findLast((r) => r.method === method && r.url.includes(part)).body);

test("a super admin adds a city, sees a taken code on the field, and lands on Onboarding", async ({
  page,
  api,
}) => {
  api.answers.me = SUPER_ME;
  await page.goto("/admin/cities");
  await expect(page.getByRole("heading", { level: 1, name: "Cities" })).toBeVisible();

  // First try: the code is taken (409), shown on the code field.
  api.answers.createCity = [409, { error: { code: "CONFLICT", message: "Code in use" } }];
  await page.getByRole("button", { name: "Add city" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a city" });
  await dialog.getByLabel("City name").fill("Jalandhar");
  await dialog.getByLabel("City code").fill("pb-jalandhar");
  await expect(dialog.getByLabel("City code")).toHaveValue("PB-JALANDHAR");
  await dialog.getByRole("combobox", { name: "State" }).click();
  await page.getByRole("option", { name: "PB", exact: true }).click();
  await dialog.getByRole("button", { name: "Add city" }).click();
  await expect(dialog.getByText("A city with this code already exists.")).toBeVisible();

  // Second try: added (201), switched to the Onboarding tab.
  api.answers.createCity = (req) => [
    201,
    { id: "c9", status: "onboarding", ...JSON.parse(req.postData()) },
  ];
  await dialog.getByRole("button", { name: "Add city" }).click();
  await expect(page.getByText("City added as onboarding.")).toBeVisible();
  await expect(page).toHaveURL(/status=onboarding/);
  expect(sentBody(api, "POST", "/api/admin/cities")).toEqual({
    name: "Jalandhar",
    code: "PB-JALANDHAR",
    stateCode: "PB",
  });
});

test("a super admin pauses an active city and opens an onboarding one", async ({ page, api }) => {
  api.answers.me = SUPER_ME;
  await page.goto("/admin/cities");
  await page.getByRole("button", { name: "Pause city" }).click();
  await expect(page.getByRole("alertdialog", { name: `Pause ${CITIES[0].name}?` })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Pause city" }).click();
  await expect(page.getByText("City paused. It takes no new reports.")).toBeVisible();
  expect(sentBody(api, "PATCH", `/api/admin/cities/${CITIES[0].id}`)).toEqual({
    status: "onboarding",
  });

  await page.getByRole("tab", { name: "Onboarding" }).click();
  await expect(page).toHaveURL(/status=onboarding/);
  await page.getByRole("button", { name: "Open city" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Open city" }).click();
  await expect(page.getByText("City opened. It takes reports now.")).toBeVisible();
  expect(sentBody(api, "PATCH", `/api/admin/cities/${CITIES[1].id}`)).toEqual({ status: "active" });
});

test("the waitlist keeps the server's order, and Top 50 asks for 50", async ({ page, api }) => {
  api.answers.me = SUPER_ME;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/waitlist");
  await expect(page.getByRole("rowheader")).toHaveText(WAITLIST.map((w) => w.pin));
  expect(api.requests.some((r) => r.url.includes("/api/admin/waitlist?limit=20"))).toBe(true);
  await page.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "Top 50" }).click();
  await expect.poll(() => api.count("GET", "/api/admin/waitlist?limit=50")).toBe(1);
});

for (const [who, me] of [
  ["a citizen", ME],
  ["a city admin", ADMIN_ME],
]) {
  test(`${who} gets the 403 page on /admin/cities and /admin/waitlist`, async ({ page, api }) => {
    api.answers.me = me;
    for (const path of ["/admin/cities", "/admin/waitlist"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: FORBIDDEN })).toBeVisible();
    }
    expect(api.count("GET", "/api/admin/cities")).toBe(0);
  });
}

test("Manage shows Cities and Waitlist to the super admin only", async ({ page, api }) => {
  test.skip(test.info().project.name !== "desktop", "the sidebar is desktop only");
  const manage = page.getByRole("navigation", { name: "Manage" });
  api.answers.me = ADMIN_ME;
  await page.goto("/");
  await expect(manage.getByRole("link", { name: "Cities" })).toHaveCount(0);
  api.answers.me = SUPER_ME;
  await page.goto("/");
  await expect(manage.getByRole("link", { name: "Cities" })).toBeVisible();
  await expect(manage.getByRole("link", { name: "Waitlist" })).toBeVisible();
});

test("a city admin adds a department (after a taken code), picks it for a category, and renames it", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  // One list behind both reads, as on the server: the Departments section and the category selects.
  const departments = CITY_SETTINGS.departments.map((d, i) => ({ ...d, code: `DEPT_${i + 1}` }));
  api.answers.departments = () => [200, { items: departments }];
  api.answers.citySettings = () => [200, { ...CITY_SETTINGS, departments }];
  api.answers.createDepartment = [409, { error: { code: "CONFLICT", message: "Code in use" } }];
  await page.goto("/admin/departments");

  const section = page.getByRole("region", { name: "Departments" });
  await expect(section.getByText("2 departments")).toBeVisible();
  await section.getByRole("button", { name: "Add department" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a department" });
  await dialog.getByLabel("Department name").fill("Streetlights");
  await dialog.getByLabel("Code").fill("streetlights");
  await dialog.getByLabel("Department name").focus(); // leaving the code field upper-cases it
  await expect(dialog.getByLabel("Code")).toHaveValue("STREETLIGHTS");
  await dialog.getByRole("button", { name: "Add department" }).click();
  await expect(
    dialog.getByText("A department with this code already exists in this city."),
  ).toBeVisible();

  api.answers.createDepartment = (req) => {
    const added = { id: "6750e2e0e2e0e2e0e2e0d099", ...JSON.parse(req.postData()) };
    departments.push(added);
    return [201, added];
  };
  await dialog.getByRole("button", { name: "Add department" }).click();
  await expect(page.getByText("Department added.")).toBeVisible();
  expect(sentBody(api, "POST", "/api/admin/departments")).toEqual({
    name: "Streetlights",
    code: "STREETLIGHTS",
  });
  await expect(section.getByText("STREETLIGHTS", { exact: true })).toBeVisible();

  api.answers.renameDepartment = (req) => {
    departments[2].name = JSON.parse(req.postData()).name;
    return [200, departments[2]];
  };
  await section.getByRole("button", { name: "Rename Streetlights" }).click();
  const rename = page.getByRole("dialog", { name: "Rename department" });
  await expect(rename.getByLabel("Code")).toHaveAttribute("readonly", "");
  await rename.getByLabel("Department name").fill("Street lighting");
  await rename.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Department renamed.")).toBeVisible();
  expect(sentBody(api, "PATCH", "/api/admin/departments/6750e2e0e2e0e2e0e2e0d099")).toEqual({
    name: "Street lighting",
  });

  // City settings offers the new department for a category.
  await page.goto("/admin/city-settings");
  await page.getByRole("combobox", { name: "Department" }).first().click();
  await expect(page.getByRole("option", { name: "Street lighting" })).toBeVisible();
});

test("a city admin sets a department's areas: categories, a searched pincode, and a moved pincode", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  const [roads, water] = DEPARTMENTS; // what GET /api/departments answers
  api.answers.coverage = (req) =>
    req.url().includes(water.id)
      ? [200, { departmentId: water.id, areas: [] }]
      : [200, { departmentId: roads.id, areas: [{ category: "pothole", pincodes: ["144602"] }] }];
  api.answers.saveCoverage = (req) => [
    200,
    {
      departmentId: water.id,
      ...JSON.parse(req.postData()),
      moved: [{ category: "pothole", pincode: "144601", fromDepartmentId: roads.id }],
    },
  ];
  await page.goto("/admin/departments");
  await expect(page.getByText("Pothole or broken road in 1 pincode")).toBeVisible();
  // Only Departments is the current page in the sidebar, not Overview (/admin) above it.
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await expect(page.getByRole("link", { name: "Departments" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );
  }

  const open = page.getByRole("button", { name: "Set areas for Water" });
  await expect(open).toBeEnabled();
  await open.click();
  const sheet = page.getByRole("dialog", { name: "Areas for Water" });
  await sheet.getByText("Pothole or broken road").click();
  await sheet.getByText("Garbage").click();
  await sheet.getByLabel("Find a pincode").fill("1446");
  await sheet.getByRole("button", { name: "Add 144601" }).click();
  await expect(sheet.getByRole("button", { name: "Remove 144601" })).toBeVisible();
  await sheet.getByRole("button", { name: "Save areas" }).click();

  await expect(page.getByText("1 pincode moved here from another department.")).toBeVisible();
  await expect(sheet).toBeHidden();
  expect(sentBody(api, "PUT", `/api/admin/departments/${water.id}/coverage`)).toEqual({
    areas: [
      { category: "pothole", pincodes: ["144601"] },
      { category: "garbage", pincodes: ["144601"] },
    ],
  });
  expect(
    api.requests.some(
      (r) => r.url.includes("/city-settings/pincodes?") && r.url.includes("q=1446"),
    ),
  ).toBe(true);
});

test("audit log: the filters change the query, and Load more sends the cursor", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { level: 1, name: "Audit log" })).toBeVisible();
  await expect(page.getByRole("rowheader")).toHaveCount(AUDIT_PAGE_1.items.length);
  await expect(page.getByText("Role changed")).toBeVisible();

  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.getByRole("rowheader")).toHaveCount(3);
  expect(api.requests.some((r) => r.url.includes("cursor=cursor-page-2"))).toBe(true);
  // A system actor reads as words, never its internal label.
  await expect(page.getByText("Deadline check (automatic)")).toBeVisible();
  await expect(page.getByText("sla-job")).toHaveCount(0);

  await page.getByRole("combobox", { name: "Action" }).click();
  await page.getByRole("option", { name: "Role changed" }).click();
  await expect(page).toHaveURL(/action=user.role_change/);
  await expect
    .poll(() =>
      api.requests.some((r) => r.url.includes("/api/admin/audit?limit=25&action=user.role_change")),
    )
    .toBe(true);
  await page.getByRole("combobox", { name: "Target type" }).click();
  await page.getByRole("option", { name: "City", exact: true }).click();
  await expect.poll(() => api.requests.some((r) => r.url.includes("targetType=city"))).toBe(true);
});

test("a city admin deletes a post after confirming, and lands back on the list", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  await page.goto(`/admin/blog/${BLOG_POST.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText(`Delete \u201c${BLOG_POST.title}\u201d?`)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete post" }).click();
  await expect(page).toHaveURL(/\/admin\/blog$/);
  expect(api.count("DELETE", `/api/admin/blog/${BLOG_POST.id}`)).toBe(1);
});

test("a cover needs a description, then goes up with the post", async ({ page, api }) => {
  api.answers.me = ADMIN_ME;
  await page.goto("/admin/blog/new");
  await page.getByLabel("Title").fill("Fixing potholes faster");
  await page
    .getByRole("textbox", { name: "Post", exact: true })
    .fill("Every pothole report now goes straight to Roads.");
  await page.getByLabel("Pincode").fill("144601");
  await page.getByLabel("Add a photo").setInputFiles(SMALL_PHOTO);
  await expect(page.getByText("Uploaded")).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Describe the image in 5 to 200 characters.")).toBeVisible();
  expect(api.count("POST", "/api/admin/blog")).toBe(0);

  await page.getByLabel("Describe the image").fill("A filled pothole on Mall Road");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect.poll(() => api.count("POST", "/api/admin/blog")).toBe(1);
  const sent = JSON.parse(api.requests.findLast((r) => r.url.endsWith("/api/admin/blog")).body);
  expect(sent).toMatchObject({
    coverPublicId: expect.stringMatching(/e2e-photo$/),
    coverAlt: "A filled pothole on Mall Road",
  });
});

test("a super admin is never offered reporting, My issues or posting, and those pages say so", async ({
  page,
  api,
}) => {
  api.answers.me = { ...SUPER_ME, defaultPincode: "144601" };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Queue" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "My issues" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Report an issue" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Report a problem here" })).toHaveCount(0);

  await page.goto("/issues");
  await expect(page.getByText(FORBIDDEN)).toBeVisible();
  await page.goto("/report");
  await expect(page.getByText(FORBIDDEN)).toBeVisible();
  await page.goto("/community");
  await expect(page.getByRole("heading", { level: 1, name: "Community" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Write a post" })).toHaveCount(0);
});

test("a city admin invites staff from a department card, then withdraws it from Pending invites", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  const [roads] = DEPARTMENTS;
  await page.goto("/admin/departments");
  await page.getByRole("button", { name: "People in Roads" }).click();
  await page.getByRole("button", { name: "Invite to this department" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite someone" });
  await expect(dialog.getByLabel("New role")).toHaveText("Staff");
  await dialog.getByLabel("Email address").fill("ravi@example.com");
  await dialog.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText("Invite sent to ravi@example.com.")).toBeVisible();
  expect(sentBody(api, "POST", "/api/admin/invites")).toEqual({
    email: "ravi@example.com",
    role: "staff",
    cityId: ADMIN_ME.cityId,
    departmentId: roads.id,
  });

  api.answers.invites = [
    200,
    {
      items: [
        api.answers.createInvite({
          postData: () => JSON.stringify({ email: "ravi@example.com", role: "staff" }),
        })[1],
      ],
      nextCursor: null,
    },
  ];
  await page.goto("/admin/users");
  await page.getByRole("tab", { name: "Pending invites" }).click();
  await expect(page.getByText("Staff, Roads, Kapurthala")).toBeVisible();
  await page.getByRole("button", { name: "Withdraw the invite to ravi@example.com" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Withdraw" }).click();
  await expect(page.getByText("Invite to ravi@example.com withdrawn.")).toBeVisible();
  expect(
    api.requests.some((r) => r.method === "DELETE" && r.url.includes("/api/admin/invites/")),
  ).toBe(true);
});

test("a super admin invites the Punjab desk (M7-DESK) and sees it in Pending invites", async ({
  page,
  api,
}) => {
  api.answers.me = SUPER_ME;
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "Invite someone" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite someone" });
  await dialog.getByLabel("Email address").fill("punjab.desk@example.com");
  await dialog.getByLabel("New role").click();
  await page.getByRole("option", { name: "State officer" }).click();
  await expect(dialog.getByLabel("City")).toHaveCount(0);
  await dialog.getByLabel("State").click();
  await page.getByRole("option", { name: "PB" }).click();
  await dialog.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText("Invite sent to punjab.desk@example.com.")).toBeVisible();
  expect(sentBody(api, "POST", "/api/admin/invites")).toEqual({
    email: "punjab.desk@example.com",
    role: "state_officer",
    stateCode: "PB",
  });

  api.answers.invites = [
    200,
    {
      items: [
        {
          id: "6750e2e0e2e0e2e0e2e0f002",
          email: "punjab.desk@example.com",
          role: "state_officer",
          cityId: null,
          departmentId: null,
          stateCode: "PB",
          stateName: "Punjab",
          cityName: null,
          departmentName: null,
          status: "pending",
          expiresAt: "2026-12-14T08:00:00.000Z",
          createdAt: "2026-11-30T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    },
  ];
  await page.reload();
  await page.getByRole("tab", { name: "Pending invites" }).click();
  await expect(page.getByText("Punjab desk")).toBeVisible();
});

test("the overview: a city admin's departments, and a super admin opens a city and comes back", async ({
  page,
  api,
}) => {
  api.answers.me = ADMIN_ME;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(page.getByText("Open work and fixes in Kapurthala, by department.")).toBeVisible();
  await expect(page.getByText("Waiting in triage", { exact: true })).toBeVisible();
  // M7-INBOX: the waiting work comes first, each row a link to where it is done.
  await expect(page.getByRole("link", { name: "2 reports waiting in triage" })).toHaveAttribute(
    "href",
    "/staff?queue=triage",
  );
  await expect(page.getByText("1 invite waiting to be accepted.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Roads" })).toHaveAttribute(
    "href",
    "/admin/departments",
  );
  await expect(page.getByRole("cell", { name: "41.5 h" })).toBeVisible();

  api.answers.me = SUPER_ME;
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "By city" })).toBeVisible();
  await page.getByRole("button", { name: "Kapurthala" }).click();
  await expect(page.getByRole("heading", { name: "By department" })).toBeVisible();
  expect(api.requests.some((r) => r.url.includes("/api/admin/overview?cityId="))).toBe(true);
  await page.getByRole("button", { name: "All cities" }).click();
  await expect(page.getByRole("heading", { name: "By city" })).toBeVisible();
});
