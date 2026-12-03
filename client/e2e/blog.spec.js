// M7-REACT in a real browser (jsdom can't run NumberFlow): Helpful toggles and a vote shows the results.
import { BLOG_POLL, BLOG_POST, expect, test } from "./fixtures.js";

test("a reader presses Helpful and votes in the poll", async ({ page, api }) => {
  api.answers.blogPost = [200, { ...BLOG_POST, poll: BLOG_POLL }];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/blog/${BLOG_POST.slug}`);

  const helpful = page.getByRole("button", { name: /Helpful/ });
  await expect(helpful).toHaveAccessibleName("Helpful 4");
  api.answers.blogPost = [200, { ...BLOG_POST, poll: BLOG_POLL, helpfulCount: 5 }];
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(helpful).toHaveAccessibleName("Helpful 5");

  await page.getByRole("radio", { name: "GT Road near the bus stand" }).check();
  await page.getByRole("button", { name: "Vote" }).click();
  await expect(page.getByText("75%, 9 votes")).toBeVisible();
  await expect(page.getByText("Your vote")).toBeVisible();
  expect(errors).toEqual([]);
});
