import { expect, test } from "@playwright/test";

// The service worker precaches the app shell and caches the training data,
// so a returning visitor can load the dashboard offline.
test.use({ serviceWorkers: "allow" });

test("loads offline after the first visit", async ({ page, context }, info) => {
  test.skip(info.project.name !== "desktop", "one browser is enough for SW behaviour");
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Weekly volume" })).toBeVisible();
  // No warm-up reload: the data file from this first visit must be cached.
  await page.waitForFunction(async () => {
    if (!navigator.serviceWorker.controller) return false;
    const cache = await caches.open("training-data");
    return (await cache.keys()).some((r) => r.url.endsWith("/data/training-data.json"));
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Weekly volume" })).toBeVisible();
  // Links shared with a query string must open offline too.
  await page.goto("./?ref=offline-test");
  await expect(page.getByRole("heading", { name: "Weekly volume" })).toBeVisible();
  await context.setOffline(false);
});
