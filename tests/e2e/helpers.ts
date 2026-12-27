import { expect, type Page } from "@playwright/test";

/** Adds the first task through the welcome form. */
export async function addFirstTask(page: Page, title: string) {
  await page.goto("/");
  await page.getByLabel("What needs doing today?").fill(title);
  await page.getByRole("button", { name: "Add my first task" }).click();
  await expect(page.getByRole("list", { name: "Today's tasks" })).toContainText(title);
}
