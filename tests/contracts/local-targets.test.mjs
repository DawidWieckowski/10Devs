import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const localEnvironment = {
  ...process.env,
  BASE_URL: "http://127.0.0.1:4321",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_KEY: "guard-check-placeholder",
  SUPABASE_SERVICE_ROLE_KEY: "guard-check-placeholder",
  SMOKE_EMAIL: "guard-one@example.com",
  SMOKE_PASSWORD: "guard-placeholder",
  SMOKE_SECOND_EMAIL: "guard-two@example.com",
  SMOKE_SECOND_PASSWORD: "guard-placeholder",
};

for (const script of ["scripts/smoke-contracts.mjs", "tests/contracts/persistence.test.mjs"]) {
  for (const variable of ["BASE_URL", "SUPABASE_URL"]) {
    void test(`${script} refuses hosted ${variable} before requests`, () => {
      const result = spawnSync(process.execPath, [script], {
        env: { ...localEnvironment, [variable]: "https://guard-check.invalid" },
        encoding: "utf8",
        timeout: 5000,
      });
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1);
      assert.match(result.stdout + result.stderr, /(?:Hosted targets are forbidden|refuse non-loopback)/);
    });
  }
}

void test("fixture provisioning refuses a hosted database before requests", () => {
  const result = spawnSync(process.execPath, ["scripts/seed-local-smoke.mjs"], {
    env: { ...localEnvironment, SUPABASE_URL: "https://guard-check.invalid" },
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1);
  assert.match(result.stdout + result.stderr, /Hosted targets are forbidden/);
});
