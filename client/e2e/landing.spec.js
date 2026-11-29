// The public landing page (UI.md §5.1, §6): honest stats, the pincode slip, and a first screen that
// shows what matters on a small phone.
import { PIN, expect, test } from "./fixtures.js";

const stats = (page) => page.getByRole("region", { name: "Reports at a glance" });

// Review m11: no empty section with an h2 for one sentence; the line closes "How it works" instead.
test("before the first report, one sentence closes How it works, with no stats section", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "How it works" })).toContainText(
    "Counts appear here once the first reports are in.",
  );
  await expect(stats(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Reports at a glance" })).toHaveCount(0);
});

test("with reports, the stats are four tiles", async ({ page, api }) => {
  api.answers.stats = [
    200,
    { totalReports: 6, resolved: 3, medianResolutionHours: 20, openByCategory: { pothole: 3 } },
  ];
  await page.goto("/");
  await expect(stats(page).getByRole("listitem")).toHaveCount(4);
  await expect(stats(page)).toContainText("Issues reported");
});

test("a served pincode shows its area, then Report in opens the wizard with it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Type a pincode instead" }).click();
  await page.getByRole("textbox", { name: "Your pincode", exact: true }).fill(PIN);
  await expect(page.getByText(/Kapurthala, Punjab/)).toBeVisible();
  await page.getByRole("button", { name: `Report in ${PIN}` }).click();
  await expect(page).toHaveURL(new RegExp(`/report\\?pincode=${PIN}`));
});

test("with reduced motion, every section is visible at once, below the fold too", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "How it works" })).toHaveCSS("opacity", "1");
});

test("at 360x740 the headline and Report a problem here are on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Report a problem here" })).toBeInViewport();
});

test("tapping an open issue shows its progress, then All issues goes back", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: /Overflowing bin near the market/ })
    .first()
    .click();
  const view = page.getByRole("article", { name: "Overflowing bin near the market" });
  await expect(view.getByRole("list", { name: "Progress" })).toBeVisible();
  await expect(view.getByText("Reported by a resident")).toBeVisible();
  await view.getByRole("button", { name: "All issues" }).click();
  await expect(
    page.getByRole("heading", { name: "Latest open issues across India" }).first(),
  ).toBeVisible();
});

// Regression: with a pincode in the box, tapping an issue opened nothing (the pincode effect cleared the
// selection on every render).
test("with a pincode chosen, tapping an open issue still shows its progress", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Type a pincode instead" }).click();
  await page.getByRole("textbox", { name: "Your pincode", exact: true }).fill(PIN);
  await expect(page.getByText(/Kapurthala, Punjab/)).toBeVisible();
  await page
    .getByRole("button", { name: /Overflowing bin near the market/ })
    .first()
    .click();
  const view = page.getByRole("article", { name: "Overflowing bin near the market" });
  await expect(view.getByRole("list", { name: "Progress" })).toBeVisible();
});
