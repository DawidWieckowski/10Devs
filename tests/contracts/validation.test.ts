import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeAmount, validateContract } from "../../src/lib/contracts/validation.js";

const valid = {
  submission_id: "12345678-1234-4234-8234-123456789abc",
  customer_name: "Example customer",
  customer_address: "Example Street 1, Warsaw",
  insurance_category: "Vehicle",
  insured_subject: "Example vehicle",
  amount: "1200",
  start_date: "2024-01-31",
  end_date: "2025-01-31",
  payment_cycle: "monthly",
};

void test("normalizes exact money, trimmed fields and optional blanks", () => {
  const result = validateContract({
    ...valid,
    customer_name: "  Example customer  ",
    amount: "001200,5",
    policy_number: " ",
  });
  assert.ok(result.valid);
  assert.equal(result.value.amount, "1200.50");
  assert.equal(result.value.customer_name, "Example customer");
  assert.equal(result.value.policy_number, null);
  assert.equal(result.value.customer_email, null);
  assert.equal(result.value.currency, "PLN");
});

void test("rejects invalid and imprecise amounts without rounding", () => {
  for (const amount of ["0", "0.00", "-1", "1.234", "1e3", "1,000.00", "NaN", "Infinity", "10000000000", 1200, null]) {
    assert.equal(validateContract({ ...valid, amount }).valid, false, String(amount));
  }
  assert.equal(normalizeAmount("9999999999.99"), "9999999999.99");
  assert.equal(normalizeAmount("0.01"), "0.01");
});

void test("allows historical, future, ended, and equal-bound calendar dates", () => {
  for (const date of ["0001-01-01", "2024-02-29", "1999-12-31", "2099-12-31"]) {
    assert.equal(validateContract({ ...valid, start_date: date, end_date: date }).valid, true, date);
  }
  for (const date of ["2023-02-29", "2024-02-30", "2024-04-31", "0000-01-01", "2024-1-01", "2024-01-01T00:00:00Z"]) {
    assert.equal(validateContract({ ...valid, start_date: date }).valid, false, date);
  }
  assert.equal(validateContract({ ...valid, end_date: "2024-01-30" }).valid, false);
});

void test("accepts exactly the supported cycles and PLN currency", () => {
  for (const payment_cycle of ["monthly", "semiannual", "annual"]) {
    assert.equal(validateContract({ ...valid, payment_cycle }).valid, true);
  }
  for (const payment_cycle of ["weekly", "", 12]) {
    assert.equal(validateContract({ ...valid, payment_cycle }).valid, false);
  }
  assert.equal(validateContract({ ...valid, currency: "EUR" }).valid, false);
});

void test("validates required text, optional fields, UUID and untrusted field types", () => {
  for (const field of ["customer_name", "customer_address", "insurance_category", "insured_subject"]) {
    assert.equal(validateContract({ ...valid, [field]: " \n " }).valid, false, field);
    assert.equal(validateContract({ ...valid, [field]: ["value"] }).valid, false, field);
  }
  assert.equal(validateContract({ ...valid, customer_email: "invalid" }).valid, false);
  assert.equal(validateContract({ ...valid, submission_id: "not-a-uuid" }).valid, false);
  assert.equal(validateContract(null).valid, false);
  assert.equal(validateContract([]).valid, false);
  for (const [field, limit] of Object.entries({
    customer_name: 200,
    customer_address: 2000,
    insurance_category: 200,
    insured_subject: 2000,
    policy_number: 200,
    customer_phone: 100,
    customer_tax_id: 100,
  })) {
    assert.equal(validateContract({ ...valid, [field]: "x".repeat(limit) }).valid, true, field);
    assert.equal(validateContract({ ...valid, [field]: "x".repeat(limit + 1) }).valid, false, field);
  }
  assert.equal(validateContract({ ...valid, customer_name: "😀".repeat(200) }).valid, true);
  assert.equal(
    validateContract({ ...valid, customer_email: "person@example.com", policy_number: "POL-1" }).valid,
    true,
  );
});
