import { randomUUID } from "node:crypto";
import { test as base, expect } from "@playwright/test";
import { adminClient, createSource, removeSources, readAccounts, type Account } from "./data";
interface Sources {
  marker: string;
  first: string;
  second: string;
  accounts: Account[];
}
export const test = base.extend<{ sources: Sources; accountIndex: number }>({
  accountIndex: [0, { option: true }],
  sources: async ({ accountIndex }, provide, testInfo) => {
    const admin = adminClient();
    const accounts = readAccounts();
    const marker = `E2E-${testInfo.parallelIndex}-${randomUUID()}`;
    testInfo.annotations.push({ type: "test-data", description: marker });
    const ids: string[] = [];
    try {
      for (const suffix of ["A", "B"])
        ids.push(await createSource(admin, accounts[accountIndex].id, `${marker}-${suffix}`));
      await provide({ marker, first: ids[0], second: ids[1], accounts });
    } finally {
      await removeSources(admin, ids);
    }
  },
});
export { expect };
