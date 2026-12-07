import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createContract, getContract, listContracts } from "../../.test-build/src/lib/contracts/repository.js";
import { copyContractForm } from "../../.test-build/src/lib/contracts/copy.js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const appUrl = process.env.BASE_URL ?? "http://127.0.0.1:4321";
if (!url || !key || !serviceKey) {
  throw new Error(
    "Contract persistence tests require SUPABASE_URL, SUPABASE_KEY, and SUPABASE_SERVICE_ROLE_KEY for disposable local Supabase.",
  );
}
for (const target of [url, appUrl]) {
  const parsed = new URL(target);
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error("Contract persistence tests refuse non-loopback database and app targets before any writes.");
  }
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const anonymous = createClient(url, key, options);
const accounts = [];
const input = (extra = {}) => ({
  submission_id: randomUUID(),
  customer_name: "Local test customer",
  customer_address: "Example Street 1, Warsaw",
  customer_email: null,
  customer_phone: null,
  customer_tax_id: null,
  policy_number: "LOCAL-TEST-POLICY",
  insurance_category: "Vehicle",
  insured_subject: "Local test vehicle",
  amount: "1200.00",
  currency: "PLN",
  start_date: "2020-01-31",
  end_date: "2020-12-31",
  payment_cycle: "monthly",
  ...extra,
});

before(async () => {
  for (let i = 0; i < 2; i++) {
    const email = `contract-${randomUUID()}@example.com`;
    const password = `Local-only-${randomUUID()}!`;
    const provisioned = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.equal(provisioned.error, null, "Local fixture provisioning failed");
    assert.ok(provisioned.data.user);
    const account = { id: provisioned.data.user.id, client: createClient(url, key, options) };
    accounts.push(account);
    const signedIn = await account.client.auth.signInWithPassword({ email, password });
    assert.equal(signedIn.error, null, "Local fixture login failed");
  }
});

after(async () => {
  for (const account of accounts) {
    const contracts = await admin.from("insurance_contracts").select("id").eq("created_by", account.id);
    assert.equal(contracts.error, null);
    if (contracts.data.length) {
      const invoices = await admin
        .from("invoices")
        .delete()
        .in(
          "contract_id",
          contracts.data.map((row) => row.id),
        );
      assert.equal(invoices.error, null);
    }
    const removed = await admin.from("insurance_contracts").delete().eq("created_by", account.id);
    assert.equal(removed.error, null, "Local contract cleanup failed");
    const user = await admin.auth.admin.deleteUser(account.id);
    assert.equal(user.error, null, "Local user cleanup failed");
  }
});

void test("saves exact values and makes records visible to another employee", async () => {
  const first = accounts[0];
  const data = input({
    amount: "9999999999.99",
    customer_email: "person@example.com",
    customer_phone: "+48 123",
    customer_tax_id: "TAX-1",
  });
  const saved = await createContract(first.client, first.id, data);
  assert.equal(saved.kind, "success");
  assert.equal(saved.created, true);
  for (const [field, value] of Object.entries(data)) assert.equal(saved.value[field], value, field);
  assert.equal(saved.value.created_by, first.id);
  const reopened = await getContract(accounts[1].client, saved.value.id);
  assert.equal(reopened.kind, "success");
  assert.deepEqual(reopened.value, saved.value);
  const listed = await listContracts(accounts[1].client);
  assert.equal(listed.kind, "success");
  assert.ok(listed.value.some((row) => row.id === saved.value.id));
  assert.equal((await getContract(first.client, randomUUID())).value, null);
  assert.equal((await getContract(first.client, "invalid")).value, null);
});

void test("concurrent retries save once; changed input conflicts without overwriting", async () => {
  const first = accounts[0];
  const data = input();
  const results = await Promise.all(Array.from({ length: 6 }, () => createContract(first.client, first.id, data)));
  assert.ok(results.every((result) => result.kind === "success"));
  assert.equal(new Set(results.map((result) => result.value.id)).size, 1);
  assert.equal(results.filter((result) => result.created).length, 1);
  const count = await first.client
    .from("insurance_contracts")
    .select("id", { count: "exact", head: true })
    .eq("submission_id", data.submission_id);
  assert.equal(count.error, null);
  assert.equal(count.count, 1);
  assert.equal((await createContract(first.client, first.id, { ...data, amount: "99.00" })).kind, "conflict");
  assert.equal((await createContract(accounts[1].client, accounts[1].id, data)).kind, "conflict");
  assert.equal((await getContract(first.client, results[0].value.id)).value.amount, "1200.00");
  const independent = await createContract(first.client, first.id, { ...data, submission_id: randomUUID() });
  assert.equal(independent.kind, "success");
  assert.notEqual(independent.value.id, results[0].value.id);
});

void test("equivalent normalized retries return the original row", async () => {
  const first = accounts[0];
  const data = input({ policy_number: null });
  const saved = await createContract(first.client, first.id, {
    ...data,
    customer_name: " Local test customer ",
    amount: "001200,0",
    customer_email: " ",
  });
  const retry = await createContract(first.client, first.id, data);
  assert.equal(saved.kind, "success");
  assert.equal(retry.kind, "success");
  assert.equal(saved.value.id, retry.value.id);
  assert.equal(retry.created, false);
});

void test("database independently rejects invalid contract values without rounding", async () => {
  const first = accounts[0];
  const cases = [
    { amount: "1.234" },
    { amount: "0" },
    { amount: "-1" },
    { amount: "10000000000" },
    { amount: "NaN" },
    { amount: "Infinity" },
    { currency: "EUR" },
    { customer_name: "" },
    { customer_name: "  customer  " },
    { customer_address: "\t\n" },
    { insurance_category: "" },
    { insured_subject: "x".repeat(2001) },
    { customer_name: "x".repeat(201) },
    { customer_phone: "x".repeat(101) },
    { customer_tax_id: "x".repeat(101) },
    { policy_number: "x".repeat(201) },
    { customer_email: "invalid" },
    { customer_email: " user@example.com " },
    { customer_phone: " " },
    { customer_tax_id: " TAX " },
    { policy_number: "\tPOLICY" },
    { payment_cycle: "weekly" },
    { start_date: "2020-02-30" },
    { end_date: "2019-01-01" },
    { start_date: "0001-01-01 BC" },
    { end_date: "10000-01-01" },
  ];
  for (const invalid of cases) {
    const result = await first.client.from("insurance_contracts").insert({ ...input(invalid), created_by: first.id });
    assert.ok(result.error, `Database accepted invalid field ${Object.keys(invalid)[0]}`);
  }
  for (const payment_cycle of ["monthly", "semiannual", "annual"]) {
    const result = await createContract(
      first.client,
      first.id,
      input({ payment_cycle, start_date: "2024-02-29", end_date: "2024-02-29", amount: "0.01" }),
    );
    assert.equal(result.kind, "success");
    assert.equal(result.value.amount, "0.01");
  }
});

void test("anonymous requests and forged creators are denied at the database boundary", async () => {
  assert.ok((await anonymous.from("insurance_contracts").select("id")).error);
  assert.ok((await anonymous.from("insurance_contracts").insert({ ...input(), created_by: accounts[0].id })).error);
  const forged = await accounts[0].client
    .from("insurance_contracts")
    .insert({ ...input(), created_by: accounts[1].id });
  assert.ok(forged.error);
});

void test("ordinary employees cannot update or delete contracts", async () => {
  const first = accounts[0];
  const saved = await createContract(first.client, first.id, input());
  assert.equal(saved.kind, "success");
  for (const employee of accounts) {
    const changed = await employee.client
      .from("insurance_contracts")
      .update({ customer_name: "Overwrite" })
      .eq("id", saved.value.id);
    assert.ok(changed.error);
    const removed = await employee.client.from("insurance_contracts").delete().eq("id", saved.value.id);
    assert.ok(removed.error);
  }
  assert.deepEqual((await getContract(first.client, saved.value.id)).value, saved.value);
});

void test("list is bounded to 25 rows and rejects invalid page numbers", async () => {
  const first = accounts[0];
  for (let i = 0; i < 26; i++) {
    assert.equal((await createContract(first.client, first.id, input())).kind, "success");
  }
  const firstPage = await listContracts(first.client);
  const secondPage = await listContracts(first.client, 2);
  assert.equal(firstPage.kind, "success");
  assert.equal(secondPage.kind, "success");
  assert.equal(firstPage.value.length, 25);
  assert.ok(secondPage.value.length > 0);
  assert.equal(
    new Set([...firstPage.value, ...secondPage.value].map((row) => row.id)).size,
    firstPage.value.length + secondPage.value.length,
  );
  for (const page of [0, -1, 1.5, 10001, Infinity])
    assert.equal((await listContracts(first.client, page)).kind, "unavailable");
});

void test("validation rejects bad input before writing", async () => {
  const first = accounts[0];
  const data = input({ amount: "0" });
  const result = await createContract(first.client, first.id, data);
  assert.equal(result.kind, "invalid");
  const lookup = await first.client.from("insurance_contracts").select("id").eq("submission_id", data.submission_id);
  assert.equal(lookup.error, null);
  assert.deepEqual(lookup.data, []);
});

void test("editable copy saves independently once and leaves source and its invoice snapshot unchanged", async () => {
  const first = accounts[0];
  const original = await createContract(first.client, first.id, input());
  assert.equal(original.kind, "success");
  const originalInvoices = await admin.from("invoices").select("*,amount::text").eq("contract_id", original.value.id);
  assert.equal(originalInvoices.error, null);
  const fields = {
    ...copyContractForm(original.value, randomUUID()).values,
    customer_name: "Independent copied customer",
    start_date: "2020-02-29",
    end_date: "2020-02-29",
  };
  const results = await Promise.all([0, 1].map(() => createContract(first.client, first.id, fields)));
  for (const result of results) assert.equal(result.kind, "success");
  assert.equal(results[0].value.id, results[1].value.id);
  assert.notEqual(results[0].value.id, original.value.id);
  assert.equal(results[0].value.revision, 0);
  assert.equal(results[0].value.amount, original.value.amount);
  assert.equal(results[0].value.customer_name, "Independent copied customer");
  assert.equal((await createContract(first.client, first.id, { ...fields, amount: "1.00" })).kind, "conflict");
  assert.deepEqual((await getContract(accounts[1].client, original.value.id)).value, original.value);
  assert.deepEqual(
    (await admin.from("invoices").select("*,amount::text").eq("contract_id", original.value.id)).data,
    originalInvoices.data,
  );
  const copiedInvoices = await admin.from("invoices").select("*").eq("contract_id", results[0].value.id);
  assert.equal(copiedInvoices.error, null);
  assert.equal(copiedInvoices.data.length, 1);
  assert.equal(copiedInvoices.data[0].due_date, "2020-02-29");
});
