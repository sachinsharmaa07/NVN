// The staff queue as a ledger (UI.md §5.1): seven columns on a laptop, cards on a phone, filters that never
// blank the list, and a drawer that gives focus back to the row it came from.
import { STAFF_ME, STAFF_ROW, expect, test } from "./fixtures.js";

test.beforeEach(({ api }) => {
  api.answers.me = STAFF_ME;
});

const rowButton = (page) => page.getByRole("button", { name: new RegExp(STAFF_ROW.title) }).first();

test("at 1440 the queue is a table with seven columns", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/staff");
  await expect(page.getByRole("columnheader")).toHaveText([
    "Issue",
    "Status",
    "Category",
    "Owner",
    "Pincode",
    "SLA due",
    "Reported",
  ]);
  await expect(page.getByText("1 open issue, due soonest first")).toBeVisible();
});

for (const width of [360, 320]) {
  test(`at ${width} the queue is cards with no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/staff");
    await expect(rowButton(page)).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    // offsetWidth, not clientWidth: on Linux, clientWidth includes the 15px reserved by scrollbar-gutter.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.offsetWidth,
    );
    expect(overflow).toBe(0);
  });
}

test("Esc closes the drawer and gives focus back to the same row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/staff");
  await rowButton(page).click();
  await expect(page.getByRole("dialog", { name: STAFF_ROW.title })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(rowButton(page)).toBeFocused();
});

test("changing a filter keeps the old rows (dimmed) until the new ones arrive, never a skeleton", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // Hold the filtered answer until released, so the in-between state can be seen; then hand the
  // request back to the fixture's own handler (registered earlier, so it runs after this one).
  let release;
  const held = new Promise((done) => (release = done));
  await page.route(/\/api\/staff\/issues\?.*sla=at_risk/, async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/staff");
  await expect(rowButton(page)).toBeVisible();

  await page.getByRole("combobox", { name: "SLA" }).click();
  await page.getByRole("option", { name: "At risk" }).click();
  await expect(page).toHaveURL(/sla=at_risk/);
  await expect(page.locator("[aria-busy=true]")).toBeVisible();
  await expect(rowButton(page)).toBeVisible();
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
  release();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
});

test("Clear filters only shows when a filter is set, and resets the URL", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/staff");
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);
  await page.goto("/staff?sla=breached&category=pothole");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);
});

test("J and K move between rows and Enter opens the focused one", async ({ page, api }) => {
  const second = { ...STAFF_ROW, ticketId: "NIV-2026-000043", title: "Broken streetlight" };
  api.answers.staffIssues = [200, { items: [STAFF_ROW, second], nextCursor: null }];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/staff");
  const rows = page.locator("[data-queue-row]");
  await expect(rows).toHaveCount(2);
  await page.keyboard.press("j");
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press("j");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: STAFF_ROW.title })).toBeVisible();
});

test("staff take an issue, then Assigned to me asks the server for their own (M6-ASSIGNEE)", async ({
  page,
  api,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const owned = {
    ...STAFF_ROW,
    version: STAFF_ROW.version + 1,
    assignee: { id: STAFF_ME.id, name: STAFF_ME.name },
  };
  api.answers.writes.assignee = [200, owned];
  await page.goto("/staff");
  await rowButton(page).click();
  const drawer = page.getByRole("dialog", { name: STAFF_ROW.title });
  await expect(drawer.getByText("Nobody yet")).toBeVisible();

  api.answers.staffIssues = [200, { items: [owned], nextCursor: null }];
  await drawer.getByRole("button", { name: "Take this" }).click();
  await expect(page.getByText("It's yours now.")).toBeVisible();
  const sent = api.requests.findLast((r) => r.method === "PATCH" && r.url.endsWith("/assignee"));
  expect(JSON.parse(sent.body)).toEqual({ assigneeId: STAFF_ME.id, version: STAFF_ROW.version });
  await expect(drawer.getByRole("button", { name: "Take this" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("combobox", { name: "Owner" }).click();
  await page.getByRole("option", { name: "Assigned to me" }).click();
  await expect(page).toHaveURL(/assignee=me/);
  await expect
    .poll(() =>
      api.requests.some(
        (r) => r.url.includes("/api/staff/issues?") && r.url.includes("assignee=me"),
      ),
    )
    .toBe(true);
  await expect(page.getByRole("cell", { name: STAFF_ME.name })).toBeVisible();
});
