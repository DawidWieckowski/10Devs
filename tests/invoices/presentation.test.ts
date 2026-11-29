import assert from "node:assert/strict";
import { test } from "node:test";
import { firstInvoiceState, invoiceEntries } from "../../src/lib/invoices/presentation.js";
import type { Invoice } from "../../src/lib/invoices/repository.js";

const invoice: Invoice = {
  id: "12345678-1234-4234-8234-123456789abc",
  contract_id: "12345678-1234-4234-8234-123456789def",
  created_at: "2026-11-11T00:00:00Z",
  due_date: "2020-01-31",
  status: "unapproved",
  revision: 0,
  customer_name: "Snapshot customer",
  customer_address: "Snapshot address",
  customer_email: "snapshot@example.com",
  customer_phone: "+48 123",
  customer_tax_id: "SNAPSHOT-TAX",
  insurance_category: "Vehicle",
  insured_subject: "Snapshot subject",
  policy_number: "SNAPSHOT-POLICY",
  payment_cycle: "monthly",
  amount: "9999999999.99",
  currency: "PLN",
};
void test("ready presentation uses every persisted invoice snapshot and exact amount", () => {
  const state = firstInvoiceState({ kind: "success", value: invoice }, "2099-01-01");
  assert.equal(state.kind, "ready");
  assert.deepEqual(Object.fromEntries(invoiceEntries(state.invoice)), {
    "Invoice ID": invoice.id,
    "Due date": "2020-01-31",
    Status: "Unapproved",
    "Customer name": "Snapshot customer",
    "Postal address": "Snapshot address",
    Email: "snapshot@example.com",
    Phone: "+48 123",
    "Tax ID": "SNAPSHOT-TAX",
    "Insurance category": "Vehicle",
    "Insured subject": "Snapshot subject",
    "Policy number": "SNAPSHOT-POLICY",
    "Payment cycle": "monthly",
    Amount: "9999999999.99 PLN",
  });
});
void test("future pending switches to missing at Warsaw midnight rather than UTC midnight", () => {
  const empty = { kind: "success", value: null } as const;
  assert.deepEqual(firstInvoiceState(empty, "2026-11-11", new Date("2026-11-10T22:59:59Z")), {
    kind: "pending",
    dueDate: "2026-11-11",
  });
  assert.deepEqual(firstInvoiceState(empty, "2026-11-11", new Date("2026-11-10T23:00:00Z")), { kind: "missing" });
  assert.deepEqual(firstInvoiceState(empty, "2020-01-01", new Date("2026-11-11T12:00:00Z")), { kind: "missing" });
});
void test("unavailable invoice storage never claims a future invoice is pending or saved", () => {
  assert.deepEqual(firstInvoiceState({ kind: "unavailable" }, "9999-12-31"), { kind: "unavailable" });
});
void test("optional snapshot blanks have explicit display values", () => {
  const entries = Object.fromEntries(
    invoiceEntries({
      ...invoice,
      customer_email: null,
      customer_phone: null,
      customer_tax_id: null,
      policy_number: null,
    }),
  );
  for (const field of ["Email", "Phone", "Tax ID", "Policy number"]) assert.equal(entries[field], "Not supplied");
});
