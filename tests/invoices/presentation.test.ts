import type { InsuranceContract } from "../../src/lib/contracts/repository.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { firstInvoiceState, invoiceEntries, replacementInvoice } from "../../src/lib/invoices/presentation.js";
import type { Invoice } from "../../src/lib/invoices/repository.js";

const invoice: Invoice = {
  id: "12345678-1234-4234-8234-123456789abc",
  contract_id: "12345678-1234-4234-8234-123456789def",
  created_at: "2026-11-11T00:00:00Z",
  due_date: "2020-01-31",
  status: "unapproved",
  approved_at: null,
  approved_by: null,
  cancelled_at: null,
  cancelled_by: null,
  replaces_invoice_id: null,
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
void test("deleted first-period presentation retains the saved identity and snapshot", () => {
  const deleted = { ...invoice, status: "deleted" };
  assert.deepEqual(firstInvoiceState({ kind: "success", value: deleted }, "2099-01-01"), {
    kind: "ready",
    invoice: deleted,
  });
  assert.deepEqual(
    invoiceEntries(deleted),
    invoiceEntries(invoice).map(([label, value]) => [label, label === "Status" ? "Deleted" : value]),
  );
});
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

void test("regeneration presentation copies current snapshot fields while preserving invoice identity and original due date", () => {
  const contract: InsuranceContract = {
    ...invoice,
    id: invoice.contract_id,
    created_by: invoice.id,
    submission_id: invoice.id,
    start_date: "2024-06-01",
    end_date: "2027-06-01",
    revision: 9,
    customer_name: "Current customer",
    customer_address: "Current address",
    customer_email: null,
    customer_phone: null,
    customer_tax_id: null,
    insurance_category: "Property",
    insured_subject: "Current property",
    policy_number: null,
    payment_cycle: "annual",
    amount: "0.01",
  };
  const replacement = replacementInvoice(invoice, contract);
  assert.equal(replacement.id, invoice.id);
  assert.equal(replacement.contract_id, invoice.contract_id);
  assert.equal(replacement.due_date, invoice.due_date);
  assert.equal(replacement.created_at, invoice.created_at);
  assert.equal(replacement.revision, invoice.revision);
  assert.equal(replacement.customer_name, contract.customer_name);
  assert.equal(replacement.customer_address, contract.customer_address);
  assert.equal(replacement.customer_email, null);
  assert.equal(replacement.customer_phone, null);
  assert.equal(replacement.customer_tax_id, null);
  assert.equal(replacement.policy_number, null);
  assert.equal(replacement.insurance_category, contract.insurance_category);
  assert.equal(replacement.insured_subject, contract.insured_subject);
  assert.equal(replacement.payment_cycle, "annual");
  assert.equal(Object.fromEntries(invoiceEntries(replacement)).Amount, "0.01 PLN");
});

void test("all invoice presentations show actual approved state and authoritative attribution in explicit UTC", () => {
  const approved = {
    ...invoice,
    status: "approved",
    approved_at: "2026-12-03T13:14:15+01:00",
    approved_by: invoice.id,
  };
  const entries = Object.fromEntries(invoiceEntries(approved));
  assert.equal(entries.Status, "Approved");
  assert.equal(entries["Approved at"], "2026-12-03 12:14:15.000 UTC");
  assert.equal(entries["Approved by (employee reference)"], invoice.id);
  assert.equal(entries.Amount, "9999999999.99 PLN");
  const pending = Object.fromEntries(invoiceEntries(invoice));
  assert.equal(pending.Status, "Unapproved");
  assert.equal("Approved at" in pending, false);
  const unavailable = Object.fromEntries(invoiceEntries({ ...approved, approved_at: "invalid", approved_by: null }));
  assert.equal(unavailable["Approved at"], "Unavailable");
  assert.equal(unavailable["Approved by (employee reference)"], "Unavailable");
});

void test("cancelled history retains original approval and displays cancellation and predecessor", () => {
  const cancelled = {
    ...invoice,
    status: "cancelled",
    approved_at: "2026-12-03T12:00:00Z",
    approved_by: invoice.id,
    cancelled_at: "2026-12-06T12:00:00Z",
    cancelled_by: invoice.contract_id,
    replaces_invoice_id: invoice.contract_id,
  };
  const entries = Object.fromEntries(invoiceEntries(cancelled));
  assert.equal(entries.Status, "Cancelled");
  assert.equal(entries["Approved by (employee reference)"], invoice.id);
  assert.equal(entries["Cancelled by (employee reference)"], invoice.contract_id);
  assert.equal(entries["Replaces invoice"], invoice.contract_id);
});
