import { expect, test } from "@playwright/test";

const PAGES = ["/", "/tasks", "/focus", "/planner", "/analytics", "/settings"];

test("keyboard shortcuts and the collapsing sidebar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.getByRole("dialog", { name: "New task" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/focus/);
  await page.keyboard.press("/");
  await expect(page.getByLabel("Search tasks")).toBeFocused();
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
});

for (const width of [360, 768, 1280]) {
  test(`no sideways scrolling or console errors at ${width}px`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    page.on("pageerror", (error) => problems.push(error.message));
    await page.setViewportSize({ width, height: 800 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    expect(problems).toEqual([]);
  });
}

test("sends nothing to other servers", async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("http") && !url.startsWith(baseURL ?? "")) outside.push(url);
  });
  for (const path of PAGES) await page.goto(path);
  expect(outside).toEqual([]);
});

test("chart labels stay on one line", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 5, 10, 9, 0, 0) });
  await page.goto("/focus");
  await page.getByRole("button", { name: "Start focus" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.clock.fastForward("30:00");
  await expect(page.getByRole("region", { name: "Session history" })).toContainText("Completed");
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/analytics");
    // The default two-hour goal puts a 1h 30m tick on the axis.
    const label = page.locator(".recharts-cartesian-axis-tick-label text").filter({ hasText: /1h\s*30m/ });
    await expect(label.first()).toBeVisible();
    await expect(label.first().locator("tspan")).toHaveCount(1);
  }
});
