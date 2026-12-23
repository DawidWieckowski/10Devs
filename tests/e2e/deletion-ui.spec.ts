import { test, expect } from "./fixtures";
test.use({ storageState: "playwright/.auth/deletion.json", accountIndex: 3 });

test("invoice deletion review preserves period history and restores the same read-only snapshot", async ({
  page,
  sources,
}) => {
  await page.goto(`/contracts/${sources.first}`);
  await page
    .getByRole("region", { name: "First invoice" })
    .getByRole("link", { name: "Open invoice", exact: true })
    .click();
  const original = page.url();
  await page.getByRole("link", { name: "Delete invoice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Review invoice deletion", exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("period reservation");
  await expect(page.getByRole("note")).toContainText("Future contract billing continues unchanged");
  await page.getByRole("link", { name: "Back to invoice", exact: true }).click();
  await expect(page).toHaveURL(original);
  await expect(page.getByText("Unapproved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Delete invoice", exact: true }).click();
  await page.getByRole("button", { name: "Confirm deletion", exact: true }).click();
  await expect(page).toHaveURL(original);
  await page.reload();
  await expect(page.getByText("Deleted", { exact: true })).toBeVisible();
  await expect(page.getByText(`${sources.marker}-A`, { exact: true })).toBeVisible();
  for (const name of [
    "Edit invoice",
    "Review approval",
    "Preview regeneration",
    "Cancel and replace invoice",
    "Delete invoice",
  ])
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Back to contract", exact: true }).click();
  const first = page.getByRole("region", { name: "First invoice" });
  await expect(first.getByText("Deleted", { exact: true })).toBeVisible();
  await first.getByRole("link", { name: "Open invoice", exact: true }).click();
  await expect(page).toHaveURL(original);
  await page.getByRole("link", { name: "Restore invoice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Review invoice restoration", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm restoration", exact: true }).click();
  await expect(page).toHaveURL(original);
  await expect(page.getByText("Unapproved", { exact: true })).toBeVisible();
  await expect(page.getByText(`${sources.marker}-A`, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit invoice", exact: true })).toBeVisible();
});
