import assert from "node:assert/strict";
import { test } from "node:test";
import { copyContractForm, submitContractCopy } from "../../src/lib/contracts/copy.js";
import { validateContract } from "../../src/lib/contracts/validation.js";
import type { InsuranceContract, CreateResult } from "../../src/lib/contracts/repository.js";

const id = "12345678-1234-4234-8234-123456789abc";
const submission = "12345678-1234-4234-8234-123456789def";
const source: InsuranceContract = {
  id,
  submission_id: id,
  created_by: id,
  created_at: "2020-01-01T00:00:00Z",
  revision: 3,
  customer_name: "Current amended customer",
  customer_address: "Address",
  customer_email: null,
  customer_phone: "+48 123",
  customer_tax_id: "TAX",
  policy_number: "POL",
  insurance_category: "Vehicle",
  insured_subject: "Current subject",
  amount: "9999999999.99",
  currency: "PLN",
  start_date: "2020-01-31",
  end_date: "2030-12-31",
  payment_cycle: "semiannual",
};
const load = () => Promise.resolve({ kind: "success" as const, value: source });
function request(extra: object = {}, origin = "http://localhost:4321") {
  return new Request(`http://localhost:4321/api/contracts/${id}/copy`, {
    method: "POST",
    headers: { Origin: origin },
    body: new URLSearchParams({ ...copyContractForm(source, submission).values, start_date: "2024-02-29", ...extra }),
  });
}
void test("copy seed contains current editable fields, blank chosen start and fresh submission only", () => {
  const before = structuredClone(source);
  const form = copyContractForm(source, submission);
  assert.equal(form.values.submission_id, submission);
  assert.equal(form.values.start_date, "");
  assert.equal(form.values.end_date, source.end_date);
  assert.equal(form.values.amount, "9999999999.99");
  assert.equal(form.values.customer_name, source.customer_name);
  assert.equal(form.values.customer_email, "");
  for (const key of ["id", "revision", "created_at", "created_by"]) assert.equal(key in form.values, false);
  assert.deepEqual(source, before);
});
void test("copy denies identity/origin/source failures before saving", async () => {
  let calls = 0;
  const save = () => {
    calls++;
    return Promise.resolve({ kind: "unavailable" as const });
  };
  for (const [user, origin, sourceId, loader, status] of [
    [null, "http://localhost:4321", id, load, 401],
    [id, "https://foreign.example", id, load, 403],
    [id, "", id, load, 403],
    [id, "http://localhost:4321", "bad", load, 404],
    [id, "http://localhost:4321", id, () => Promise.resolve({ kind: "success" as const, value: null }), 404],
    [id, "http://localhost:4321", id, () => Promise.resolve({ kind: "unavailable" as const }), 503],
  ] as const) {
    const result = await submitContractCopy(request({}, origin), user, sourceId, loader, save);
    assert.ok("response" in result);
    assert.equal(result.response.status, status);
  }
  assert.equal(calls, 0);
});
void test("source submission and immutable context injection are rejected", async () => {
  for (const extra of [
    { submission_id: id },
    { submission_id: id.toUpperCase() },
    { created_by: id },
    { id },
    { revision: "3" },
  ]) {
    const result = await submitContractCopy(request(extra), id, id, load, () => assert.fail("must not save"));
    assert.ok("form" in result);
    assert.equal(result.form.status, 422);
  }
});
void test("chosen date and edits use existing validation; exact create redirects independently", async () => {
  const save = (_user: string, raw: unknown): Promise<CreateResult> => {
    const parsed = validateContract(raw);
    return Promise.resolve(
      parsed.valid
        ? { kind: "success", value: { ...source, ...parsed.value, id: submission }, created: true }
        : { kind: "invalid", errors: parsed.errors },
    );
  };
  for (const extra of [
    { start_date: "" },
    { start_date: "2023-02-29" },
    { start_date: "2031-01-01" },
    { amount: "1.234" },
  ]) {
    const result = await submitContractCopy(request(extra), id, id, load, save);
    assert.ok("form" in result);
    assert.equal(result.form.status, 422);
    assert.equal(result.form.values.submission_id, submission);
  }
  const result = await submitContractCopy(
    request({ customer_name: "Edited copy", start_date: "2031-01-01", end_date: "2031-01-01" }),
    id,
    id,
    load,
    save,
  );
  assert.ok("response" in result);
  assert.equal(result.response.status, 303);
  assert.equal(result.response.headers.get("Location"), `/contracts/${submission}`);
  assert.equal(source.customer_name, "Current amended customer");
});
void test("copy retains existing safe retry/failure semantics", async () => {
  for (const [kind, status] of [
    ["conflict", 409],
    ["unavailable", 503],
  ] as const) {
    const result = await submitContractCopy(request(), id, id, load, () => Promise.resolve({ kind }));
    assert.ok("form" in result);
    assert.equal(result.form.status, status);
    assert.equal(result.form.values.submission_id, submission);
  }
});
