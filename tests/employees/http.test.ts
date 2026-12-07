import assert from "node:assert/strict";
import { test } from "node:test";
import { submitEmployee } from "../../src/lib/employees/http.js";

const admin = { app_metadata: { crm_role: "administrator" } };
function request(
  fields: Record<string, string> | URLSearchParams = { email: " New@Example.test ", password: "private-test-password" },
  origin = "http://localhost:4321",
) {
  return new Request("http://localhost:4321/api/employees", {
    method: "POST",
    headers: { Origin: origin },
    body: new URLSearchParams(fields),
  });
}
void test("anonymous, employees, user metadata and cross-origin fail before privileged work", async () => {
  let calls = 0;
  const provision = () => {
    calls++;
    return Promise.resolve("created" as const);
  };
  for (const [user, origin, status] of [
    [null, "http://localhost:4321", 401],
    [{}, "http://localhost:4321", 403],
    [
      { app_metadata: { crm_role: "employee" }, user_metadata: { crm_role: "administrator" } },
      "http://localhost:4321",
      403,
    ],
    [admin, "https://attacker.test", 403],
    [admin, "", 403],
  ] as const) {
    const result = await submitEmployee(
      request(undefined, origin),
      user as Parameters<typeof submitEmployee>[1],
      provision,
    );
    assert.ok("response" in result);
    assert.equal(result.response.status, status);
    assert.equal(result.response.headers.get("Cache-Control"), "private, no-store");
  }
  assert.equal(calls, 0);
});

void test("strict fields reject missing, invalid, duplicate, oversized and role-spoofed input", async () => {
  const invalid: (Record<string, string> | URLSearchParams)[] = [
    {},
    { email: "x", password: "123456" },
    { email: "x@example.test", password: "12345" },
    { email: "x@example.test", password: "😀".repeat(19) },
    { email: "x".repeat(250) + "@example.test", password: "123456" },
    { email: "x@example.test", password: "123456", role: "administrator" },
    { email: "x@example.test", password: "123456", app_metadata: '{"crm_role":"administrator"}' },
    new URLSearchParams([
      ["email", "x@example.test"],
      ["email", "y@example.test"],
      ["password", "123456"],
    ]),
    new URLSearchParams([
      ["email", "x@example.test"],
      ["password", "123456"],
      ["password", "different"],
    ]),
  ];
  for (const fields of invalid) {
    const result = await submitEmployee(request(fields), admin, () => {
      throw new Error("must not invoke");
    });
    assert.ok("form" in result);
    assert.equal(result.form.status, 422);
    assert.ok(Object.keys(result.form.errors).length > 0);
    assert.equal("password" in result.form, false);
  }
});

void test("normalizes email, preserves password and redirects without account credentials", async () => {
  const password = "  private password  ";
  const result = await submitEmployee(request({ email: " New@Example.test ", password }), admin, (input) => {
    assert.deepEqual(input, { email: "new@example.test", password });
    return Promise.resolve("created" as const);
  });
  assert.ok("response" in result);
  assert.equal(result.response.status, 303);
  assert.equal(result.response.headers.get("Location"), "/employees?created=1");
  assert.equal(await result.response.text(), "");
});

void test("duplicate and provider failure never reflect password or raw provider error", async () => {
  for (const value of ["duplicate", "unavailable", "throw"] as const) {
    const result = await submitEmployee(request(), admin, () => {
      if (value === "throw") throw new Error("provider-secret-token");
      return Promise.resolve(value);
    });
    assert.ok("form" in result);
    assert.equal(result.form.status, value === "duplicate" ? 409 : 503);
    assert.doesNotMatch(JSON.stringify(result), /private-test-password|provider-secret-token/);
    assert.equal(result.form.email, "new@example.test");
  }
});

void test("malformed form is safe", async () => {
  const req = new Request("http://localhost:4321/api/employees", {
    method: "POST",
    headers: { Origin: "http://localhost:4321", "Content-Type": "application/json" },
    body: "{}",
  });
  const result = await submitEmployee(req, admin, () => Promise.resolve("created"));
  assert.ok("form" in result);
  assert.equal(result.form.status, 422);
});
