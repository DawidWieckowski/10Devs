/* eslint-disable no-console -- Capture synthetic diagnostic fixtures without forwarding them to real output. */
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  approvalReview,
  cancellationReview,
  submitInvoiceReplacement,
  submitInvoiceApproval,
  invoiceDetail,
  invoiceEditForm,
  regenerationPreview,
  submitInvoiceEdit,
  submitInvoiceRegeneration,
} from "../../src/lib/invoices/http.js";
import type { Invoice } from "../../src/lib/invoices/repository.js";
import type { InsuranceContract } from "../../src/lib/contracts/repository.js";

const id = "12345678-1234-4234-8234-123456789abc";
const contractId = "12345678-1234-4234-8234-123456789def";
const user = "12345678-1234-4234-8234-123456789aaa";
const fields = {
  customer_name: "Saved customer",
  customer_address: "Saved address",
  customer_email: "",
  customer_phone: "",
  customer_tax_id: "",
  insurance_category: "Vehicle",
  insured_subject: "Saved car",
  policy_number: "",
  amount: "123.45",
};
const invoice: Invoice = {
  ...fields,
  customer_email: null,
  customer_phone: null,
  customer_tax_id: null,
  policy_number: null,
  id,
  contract_id: contractId,
  created_at: "2026-11-29T12:00:00Z",
  due_date: "2020-01-31",
  status: "unapproved",
  approved_at: null,
  approved_by: null,
  cancelled_at: null,
  cancelled_by: null,
  replaces_invoice_id: null,
  revision: 3,
  payment_cycle: "monthly",
  currency: "PLN",
};
const contract: InsuranceContract = {
  ...invoice,
  id: contractId,
  created_by: user,
  submission_id: id,
  start_date: "2020-01-31",
  end_date: "2020-12-31",
  revision: 7,
  customer_name: "Current contract customer",
  amount: "9999999999.99",
  payment_cycle: "annual",
};
function post(values: Record<string, string> | URLSearchParams, origin: string | null = "https://crm.example") {
  return new Request("https://crm.example/api/invoices/" + id, {
    method: "POST",
    headers: origin ? { Origin: origin } : {},
    body: values instanceof URLSearchParams ? values : new URLSearchParams(values),
  });
}
const neverWrite = () => assert.fail("Rejected request called persistence");
const edit = { ...fields, expected_revision: "3" };
const confirm = { expected_revision: "3", expected_contract_revision: "7", action: "confirm" };

void test("invoice mutations enforce authentication, same origin and UUID before persistence", async () => {
  for (const origin of ["https://foreign.example", null, "null"]) {
    const a = await submitInvoiceEdit(post(edit, origin), user, id, neverWrite);
    const b = await submitInvoiceRegeneration(post(confirm, origin), user, id, neverWrite);
    assert.equal(a.response?.status, 403);
    assert.equal(b.response?.status, 403);
    assert.equal(a.response.headers.get("Cache-Control"), "private, no-store");
  }
  assert.equal((await submitInvoiceEdit(post(edit), null, id, neverWrite)).response?.status, 401);
  assert.equal((await submitInvoiceRegeneration(post(confirm), null, id, neverWrite)).response?.status, 401);
  assert.equal((await submitInvoiceEdit(post(edit), user, "invalid", neverWrite)).response?.status, 404);
  assert.equal((await submitInvoiceRegeneration(post(confirm), user, "invalid", neverWrite)).response?.status, 404);
});
void test("invoice edit validates exact fields and redirects to the same invoice", async () => {
  const result = await submitInvoiceEdit(
    post({ ...edit, amount: "9999999999,99" }),
    user,
    id,
    (actualId, revision, value) => {
      assert.equal(actualId, id);
      assert.equal(revision, 3);
      assert.equal(value.amount, "9999999999.99");
      assert.equal("payment_cycle" in value, false);
      return Promise.resolve({ kind: "saved" });
    },
  );
  assert.equal(result.response?.status, 303);
  assert.equal(result.response.headers.get("Location"), "/invoices/" + id);
  assert.equal(result.response.headers.get("Cache-Control"), "private, no-store");
  const invalid = await submitInvoiceEdit(
    post({ ...edit, amount: "1.234", customer_name: "<script>retained</script>" }),
    user,
    id,
    neverWrite,
  );
  assert.equal(invalid.form?.status, 422);
  assert.equal(invalid.form.values.amount, "1.234");
  assert.equal(invalid.form.values.customer_name, "<script>retained</script>");
  assert.ok(invalid.form.errors.amount);
  for (const key of ["payment_cycle", "due_date", "status"])
    assert.equal((await submitInvoiceEdit(post({ ...edit, [key]: "forged" }), user, id, neverWrite)).form?.status, 422);
});
void test("duplicate, absent or malformed invoice revisions and malformed bodies cannot mutate", async () => {
  for (const revision of ["", "-1", "1.2", "2147483648", "NaN"]) {
    assert.equal(
      (await submitInvoiceEdit(post({ ...edit, expected_revision: revision }), user, id, neverWrite)).form?.status,
      422,
    );
    assert.equal(
      (
        await submitInvoiceRegeneration(
          post({ ...confirm, expected_contract_revision: revision }),
          user,
          id,
          neverWrite,
        )
      ).form?.status,
      422,
    );
  }
  const duplicate = new URLSearchParams(edit);
  duplicate.append("expected_revision", "3");
  assert.equal((await submitInvoiceEdit(post(duplicate), user, id, neverWrite)).form?.revision, null);
  for (const name of ["expected_revision", "expected_contract_revision", "action"]) {
    const duplicateConfirm = new URLSearchParams(confirm);
    duplicateConfirm.append(name, confirm[name as keyof typeof confirm]);
    assert.equal((await submitInvoiceRegeneration(post(duplicateConfirm), user, id, neverWrite)).form?.status, 422);
  }
  const bad = () =>
    new Request("https://crm.example/api/invoices/" + id, {
      method: "POST",
      headers: { Origin: "https://crm.example", "Content-Type": "multipart/form-data" },
      body: "malformed",
    });
  assert.equal((await submitInvoiceEdit(bad(), user, id, neverWrite)).form?.status, 400);
  assert.equal((await submitInvoiceRegeneration(bad(), user, id, neverWrite)).form?.status, 400);
});
void test("edit errors retain values and original revision; stale and noneditable edits require reload", async () => {
  for (const [kind, status] of [
    ["stale", 409],
    ["not_editable", 409],
    ["missing", 404],
    ["unavailable", 503],
  ] as const) {
    const result = await submitInvoiceEdit(post(edit), user, id, () => Promise.resolve({ kind }));
    assert.equal(result.response?.status ?? result.form?.status, status);
    if (kind !== "missing") {
      assert.equal(result.form?.revision, 3);
      assert.equal(result.form.values.amount, fields.amount);
      assert.equal(result.form.reloadRequired, kind === "stale" || kind === "not_editable");
    }
  }
  const invalid = await submitInvoiceEdit(post(edit), user, id, () =>
    Promise.resolve({ kind: "invalid", errors: { amount: "Invalid amount" } }),
  );
  assert.equal(invalid.form?.status, 422);
  assert.equal(invalid.form.errors.amount, "Invalid amount");
  const thrown = await submitInvoiceEdit(post(edit), user, id, () => Promise.reject(new Error("private diagnostic")));
  assert.equal(thrown.form?.status, 503);
  assert.doesNotMatch(thrown.form.message ?? "", /private diagnostic/);
});
void test("regeneration requires deliberate confirmation and sends only both preview revisions", async () => {
  for (const value of ["", "cancel", "yes"])
    assert.equal(
      (await submitInvoiceRegeneration(post({ ...confirm, action: value }), user, id, neverWrite)).form?.status,
      422,
    );
  assert.equal(
    (await submitInvoiceRegeneration(post({ ...confirm, amount: "1.00" }), user, id, neverWrite)).form?.status,
    422,
  );
  const result = await submitInvoiceRegeneration(
    post(confirm),
    user,
    id,
    (actualId, invoiceRevision, contractRevision) => {
      assert.equal(actualId, id);
      assert.equal(invoiceRevision, 3);
      assert.equal(contractRevision, 7);
      return Promise.resolve({ kind: "saved" });
    },
  );
  assert.equal(result.response?.status, 303);
  assert.equal(result.response.headers.get("Location"), "/invoices/" + id);
  for (const [kind, status] of [
    ["stale", 409],
    ["not_editable", 409],
    ["missing", 404],
    ["unavailable", 503],
  ] as const) {
    const failed = await submitInvoiceRegeneration(post(confirm), user, id, () => Promise.resolve({ kind }));
    assert.equal(failed.response?.status ?? failed.form?.status, status);
    if (kind !== "missing") assert.equal(failed.form?.reloadRequired, true);
  }
  const invalid = await submitInvoiceRegeneration(post(confirm), user, id, () =>
    Promise.resolve({ kind: "invalid", errors: { form: "Invalid" } }),
  );
  assert.equal(invalid.form?.status, 422);
  assert.equal(invalid.form.reloadRequired, true);
});
void test("invoice detail and edit state distinguish missing, unavailable and noneditable records", async () => {
  assert.equal((await invoiceDetail("invalid", neverWrite)).status, 404);
  assert.equal((await invoiceDetail(id, () => Promise.resolve({ kind: "success", value: null }))).status, 404);
  assert.equal((await invoiceDetail(id, () => Promise.resolve({ kind: "unavailable" }))).status, 503);
  assert.equal((await invoiceDetail(id, () => Promise.reject(new Error("provider secret")))).status, 503);
  assert.deepEqual(
    (await invoiceDetail(id, () => Promise.resolve({ kind: "success", value: invoice }))).invoice,
    invoice,
  );
  const form = invoiceEditForm(invoice);
  assert.equal(form.revision, 3);
  assert.equal(form.values.customer_email, "");
  assert.equal("payment_cycle" in form.values, false);
  assert.equal(invoiceEditForm({ ...invoice, status: "approved" }).reloadRequired, true);
});
void test("regeneration preview uses exact current contract fields with fixed invoice identity and period", async () => {
  const preview = await regenerationPreview(
    id,
    () => Promise.resolve({ kind: "success", value: invoice }),
    (actualId) => {
      assert.equal(actualId, contractId);
      return Promise.resolve({ kind: "success", value: contract });
    },
  );
  assert.equal(preview.status, 200);
  assert.equal(preview.contract?.revision, 7);
  assert.equal(preview.replacement?.customer_name, contract.customer_name);
  assert.equal(preview.replacement.amount, "9999999999.99");
  assert.equal(preview.replacement.payment_cycle, "annual");
  assert.equal(preview.replacement.id, invoice.id);
  assert.equal(preview.replacement.due_date, invoice.due_date);
  assert.equal(
    (
      await regenerationPreview(
        id,
        () => Promise.resolve({ kind: "success", value: invoice }),
        () => Promise.resolve({ kind: "success", value: null }),
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await regenerationPreview(
        id,
        () => Promise.resolve({ kind: "success", value: invoice }),
        () => Promise.resolve({ kind: "unavailable" }),
      )
    ).status,
    503,
  );
  const locked = await regenerationPreview(
    id,
    () => Promise.resolve({ kind: "success", value: { ...invoice, status: "approved" } }),
    neverWrite,
  );
  assert.equal(locked.status, 409);
  assert.equal(locked.replacement, null);
});

const approval = { expected_revision: "3", action: "confirm" };
void test("approval enforces identity, origin and UUID before storage with private responses", async () => {
  for (const origin of ["https://foreign.example", null, "null"]) {
    const result = await submitInvoiceApproval(post(approval, origin), user, id, neverWrite);
    assert.equal(result.response?.status, 403);
    assert.equal(result.response.headers.get("Cache-Control"), "private, no-store");
  }
  assert.equal((await submitInvoiceApproval(post(approval), null, id, neverWrite)).response?.status, 401);
  assert.equal((await submitInvoiceApproval(post(approval), user, "invalid", neverWrite)).response?.status, 404);
});
void test("approval accepts only deliberate action and one valid reviewed revision", async () => {
  for (const value of ["", "-1", "1.2", "2147483648", "NaN"])
    assert.equal(
      (await submitInvoiceApproval(post({ ...approval, expected_revision: value }), user, id, neverWrite)).form?.status,
      422,
    );
  for (const name of ["action", "expected_revision"]) {
    const values = new URLSearchParams(approval);
    values.append(name, approval[name as keyof typeof approval]);
    assert.equal((await submitInvoiceApproval(post(values), user, id, neverWrite)).form?.status, 422);
  }
  for (const values of [
    { action: "confirm" },
    { expected_revision: "3" },
    { ...approval, action: "cancel" },
    { ...approval, approved_by: user },
    { ...approval, amount: "0.01" },
  ] as Record<string, string>[])
    assert.equal((await submitInvoiceApproval(post(values), user, id, neverWrite)).form?.status, 422);
  const malformed = new Request("https://crm.example/api/invoices/" + id + "/approve", {
    method: "POST",
    headers: { Origin: "https://crm.example", "Content-Type": "multipart/form-data" },
    body: "malformed",
  });
  assert.equal((await submitInvoiceApproval(malformed, user, id, neverWrite)).form?.status, 400);
});
void test("new and repeated approvals redirect to the same saved invoice without browser snapshot fields", async () => {
  for (const kind of ["approved", "already_approved"] as const) {
    const result = await submitInvoiceApproval(post(approval), user, id, (actualId, expected) => {
      assert.equal(actualId, id);
      assert.equal(expected, 3);
      return Promise.resolve({ kind });
    });
    assert.equal(result.response?.status, 303);
    assert.equal(result.response.headers.get("Location"), "/invoices/" + id);
    assert.equal(result.response.headers.get("Cache-Control"), "private, no-store");
  }
});
void test("approval failures require fresh review and conceal provider diagnostics", async () => {
  for (const [kind, status] of [
    ["stale", 409],
    ["missing", 404],
    ["invalid", 422],
    ["unavailable", 503],
  ] as const) {
    const result = await submitInvoiceApproval(post(approval), user, id, () => Promise.resolve({ kind }));
    assert.equal(result.response?.status ?? result.form?.status, status);
    if (result.form) assert.equal(result.form.reloadRequired, true);
  }
  const result = await submitInvoiceApproval(post(approval), user, id, () =>
    Promise.reject(new Error("private provider diagnostic")),
  );
  assert.equal(result.form?.status, 503);
  assert.ok(result.form);
  assert.doesNotMatch(result.form.message, /private provider diagnostic/);
});
void test("approval review loads the saved snapshot only and never offers another approval for approved records", async () => {
  const saved = await approvalReview(id, () => Promise.resolve({ kind: "success", value: invoice }));
  assert.equal(saved.canApprove, true);
  assert.deepEqual(saved.invoice, invoice);
  assert.ok(saved.invoice);
  assert.equal(saved.invoice.amount, "123.45");
  const approved = { ...invoice, status: "approved", approved_at: "2026-12-03T12:00:00Z", approved_by: user };
  const existing = await approvalReview(id, () => Promise.resolve({ kind: "success", value: approved }));
  assert.equal(existing.status, 200);
  assert.equal(existing.canApprove, false);
  assert.deepEqual(existing.invoice, approved);
  assert.match(existing.message ?? "", /already approved/);
  assert.equal(invoiceEditForm(approved).reloadRequired, true);
  assert.equal(
    (await regenerationPreview(id, () => Promise.resolve({ kind: "success", value: approved }), neverWrite)).status,
    409,
  );
  assert.equal((await approvalReview("invalid", neverWrite)).status, 404);
  assert.equal((await approvalReview(id, () => Promise.resolve({ kind: "success", value: null }))).canApprove, false);
  assert.equal((await approvalReview(id, () => Promise.resolve({ kind: "unavailable" }))).status, 503);
});

void test("replacement requires authentication, same origin and strict deliberate reviewed confirmation", async () => {
  const confirmation = { expected_revision: "3", action: "confirm" };
  assert.equal((await submitInvoiceReplacement(post(confirmation), null, id, neverWrite)).response?.status, 401);
  for (const origin of [null, "null", "https://foreign.example"])
    assert.equal(
      (await submitInvoiceReplacement(post(confirmation, origin), user, id, neverWrite)).response?.status,
      403,
    );
  assert.equal((await submitInvoiceReplacement(post(confirmation), user, "invalid", neverWrite)).response?.status, 404);
  for (const raw of [
    { action: "confirm" },
    { expected_revision: "3" },
    { ...confirmation, action: "cancel" },
    { ...confirmation, amount: "0.01" },
    { ...confirmation, cancelled_by: user },
    { ...confirmation, expected_revision: "-1" },
  ] as Record<string, string>[])
    assert.equal((await submitInvoiceReplacement(post(raw), user, id, neverWrite)).form?.status, 422);
  const duplicate = new URLSearchParams(confirmation);
  duplicate.append("expected_revision", "3");
  assert.equal((await submitInvoiceReplacement(post(duplicate), user, id, neverWrite)).form?.status, 422);
  const result = await submitInvoiceReplacement(post(confirmation), user, id, (actual, revision) => {
    assert.equal(actual, id);
    assert.equal(revision, 3);
    return Promise.resolve({ kind: "replaced", replacementId: contractId });
  });
  assert.equal(result.response?.status, 303);
  assert.equal(result.response.headers.get("Location"), "/invoices/" + contractId);
  assert.equal(result.response.headers.get("Cache-Control"), "private, no-store");
});
void test("replacement failures require fresh review and cancellation review only offers approved saved snapshots", async () => {
  for (const [kind, status] of [
    ["stale", 409],
    ["not_approved", 409],
    ["invalid", 422],
    ["missing", 404],
    ["unavailable", 503],
  ] as const) {
    const result = await submitInvoiceReplacement(post({ expected_revision: "3", action: "confirm" }), user, id, () =>
      Promise.resolve({ kind }),
    );
    assert.equal(result.response?.status ?? result.form?.status, status);
  }
  const pending = await cancellationReview(id, () => Promise.resolve({ kind: "success", value: invoice }));
  assert.equal(pending.canReplace, false);
  assert.equal(pending.status, 409);
  const approved = { ...invoice, status: "approved", approved_at: "2026-12-06T12:00:00Z", approved_by: user };
  const review = await cancellationReview(id, () => Promise.resolve({ kind: "success", value: approved }));
  assert.equal(review.canReplace, true);
  assert.deepEqual(review.invoice, approved);
  assert.equal(
    (
      await cancellationReview(id, () =>
        Promise.resolve({ kind: "success", value: { ...approved, status: "cancelled" } }),
      )
    ).canReplace,
    false,
  );
});

const replacementCanaries = {
  bearer: "SYNTHETIC_ONLY_REPLACEMENT_BEARER",
  customer: "SYNTHETIC_ONLY_REPLACEMENT_CUSTOMER",
  message: "SYNTHETIC_ONLY_REPLACEMENT_MESSAGE",
  stack: "SYNTHETIC_ONLY_REPLACEMENT_STACK",
  cause: "SYNTHETIC_ONLY_REPLACEMENT_CAUSE",
};
const replacementConsoleMethods = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
  "trace",
  "dir",
  "dirxml",
  "table",
  "assert",
  "group",
  "groupCollapsed",
] as const;

function containsReplacementPrivate(value: unknown, forbidden: readonly unknown[], seen = new Set<object>()): boolean {
  if (forbidden.some((item) => item === value)) return true;
  if (typeof value === "string") return forbidden.some((item) => typeof item === "string" && value.includes(item));
  if (value === null || typeof value !== "object" || seen.has(value)) return false;
  seen.add(value);
  if (
    value instanceof Error &&
    [value.message, value.stack, value.cause].some((item) => containsReplacementPrivate(item, forbidden, seen))
  )
    return true;
  return Reflect.ownKeys(value).some((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return (
      containsReplacementPrivate(String(key), forbidden, seen) ||
      (descriptor !== undefined &&
        "value" in descriptor &&
        containsReplacementPrivate(descriptor.value, forbidden, seen))
    );
  });
}

async function observeReplacement<T>(t: TestContext, work: () => Promise<T>) {
  const calls: { method: (typeof replacementConsoleMethods)[number]; args: unknown[] }[] = [];
  const originalFetch = globalThis.fetch;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Preserve identity only; these saved references are never invoked.
  const originalConsole = replacementConsoleMethods.map((method) => console[method]);
  let blockedFetchCalls = 0;
  let rejected = false;
  let failure: unknown;
  let value: T | undefined;
  try {
    t.mock.method(globalThis, "fetch", () => {
      blockedFetchCalls++;
      return Promise.reject(new Error("Default transport is forbidden in replacement privacy tests"));
    });
    for (const method of replacementConsoleMethods)
      t.mock.method(console, method, (...args: unknown[]) => {
        calls.push({ method, args });
      });
    try {
      value = await work();
    } catch (error) {
      rejected = true;
      failure = error;
    }
  } finally {
    t.mock.restoreAll();
    assert.ok(globalThis.fetch === originalFetch, "replacement default transport restored");
    assert.ok(
      replacementConsoleMethods.every((method, index) => console[method] === originalConsole[index]),
      "replacement console sinks restored",
    );
  }
  return { calls, value, failure, rejected, blockedFetchCalls };
}

void test(
  "replacement observer detects hidden private fields and restores globals after callback assertions",
  { concurrency: false },
  async (t) => {
    const upstream = new Error(replacementCanaries.message, { cause: new Error(replacementCanaries.cause) });
    upstream.stack = replacementCanaries.stack;
    const nested: { error: Error; self?: unknown } = { error: upstream };
    nested.self = nested;
    for (const canary of [replacementCanaries.message, replacementCanaries.stack, replacementCanaries.cause])
      assert.ok(containsReplacementPrivate(nested, [canary]), "replacement observer sees each hidden Error field");
    assert.ok(containsReplacementPrivate(nested, [upstream]), "replacement observer sees raw error identity");
    assert.ok(
      !containsReplacementPrivate({ status: 503, message: "Reload the invoice." }, Object.values(replacementCanaries)),
      "safe failure guidance is permitted",
    );
    for (const shouldThrow of [false, true]) {
      const observed = await observeReplacement(t, async () => {
        console.error(nested);
        await assert.rejects(fetch("http://127.0.0.1:54321/blocked"), /Default transport is forbidden/);
        if (shouldThrow) assert.fail("Controlled replacement fixture assertion");
      });
      assert.equal(observed.rejected, shouldThrow);
      assert.equal(observed.blockedFetchCalls, 1, "network denial guard intercepted the fixture request");
      assert.equal(observed.calls.length, 1);
      assert.ok(
        containsReplacementPrivate(observed.calls[0].args, [replacementCanaries.cause]),
        "raw captured cause remains inspectable",
      );
      if (shouldThrow)
        assert.ok(
          observed.failure instanceof assert.AssertionError,
          "assertion failure remains observable after restoration",
        );
    }
  },
);
