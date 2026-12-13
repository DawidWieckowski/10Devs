// risk: copy-draft-ui (approved worker-only scope); seed exemplar for browser tests.
import { test, expect } from "./fixtures";
import { hydrated, signIn } from "./ui";

test("copy draft UI restores edited fields after reload without crossing ordinary, source, or user scopes", async ({
  page,
  sources,
}) => {
  const { marker, first, second, accounts } = sources;
  const customer = page.getByRole("textbox", { name: "Customer name *", exact: true });
  const address = page.getByRole("textbox", { name: "Postal address *", exact: true });
  const amount = page.getByRole("textbox", { name: "Amount per invoice (PLN) *", exact: true });

  // Establish an independent ordinary draft through the hydrated form.
  await page.goto("/contracts/new");
  await hydrated(page);
  await customer.fill(`${marker}-ordinary`);
  await expect(page.getByRole("status")).toHaveText("Draft saved in this tab.");

  // Open the source through its visible copy action and edit several field types.
  await page.goto(`/contracts/${first}`);
  await page.getByRole("link", { name: "Copy contract", exact: true }).click();
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-A`);
  await expect(page.getByLabel("Start date *", { exact: true })).toHaveValue("");
  await customer.fill(`${marker}-edited`);
  await address.fill("Edited synthetic address\nSecond line");
  await amount.fill("98.76");
  await page.getByLabel("Start date *", { exact: true }).fill("2020-02-01");
  await expect(page.getByRole("status")).toHaveText("Draft saved in this tab.");

  // A real reload must recover the edited values, not the server source defaults.
  await page.reload();
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-edited`);
  await expect(address).toHaveValue("Edited synthetic address\nSecond line");
  await expect(amount).toHaveValue("98.76");
  await expect(page.getByLabel("Start date *", { exact: true })).toHaveValue("2020-02-01");
  await expect(page.getByRole("status")).toHaveText("Draft restored from this tab.");

  // Other source and ordinary forms must not inherit the edited copy.
  await page.goto(`/contracts/${second}/copy`);
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-B`);
  await page.goto("/contracts/new");
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-ordinary`);
  await page.goto(`/contracts/${first}/copy`);
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-edited`);

  // The actual sign-out/sign-in lifecycle must clear this tab's prior-user drafts.
  // UI login here is the risk under test, not routine per-test authentication.
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(new URL("/", page.url()).href);
  await signIn(page, accounts[1]);
  await page.goto(`/contracts/${first}/copy`);
  await hydrated(page);
  await expect(customer).toHaveValue(`${marker}-A`);
  await expect(address).toHaveValue("Synthetic local address");
  await expect(amount).toHaveValue("12.34");
  await page.getByRole("link", { name: "Cancel copy", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/contracts/${first}$`));
  await page.goto("/contracts/new");
  await hydrated(page);
  await expect(customer).toHaveValue("");
  // No copied contract is submitted. Context teardown clears tab drafts;
  // the sources fixture always deletes and verifies its owned server records.
});
