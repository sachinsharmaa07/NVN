// M6 step 10: one ticket through both sides of the app against the fake backend. Staff take it, start
// work and mark it fixed with an after photo; the resident sees the fix and confirms. Each write answers
// with the moved ticket, so every screen reads what the last step changed.
import { ME, RESOLVED, STAFF_ME, STAFF_ROW, expect, test } from "./fixtures.js";
import { SMALL_PHOTO } from "./steps.js";

const sentBody = (api, part) =>
  JSON.parse(api.requests.findLast((r) => r.method !== "GET" && r.url.includes(part)).body);

test("staff take, start and fix a ticket; the resident sees the fix and confirms it", async ({
  page,
  api,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The one ticket, as the server would hold it.
  let row = { ...STAFF_ROW, status: "assigned", version: 1, assignee: null };
  const answer = (patch) => {
    row = { ...row, ...patch, version: row.version + 1 };
    return [200, row];
  };
  api.answers.staffIssues = () => [200, { items: [row], nextCursor: null }];
  api.answers.writes.assignee = () =>
    answer({ assignee: { id: STAFF_ME.id, name: STAFF_ME.name } });
  api.answers.writes.status = (req) => {
    const { status } = JSON.parse(req.postData());
    return answer({ status, ...(status === "resolved" && { afterPhotos: RESOLVED.afterPhotos }) });
  };

  // Staff: take it.
  api.answers.me = STAFF_ME;
  await page.goto("/staff");
  await page.getByRole("button", { name: /Deep pothole/ }).click();
  const drawer = page.getByRole("dialog", { name: STAFF_ROW.title });
  await drawer.getByRole("button", { name: "Take this" }).click();
  await expect(page.getByText("It's yours now.")).toBeVisible();
  expect(sentBody(api, "/assignee")).toEqual({ assigneeId: STAFF_ME.id, version: 1 });
  await expect(drawer.getByText(STAFF_ME.name)).toBeVisible();

  // Start work (the drawer's main button), then Mark fixed with an after photo.
  await drawer.getByRole("button", { name: "Start work" }).click();
  await drawer.getByRole("button", { name: "Save status" }).click();
  await expect(drawer.getByRole("button", { name: "Mark fixed" })).toBeVisible();
  expect(sentBody(api, "/status")).toEqual({ status: "in_progress", version: 2 });
  await drawer.getByRole("button", { name: "Mark fixed" }).click();
  await page.locator('input[type="file"]').setInputFiles(SMALL_PHOTO);
  await expect(page.getByText("Uploaded")).toBeVisible();
  await drawer.getByRole("button", { name: "Save status" }).click();
  await expect(page.getByText("Status changed to Resolved")).toBeVisible();
  expect(sentBody(api, "/status")).toMatchObject({ status: "resolved", version: 3 });

  // Resident: the ticket says fixed, with the after photo; they confirm and get the fixed moment.
  api.answers.me = ME;
  api.answers.detail = [200, { ...RESOLVED, version: row.version }];
  api.answers.writes.confirm = [200, { ...RESOLVED, status: "closed", version: row.version + 1 }];
  await page.goto(`/issues/${RESOLVED.ticketId}`);
  await expect(page.getByRole("img", { name: "Photo after the fix, photo 1" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, it's fixed" }).click();
  await expect(page.getByText("Fixed. Thanks for reporting it.")).toBeVisible();
  expect(sentBody(api, "/confirm")).toEqual({ version: row.version });
});
