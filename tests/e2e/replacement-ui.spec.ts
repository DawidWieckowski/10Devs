// risk: replacement-ui (approved worker-only scope); seed: tests/e2e/seed.spec.ts.
import { test, expect } from "./fixtures";
test.use({ storageState: "playwright/.auth/replacement.json", accountIndex: 2 });

test("replacement UI preserves review, Back, confirmation and linked read-only history navigation", async ({
  page,
  sources,
}) => {
  // Start with this test's own invoice and approve it through the real UI.
  await page.goto(`/contracts/${sources.first}`);
  await page
    .getByRole("region", { name: "First invoice" })
    .getByRole("link", { name: "Open invoice", exact: true })
    .click();
  const original = page.url();
  await page.getByRole("link", { name: "Review approval", exact: true }).click();
  await page.getByRole("button", { name: "Confirm approval", exact: true }).click();
  await expect(page).toHaveURL(original);
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();

  // Review displays the actual saved customer and explains the irreversible action.
  await page.getByRole("link", { name: "Cancel and replace invoice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cancel and replace invoice", exact: true })).toBeVisible();
  await expect(page.getByText(`${sources.marker}-A`, { exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Nothing changes until you confirm");
  await page.getByRole("link", { name: "Back to invoice", exact: true }).click();
  await expect(page).toHaveURL(original);
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();

  // Confirm once; the browser must land on a different, editable successor page.
  await page.getByRole("link", { name: "Cancel and replace invoice", exact: true }).click();
  await page.getByRole("button", { name: "Confirm cancellation and replacement", exact: true }).click();
  await expect(page).not.toHaveURL(original);
  await expect(page.getByRole("link", { name: "View cancelled predecessor", exact: true })).toBeVisible();
  const successor = page.url();
  await expect(page.getByText("Unapproved", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit invoice", exact: true })).toBeVisible();

  // History links must resolve both ways; cancelled history has no edit/replacement actions.
  await page.getByRole("link", { name: "View cancelled predecessor", exact: true }).click();
  await expect(page).toHaveURL(original);
  await page.reload();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("This invoice is not editable.");
  for (const name of ["Edit invoice", "Review approval", "Preview regeneration", "Cancel and replace invoice"])
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Open replacement invoice", exact: true }).click();
  await expect(page).toHaveURL(successor);
  await expect(page.getByRole("link", { name: "View cancelled predecessor", exact: true })).toHaveAttribute(
    "href",
    new URL(original).pathname,
  );
  // The sources fixture performs asserted cleanup even after a failed UI assertion.
});
