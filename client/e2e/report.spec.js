// The M1 report flow end to end in a real browser, against the fake backend in fixtures.js (ADR 0003).
import { CREATED, PIN, expect, test } from "./fixtures.js";
import {
  fillDetails,
  liveStatus,
  map,
  nextButton,
  pins,
  tabTo,
  tapMap,
  tapOutside,
  toDetailsStep,
  toMapStep,
} from "./steps.js";

const submit = (page) => page.getByRole("button", { name: "Submit report" });
const counterfoil = (page) => page.getByRole("heading", { name: "Report submitted" });

test("happy path: pincode, pin, details and a photo give a counterfoil; Copy works", async ({
  page,
  context,
  api,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await toDetailsStep(page);
  await fillDetails(page);
  await submit(page).click();

  await expect(counterfoil(page)).toBeVisible();
  await expect(page.getByText(CREATED.ticketId)).toBeVisible();
  await expect(page.getByText("Roads")).toBeVisible();
  // 11:30 UTC is 5:00 PM IST, although this browser's clock is set to London.
  await expect(page.getByText(/^3 Dec( 2026)?, 5:00 PM$/)).toBeVisible();
  await page.getByRole("button", { name: `Copy ticket ID ${CREATED.ticketId}` }).click();
  await expect(page.getByText("Ticket ID copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CREATED.ticketId);

  const [sent] = api.requests.filter((r) => r.method === "POST" && r.path === "/api/issues");
  expect(JSON.parse(sent.body)).toMatchObject({
    pincode: PIN,
    category: "pothole",
    title: "Deep pothole",
    photos: ["nivaran/development/reports/e2e-photo"],
  });
});

test("an unknown pincode offers the waitlist, and joining confirms", async ({ page }) => {
  await page.goto("/report");
  await page.getByLabel("Your pincode").fill("999999");
  await expect(page.getByText(/We couldn't find 999999/)).toBeVisible();
  await expect(nextButton(page)).toBeDisabled();
  await page.getByLabel("Your email").fill("asha@example.com");
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(page.getByText("You're on the waitlist for 999999")).toBeVisible();
});

test("a pin outside the area is refused and announced; a dragged pin snaps back", async ({
  page,
}) => {
  await toMapStep(page);
  await tapOutside(page);
  await expect(liveStatus(page)).toContainText(`This spot is outside pincode ${PIN}`);
  await expect(liveStatus(page)).toHaveAttribute("aria-live", "polite");
  await expect(pins(page)).toHaveCount(0);
  await expect(nextButton(page)).toBeDisabled();

  // Place it inside, then drag it out: it returns to where it was.
  await tapMap(page, 0.5, 0.5);
  const before = await pins(page).boundingBox();
  const box = await map(page).boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height - 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10, box.y + box.height - 10, { steps: 8 });
  await page.mouse.up();
  await expect(liveStatus(page)).toContainText("outside pincode");
  await expect.poll(async () => (await pins(page).boundingBox()).x).toBeCloseTo(before.x, 0);
});

test("a 422 OUTSIDE_PINCODE on submit returns to the map with the message", async ({
  page,
  api,
}) => {
  api.answers.issues = [
    422,
    { error: { code: "OUTSIDE_PINCODE", message: `That spot is outside pincode ${PIN}.` } },
  ];
  await toDetailsStep(page);
  await fillDetails(page, { photo: false });
  await submit(page).click();
  await expect(page.getByText("Step 2 of 3: Place the pin")).toBeVisible();
  await expect(liveStatus(page)).toContainText(`This spot is outside pincode ${PIN}`);
});

test("a double click on Submit sends exactly one POST /api/issues", async ({ page, api }) => {
  api.answers.issuesDelayMs = 800; // keep the first request open while the second click lands
  await toDetailsStep(page);
  await fillDetails(page, { photo: false });
  await submit(page).dblclick();
  await expect(counterfoil(page)).toBeVisible();
  expect(api.count("POST", "/api/issues")).toBe(1);
});

test("a photo over 5 MB that can't be shrunk is refused in the browser, with no upload", async ({
  page,
  api,
}) => {
  await toDetailsStep(page);
  // HEIC: Chromium can't decode it, so it can't be resized and its real size counts.
  await page.getByLabel("Add a photo").setInputFiles({
    name: "big.heic",
    mimeType: "image/heic",
    buffer: Buffer.alloc(6 * 1024 * 1024, 1),
  });
  await expect(page.getByText("This photo is over 5 MB.", { exact: false })).toBeVisible();
  await expect(submit(page)).toBeDisabled();
  expect(api.count("POST", "/api/uploads/sign")).toBe(0);
  expect(api.count("POST", "cloudinary.com")).toBe(0);
});

test("a refresh on step 3 restores the pincode, pin and text, but not photos", async ({ page }) => {
  await toDetailsStep(page);
  await fillDetails(page);
  await page.reload();

  await expect(page.getByText("Step 3 of 3: Photo and details")).toBeVisible();
  await expect(page.getByLabel("Short title")).toHaveValue("Deep pothole");
  await expect(page.getByLabel("What's wrong, and where exactly?")).toHaveValue(/deep pothole/);
  await expect(page.getByRole("radio", { name: "Pothole or broken road" })).toBeChecked();
  await expect(page.getByText(PIN, { exact: true })).toBeVisible();
  await expect(page.getByText("0 uploaded")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(pins(page)).toHaveCount(1); // the saved pin is back on the map
});

test("keyboard only: pincode, then the pin placed with Enter and nudged with arrows", async ({
  page,
  api,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard path; the phone project covers touch");
  await page.goto("/report");
  await tabTo(page, page.getByLabel("Your pincode"));
  await page.keyboard.type(PIN);
  await expect(page.getByText("Kapurthala, Punjab")).toBeVisible();
  await tabTo(page, nextButton(page));
  await page.keyboard.press("Enter");

  await expect(page.getByText("Step 2 of 3: Place the pin")).toBeVisible();
  await tabTo(page, map(page));
  await page.keyboard.press("Enter"); // drops the pin at the map's centre
  await expect(pins(page)).toHaveCount(1);
  await tabTo(page, pins(page));
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await tabTo(page, nextButton(page));
  await page.keyboard.press("Enter");

  await expect(page.getByText("Step 3 of 3: Photo and details")).toBeVisible();
  const check = api.requests.find((r) => r.path.endsWith("/check-point"));
  const { lat, lng } = JSON.parse(check.body);
  // Centre of the 144601 circle (31.38) plus two 0.0002° nudges north.
  expect(lat).toBeGreaterThan(31.3802);
  expect(lat).toBeLessThan(31.3806);
  expect(lng).toBeCloseTo(75.38, 3);
});

test("Start over discards the uploaded photo in one request and returns to an empty step 1", async ({
  page,
  api,
}) => {
  await toDetailsStep(page);
  await fillDetails(page);
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();

  await expect(page).toHaveURL(/\/report\?step=1$/);
  await expect(page.getByRole("textbox", { name: "Your pincode", exact: true })).toHaveValue("");
  const discards = api.requests.filter((r) => r.path === "/api/uploads/discard");
  expect(discards).toHaveLength(1);
  expect(JSON.parse(discards[0].body)).toEqual({
    publicIds: ["nivaran/development/reports/e2e-photo"],
  });
});

test("a disabled Next says why", async ({ page }) => {
  await page.goto("/report");
  await page.getByRole("textbox", { name: "Your pincode", exact: true }).fill("1446");
  await expect(nextButton(page)).toBeDisabled();
  await expect(nextButton(page)).toHaveAccessibleDescription("Enter all 6 digits to continue.");
});

test("at 360 the Back/Next bar sits just above the bottom bar on every step", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  // The footer's bottom edge meets the bottom bar's top edge (both fixed), on all three steps.
  const footerOnBar = () =>
    page.evaluate(() => {
      const footer = document.querySelector('[data-slot="wizard-footer"]').getBoundingClientRect();
      const bar = document.querySelector('[data-slot="bottom-bar"]').getBoundingClientRect();
      return Math.abs(footer.bottom - bar.top) <= 1;
    });
  await page.goto(`/report?pincode=${PIN}`);
  await expect(page.getByText("Kapurthala, Punjab")).toBeVisible();
  expect(await footerOnBar()).toBe(true);
  await nextButton(page).click();
  await expect(map(page)).toBeVisible();
  expect(await footerOnBar()).toBe(true);
  await tapMap(page, 0.5, 0.5);
  await nextButton(page).click();
  await expect(page.getByLabel("Short title")).toBeVisible();
  expect(await footerOnBar()).toBe(true);
});

test("Start over shows only once there is a draft to throw away", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start over" })).toHaveCount(0);
  await toMapStep(page);
  await expect(page.getByRole("button", { name: "Start over" })).toBeVisible();
});

// Review m8/m9: the wizard header and the receipt.
test("the receipt has one h1, and at 375 the ticket ID and Copy share a line", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await toDetailsStep(page);
  await fillDetails(page);
  await submit(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Report submitted");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(counterfoil(page)).toHaveCount(1);
  const id = await page.getByText(CREATED.ticketId).boundingBox();
  const copy = await page
    .getByRole("button", { name: `Copy ticket ID ${CREATED.ticketId}` })
    .boundingBox();
  // Same line: their vertical extents overlap.
  expect(copy.y).toBeLessThan(id.y + id.height);
  expect(copy.y + copy.height).toBeGreaterThan(id.y);
});

test("'Step 3 of 3' shows above the step on phones and hides where the full strip shows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await toDetailsStep(page);
  await expect(page.getByText("Step 3 of 3", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(page.getByText("Step 3 of 3", { exact: true })).toBeHidden();
});

test("an open issue of the same kind nearby can be supported instead of filing a duplicate", async ({
  page,
  api,
}) => {
  const near = {
    ticketId: "NIV-2026-000042",
    title: "Pothole by the bus stand",
    status: "assigned",
    distanceM: 40,
  };
  api.answers.nearby = [200, { items: [near] }];
  api.answers.writes.support = [200, { ticketId: near.ticketId, supportCount: 4, supported: true }];
  await toDetailsStep(page);
  await page.getByText("Pothole or broken road").click();
  await expect(page.getByRole("heading", { name: "Already reported nearby" })).toBeVisible();
  await page.getByRole("button", { name: "Add my support" }).click();
  await expect(page.getByRole("heading", { name: "Support added" })).toBeVisible();
  expect(api.count("POST", `/api/issues/${near.ticketId}/support`)).toBe(1);
  // count() matches substrings, so the one POST seen under /api/issues is the support itself.
  expect(api.count("POST", "/api/issues")).toBe(1);
});

test("Pick on the map: the pin stays in the middle, street zoom unlocks it, and the spot moves on to step 2", async ({
  page,
  api,
}) => {
  await page.goto("/report");
  await page.getByRole("button", { name: "Pick on the map" }).click();
  const dialog = page.getByRole("dialog", { name: "Move the map to the problem" });
  const use = dialog.getByRole("button", { name: "Use this spot" });
  await expect(use).toBeDisabled();
  await expect(dialog.getByText("Zoom in to street level to pick the exact spot.")).toBeVisible();
  const zoomIn = dialog.getByRole("button", { name: "Zoom in" });
  // One zoom at a time: Leaflet ignores a click that lands mid-animation.
  for (let i = 0; i < 20 && (await use.isDisabled()); i += 1) {
    await zoomIn.click();
    await expect(dialog.locator(".leaflet-zoom-anim")).toHaveCount(0);
  }
  await expect(use).toBeEnabled();
  await use.click();
  // As with "Use my location": on to step 2 in that pincode. (The pin is kept there only when the spot is
  // inside the pincode's area; the fake locate answer is Kapurthala whatever the spot, so not here.)
  await expect(page.getByText("Step 2 of 3: Place the pin")).toBeVisible();
  const sent = JSON.parse(api.requests.findLast((r) => r.url.includes("/pincodes/locate")).body);
  expect(Object.keys(sent).sort()).toEqual(["lat", "lng"]);
});

test("the receipt and then the ticket both open at the top of the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await toDetailsStep(page);
  await fillDetails(page, { photo: false });
  await submit(page).scrollIntoViewIfNeeded();
  await submit(page).click();
  await expect(counterfoil(page)).toBeVisible();
  // The receipt replaces the form on the same address, so it must reset the scroll itself.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Track this issue" }).click();
  await expect(page).toHaveURL(/\/issues\/NIV-/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
