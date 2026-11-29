// Step 14 + v5: LCP < 2.0 s and CLS < 0.05 on Home, Report and the queue (UI.md §10), and the INP check (INP < 150 ms) for the two interactions the plan names: typing a pincode and
// opening the staff drawer. Reads the browser's Event Timing entries (what INP is built from) on the production
// bundle. Opt-in, since timings depend on the machine: `PERF=1 npx playwright test perf`.
import { STAFF_ME, expect, test } from "./fixtures.js";

test.skip(process.env.PERF !== "1", "perf checks run only with PERF=1");

// Every interaction's longest event (input delay + processing + paint), as INP counts it.
const observe = () => {
  window.__interactions = new Map();
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.interactionId) continue;
      const prev = window.__interactions.get(e.interactionId) ?? 0;
      window.__interactions.set(e.interactionId, Math.max(prev, e.duration));
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
};
const worst = (page) =>
  page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 300)); // entries are delivered after the next paint
    return Math.max(0, ...window.__interactions.values());
  });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(observe);
  // The phone project runs with the CPU slowed 4x, roughly a mid-range Android (Lighthouse's mobile setting).
  if (test.info().project.name === "mobile") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
});

test("typing a pincode stays under 150 ms per key", async ({ page }) => {
  await page.goto("/");
  // Home leads with location (FE-5); the pincode boxes are one tap away.
  await page.getByRole("button", { name: "Type a pincode instead" }).click();
  await page.getByRole("textbox").first().click();
  // The tap that revealed the boxes is not what this test measures.
  await page.evaluate(() => window.__interactions.clear());
  await page.keyboard.type("144601", { delay: 60 });
  const ms = await worst(page);
  console.log(`pincode typing: worst interaction ${ms} ms (${test.info().project.name})`);
  expect(ms).toBeLessThan(150);
});

test("opening the staff drawer stays under 150 ms", async ({ page, api }) => {
  api.answers.me = STAFF_ME;
  await page.goto("/staff");
  await page
    .getByRole("button", { name: /Deep pothole/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const ms = await worst(page);
  console.log(`staff drawer: worst interaction ${ms} ms (${test.info().project.name})`);
  expect(ms).toBeLessThan(150);
});

// LCP and CLS as the browser reports them (largest-contentful-paint, layout-shift without recent input).
const observeLoad = () => {
  window.__lcp = 0;
  window.__cls = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__lcp = e.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: "layout-shift", buffered: true });
};

const LOAD_PAGES = [
  { name: "Home", path: "/" },
  { name: "Report", path: "/report" },
  { name: "Queue", path: "/staff", setup: (api) => (api.answers.me = STAFF_ME) },
];

for (const p of LOAD_PAGES) {
  test(`${p.name}: LCP under 2.0 s and CLS under 0.05`, async ({ page, api }) => {
    p.setup?.(api);
    await page.addInitScript(observeLoad);
    await page.goto(p.path);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    // LCP stops updating at the first input; read it after the page has settled.
    const { lcp, cls } = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 500));
      return { lcp: window.__lcp, cls: window.__cls };
    });
    console.log(
      `${p.name}: LCP ${Math.round(lcp)} ms, CLS ${cls.toFixed(3)} (${test.info().project.name})`,
    );
    expect(lcp).toBeLessThan(2000);
    expect(cls).toBeLessThan(0.05);
  });
}
