import { expect, test } from "@playwright/test";
import { addFirstTask } from "./helpers";

test("first visit, then a task's whole life, surviving refreshes", async ({ page }) => {
  await addFirstTask(page, "Write outline");
  await expect(page.getByText("0 of 1 done")).toBeVisible();

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Write outline", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Write full outline");
  await dialog.getByLabel("Description").fill("Three sections");
  await dialog.getByLabel("Category").fill("Work");
  await dialog.getByText("High", { exact: true }).click();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const list = page.getByRole("list", { name: "Tasks" });
  await expect(list).toContainText("Write full outline");
  await expect(list).toContainText("High priority");
  await expect(list).toContainText("Three sections");

  await page.getByRole("checkbox", { name: "Complete Write full outline" }).click();
  await expect(page.getByText("No tasks to do")).toBeVisible();
  await page.getByText("Completed", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Reopen Write full outline" }).click();
  await page.getByText("Pending", { exact: true }).click();
  await expect(list).toContainText("Write full outline");

  await page.getByRole("button", { name: "Actions for Write full outline" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByText("Task deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No tasks to do")).toBeVisible();
});

test("search, filter, sort and validation", async ({ page }) => {
  await page.goto("/tasks");
  const add = page.getByLabel("Add a task", { exact: true });
  for (const title of ["Banana", "Apple", "Cherry"]) {
    await add.fill(title);
    await add.press("Enter");
    await expect(add).toHaveValue("");
  }
  const rows = page.getByRole("list", { name: "Tasks" }).getByRole("listitem");
  await expect(rows).toHaveCount(3);

  await page.getByRole("combobox", { name: "Sort tasks" }).click();
  await page.getByRole("option", { name: "Title A to Z" }).click();
  await expect(rows.first()).toContainText("Apple");

  await page.getByLabel("Search tasks").fill("cher");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search tasks").fill("zzz");
  await expect(page.getByText("No tasks match these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(rows).toHaveCount(3);

  await page.getByRole("combobox", { name: "Filter by priority" }).click();
  await page.getByRole("option", { name: "High" }).click();
  await expect(page.getByText("No tasks match these filters")).toBeVisible();

  await page.getByRole("button", { name: "New task" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Give the task a title.")).toBeVisible();
});
