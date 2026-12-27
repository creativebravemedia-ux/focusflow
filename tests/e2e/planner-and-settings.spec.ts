import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { addFirstTask } from "./helpers";

test("plans a day and keeps it", async ({ page }) => {
  await addFirstTask(page, "Call the bank");
  await page.goto("/planner");
  await page.getByRole("button", { name: "Plan Call the bank" }).click();
  await page.getByLabel("Start time for Call the bank").fill("10:30");
  await page.getByRole("button", { name: "Top priority: Call the bank" }).click();
  await page.getByLabel("Minutes for this day").fill("90");
  await page.getByLabel("Minutes for this day").press("Enter");
  await expect(page.getByText("1 of 3")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("list", { name: "Scheduled tasks" })).toContainText("Call the bank");
  await expect(page.getByLabel("Start time for Call the bank")).toHaveValue("10:30");
  await expect(page.getByLabel("Minutes for this day")).toHaveValue("90");
  await expect(page.getByText("1 of 3")).toBeVisible();

  await page.getByRole("button", { name: "Next day" }).click();
  await expect(page.getByRole("heading", { name: "Tomorrow" })).toBeVisible();
  await page.getByRole("button", { name: /Bring over 1 unfinished/ }).click();
  await expect(page.getByRole("list", { name: "Planned tasks" })).toContainText("Call the bank");
});

test("exports, clears and imports", async ({ page }) => {
  await addFirstTask(page, "Precious task");
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const file = await (await downloading).path();
  expect(JSON.parse(await readFile(file, "utf8")).data.tasks).toHaveLength(1);

  await page.getByRole("button", { name: "Clear all data" }).click();
  const confirm = page.getByRole("alertdialog").getByRole("button", { name: "Clear all data" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.click();
  await expect(page.getByText("All data on this device was cleared")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Start with one thing")).toBeVisible();

  await page.goto("/settings");
  await page
    .getByLabel("Backup file")
    .setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByText("This is not a FocusFlow backup.")).toBeVisible();
  await page
    .getByLabel("Backup file")
    .setInputFiles({ name: "b.json", mimeType: "application/json", buffer: await readFile(file) });
  await page.getByRole("button", { name: "Merge" }).click();
  await expect(page.getByText("Backup imported")).toBeVisible();
  await page.goto("/tasks");
  await expect(page.getByRole("list", { name: "Tasks" })).toContainText("Precious task");
});

test("follows the system theme first, then the saved choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings");
  const html = page.locator("html");
  await expect(html).toHaveClass(/dark/);
  await page.getByText("Light", { exact: true }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(html).not.toHaveClass(/dark/);
});

test("rejects bad numbers and applies good ones to the timer", async ({ page }) => {
  await page.goto("/settings");
  const length = page.getByLabel("Focus session (minutes)");
  await length.fill("0");
  await length.press("Enter");
  await expect(page.getByText("Enter 1 minutes or more.")).toBeVisible();
  await length.fill("50");
  await length.press("Enter");
  await expect(page.getByText("Enter 1 minutes or more.")).toBeHidden();
  await page.getByRole("link", { name: "Focus", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveText("50:00");
});

test("asks for notification permission only on request", async ({ page }) => {
  // Headless Chromium always denies notifications, so stand in for the browser's prompt.
  await page.addInitScript(() => {
    let requests = 0;
    class FakeNotification {
      static permission = "default";
      static requestPermission() {
        requests += 1;
        document.documentElement.dataset.requests = String(requests);
        FakeNotification.permission = "granted";
        return Promise.resolve("granted");
      }
    }
    Object.defineProperty(window, "Notification", { value: FakeNotification });
  });
  await page.goto("/settings");
  const toggle = page.getByRole("switch", { name: "Show a browser notification" });
  await expect(toggle).not.toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-requests");
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-requests", "1");
});
