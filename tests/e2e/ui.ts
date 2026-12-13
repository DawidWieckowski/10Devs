import { expect, type Page } from "@playwright/test";
export async function hydrated(page: Page) {
  // Astro's island marker is used only for readiness, never to locate user controls.
  await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
}
export async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto("/auth/signin");
  await hydrated(page);
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(account.email, { exact: true })).toBeVisible();
}
