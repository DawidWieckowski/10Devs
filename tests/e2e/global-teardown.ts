import { existsSync, rmSync } from "node:fs";
import { expect } from "@playwright/test";
import { adminClient, removeSources, readAccounts } from "./data";
export default async function teardown() {
  if (!existsSync("playwright/.auth/accounts.json")) return;
  const admin = adminClient();
  const accounts = readAccounts();
  for (const account of accounts) {
    // Fallback cleanup also covers interruption before a test registered its id.
    const sources = await admin.from("insurance_contracts").select("id").eq("created_by", account.id);
    expect(sources.error).toBeNull();
    await removeSources(
      admin,
      (sources.data ?? []).map((source) => source.id),
    );
    expect((await admin.auth.admin.deleteUser(account.id)).error).toBeNull();
  }
  rmSync("playwright/.auth", { recursive: true, force: true });
}
