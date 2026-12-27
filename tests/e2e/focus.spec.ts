import { expect, test } from "@playwright/test";
import { addFirstTask } from "./helpers";

const NINE = new Date(2026, 5, 10, 9, 0, 0);

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NINE });
});

test("keeps time through a refresh, and pause excludes time", async ({ page }) => {
  await page.goto("/focus");
  const clock = page.getByRole("timer");
  await expect(clock).toHaveText("25:00");
  await page.getByRole("button", { name: "Start focus" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  await page.clock.fastForward("10:00");
  await expect(clock).toHaveText(/^1[45]:\d\d$/);
  await page.reload();
  await expect(clock).toHaveText(/^1[45]:\d\d$/);

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Paused")).toBeVisible();
  const paused = await clock.textContent();
  await page.clock.fastForward("30:00");
  await expect(clock).toHaveText(paused ?? "");
  await page.getByRole("button", { name: "Resume" }).click();

  await page.getByRole("button", { name: "End early" }).click();
  await expect(page.getByText("Ended early", { exact: false })).toBeVisible();
  await expect(page.getByText(/^10m of 2h/)).toBeVisible();
});

test("records completion at the right time after hours asleep", async ({ page }) => {
  await addFirstTask(page, "Deep work");
  await page.getByRole("button", { name: "Focus on Deep work" }).click();
  await expect(page).toHaveURL(/focus/);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  // Fires due timers at most once, the way a sleeping computer does.
  await page.clock.fastForward("05:00:00");
  await expect(page.getByText("Focus session complete")).toBeVisible();
  const history = page.getByRole("region", { name: "Session history" });
  await expect(history).toContainText("Deep work");
  await expect(history).toContainText(/Completed, 9:00\sAM to 9:25\sAM/);
  await expect(page.getByRole("button", { name: "Start short break" })).toBeVisible();

  await page.goto("/analytics");
  await expect(page.getByText("Focus this week").locator("..")).toContainText("25m");
  await page.goto("/");
  await expect(page.getByText("focused of your 2h goal").locator("..")).toContainText("25m");
});

test("finishes while the app is closed", async ({ page }) => {
  await page.goto("/focus");
  await page.getByRole("button", { name: "Start focus" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.goto("about:blank");
  await page.clock.fastForward("40:00");
  await page.goto("/");
  await expect(page.getByText("focused of your 2h goal").locator("..")).toContainText("25m");
});

test("reset discards the time but keeps a record", async ({ page }) => {
  await page.goto("/focus");
  await page.getByRole("button", { name: "Start focus" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.clock.fastForward("05:00");
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Discard session" }).click();
  await expect(page.getByRole("region", { name: "Session history" })).toContainText("Discarded");
  await expect(page.getByText(/^0m of 2h/)).toBeVisible();
});
