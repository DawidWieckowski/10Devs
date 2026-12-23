import { test as setup } from "@playwright/test";
import { signIn } from "./ui";
import { readAccounts, requiredEnv } from "./data";
setup("sign in through the real UI and save isolated sessions", async ({ page }) => {
  const accounts = readAccounts();
  for (const [index, account] of accounts.entries()) {
    await page.context().clearCookies();
    await signIn(
      page,
      index === 0 ? { email: requiredEnv("E2E_USERNAME"), password: requiredEnv("E2E_PASSWORD") } : account,
    );
    await page
      .context()
      .storageState({ path: `playwright/.auth/${["user", "second", "replacement", "deletion"][index]}.json` });
  }
});
