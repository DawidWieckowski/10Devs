import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdministrator } from "../../src/lib/employees/authorization.js";

void test("only authenticated trusted administrator metadata grants provisioning", () => {
  assert.equal(isAdministrator(null), false);
  assert.equal(isAdministrator(undefined), false);
  assert.equal(isAdministrator({}), false);
  assert.equal(isAdministrator({ app_metadata: { crm_role: "employee" } }), false);
  assert.equal(isAdministrator({ app_metadata: { crm_role: ["administrator"] } }), false);
  assert.equal(isAdministrator({ app_metadata: { crm_role: "administrator" } }), true);
});

void test("user-editable metadata and similarly named roles grant nothing", () => {
  const spoofed = { user_metadata: { crm_role: "administrator" }, app_metadata: { role: "administrator" } };
  assert.equal(isAdministrator(spoofed), false);
});
