import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const consoleProblems = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  consoleProblems.set(page, problems);
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Service Worker registration blocked")) problems.push(m.text());
  });
});

test.afterEach(async ({ page }) => {
  expect(consoleProblems.get(page), "console errors").toEqual([]);
});

async function openDashboard(page: Page, query = "") {
  await page.goto(`./${query ? `#/?${query}` : ""}`);
  await expect(page.getByRole("heading", { name: "Weekly volume" })).toBeVisible();
}

test("renders every section from the training data", async ({ page }) => {
  await openDashboard(page);
  // Name and photo are dev-server only; production shows siteConfig.publicName.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My training");
  await expect(page.getByText("Demo Athlete")).toHaveCount(0);
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.getByText("Demo data", { exact: true })).toBeVisible();
  for (const name of [
    "Every day",
    "Weekly volume",
    "Consistency",
    "Year on year",
    "When I train",
    "Records",
    "Distribution",
    "Gear",
    "Latest activities",
  ]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  // Route art is dev-server only: never in a production build, even though
  // this test build's mock data file contains routes.
  await expect(page.getByRole("heading", { name: "Route art" })).toHaveCount(0);
  await expect(page.getByText("Latest outing")).toHaveCount(0);
  await expect(page.getByText("Powered by Strava")).toBeVisible();
});

test("has no horizontal overflow", async ({ page }) => {
  await openDashboard(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("sport and period filters update the URL and every section", async ({ page }) => {
  await openDashboard(page);
  const sportGroup = page.getByRole("radiogroup", { name: "Sport" });
  await sportGroup.getByRole("radio", { name: /^Ride/ }).click();
  await expect(page).toHaveURL(/sport=ride/);
  await expect(page.getByText(/^Ride · Last 12 months$/i)).toBeVisible();
  // Run-only sections disappear for rides
  await expect(page.getByRole("heading", { name: "Fastest runs" })).toHaveCount(0);

  const year = String(new Date().getFullYear() - 1);
  await page.getByLabel("Time period").selectOption(year);
  await expect(page).toHaveURL(new RegExp(`period=${year}`));
  await expect(page.getByText(new RegExp(`^Ride · ${year}$`, "i"))).toBeVisible();

  // State survives a reload (shareable URLs)
  await page.reload();
  await expect(page.getByLabel("Time period")).toHaveValue(year);
  await expect(sportGroup.getByRole("radio", { name: /^Ride/ })).toHaveAttribute("aria-checked", "true");
});

test("ignores junk query params", async ({ page }) => {
  await openDashboard(page, "sport=<script>&period=1066");
  await expect(page.getByRole("radiogroup", { name: "Sport" }).getByRole("radio", { name: /^All/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByLabel("Time period")).toHaveValue("rolling");
});

test("units toggle converts distances and persists", async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator("main").getByText(/^km$/).first()).toBeVisible();
  await page.getByRole("radiogroup", { name: "Units" }).getByRole("radio", { name: "mi" }).click();
  await expect(page.locator("section").filter({ hasText: "Everything" }).getByText(/^mi$/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radiogroup", { name: "Units" }).getByRole("radio", { name: "mi" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("every chart has a table view", async ({ page }) => {
  await openDashboard(page);
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Weekly volume" }) });
  await card.getByRole("radio", { name: "Table" }).click();
  const table = card.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Week of" })).toBeVisible();
  expect(await table.getByRole("row").count()).toBeGreaterThan(40);
});

test("charts are keyboard accessible", async ({ page }) => {
  await openDashboard(page);
  const chart = page.getByRole("img", { name: /Weekly distance/ });
  await chart.focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("status").filter({ hasText: "Week of" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status").filter({ hasText: "Week of" })).toHaveCount(0);
});

test("heatmap starts scrolled to the most recent weeks", async ({ page }) => {
  await openDashboard(page);
  const scroller = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Every day" }) })
    .locator(".overflow-x-auto");
  const { scrollLeft, scrollWidth, clientWidth } = await scroller.evaluate((el) => ({
    scrollLeft: el.scrollLeft,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(scrollLeft + clientWidth).toBeGreaterThanOrEqual(scrollWidth - 1);
});

test("theme toggle switches and persists", async ({ page }) => {
  await openDashboard(page);
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click();
  const after = before === "dark" ? "light" : "dark";
  await expect(html).toHaveAttribute("data-theme", after);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", after);
});

test("journal route works with hash routing", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("link", { name: "Journal" }).click();
  await expect(page).toHaveURL(/#\/journal$/);
  await expect(page.getByRole("heading", { name: "Notes from the build" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(7);
  await page.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/#\/about$/);
  await expect(page.getByRole("heading", { name: "About this site" })).toBeVisible();
  await page.goto("./#/no-such-page");
  await expect(page.getByRole("heading", { name: "Wrong turn" })).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`has no detectable accessibility violations (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openDashboard(page);
    await page.waitForTimeout(800); // let entrance animations settle before contrast checks
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

test("recovers when a deploy has replaced a lazy-loaded page", async ({ page }) => {
  // The first request for the Journal chunk fails, as it does when the page
  // still runs a build whose files a deploy has deleted.
  let failed = false;
  await page.route(/\/assets\/Journal-[^/]+\.js$/, (route) => {
    if (failed) return route.continue();
    failed = true;
    return route.fulfill({ status: 404, body: "" });
  });
  await openDashboard(page);
  await page.getByRole("link", { name: "Journal" }).click();
  await expect(page.getByRole("heading", { name: "Notes from the build" })).toBeVisible();
  expect(failed).toBe(true);
  // The 404 and the failed import are expected; don't fail on their console errors.
  consoleProblems.set(page, []);
});

test("a data error doesn't leak onto other pages", async ({ page }) => {
  await page.route("**/data/training-data.json", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "No training data yet" })).toBeVisible();
  await page.getByRole("link", { name: "Journal" }).click();
  await expect(page.getByRole("heading", { name: "Notes from the build" })).toBeVisible();
  // The 404 response above is expected; don't fail on its console error.
  consoleProblems.set(page, []);
});

test("heatmap tooltip never widens the page while scrolling", async ({ page }) => {
  await openDashboard(page);
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Every day" }) });
  const scroller = card.locator(".overflow-x-auto");
  const cell = card.locator("svg rect").last();
  await cell.dispatchEvent("pointerdown", { pointerType: "touch" });
  await scroller.evaluate((el) => {
    el.scrollLeft = Math.max(0, el.scrollLeft - 300);
  });
  await page.waitForTimeout(100);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("heatmap keyboard navigation starts on a real day", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("img", { name: /Calendar heatmap/ }).focus();
  await page.keyboard.press("Home");
  await expect(page.getByRole("status")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("status")).toBeVisible();
});

test("opts out of search indexing and AI crawlers", async ({ page, request }) => {
  await openDashboard(page);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const robots = await request.get("./robots.txt");
  expect(robots.ok()).toBe(true);
  const text = await robots.text();
  for (const bot of ["GPTBot", "OAI-SearchBot", "Google-Extended", "CCBot"]) expect(text).toContain(`User-agent: ${bot}`);
});
