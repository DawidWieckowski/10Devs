import assert from "node:assert/strict";
import { test } from "node:test";
import { invoiceEditableFields, validateInvoiceFields } from "../../src/lib/invoices/validation.js";

const fields = {
  customer_name: "Invoice customer",
  customer_address: "Example Street 1, Warsaw",
  customer_email: "customer@example.com",
  customer_phone: "+48 123",
  customer_tax_id: "TAX-1",
  insurance_category: "Vehicle",
  insured_subject: "Test car",
  policy_number: "POLICY-1",
  amount: "123.45",
};

void test("invoice correction normalizes only its nine editable fields without requiring contract dates", () => {
  const parsed = validateInvoiceFields({
    ...fields,
    customer_name: " Invoice customer ",
    amount: "00123,4",
    customer_phone: " ",
  });
  assert.equal(parsed.valid, true);
  assert.deepEqual(parsed.value, {
    ...fields,
    customer_name: "Invoice customer",
    amount: "123.40",
    customer_phone: null,
  });
  assert.equal(invoiceEditableFields.length, 9);
  for (const amount of ["0.01", "9999999999.99"]) {
    const result = validateInvoiceFields({ ...fields, amount });
    assert.equal(result.valid, true);
    assert.equal(result.value.amount, amount);
  }
});
void test("invoice correction rejects fixed context, unknown fields and invalid payload shapes", () => {
  for (const field of [
    "id",
    "contract_id",
    "due_date",
    "created_at",
    "currency",
    "status",
    "payment_cycle",
    "revision",
    "unexpected",
  ]) {
    assert.equal(validateInvoiceFields({ ...fields, [field]: "forged" }).valid, false, field);
  }
  for (const value of [null, [], "invoice", 1]) assert.equal(validateInvoiceFields(value).valid, false);
});
void test("invoice correction validates exact money, required text, email, lengths and untrusted types", () => {
  for (const amount of ["0", "-1", "1.234", "10000000000", "NaN", "Infinity", "1e2", 123.45, null])
    assert.equal(validateInvoiceFields({ ...fields, amount }).valid, false);
  for (const field of ["customer_name", "customer_address", "insurance_category", "insured_subject"])
    for (const value of ["", " ", null, 42, ["text"]])
      assert.equal(validateInvoiceFields({ ...fields, [field]: value }).valid, false, field);
  for (const [field, limit] of [
    ["customer_name", 200],
    ["customer_address", 2000],
    ["customer_email", 254],
    ["customer_phone", 100],
    ["customer_tax_id", 100],
    ["insurance_category", 200],
    ["insured_subject", 2000],
    ["policy_number", 200],
  ] as const)
    assert.equal(validateInvoiceFields({ ...fields, [field]: "x".repeat(limit + 1) }).valid, false, field);
  for (const customer_email of ["invalid", "a@b", "x y@example.com", ["user@example.com"]])
    assert.equal(validateInvoiceFields({ ...fields, customer_email }).valid, false);
  assert.equal(validateInvoiceFields({ ...fields, customer_name: "x\0y" }).valid, false);
});
void test("optional invoice values can be cleared and missing optional input becomes null", () => {
  const result = validateInvoiceFields({
    ...fields,
    customer_email: "",
    customer_phone: undefined,
    customer_tax_id: null,
    policy_number: " ",
  });
  assert.equal(result.valid, true);
  for (const field of ["customer_email", "customer_phone", "customer_tax_id", "policy_number"] as const)
    assert.equal(result.value[field], null);
});
