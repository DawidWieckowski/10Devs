import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

for (const [name, override] of [
  ["hosted database", { SUPABASE_URL: "https://example.invalid" }],
  ["missing disposable acknowledgment", { INVOICE_SMOKE_DISPOSABLE: "" }],
]) {
  void test("scheduled smoke refuses " + name + " before requests", () => {
    const result = spawnSync(process.execPath, ["scripts/smoke-invoices.mjs"], {
      encoding: "utf8",
      timeout: 10000,
      env: {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_KEY: "local-key",
        SUPABASE_SERVICE_ROLE_KEY: "local-service",
        SMOKE_EMAIL: "fixture@example.com",
        SMOKE_PASSWORD: "local-only",
        INVOICE_SMOKE_DISPOSABLE: "1",
        ...override,
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Hosted targets are forbidden before writes/);
    assert.doesNotMatch(result.stdout, /PASS/);
  });
}

for (const [name, override] of [
  ["hosted database", { SUPABASE_URL: "https://example.invalid" }],
  ["missing disposable acknowledgment", { INVOICE_CORRECTION_SMOKE_DISPOSABLE: "" }],
  ["missing second employee", { SMOKE_SECOND_EMAIL: "" }],
  ["same employee twice", { SMOKE_SECOND_EMAIL: "fixture@example.com" }],
]) {
  void test("correction smoke refuses " + name + " before requests", () => {
    const result = spawnSync(process.execPath, ["scripts/smoke-invoice-corrections.mjs"], {
      encoding: "utf8",
      timeout: 10000,
      env: {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_KEY: "local-key",
        SUPABASE_SERVICE_ROLE_KEY: "local-service",
        SMOKE_EMAIL: "fixture@example.com",
        SMOKE_PASSWORD: "local-only",
        SMOKE_SECOND_EMAIL: "second@example.com",
        SMOKE_SECOND_PASSWORD: "local-second-only",
        INVOICE_CORRECTION_SMOKE_DISPOSABLE: "1",
        ...override,
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Hosted targets are forbidden before writes/);
    assert.doesNotMatch(result.stdout, /PASS/);
  });
}

for (const [name, override] of [
  ["hosted database", { SUPABASE_URL: "https://example.invalid" }],
  ["missing disposable acknowledgment", { INVOICE_APPROVAL_SMOKE_DISPOSABLE: "" }],
  ["missing second employee", { SMOKE_SECOND_EMAIL: "" }],
  ["same employee twice", { SMOKE_SECOND_EMAIL: "fixture@example.com" }],
]) {
  void test("approval smoke refuses " + name + " before requests", () => {
    const result = spawnSync(process.execPath, ["scripts/smoke-invoice-approvals.mjs"], {
      encoding: "utf8",
      timeout: 10000,
      env: {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_KEY: "local-key",
        SUPABASE_SERVICE_ROLE_KEY: "local-service",
        SMOKE_EMAIL: "fixture@example.com",
        SMOKE_PASSWORD: "local-only",
        SMOKE_SECOND_EMAIL: "second@example.com",
        SMOKE_SECOND_PASSWORD: "local-second-only",
        INVOICE_APPROVAL_SMOKE_DISPOSABLE: "1",
        ...override,
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Hosted targets are forbidden before writes/);
    assert.doesNotMatch(result.stdout, /PASS/);
  });
}

for (const [name, override] of [
  ["hosted database", { SUPABASE_URL: "https://example.invalid" }],
  ["missing disposable acknowledgment", { INVOICE_REPLACEMENT_SMOKE_DISPOSABLE: "" }],
  ["missing session", { AO_SESSION_ID: "" }],
  ["invalid project", { INVOICE_REPLACEMENT_TEST_PROJECT: "../retained" }],
]) {
  void test("replacement smoke refuses " + name + " before requests", () => {
    const result = spawnSync(process.execPath, ["scripts/smoke-invoice-replacements.mjs"], {
      encoding: "utf8",
      timeout: 10000,
      env: {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:55321",
        SUPABASE_KEY: "local-key",
        SUPABASE_SERVICE_ROLE_KEY: "local-service",
        AO_SESSION_ID: "refusal-test",
        INVOICE_REPLACEMENT_TEST_PROJECT: "invoice-s07",
        INVOICE_REPLACEMENT_SMOKE_DISPOSABLE: "1",
        ...override,
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /requires loopback keys, a session-labelled disposable project/);
    assert.doesNotMatch(result.stdout, /PASS/);
  });
}
