import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { before, after, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createContract } from "../../.test-build/src/lib/contracts/repository.js";
import { getFirstInvoice } from "../../.test-build/src/lib/invoices/repository.js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || !serviceKey) throw new Error("Invoice tests require disposable local Supabase credentials.");
const target = new URL(url);
if (
  !["http:", "https:"].includes(target.protocol) ||
  !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) ||
  target.username ||
  target.password
)
  throw new Error("Invoice persistence tests refuse non-loopback targets before writes.");
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const anonymous = createClient(url, key, options);
const accounts = [];
const snapshotFields = [
  "customer_name",
  "customer_address",
  "customer_email",
  "customer_phone",
  "customer_tax_id",
  "insurance_category",
  "insured_subject",
  "policy_number",
  "payment_cycle",
  "amount",
  "currency",
];
function input(extra = {}) {
  return {
    submission_id: randomUUID(),
    customer_name: "Invoice fixture",
    customer_address: "Example Street 1, Warsaw",
    customer_email: "invoice@example.com",
    customer_phone: "+48 123",
    customer_tax_id: "TAX-1",
    insurance_category: "Vehicle",
    insured_subject: "Fixture vehicle",
    policy_number: "LOCAL-INVOICE",
    payment_cycle: "monthly",
    amount: "9999999999.99",
    currency: "PLN",
    start_date: "2020-01-31",
    end_date: "2020-01-31",
    ...extra,
  };
}
async function save(data = input()) {
  const result = await createContract(accounts[0].client, accounts[0].id, data);
  assert.equal(result.kind, "success");
  return result.value;
}
async function read(contractId, client = accounts[1].client) {
  const result = await getFirstInvoice(client, contractId);
  assert.equal(result.kind, "success");
  return result.value;
}
before(async () => {
  for (let i = 0; i < 2; i++) {
    const email = `invoice-${randomUUID()}@example.com`;
    const password = `Local-only-${randomUUID()}!`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.equal(created.error, null);
    const account = { id: created.data.user.id, client: createClient(url, key, options) };
    accounts.push(account);
    assert.equal((await account.client.auth.signInWithPassword({ email, password })).error, null);
  }
});
after(async () => {
  for (const account of accounts) {
    const contracts = await admin.from("insurance_contracts").select("id").eq("created_by", account.id);
    assert.equal(contracts.error, null);
    if (contracts.data.length)
      assert.equal(
        (
          await admin
            .from("invoices")
            .delete()
            .in(
              "contract_id",
              contracts.data.map((row) => row.id),
            )
        ).error,
        null,
      );
    assert.equal((await admin.from("insurance_contracts").delete().eq("created_by", account.id)).error, null);
    assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null);
  }
});

void test("all cycles create one exact historical same-day snapshot with shared access", async () => {
  for (const payment_cycle of ["monthly", "semiannual", "annual"]) {
    const data = input({ payment_cycle });
    const contract = await save(data);
    const invoice = await read(contract.id);
    assert.ok(invoice);
    assert.equal(invoice.contract_id, contract.id);
    assert.equal(invoice.due_date, data.start_date);
    assert.equal(invoice.status, "unapproved");
    assert.ok(invoice.id && invoice.created_at);
    for (const field of snapshotFields) assert.equal(invoice[field], data[field], field);
    assert.deepEqual(await read(contract.id, accounts[0].client), invoice);
    const changed = await admin
      .from("insurance_contracts")
      .update({ customer_name: "Later customer", amount: "1.00", insured_subject: "Later subject" })
      .eq("id", contract.id);
    assert.equal(changed.error, null);
    assert.deepEqual(await read(contract.id), invoice, "Existing snapshots must not follow contract updates");
  }
});
void test("Warsaw today is due, future contracts create no invoice, optional fields stay null", async () => {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const due = await save(
    input({
      start_date: today,
      end_date: today,
      amount: "0.01",
      policy_number: null,
      customer_email: null,
      customer_phone: null,
      customer_tax_id: null,
    }),
  );
  const invoice = await read(due.id);
  assert.equal(invoice.due_date, today);
  assert.equal(invoice.amount, "0.01");
  for (const field of ["policy_number", "customer_email", "customer_phone", "customer_tax_id"])
    assert.equal(invoice[field], null);
  const future = await save(input({ start_date: "9999-12-31", end_date: "9999-12-31" }));
  assert.equal(await read(future.id), null);
  assert.equal(await read(randomUUID()), null);
  assert.equal(await read("invalid"), null);
});
void test("concurrent submission retries produce one invoice and database rejects duplicate period", async () => {
  const data = input();
  const results = await Promise.all(
    Array.from({ length: 6 }, () => createContract(accounts[0].client, accounts[0].id, data)),
  );
  assert.ok(results.every((result) => result.kind === "success"));
  assert.equal(new Set(results.map((result) => result.value.id)).size, 1);
  const id = results[0].value.id;
  const rows = await admin.from("invoices").select("id").eq("contract_id", id);
  assert.equal(rows.error, null);
  assert.equal(rows.data.length, 1);
  const invoice = await read(id);
  const { id: _id, created_at: _created, ...duplicate } = invoice;
  assert.equal((await admin.from("invoices").insert(duplicate)).error?.code, "23505");
});
void test("invoice writes and anonymous reads are denied; internal generation is not an RPC", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const { id: _id, created_at: _created, ...copy } = invoice;
  assert.ok((await anonymous.from("invoices").select("id")).error);
  for (const client of [anonymous, ...accounts.map((account) => account.client)]) {
    assert.ok((await client.from("invoices").insert(copy)).error);
    assert.ok((await client.from("invoices").update({ status: "unapproved" }).eq("id", invoice.id)).error);
    assert.ok((await client.from("invoices").delete().eq("id", invoice.id)).error);
    assert.ok((await client.rpc("create_first_contract_invoice")).error);
  }
  assert.deepEqual(await read(contract.id), invoice);
});
void test("invoice constraints reject extra precision, invalid amounts, currency and status", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const { id: _id, created_at: _created, ...copy } = invoice;
  for (const invalid of [
    { amount: "1.234" },
    { amount: "0" },
    { amount: "-1" },
    { amount: "10000000000" },
    { amount: "NaN" },
    { amount: "Infinity" },
    { currency: "EUR" },
    { status: "approved" },
  ]) {
    const result = await admin.from("invoices").insert({ ...copy, due_date: "2020-02-01", ...invalid });
    assert.equal(result.error?.code, "23514", `Invoice constraint ${Object.keys(invalid)[0]}`);
  }
});
void test("injected invoice failure rolls back the authenticated contract insert", () => {
  // The failure trigger and test insert exist only in this transaction. The fixture
  // identity proves docker's database matches the API used by this test process.
  const id = randomUUID();
  const submission = randomUUID();
  const user = accounts[0].id;
  const sql = `begin;
    do $$ begin if not exists (select 1 from auth.users where id = '${user}'::uuid) then raise exception 'Local database binding mismatch'; end if; end $$;
    create function public.invoice_test_failure_${id.replaceAll("-", "")}() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'injected invoice failure' using errcode = 'P0001'; end $$;
    create trigger invoice_test_failure before insert on public.invoices for each row execute function public.invoice_test_failure_${id.replaceAll("-", "")}();
    set local role authenticated;
    select set_config('request.jwt.claim.sub', '${user}', true);
    do $$ begin
      begin
        insert into public.insurance_contracts (submission_id, created_by, customer_name, customer_address, insurance_category, insured_subject, amount, start_date, end_date, payment_cycle)
        values ('${submission}', '${user}', '${submission}', 'Local address', 'Vehicle', 'Local subject', 1.00, '2020-01-01', '2020-01-01', 'monthly');
        raise exception 'Expected invoice failure was not raised' using errcode = 'P0002';
      exception when sqlstate 'P0001' then
        if sqlerrm <> 'injected invoice failure' then raise; end if;
      end;
      if exists (select 1 from public.insurance_contracts where submission_id = '${submission}') or exists (select 1 from public.invoices where customer_name = '${submission}') then
        raise exception 'Atomic rollback failed';
      end if;
    end $$;
    rollback;`;
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_10x-astro-starter",
      "psql",
      "-U",
      "supabase_admin",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-q",
    ],
    { input: sql, stdio: ["pipe", "pipe", "pipe"] },
  );
});
