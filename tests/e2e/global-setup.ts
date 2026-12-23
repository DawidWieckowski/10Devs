import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { adminClient } from "./data";
export default async function setup() {
  const admin = adminClient();
  if (existsSync("playwright/.auth/accounts.json"))
    throw new Error("Previous E2E account cleanup is incomplete; recover teardown before running again");
  mkdirSync("playwright/.auth", { recursive: true });
  const accounts: { id: string; email: string; password: string }[] = [];
  // Persist after each creation so teardown can recover from partial setup.
  writeFileSync("playwright/.auth/accounts.json", JSON.stringify(accounts));
  for (let index = 0; index < 4; index++) {
    const email = `e2e-${randomUUID()}@example.test`,
      password = `Local-${randomUUID()}!`;
    const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    expect(result.error).toBeNull();
    if (!result.data.user) throw new Error("Local user creation returned no user");
    accounts.push({ id: result.data.user.id, email, password });
    writeFileSync("playwright/.auth/accounts.json", JSON.stringify(accounts));
  }
  process.env.E2E_USERNAME = accounts[0].email;
  process.env.E2E_PASSWORD = accounts[0].password;
}
