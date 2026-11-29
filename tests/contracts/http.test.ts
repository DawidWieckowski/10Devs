import assert from "node:assert/strict";
import { test } from "node:test";
import {
  anonymousCrmResponse,
  contractDetail,
  contractReference,
  protectedCrmPath,
  submitAmendment,
  submitContract,
} from "../../src/lib/contracts/http.js";
import type { InsuranceContract } from "../../src/lib/contracts/repository.js";
import { validateContract } from "../../src/lib/contracts/validation.js";

const id = "12345678-1234-4234-8234-123456789abc";
const user = "12345678-1234-4234-8234-123456789def";
const values = {
  submission_id: id,
  customer_name: "Example customer",
  customer_address: "Example address",
  insurance_category: "Vehicle",
  insured_subject: "Vehicle ABC",
  amount: "1200.00",
  start_date: "2020-01-01",
  end_date: "2020-01-01",
  payment_cycle: "monthly",
  policy_number: "",
};
const record: InsuranceContract = {
  ...values,
  revision: 0,
  id,
  created_by: user,
  created_at: "2026-10-29T12:00:00Z",
  currency: "PLN",
  policy_number: null,
  customer_email: null,
  customer_phone: null,
  customer_tax_id: null,
};
function request(input: Record<string, string> = values, origin: string | null = "https://crm.example") {
  return new Request("https://crm.example/api/contracts", {
    method: "POST",
    headers: origin ? { Origin: origin } : {},
    body: new URLSearchParams(input),
  });
}

void test("amendment checks access, validates exact terms and requires a matching revision", async () => {
  const post = (fields: Record<string, string>, origin = "https://crm.example") =>
    new Request(`https://crm.example/api/contracts/${id}`, {
      method: "POST",
      headers: { Origin: origin },
      body: new URLSearchParams(fields),
    });
  const terms = { ...values, amount: "9999999999,99", expected_revision: "7" };
  const unexpected = () => assert.fail("invalid requests must not write");
  assert.equal(protectedCrmPath(`/contracts/${id}/edit`), true);
  assert.equal(protectedCrmPath(`/api/contracts/${id}`), true);
  assert.equal((await submitAmendment(post(terms), null, id, unexpected)).response?.status, 401);
  assert.equal(
    (await submitAmendment(post(terms, "https://other.example"), user, id, unexpected)).response?.status,
    403,
  );
  assert.equal((await submitAmendment(post(terms), user, "invalid", unexpected)).response?.status, 404);
  const invalid = await submitAmendment(post({ ...terms, amount: "1.234" }), user, id, unexpected);
  assert.equal(invalid.form?.status, 422);
  assert.equal(invalid.form.values.amount, "1.234");
  assert.ok(invalid.form.errors.amount);
  const badRevision = await submitAmendment(post({ ...terms, expected_revision: "7.1" }), user, id, unexpected);
  assert.equal(badRevision.form?.status, 422);
  assert.equal(badRevision.form.revision, null);

  const saved = await submitAmendment(post(terms), user, id, (contractId, revision, input) => {
    assert.equal(contractId, id);
    assert.equal(revision, 7);
    assert.equal(input.amount, "9999999999.99");
    assert.equal("submission_id" in input, false);
    return Promise.resolve({ kind: "saved" });
  });
  assert.equal(saved.response?.status, 303);
  assert.equal(saved.response.headers.get("Location"), `/contracts/${id}`);
});

void test("amendment retains submitted terms and the original revision on write errors", async () => {
  for (const [kind, status] of [
    ["stale", 409],
    ["missing", 404],
    ["start_locked", 422],
    ["invalid", 422],
    ["unavailable", 503],
  ] as const) {
    const result = await submitAmendment(request({ ...values, expected_revision: "3" }), user, id, () =>
      Promise.resolve({ kind }),
    );
    assert.equal(result.response?.status ?? result.form?.status, status);
    if (kind !== "missing") {
      assert.equal(result.form?.revision, 3);
      assert.equal(result.form.values.customer_name, values.customer_name);
    }
  }
});

void test("CRM protection uses exact roots and descendants, not prefix collisions", () => {
  for (const path of [
    "/dashboard",
    "/dashboard/child",
    "/contracts",
    "/contracts/new",
    `/contracts/${id}`,
    "/api/contracts",
    "/api/contracts/child",
    "/invoices",
    `/invoices/${id}`,
    `/invoices/${id}/edit`,
    `/invoices/${id}/regenerate`,
    "/api/invoices",
    `/api/invoices/${id}`,
    `/api/invoices/${id}/regenerate`,
  ])
    assert.equal(protectedCrmPath(path), true, path);
  for (const path of [
    "/",
    "/auth/signin",
    "/dashboard-extra",
    "/contracts-extra",
    "/api/contracts-extra",
    "/invoices-extra",
    "/api/invoices-extra",
  ])
    assert.equal(protectedCrmPath(path), false, path);
  const page = anonymousCrmResponse("/contracts");
  assert.equal(page.status, 401);
  assert.match(page.headers.get("Content-Type") ?? "", /text\/html/);
  assert.equal(anonymousCrmResponse("/api/contracts").status, 401);
  for (const path of ["/api/invoices", `/api/invoices/${id}/regenerate`]) {
    const denied = anonymousCrmResponse(path);
    assert.equal(denied.status, 401);
    assert.match(denied.headers.get("Content-Type") ?? "", /application\/json/);
    assert.equal(denied.headers.get("Cache-Control"), "private, no-store");
  }
});

void test("anonymous submissions and foreign or absent origins cannot call persistence", async () => {
  let calls = 0;
  const save = () => {
    calls++;
    return Promise.resolve({ kind: "unavailable" as const });
  };
  const anonymous = await submitContract(request(values, "https://foreign.example"), null, save);
  assert.ok("response" in anonymous);
  assert.equal(anonymous.response.status, 401);
  for (const origin of ["https://foreign.example", null, "null"]) {
    const result = await submitContract(request(values, origin), user, save);
    assert.ok("response" in result);
    assert.equal(result.response.status, 403);
  }
  assert.equal(calls, 0);
});

void test("initial saves and identical retries redirect to the same canonical detail", async () => {
  for (const created of [true, false]) {
    const result = await submitContract(request(), user, (actualUser, raw) => {
      assert.equal(actualUser, user);
      assert.equal(validateContract(raw).valid, true);
      return Promise.resolve({ kind: "success", value: record, created });
    });
    assert.ok("response" in result);
    assert.equal(result.response.status, 303);
    assert.equal(result.response.headers.get("Location"), `/contracts/${id}`);
  }
});

void test("validation errors retain entered values and the submission identifier", async () => {
  const result = await submitContract(
    request({ ...values, amount: "1.234", customer_name: "<script>Example</script>" }),
    user,
    (_user, raw) => {
      const parsed = validateContract(raw);
      assert.equal(parsed.valid, false);
      return Promise.resolve({ kind: "invalid", errors: parsed.errors });
    },
  );
  assert.ok("form" in result);
  assert.equal(result.form.status, 422);
  assert.equal(result.form.values.submission_id, id);
  assert.equal(result.form.values.amount, "1.234");
  assert.equal(result.form.values.customer_name, "<script>Example</script>");
  assert.ok(result.form.errors.amount);
});

void test("conflict and storage failure retain values and provide safe retry guidance", async () => {
  for (const kind of ["conflict", "unavailable"] as const) {
    const result = await submitContract(request(), user, () => Promise.resolve({ kind }));
    assert.ok("form" in result);
    assert.equal(result.form.status, kind === "conflict" ? 409 : 503);
    assert.equal(result.form.values.submission_id, id);
    assert.equal(result.form.values.customer_name, values.customer_name);
    assert.ok(result.form.message);
  }
  const thrown = await submitContract(request(), user, () => Promise.reject(new Error("private provider diagnostic")));
  assert.ok("form" in thrown);
  assert.equal(thrown.form.status, 503);
  assert.doesNotMatch(thrown.form.message ?? "", /private provider diagnostic/);
});

void test("malformed form body returns 422 without calling storage", async () => {
  const malformed = new Request("https://crm.example/api/contracts", {
    method: "POST",
    headers: { Origin: "https://crm.example", "Content-Type": "multipart/form-data" },
    body: "not a multipart form",
  });
  let called = false;
  const result = await submitContract(malformed, user, () => {
    called = true;
    return Promise.resolve({ kind: "unavailable" });
  });
  assert.ok("form" in result);
  assert.equal(result.form.status, 422);
  assert.equal(called, false);
});

void test("missing details return 404, storage failures return safe 503, and saved details return 200", async () => {
  assert.equal(
    (await contractDetail("malformed-id", () => Promise.reject(new Error("Must not load malformed IDs")))).status,
    404,
  );
  assert.equal((await contractDetail(id, () => Promise.resolve({ kind: "success", value: null }))).status, 404);
  assert.equal((await contractDetail(id, () => Promise.resolve({ kind: "unavailable" }))).status, 503);
  const loaded = await contractDetail(id, () => Promise.resolve({ kind: "success", value: record }));
  assert.equal(loaded.status, 200);
  assert.deepEqual(loaded.contract, record);
  assert.equal(contractReference(record), `CRM-${id}`);
  assert.equal(contractReference({ ...record, policy_number: "POL-123" }), "POL-123");
});
