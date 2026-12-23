import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createContract } from "../../.test-build/src/lib/contracts/repository.js";
import {
  approveInvoice,
  cancelAndReplaceInvoice,
  getFirstInvoice,
  getRecurringInvoices,
  getInvoice,
  editInvoice,
  regenerateInvoice,
  setInvoiceDeleted,
} from "../../.test-build/src/lib/invoices/repository.js";
import { invoiceEditableFields } from "../../.test-build/src/lib/invoices/validation.js";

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
  // Dispatcher tests use future timestamps; never run them on retained manual data.
  assert.equal(process.env.INVOICE_TEST_DISPOSABLE, "1", "Set INVOICE_TEST_DISPOSABLE=1 only for a disposable stack");
  const existing = await admin.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(existing.error, null);
  assert.equal(existing.count, 0, "Invoice dispatch tests require an empty disposable contract database");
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
    { status: "unsupported" },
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
  const config = readFileSync(process.env.INVOICE_TEST_SUPABASE_CONFIG ?? "supabase/config.toml", "utf8");
  const projectId = /^project_id = "([a-zA-Z0-9_-]+)"\r?$/m.exec(config)?.[1];
  assert.ok(projectId, "A local Supabase project ID is required");
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_" + projectId,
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

void test("dispatcher is service-role-only and validates its timestamp", async () => {
  for (const client of [anonymous, ...accounts.map((account) => account.client)])
    assert.ok(
      (await client.rpc("generate_due_first_invoices", { scheduled_at: "2099-01-01T00:00:00Z", batch_limit: 100 }))
        .error,
    );
  for (const scheduled_at of [null, "infinity", "10000-01-01T00:00:00Z"])
    assert.ok((await admin.rpc("generate_due_first_invoices", { scheduled_at, batch_limit: 100 })).error);
});
void test("dispatcher backfills existing first period and schedules future starts exactly once", async () => {
  const historical = await save(input({ start_date: "2019-02-28", end_date: "2019-02-28", amount: "0.01" }));
  assert.equal((await admin.from("invoices").delete().eq("contract_id", historical.id)).error, null);
  const future = [];
  for (const payment_cycle of ["monthly", "semiannual", "annual"])
    future.push(await save(input({ payment_cycle, start_date: "2099-03-29", end_date: "2100-03-29" })));
  const dispatch = async (at, limit = 100) => {
    const result = await admin.rpc("generate_due_first_invoices", { scheduled_at: at, batch_limit: limit });
    assert.equal(result.error, null);
    return result.data;
  };
  assert.equal(await dispatch("2099-03-28T21:59:59Z", 1), 1);
  assert.equal((await read(historical.id)).due_date, "2019-02-28");
  for (const contract of future) assert.equal(await read(contract.id), null);
  const counts = await Promise.all(Array.from({ length: 4 }, () => dispatch("2099-03-29T12:00:00Z", 2)));
  assert.equal(
    counts.reduce((a, b) => a + b, 0),
    3,
  );
  for (const contract of future) {
    const invoice = await read(contract.id);
    assert.equal(invoice.due_date, "2099-03-29");
    assert.equal(invoice.amount, "9999999999.99");
    for (const field of snapshotFields) assert.equal(invoice[field], contract[field], field);
  }
  assert.equal(await dispatch("2100-03-29T12:00:00Z"), 0, "S-02 must not generate recurring periods");
});
void test("database clamps oversized dispatcher batches and drains remaining first periods", async () => {
  const contracts = [];
  for (let offset = 0; offset < 103; offset++)
    contracts.push(await save(input({ start_date: "2199-01-01", end_date: "2199-01-01" })));
  const result = await admin.rpc("generate_due_first_invoices", {
    scheduled_at: "2199-01-01T12:00:00Z",
    batch_limit: 10000,
  });
  assert.equal(result.error, null);
  assert.equal(result.data, 100);
  const rows = await admin
    .from("invoices")
    .select("contract_id")
    .in(
      "contract_id",
      contracts.map((row) => row.id),
    );
  assert.equal(rows.error, null);
  assert.equal(rows.data.length, 100);
  const remaining = await admin.rpc("generate_due_first_invoices", {
    scheduled_at: "2199-01-01T12:00:00Z",
    batch_limit: 100,
  });
  assert.equal(remaining.error, null);
  assert.equal(remaining.data, 3);
});

void test("recurring dispatcher fills missing periods for all cycles and preserves existing snapshots", async () => {
  const monthly = await save(input({ start_date: "2020-01-31", end_date: "2020-04-29" }));
  const semiannual = await save(
    input({ start_date: "2019-08-31", end_date: "2020-08-31", payment_cycle: "semiannual" }),
  );
  const annual = await save(input({ start_date: "2020-02-29", end_date: "2024-02-29", payment_cycle: "annual" }));
  const first = await read(monthly.id);
  const args = { scheduled_at: "2024-02-28T23:00:00Z", batch_limit: 2 };
  for (const client of [anonymous, accounts[0].client])
    assert.ok((await client.rpc("generate_due_invoices", args)).error);

  const dispatch = async () => {
    const result = await admin.rpc("generate_due_invoices", args);
    assert.equal(result.error, null);
    assert.ok(result.data >= 0 && result.data <= 2);
    return result.data;
  };

  const concurrent = await Promise.all([dispatch(), dispatch()]);
  assert.ok(concurrent.some((count) => count === 2));
  let drained = false;
  for (let batch = 0; batch < 10; batch++) {
    if ((await dispatch()) === 0) {
      drained = true;
      break;
    }
  }
  assert.ok(drained);
  for (const [contract, dates] of [
    [monthly, ["2020-01-31", "2020-02-29", "2020-03-31"]],
    [semiannual, ["2019-08-31", "2020-02-29", "2020-08-31"]],
    [annual, ["2020-02-29", "2021-02-28", "2022-02-28", "2023-02-28", "2024-02-29"]],
  ]) {
    const rows = await accounts[1].client
      .from("invoices")
      .select("id,due_date,customer_name,amount::text,status")
      .eq("contract_id", contract.id)
      .order("due_date");
    assert.equal(rows.error, null);
    assert.deepEqual(
      rows.data.map((row) => row.due_date),
      dates,
    );
    assert.ok(
      rows.data.every(
        (row) =>
          row.status === "unapproved" && row.customer_name === "Invoice fixture" && row.amount === "9999999999.99",
      ),
    );
    if (contract === monthly) assert.equal(rows.data[0].id, first.id);
  }
});

void test("amendment preserves due-today terms and uses new terms for later dates", async () => {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  const original = input({ start_date: today, end_date: "2090-12-31", amount: "12.34" });
  const contract = await save(original);
  assert.equal((await admin.from("invoices").delete().eq("contract_id", contract.id)).error, null);
  // Revision input excludes create-only fields.
  const terms = Object.fromEntries(
    Object.entries(original).filter(([key]) => key !== "submission_id" && key !== "currency"),
  );
  const client = accounts[1].client;
  const args = { contract_id: contract.id, expected_revision: 0, terms: { ...terms, amount: "56.78" } };
  assert.ok((await anonymous.rpc("amend_contract", args)).error);
  const amended = await client.rpc("amend_contract", args);
  assert.equal(amended.error, null);
  assert.equal(amended.data, "saved");
  assert.equal((await client.rpc("amend_contract", args)).data, "stale");
  const writes = await Promise.all([
    client.rpc("amend_contract", { ...args, expected_revision: 1 }),
    client.rpc("amend_contract", { ...args, expected_revision: 1, terms: { ...terms, amount: "90.12" } }),
  ]);
  assert.ok(writes.every(({ error }) => error === null));
  assert.ok(writes.every(({ data }) => data === "saved" || data === "stale"));
  assert.equal(writes[1].data, "saved");
  assert.equal(
    (
      await client.rpc("amend_contract", {
        ...args,
        expected_revision: 2,
        terms: { ...terms, start_date: "2090-01-01" },
      })
    ).data,
    "start_locked",
  );
  const replay = await save(original);
  assert.equal(replay.id, contract.id);
  assert.equal(replay.amount, "90.12");

  const future = new Date(today + "T12:00:00Z");
  future.setUTCDate(future.getUTCDate() + 62);
  const result = await admin.rpc("generate_due_invoices", { scheduled_at: future.toISOString() });
  assert.equal(result.error, null);
  const rows = await client
    .from("invoices")
    .select("due_date,amount::text")
    .eq("contract_id", contract.id)
    .order("due_date");
  assert.equal(rows.error, null);
  assert.deepEqual(rows.data[0], { due_date: today, amount: "12.34" });
  assert.ok(rows.data.length > 1);
  assert.ok(rows.data.slice(1).every((row) => row.amount === "90.12"));
});

void test("amended schedules keep a multi-batch historical backlog and the original anchor", async () => {
  const cutoff = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  const year = Number(cutoff.slice(0, 4));
  const start = year - 10 + "-01-31";
  const end = year + 2 + "-01-31";
  const original = input({ start_date: start, end_date: end, amount: "10.00" });
  const contract = await save(original);
  const first = await read(contract.id);
  const { submission_id: submission, currency, ...terms } = original;
  assert.ok(submission && currency);
  const client = accounts[1].client;
  const args = {
    contract_id: contract.id,
    expected_revision: 0,
    terms: { ...terms, payment_cycle: "semiannual", end_date: year + 1 + "-07-31", amount: "20.00" },
  };

  async function dispatch(at) {
    const result = await admin.rpc("generate_due_invoices", { scheduled_at: at + "T12:00:00Z" });
    assert.equal(result.error, null);
    return result.data;
  }

  const [edit, generated] = await Promise.all([client.rpc("amend_contract", args), dispatch(cutoff)]);
  assert.equal(edit.error, null);
  assert.equal(edit.data, "saved");
  assert.ok(generated === 0 || generated === 100);
  const after = year + 2 + "-02-01";
  let drained = false;
  for (let batch = 0; batch < 5; batch++) {
    if ((await dispatch(after)) === 0) {
      drained = true;
      break;
    }
  }
  assert.ok(drained);

  const rows = await client
    .from("invoices")
    .select("id,due_date,amount::text,payment_cycle")
    .eq("contract_id", contract.id)
    .order("due_date");
  assert.equal(rows.error, null);
  const expected = [];
  for (let offset = 0; offset < 144; offset++) {
    const date = new Date(Date.UTC(year - 10, offset + 1, 0)).toISOString().slice(0, 10);
    if (date <= cutoff) expected.push([date, "10.00", "monthly"]);
    else if (offset % 6 === 0 && date <= args.terms.end_date) expected.push([date, "20.00", "semiannual"]);
  }
  assert.deepEqual(
    rows.data.map((row) => [row.due_date, row.amount, row.payment_cycle]),
    expected,
  );
  assert.equal(rows.data[0].id, first.id);
});

void test("moving a future start and extending the end recovers only the new schedule", async () => {
  const year = new Date().getUTCFullYear() + 3;
  const oldStart = year + "-09-30";
  const original = input({ start_date: oldStart, end_date: oldStart });
  const contract = await save(original);
  const { submission_id: submission, currency, ...terms } = original;
  assert.ok(submission && currency);
  const newStart = year + "-10-31";
  const end = year + 1 + "-01-31";
  const client = accounts[1].client;
  assert.equal(
    (
      await client.rpc("amend_contract", {
        contract_id: contract.id,
        expected_revision: 0,
        terms: { ...terms, start_date: newStart, end_date: end },
      })
    ).data,
    "saved",
  );
  const dispatched = await admin.rpc("generate_due_first_invoices", { scheduled_at: end + "T12:00:00Z" });
  assert.equal(dispatched.error, null);
  const first = await read(contract.id);
  assert.equal(first.due_date, newStart);
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: end + "T12:00:00Z" })).error, null);
  const rows = await client.from("invoices").select("due_date").eq("contract_id", contract.id).order("due_date");
  assert.equal(rows.error, null);
  assert.deepEqual(
    rows.data.map((row) => row.due_date),
    [newStart, year + "-11-30", year + "-12-31", end],
  );
});

function editable(invoice, extra = {}) {
  return { ...Object.fromEntries(invoiceEditableFields.map((field) => [field, invoice[field]])), ...extra };
}
async function invoiceById(id, client = accounts[1].client) {
  const result = await getInvoice(client, id);
  assert.equal(result.kind, "success");
  assert.ok(result.value);
  return result.value;
}
function invoiceSql(sql) {
  const config = readFileSync(process.env.INVOICE_TEST_SUPABASE_CONFIG ?? "supabase/config.toml", "utf8");
  const projectId = /^project_id = "([a-zA-Z0-9_-]+)"\r?$/m.exec(config)?.[1];
  assert.ok(projectId);
  // Bind direct SQL to the same freshly created API fixture before any test DDL.
  const user = accounts[0].id;
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_" + projectId,
      "psql",
      "-U",
      "supabase_admin",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-Atq",
    ],
    {
      input:
        "do $$ begin if not exists (select 1 from auth.users where id = '" +
        user +
        "'::uuid) then raise exception 'Local database binding mismatch'; end if; end $$;\n" +
        sql,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
}
function contractAndHistory(id) {
  return JSON.parse(
    invoiceSql(
      "select jsonb_build_object('contract',(select to_jsonb(c) from public.insurance_contracts c where id='" +
        id +
        "'),'history',(select jsonb_agg(to_jsonb(r) order by revision) from contract_history.revisions r where contract_id='" +
        id +
        "'));",
    ),
  );
}

function fixtureUuid(id) {
  assert.match(id, /^[a-f0-9-]{36}$/i);
  return id;
}

function observedRecord(table, id) {
  assert.ok(["public.invoices", "public.insurance_contracts"].includes(table));
  const raw = invoiceSql(
    `set time zone 'UTC'; select (to_jsonb(r) || jsonb_build_object('amount',r.amount::text))::text from ${table} r where r.id='${fixtureUuid(id)}';`,
  ).trim();
  assert.ok(raw, "The independently observed fixture row must exist");
  return JSON.parse(raw);
}

function fixtureStateText(contractId, predecessorId, excludeReplacementPair = false) {
  fixtureUuid(contractId);
  fixtureUuid(predecessorId);
  const excluded = excludeReplacementPair
    ? `and i.id <> '${predecessorId}' and i.replaces_invoice_id is distinct from '${predecessorId}'::uuid`
    : "";
  const successors = excludeReplacementPair
    ? "'[]'::jsonb"
    : `(select coalesce(jsonb_agg(to_jsonb(i) order by i.due_date,i.id),'[]'::jsonb) from public.invoices i where i.replaces_invoice_id='${predecessorId}')`;
  // Keep the canonical SQL text intact: nested history amounts never become JS numbers.
  return invoiceSql(`set time zone 'UTC'; select jsonb_build_object(
    'contract',(select to_jsonb(c) from public.insurance_contracts c where c.id='${contractId}'),
    'history',(select coalesce(jsonb_agg(to_jsonb(r) order by r.revision),'[]'::jsonb) from contract_history.revisions r where r.contract_id='${contractId}'),
    'invoices',(select coalesce(jsonb_agg(to_jsonb(i) order by i.due_date,i.id),'[]'::jsonb) from public.invoices i where i.contract_id='${contractId}' ${excluded}),
    'successors',${successors})::text;`).trim();
}

function databaseMillis() {
  const value = Number(invoiceSql("select extract(epoch from clock_timestamp()) * 1000;"));
  assert.ok(Number.isFinite(value));
  return value;
}

function assertBusinessSnapshot(actual, expected, message) {
  for (const [field, value] of Object.entries(expected)) assert.deepEqual(actual[field], value, `${message}: ${field}`);
}

async function deletion(client, id, revision, requested) {
  const result = await setInvoiceDeleted(client, id, revision, requested);
  assert.notEqual(result.kind, "unavailable", "Invoice lifecycle repository must return a known result");
  return result.kind;
}

void test("invoice deletion preserves its snapshot and period reservation while later billing continues", async () => {
  const contract = await save(input({ amount: "12.34", end_date: "2020-03-31" }));
  const original = observedRecord("public.invoices", (await read(contract.id)).id);
  const history = contractAndHistory(contract.id);
  assert.equal(await deletion(accounts[1].client, original.id, 9, true), "stale");
  assert.deepEqual(observedRecord("public.invoices", original.id), original);
  const beforeDelete = databaseMillis();
  assert.equal(await deletion(accounts[1].client, original.id, 0, true), "deleted");
  const afterDelete = databaseMillis();
  const removed = observedRecord("public.invoices", original.id);
  assert.equal(removed.status, "deleted");
  assert.equal(removed.revision, 1);
  for (const [field, value] of Object.entries(original))
    if (!["status", "revision"].includes(field)) assert.deepEqual(removed[field], value, field);
  assert.equal(await deletion(accounts[0].client, original.id, 0, true), "already_deleted");
  assert.deepEqual(observedRecord("public.invoices", original.id), removed);
  assert.equal((await approveInvoice(accounts[0].client, original.id, 1)).kind, "not_approvable");
  assert.equal((await editInvoice(accounts[0].client, original.id, 1, editable(original))).kind, "not_editable");
  assert.equal((await regenerateInvoice(accounts[0].client, original.id, 1, 0)).kind, "not_editable");
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, original.id, 1)).kind, "not_approved");
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-03-31T12:00:00Z" })).error, null);
  assert.equal((await admin.rpc("generate_due_first_invoices", { scheduled_at: "2020-03-31T12:00:00Z" })).error, null);
  const rows = await admin
    .from("invoices")
    .select("id,due_date,status")
    .eq("contract_id", contract.id)
    .order("due_date");
  assert.equal(rows.error, null);
  assert.deepEqual(
    rows.data.map((r) => [r.due_date, r.status]),
    [
      ["2020-01-31", "deleted"],
      ["2020-02-29", "unapproved"],
      ["2020-03-31", "unapproved"],
    ],
  );
  assert.equal(rows.data[0].id, original.id);
  assert.equal((await read(contract.id)).id, original.id);
  assert.deepEqual(contractAndHistory(contract.id), history);
  assert.equal(await deletion(accounts[0].client, original.id, 0, false), "stale");
  const beforeRestore = databaseMillis();
  assert.equal(await deletion(accounts[0].client, original.id, 1, false), "restored");
  const afterRestore = databaseMillis();
  const restored = observedRecord("public.invoices", original.id);
  assert.deepEqual(restored, { ...original, revision: 2 });
  assert.equal(await deletion(accounts[1].client, original.id, 1, false), "already_active");
  assert.deepEqual(observedRecord("public.invoices", original.id), restored);
  assert.equal(await deletion(accounts[1].client, original.id, 0, true), "stale");
  assert.deepEqual(observedRecord("public.invoices", original.id), restored);
  assert.equal(
    invoiceSql(`select count(*) from public.invoice_lifecycle_events where invoice_id='${original.id}';`).trim(),
    "2",
  );
  const events = JSON.parse(
    invoiceSql(
      `select json_agg(e order by revision) from public.invoice_lifecycle_events e where invoice_id='${original.id}';`,
    ),
  );
  assert.deepEqual(
    events.map((e) => [e.revision, e.action, e.actor_id]),
    [
      [1, "deleted", accounts[1].id],
      [2, "restored", accounts[0].id],
    ],
  );
  assert.ok(Date.parse(events[0].occurred_at) >= beforeDelete && Date.parse(events[0].occurred_at) <= afterDelete);
  assert.ok(Date.parse(events[1].occurred_at) >= beforeRestore && Date.parse(events[1].occurred_at) <= afterRestore);
  assert.ok((await accounts[0].client.from("invoice_lifecycle_events").insert({ invoice_id: original.id })).error);
});

void test("invoice deletion rejects anonymous direct approved cancelled and replacement-chain mutations", async () => {
  const { contract, approved } = await approvedAmendedFixture();
  const baseline = fixtureStateText(contract.id, approved.id);
  assert.equal(await deletion(accounts[1].client, approved.id, approved.revision, true), "not_eligible");
  assert.equal(fixtureStateText(contract.id, approved.id), baseline);
  assert.ok(
    (
      await anonymous.rpc("set_invoice_deleted", {
        invoice_id: approved.id,
        expected_revision: 0,
        delete_requested: true,
      })
    ).error,
  );
  assert.ok((await accounts[0].client.from("invoices").update({ status: "deleted" }).eq("id", approved.id)).error);
  const replacement = await cancelAndReplaceInvoice(accounts[1].client, approved.id, approved.revision);
  assert.equal(replacement.kind, "replaced");
  const history = fixtureStateText(contract.id, approved.id);
  assert.equal(await deletion(accounts[0].client, approved.id, approved.revision + 1, true), "not_eligible");
  assert.equal(await deletion(accounts[0].client, replacement.replacementId, 0, true), "not_eligible");
  assert.equal(await deletion(accounts[0].client, replacement.replacementId, 0, false), "not_eligible");
  assert.equal(fixtureStateText(contract.id, approved.id), history);
  assert.equal(await deletion(accounts[0].client, randomUUID(), 0, true), "missing");
  assert.equal(await deletion(accounts[0].client, approved.id, -1, true), "invalid");
});

void test("competing invoice delete restore and approval calls retain legal state and one lifecycle effect", async () => {
  const contract = await save();
  const original = await read(contract.id);
  const results = await Promise.all(accounts.map((a) => deletion(a.client, original.id, 0, true)));
  assert.deepEqual(results.sort(), ["already_deleted", "deleted"]);
  assert.equal(
    invoiceSql(`select count(*) from public.invoice_lifecycle_events where invoice_id='${original.id}';`).trim(),
    "1",
  );
  const restored = await Promise.all(accounts.map((a) => deletion(a.client, original.id, 1, false)));
  assert.deepEqual(restored.sort(), ["already_active", "restored"]);
  const opposite = await Promise.all([
    deletion(accounts[0].client, original.id, 2, true),
    deletion(accounts[1].client, original.id, 2, false),
  ]);
  assert.equal(opposite[0], "deleted");
  assert.ok(["already_active", "stale"].includes(opposite[1]));
  assert.equal((await invoiceById(original.id)).status, "deleted");
  assert.equal(await deletion(accounts[0].client, original.id, 3, false), "restored");
  const race = await Promise.all([
    deletion(accounts[0].client, original.id, 4, true),
    approveInvoice(accounts[1].client, original.id, 4),
  ]);
  const saved = await invoiceById(original.id);
  assert.ok(["deleted", "approved"].includes(saved.status));
  assert.equal(saved.revision, 5);
  assert.ok(
    (race[0] === "deleted" && race[1].kind === "not_approvable") ||
      (race[0] === "not_eligible" && race[1].kind === "approved"),
  );
});

async function approvedAmendedFixture() {
  // These business oracles are authored before writes, independently of RPC output/allowlists.
  const manual = Object.freeze({
    customer_name: "Approved customer",
    customer_address: "Approved postal address",
    customer_email: "approved@example.test",
    customer_phone: "+48 111",
    customer_tax_id: "APPROVED-TAX",
    insurance_category: "Approved category",
    insured_subject: "Approved insured subject",
    policy_number: "APPROVED-POLICY",
    amount: "0.01",
  });
  const expectedApproved = Object.freeze({ ...manual, payment_cycle: "monthly", currency: "PLN" });
  const expectedCurrent = Object.freeze({
    customer_name: "Current customer",
    customer_address: "Current postal address",
    customer_email: null,
    customer_phone: null,
    customer_tax_id: null,
    insurance_category: "Current category",
    insured_subject: "Current insured subject",
    policy_number: "CURRENT-POLICY",
    payment_cycle: "annual",
    amount: "45.67",
    currency: "PLN",
  });
  const { currency: _currency, ...amendable } = expectedCurrent;
  const amendment = { ...amendable, start_date: "2020-01-31", end_date: "2020-03-31" };
  const contract = await save(input({ amount: "12.34", end_date: "2020-03-31" }));
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-02-29T12:00:00Z" })).error, null);
  const rows = await admin.from("invoices").select("id,due_date").eq("contract_id", contract.id).order("due_date");
  assert.equal(rows.error, null);
  assert.deepEqual(
    rows.data.map((row) => row.due_date),
    ["2020-01-31", "2020-02-29"],
  );
  const original = observedRecord("public.invoices", rows.data[0].id);
  const sibling = observedRecord("public.invoices", rows.data[1].id);
  assert.equal((await editInvoice(accounts[0].client, original.id, 0, manual)).kind, "saved");
  const beforeApproval = databaseMillis();
  assert.equal((await approveInvoice(accounts[0].client, original.id, 1)).kind, "approved");
  const afterApproval = databaseMillis();
  const approved = observedRecord("public.invoices", original.id);
  assertBusinessSnapshot(approved, expectedApproved, "Approved fixture must equal authored A");
  assert.equal(approved.status, "approved");
  assert.equal(approved.revision, 2);
  assert.equal(approved.approved_by, accounts[0].id);
  assert.ok(Date.parse(approved.approved_at) >= beforeApproval && Date.parse(approved.approved_at) <= afterApproval);
  const amended = await accounts[1].client.rpc("amend_contract", {
    contract_id: contract.id,
    expected_revision: 0,
    terms: amendment,
  });
  assert.equal(amended.error, null);
  assert.equal(amended.data, "saved");
  const current = observedRecord("public.insurance_contracts", contract.id);
  assertBusinessSnapshot(current, expectedCurrent, "Current contract must equal authored B");
  assert.equal(current.revision, 1);
  assert.deepEqual(observedRecord("public.invoices", original.id), approved, "Amendment must preserve approved A");
  assert.deepEqual(observedRecord("public.invoices", sibling.id), sibling);
  return { contract, original, approved, sibling, expectedApproved, expectedCurrent, current };
}

async function withWitnessedSuccessorFailure(fixture, verify) {
  const tag = "p2_failure_" + randomUUID().replaceAll("-", "");
  const sequence = tag + "_seen",
    fn = tag + "_reject",
    trigger = tag + "_insert";
  const predecessor = fixtureUuid(fixture.approved.id),
    actor = fixtureUuid(accounts[1].id);
  const revision = fixture.approved.revision + 1;
  assert.ok(Number.isSafeInteger(revision));
  const witness = () =>
    JSON.parse(
      invoiceSql(
        `select json_build_object('value',last_value::text,'called',is_called)::text from public.${sequence};`,
      ),
    );
  let failure;
  try {
    invoiceSql(`begin; create sequence public.${sequence};
      create function public.${fn}() returns trigger language plpgsql set search_path='' as $$
      declare prior public.invoices;
      begin
        if new.replaces_invoice_id is distinct from '${predecessor}'::uuid then return new; end if;
        select i.* into prior from public.invoices i where i.id='${predecessor}';
        if not found or prior.status <> 'cancelled' or prior.revision <> ${revision}
          or prior.cancelled_by is distinct from '${actor}'::uuid or prior.cancelled_at is null then
          raise exception 'Post-cancellation prerequisite missing' using errcode='P0002';
        end if;
        perform nextval('public.${sequence}'::regclass);
        raise check_violation using message='Witnessed successor insertion failure';
      end $$;
      create trigger ${trigger} before insert on public.invoices for each row execute function public.${fn}(); commit;`);
    await verify(witness);
  } catch (error) {
    failure = error;
  } finally {
    try {
      invoiceSql(
        `begin; drop trigger if exists ${trigger} on public.invoices; drop function if exists public.${fn}(); drop sequence if exists public.${sequence}; commit;`,
      );
      assert.equal(invoiceSql(`select count(*) from pg_trigger where tgname='${trigger}';`).trim(), "0");
      assert.equal(
        invoiceSql(
          `select to_regprocedure('public.${fn}()') is null and to_regclass('public.${sequence}') is null;`,
        ).trim(),
        "t",
      );
    } catch (error) {
      failure = failure ? new AggregateError([failure, error], "Assertion and fault cleanup both failed") : error;
    }
  }
  if (failure) throw failure;
}

void test("employees correct every approved invoice field without changing billing identity or related records", async () => {
  const contract = await save(input({ end_date: "2020-02-29" }));
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-02-29T12:00:00Z" })).error, null);
  const original = await read(contract.id);
  const otherBefore = await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", original.id);
  assert.equal(otherBefore.error, null);
  assert.equal(otherBefore.data.length, 1);
  const history = contractAndHistory(contract.id);
  const fields = editable(original, {
    customer_name: "Corrected customer",
    customer_address: "Corrected address",
    customer_email: "corrected@example.com",
    customer_phone: "+48 999",
    customer_tax_id: "CORRECTED-TAX",
    insurance_category: "Property",
    insured_subject: "Corrected subject",
    policy_number: "CORRECTED-POLICY",
    amount: "0.01",
  });
  assert.deepEqual(await editInvoice(accounts[1].client, original.id, 0, fields), { kind: "saved" });
  const corrected = await invoiceById(original.id, accounts[0].client);
  for (const field of invoiceEditableFields) assert.equal(corrected[field], fields[field], field);
  for (const field of ["id", "contract_id", "due_date", "created_at", "currency", "status", "payment_cycle"])
    assert.equal(corrected[field], original[field], field);
  assert.equal(corrected.revision, 1);
  assert.deepEqual(contractAndHistory(contract.id), history);
  const others = await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", original.id);
  assert.deepEqual(others.data, otherBefore.data);
  assert.deepEqual(await editInvoice(accounts[0].client, original.id, 1, fields), { kind: "saved" });
  assert.equal((await invoiceById(original.id)).revision, 1, "Unchanged save is a no-op");
  assert.deepEqual(
    await editInvoice(
      accounts[0].client,
      original.id,
      1,
      editable(corrected, {
        customer_email: "",
        customer_phone: null,
        customer_tax_id: " ",
        policy_number: "",
        amount: "9999999999.99",
      }),
    ),
    { kind: "saved" },
  );
  const cleared = await invoiceById(original.id);
  assert.equal(cleared.amount, "9999999999.99");
  for (const field of ["customer_email", "customer_phone", "customer_tax_id", "policy_number"])
    assert.equal(cleared[field], null);
  assert.equal((await getInvoice(accounts[0].client, randomUUID())).value, null);
  assert.equal((await getInvoice(accounts[0].client, "invalid")).value, null);
});

void test("invoice mutation RPCs independently reject malformed fields, forged context and anonymous access", async () => {
  const contract = await save();
  const original = await read(contract.id);
  const fields = editable(original);
  const cases = [
    null,
    [],
    "invoice",
    {},
    { ...fields, customer_name: null },
    { ...fields, customer_name: " padded " },
    { ...fields, customer_name: "" },
    { ...fields, customer_email: "invalid" },
    { ...fields, customer_phone: "x".repeat(101) },
    { ...fields, amount: 1 },
    { ...fields, amount: null },
    { ...fields, amount: "0.00" },
    { ...fields, amount: "1.234" },
    { ...fields, amount: "10000000000.00" },
    { ...fields, amount: "NaN" },
    { ...fields, amount: "1e2" },
    { ...fields, customer_address: {} },
  ];
  for (const name of [
    "id",
    "contract_id",
    "due_date",
    "created_at",
    "currency",
    "status",
    "payment_cycle",
    "revision",
    "approved_at",
    "approved_by",
    "unknown",
  ])
    cases.push({ ...fields, [name]: "forged" });
  for (const invalid of cases) {
    const result = await accounts[0].client.rpc("edit_unapproved_invoice", {
      invoice_id: original.id,
      expected_revision: 0,
      fields: invalid,
    });
    assert.equal(result.error, null);
    assert.equal(result.data, "invalid");
    assert.deepEqual(await invoiceById(original.id), original, "Invalid RPC changed the invoice");
  }
  for (const name of ["edit_unapproved_invoice", "regenerate_unapproved_invoice"]) {
    const args =
      name === "edit_unapproved_invoice"
        ? { invoice_id: original.id, expected_revision: 0, fields }
        : { invoice_id: original.id, expected_revision: 0, expected_contract_revision: 0 };
    assert.ok((await anonymous.rpc(name, args)).error);
  }
  assert.equal(
    (
      await accounts[0].client.rpc("edit_unapproved_invoice", {
        invoice_id: original.id,
        expected_revision: null,
        fields,
      })
    ).data,
    "invalid",
  );
  assert.equal(
    (
      await accounts[0].client.rpc("regenerate_unapproved_invoice", {
        invoice_id: original.id,
        expected_revision: 0,
        expected_contract_revision: -1,
      })
    ).data,
    "invalid",
  );
  assert.equal((await editInvoice(accounts[0].client, randomUUID(), 0, fields)).kind, "missing");
  assert.equal((await regenerateInvoice(accounts[0].client, randomUUID(), 0, 0)).kind, "missing");
  assert.equal((await editInvoice(accounts[0].client, original.id, -1, fields)).kind, "invalid");
  assert.equal((await regenerateInvoice(accounts[0].client, original.id, 0, Infinity)).kind, "invalid");
  assert.deepEqual(await invoiceById(original.id), original);
});

void test("regeneration copies current amended terms including cycle and nulls while retaining original invoice identity", async () => {
  const originalInput = input({ end_date: "2020-02-29" });
  const contract = await save(originalInput);
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-02-29T12:00:00Z" })).error, null);
  const invoice = await read(contract.id);
  const otherBefore = await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", invoice.id);
  assert.equal(otherBefore.error, null);
  assert.equal(
    (
      await editInvoice(
        accounts[1].client,
        invoice.id,
        0,
        editable(invoice, { amount: "0.01", customer_name: "Manual correction" }),
      )
    ).kind,
    "saved",
  );
  const { submission_id: _submission, currency: _currency, ...terms } = originalInput;
  const changed = {
    ...terms,
    customer_name: "Current contract customer",
    customer_address: "Current address",
    customer_email: null,
    customer_phone: null,
    customer_tax_id: null,
    insurance_category: "Property",
    insured_subject: "Current property",
    policy_number: null,
    amount: "45.67",
    payment_cycle: "annual",
  };
  assert.equal(
    (await accounts[0].client.rpc("amend_contract", { contract_id: contract.id, expected_revision: 0, terms: changed }))
      .data,
    "saved",
  );
  const history = contractAndHistory(contract.id);
  const countBefore = await admin
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("contract_id", contract.id);
  assert.equal(
    (await regenerateInvoice(accounts[1].client, invoice.id, 1, 0)).kind,
    "stale",
    "Changed contract must invalidate preview",
  );
  assert.equal((await invoiceById(invoice.id)).customer_name, "Manual correction");
  assert.equal((await regenerateInvoice(accounts[1].client, invoice.id, 1, 1)).kind, "saved");
  const regenerated = await invoiceById(invoice.id);
  for (const field of snapshotFields)
    assert.equal(regenerated[field], field === "currency" ? "PLN" : changed[field], field);
  for (const field of ["id", "contract_id", "due_date", "created_at", "status"])
    assert.equal(regenerated[field], invoice[field], field);
  assert.equal(regenerated.revision, 2);
  assert.deepEqual(contractAndHistory(contract.id), history);
  assert.deepEqual(
    (await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", invoice.id)).data,
    otherBefore.data,
  );
  assert.equal(
    (await admin.from("invoices").select("id", { count: "exact", head: true }).eq("contract_id", contract.id)).count,
    countBefore.count,
  );
  assert.equal((await regenerateInvoice(accounts[0].client, invoice.id, 2, 1)).kind, "saved");
  assert.deepEqual(await invoiceById(invoice.id), regenerated, "Unchanged regeneration is a no-op");
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-02-29T12:00:00Z" })).error, null);
  assert.deepEqual(
    await invoiceById(invoice.id),
    regenerated,
    "Automatic generation must not rewrite a corrected invoice",
  );
  assert.equal((await regenerateInvoice(accounts[0].client, invoice.id, 1, 1)).kind, "stale");
});

void test("invoice-local revisions serialize competing edits and regeneration without lost updates", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const edits = await Promise.all([
    editInvoice(accounts[0].client, invoice.id, 0, editable(invoice, { customer_name: "First editor" })),
    editInvoice(accounts[1].client, invoice.id, 0, editable(invoice, { customer_name: "Second editor" })),
  ]);
  assert.deepEqual(edits.map((result) => result.kind).sort(), ["saved", "stale"]);
  const manuallyChanged = await invoiceById(invoice.id);
  const mixed = await Promise.all([
    editInvoice(accounts[0].client, invoice.id, 1, editable(manuallyChanged, { customer_name: "Another correction" })),
    regenerateInvoice(accounts[1].client, invoice.id, 1, 0),
  ]);
  assert.deepEqual(mixed.map((result) => result.kind).sort(), ["saved", "stale"]);
  let current = await invoiceById(invoice.id);
  if (current.customer_name === contract.customer_name) {
    assert.equal(
      (await editInvoice(accounts[0].client, current.id, current.revision, editable(current, { amount: "0.01" }))).kind,
      "saved",
    );
    current = await invoiceById(invoice.id);
  }
  const regenerations = await Promise.all([
    regenerateInvoice(accounts[0].client, current.id, current.revision, 0),
    regenerateInvoice(accounts[1].client, current.id, current.revision, 0),
  ]);
  assert.deepEqual(regenerations.map((result) => result.kind).sort(), ["saved", "stale"]);
  const restored = await invoiceById(invoice.id);
  assert.equal(restored.customer_name, contract.customer_name);
  const unchanged = await Promise.all([
    regenerateInvoice(accounts[0].client, restored.id, restored.revision, 0),
    regenerateInvoice(accounts[1].client, restored.id, restored.revision, 0),
  ]);
  assert.ok(unchanged.every((result) => result.kind === "saved"));
  assert.deepEqual(await invoiceById(invoice.id), restored);
});

void test("regeneration and contract amendment serialize whole current snapshots with stale-preview rejection", async () => {
  const source = input();
  const contract = await save(source);
  const invoice = await read(contract.id);
  assert.equal(
    (await editInvoice(accounts[0].client, invoice.id, 0, editable(invoice, { amount: "0.01" }))).kind,
    "saved",
  );
  const { submission_id: _submission, currency: _currency, ...terms } = source;
  const amendment = {
    ...terms,
    customer_name: "Amended customer",
    customer_address: "Amended address",
    amount: "12.34",
    payment_cycle: "semiannual",
  };
  const [regeneration, amended] = await Promise.all([
    regenerateInvoice(accounts[1].client, invoice.id, 1, 0),
    accounts[0].client.rpc("amend_contract", { contract_id: contract.id, expected_revision: 0, terms: amendment }),
  ]);
  assert.equal(amended.error, null);
  assert.equal(amended.data, "saved");
  assert.ok(["saved", "stale"].includes(regeneration.kind));
  const current = await invoiceById(invoice.id);
  if (regeneration.kind === "saved") {
    for (const field of snapshotFields) assert.equal(current[field], source[field], field);
  } else {
    assert.equal(current.amount, "0.01");
    assert.equal(current.revision, 1);
  }
  assert.equal((await regenerateInvoice(accounts[1].client, invoice.id, current.revision, 1)).kind, "saved");
  const fresh = await invoiceById(invoice.id);
  for (const field of snapshotFields)
    assert.equal(fresh[field], field === "currency" ? "PLN" : amendment[field], field);
});

void test("approval records authenticated attribution once and preserves the exact shared snapshot and related data", async () => {
  const contract = await save(input({ end_date: "2020-02-29" }));
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-02-29T12:00:00Z" })).error, null);
  const original = await read(contract.id);
  assert.equal(original.approved_at, null);
  assert.equal(original.approved_by, null);
  const related = contractAndHistory(contract.id);
  const others = await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", original.id);
  assert.equal(others.error, null);
  const before = Date.now();
  assert.deepEqual(await approveInvoice(accounts[1].client, original.id, original.revision), { kind: "approved" });
  const approved = await invoiceById(original.id, accounts[0].client);
  assert.equal(approved.status, "approved");
  assert.equal(approved.revision, original.revision + 1);
  assert.equal(approved.approved_by, accounts[1].id);
  assert.ok(Number.isFinite(Date.parse(approved.approved_at)));
  assert.ok(Date.parse(approved.approved_at) >= before - 1000 && Date.parse(approved.approved_at) <= Date.now() + 1000);
  for (const [field, value] of Object.entries(original))
    if (!["status", "revision", "approved_at", "approved_by"].includes(field))
      assert.deepEqual(approved[field], value, field);
  assert.deepEqual(contractAndHistory(contract.id), related);
  assert.deepEqual(
    (await admin.from("invoices").select("*").eq("contract_id", contract.id).neq("id", original.id)).data,
    others.data,
  );
  for (const client of accounts.map((account) => account.client)) {
    for (const expected of [original.revision, approved.revision, 2147483647])
      assert.deepEqual(await approveInvoice(client, original.id, expected), { kind: "already_approved" });
    assert.deepEqual(await invoiceById(original.id, client), approved);
  }
  assert.deepEqual(
    await editInvoice(accounts[0].client, original.id, approved.revision, editable(approved, { amount: "0.01" })),
    { kind: "not_editable" },
  );
  assert.deepEqual(await regenerateInvoice(accounts[0].client, original.id, approved.revision, contract.revision), {
    kind: "not_editable",
  });
  for (const change of [
    { status: "unapproved", approved_at: null, approved_by: null },
    { approved_by: accounts[0].id },
    { amount: "0.01" },
  ])
    assert.ok((await accounts[0].client.from("invoices").update(change).eq("id", original.id)).error);
  assert.deepEqual(await invoiceById(original.id), approved);
});

void test("approval validates inputs and authenticated authority independently of the repository", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const client = accounts[0].client;
  for (const expected_revision of [null, -1]) {
    const result = await client.rpc("approve_invoice", { invoice_id: invoice.id, expected_revision });
    assert.equal(result.error, null);
    assert.equal(result.data, "invalid");
  }
  for (const expected_revision of ["malformed", 0.5, 2147483648])
    assert.ok((await client.rpc("approve_invoice", { invoice_id: invoice.id, expected_revision })).error);
  assert.ok((await client.rpc("approve_invoice", { invoice_id: "malformed", expected_revision: 0 })).error);
  assert.ok((await anonymous.rpc("approve_invoice", { invoice_id: invoice.id, expected_revision: 0 })).error);
  assert.equal(
    (await client.rpc("approve_invoice", { invoice_id: randomUUID(), expected_revision: 0 })).data,
    "missing",
  );
  for (const [id, revision] of [
    ["invalid", 0],
    [invoice.id, -1],
    [invoice.id, Infinity],
    [invoice.id, 0.5],
  ])
    assert.deepEqual(await approveInvoice(client, id, revision), { kind: "invalid" });
  assert.deepEqual(await approveInvoice(client, invoice.id, 1), { kind: "stale" });
  assert.deepEqual(await invoiceById(invoice.id), invoice);
  invoiceSql(
    "begin; set local role authenticated; select set_config('request.jwt.claim.sub','',true); " +
      "do $$ begin begin perform public.approve_invoice('" +
      invoice.id +
      "',0); " +
      "raise exception 'Approval accepted missing identity'; exception when insufficient_privilege then null; end; end $$; rollback;",
  );
  assert.deepEqual(await invoiceById(invoice.id), invoice);
});

void test("approval metadata constraints reject inconsistent state and forged unknown actors", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  for (const invalid of [
    { status: "approved" },
    { status: "approved", approved_at: new Date().toISOString() },
    { status: "approved", approved_by: accounts[0].id },
    { approved_at: new Date().toISOString() },
    { approved_by: accounts[0].id },
    { status: "unsupported" },
  ])
    assert.equal((await admin.from("invoices").update(invalid).eq("id", invoice.id)).error?.code, "23514");
  assert.equal(
    (
      await admin
        .from("invoices")
        .update({ status: "approved", approved_at: new Date().toISOString(), approved_by: randomUUID() })
        .eq("id", invoice.id)
    ).error?.code,
    "23503",
  );
  assert.deepEqual(await invoiceById(invoice.id), invoice);
});

void test("competing approvals transition once and retain the winning employee and timestamp", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const results = await Promise.all(
    accounts.map((account) => approveInvoice(account.client, invoice.id, invoice.revision)),
  );
  assert.deepEqual(results.map((result) => result.kind).sort(), ["already_approved", "approved"]);
  const winner = results.findIndex((result) => result.kind === "approved");
  const approved = await invoiceById(invoice.id);
  assert.equal(approved.approved_by, accounts[winner].id);
  assert.equal(approved.revision, invoice.revision + 1);
  assert.equal(approved.status, "approved");
  assert.ok(approved.approved_at);
  assert.deepEqual(await approveInvoice(accounts[1 - winner].client, invoice.id, invoice.revision), {
    kind: "already_approved",
  });
  assert.deepEqual(await invoiceById(invoice.id), approved);
});

void test("approval and correction serialize without approving unseen edits", async () => {
  const contract = await save();
  const invoice = await read(contract.id);
  const [approval, correction] = await Promise.all([
    approveInvoice(accounts[0].client, invoice.id, invoice.revision),
    editInvoice(accounts[1].client, invoice.id, invoice.revision, editable(invoice, { amount: "0.01" })),
  ]);
  const current = await invoiceById(invoice.id);
  assert.equal(current.revision, invoice.revision + 1);
  if (approval.kind === "approved") {
    assert.equal(correction.kind, "not_editable");
    assert.equal(current.status, "approved");
    assert.equal(current.amount, invoice.amount);
  } else {
    assert.equal(approval.kind, "stale");
    assert.equal(correction.kind, "saved");
    assert.equal(current.status, "unapproved");
    assert.equal(current.amount, "0.01");
    assert.equal(current.approved_at, null);
    assert.equal(current.approved_by, null);
  }
  // Deterministically exercise the correction-wins boundary as well.
  const other = await save();
  const before = await read(other.id);
  assert.equal(
    (await editInvoice(accounts[1].client, before.id, before.revision, editable(before, { amount: "0.01" }))).kind,
    "saved",
  );
  assert.deepEqual(await approveInvoice(accounts[0].client, before.id, before.revision), { kind: "stale" });
  assert.equal((await invoiceById(before.id)).status, "unapproved");
  assert.deepEqual(await approveInvoice(accounts[0].client, before.id, before.revision + 1), { kind: "approved" });
});

void test("approval and regeneration serialize and contract amendment alone does not invalidate saved invoice approval", async () => {
  const source = input();
  const contract = await save(source);
  const invoice = await read(contract.id);
  assert.equal(
    (await editInvoice(accounts[0].client, invoice.id, 0, editable(invoice, { amount: "0.01" }))).kind,
    "saved",
  );
  const [approval, regeneration] = await Promise.all([
    approveInvoice(accounts[0].client, invoice.id, 1),
    regenerateInvoice(accounts[1].client, invoice.id, 1, contract.revision),
  ]);
  const current = await invoiceById(invoice.id);
  assert.equal(current.revision, 2);
  if (approval.kind === "approved") {
    assert.equal(regeneration.kind, "not_editable");
    assert.equal(current.status, "approved");
    assert.equal(current.amount, "0.01");
  } else {
    assert.equal(approval.kind, "stale");
    assert.equal(regeneration.kind, "saved");
    assert.equal(current.status, "unapproved");
    assert.equal(current.amount, source.amount);
  }
  const otherSource = input();
  const other = await save(otherSource);
  const before = await read(other.id);
  const { submission_id: _submission, currency: _currency, ...terms } = otherSource;
  assert.equal(
    (
      await accounts[1].client.rpc("amend_contract", {
        contract_id: other.id,
        expected_revision: 0,
        terms: { ...terms, amount: "12.34" },
      })
    ).data,
    "saved",
  );
  assert.deepEqual(await approveInvoice(accounts[0].client, before.id, before.revision), { kind: "approved" });
  assert.equal((await invoiceById(before.id)).amount, before.amount);
  const regeneratedContract = await save();
  const initial = await read(regeneratedContract.id);
  assert.equal(
    (await editInvoice(accounts[1].client, initial.id, 0, editable(initial, { amount: "0.01" }))).kind,
    "saved",
  );
  assert.equal((await regenerateInvoice(accounts[1].client, initial.id, 1, 0)).kind, "saved");
  assert.deepEqual(await approveInvoice(accounts[0].client, initial.id, 1), { kind: "stale" });
  const regenerated = await invoiceById(initial.id);
  assert.equal(regenerated.status, "unapproved");
  assert.equal(regenerated.revision, 2);
  assert.deepEqual(await approveInvoice(accounts[0].client, initial.id, regenerated.revision), { kind: "approved" });
});

void test("scheduling preserves approved snapshots and still creates later unapproved periods", async () => {
  const contract = await save(input({ end_date: "2020-03-31" }));
  const invoice = await read(contract.id);
  assert.deepEqual(await approveInvoice(accounts[0].client, invoice.id, invoice.revision), { kind: "approved" });
  const approved = await invoiceById(invoice.id);
  for (let batch = 0; batch < 10; batch++) {
    const result = await admin.rpc("generate_due_invoices", { scheduled_at: "2020-03-31T12:00:00Z", batch_limit: 100 });
    assert.equal(result.error, null);
    if (result.data === 0) break;
  }
  const rows = await accounts[1].client
    .from("invoices")
    .select("id,due_date,status,approved_at,approved_by")
    .eq("contract_id", contract.id)
    .order("due_date");
  assert.equal(rows.error, null);
  assert.deepEqual(
    rows.data.map((row) => row.due_date),
    ["2020-01-31", "2020-02-29", "2020-03-31"],
  );
  assert.equal(rows.data[0].status, "approved");
  for (const row of rows.data.slice(1)) {
    assert.equal(row.status, "unapproved");
    assert.equal(row.approved_at, null);
    assert.equal(row.approved_by, null);
  }
  assert.deepEqual(await invoiceById(invoice.id), approved);
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-03-31T12:00:00Z" })).error, null);
  assert.deepEqual(await invoiceById(invoice.id), approved);
});

void test("cancellation atomically copies the reviewed approved snapshot and preserves history across retries", async () => {
  const { contract, original, approved, sibling, expectedApproved, expectedCurrent, current } =
    await approvedAmendedFixture();
  const history = contractAndHistory(contract.id);
  const related = fixtureStateText(contract.id, original.id, true);
  assert.equal((await cancelAndReplaceInvoice(accounts[1].client, original.id, 1)).kind, "stale");
  assert.deepEqual(observedRecord("public.invoices", original.id), approved);
  const beforeCancellation = databaseMillis();
  const result = await cancelAndReplaceInvoice(accounts[1].client, original.id, approved.revision);
  const afterCancellation = databaseMillis();
  assert.equal(result.kind, "replaced");
  const replacement = observedRecord("public.invoices", result.replacementId);
  const cancelled = observedRecord("public.invoices", original.id);
  assertBusinessSnapshot(
    replacement,
    expectedApproved,
    "Replacement must copy approved business snapshot A, not current B",
  );
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cancelled_by, accounts[1].id);
  assert.ok(
    Date.parse(cancelled.cancelled_at) >= beforeCancellation && Date.parse(cancelled.cancelled_at) <= afterCancellation,
  );
  for (const [field, value] of Object.entries(approved))
    if (!["status", "revision", "cancelled_at", "cancelled_by"].includes(field))
      assert.deepEqual(cancelled[field], value, field);
  assert.equal(cancelled.revision, approved.revision + 1);
  assert.match(replacement.id, /^[a-f0-9-]{36}$/i);
  assert.notEqual(replacement.id, original.id);
  assert.ok(
    Date.parse(replacement.created_at) >= beforeCancellation && Date.parse(replacement.created_at) <= afterCancellation,
  );
  assert.equal(replacement.replaces_invoice_id, original.id);
  assert.equal(replacement.contract_id, approved.contract_id);
  assert.equal(replacement.due_date, approved.due_date);
  assert.equal(replacement.status, "unapproved");
  assert.equal(replacement.revision, 0);
  for (const field of ["approved_at", "approved_by", "cancelled_at", "cancelled_by"])
    assert.equal(replacement[field], null);
  for (const field of snapshotFields) assert.equal(replacement[field], approved[field], field);
  assert.deepEqual(contractAndHistory(contract.id), history);
  assert.equal(
    fixtureStateText(contract.id, original.id, true),
    related,
    "Contract/history/siblings must remain exact",
  );
  const successors = await admin.from("invoices").select("id").eq("replaces_invoice_id", original.id);
  assert.equal(successors.error, null);
  assert.deepEqual(
    successors.data.map((row) => row.id),
    [replacement.id],
  );
  const ownRows = await admin.from("invoices").select("id").eq("contract_id", contract.id);
  assert.equal(ownRows.error, null);
  assert.equal(ownRows.data.length, 3);
  assert.deepEqual(await cancelAndReplaceInvoice(accounts[0].client, original.id, approved.revision), {
    kind: "replaced",
    replacementId: replacement.id,
  });
  assert.deepEqual(await invoiceById(original.id), cancelled);
  assert.deepEqual(await approveInvoice(accounts[0].client, original.id, cancelled.revision), {
    kind: "not_approvable",
  });
  assert.equal(
    (await editInvoice(accounts[0].client, original.id, cancelled.revision, editable(cancelled))).kind,
    "not_editable",
  );
  assert.equal((await regenerateInvoice(accounts[0].client, original.id, cancelled.revision, 0)).kind, "not_editable");
  assert.equal(
    (await editInvoice(accounts[0].client, replacement.id, 0, editable(replacement, { amount: "12.34" }))).kind,
    "saved",
  );
  assert.equal((await regenerateInvoice(accounts[1].client, replacement.id, 1, current.revision)).kind, "saved");
  assertBusinessSnapshot(
    observedRecord("public.invoices", replacement.id),
    expectedCurrent,
    "Explicit regeneration must copy current B",
  );
  assert.equal((await invoiceById(replacement.id)).replaces_invoice_id, original.id);
  assert.equal(fixtureStateText(contract.id, original.id, true), related);
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-03-31T12:00:00Z" })).error, null);
  assert.equal((await admin.rpc("generate_due_first_invoices", { scheduled_at: "2020-03-31T12:00:00Z" })).error, null);
  const rows = await admin.from("invoices").select("*").eq("contract_id", contract.id);
  assert.equal(rows.error, null);
  assert.equal(rows.data.length, 4);
  assert.equal(rows.data.filter((row) => row.due_date === original.due_date && row.status !== "cancelled").length, 1);
  assert.deepEqual(await invoiceById(original.id), cancelled);
  assert.deepEqual(observedRecord("public.invoices", sibling.id), sibling);
});

void test("competing replacements produce one successor and approved replacements can form a history chain", async () => {
  const contract = await save();
  const original = await read(contract.id);
  assert.equal((await approveInvoice(accounts[0].client, original.id, 0)).kind, "approved");
  const results = await Promise.all(accounts.map((account) => cancelAndReplaceInvoice(account.client, original.id, 1)));
  assert.equal(results[0].kind, "replaced");
  assert.deepEqual(results[1], results[0]);
  const successor = await invoiceById(results[0].replacementId);
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, successor.id, 0)).kind, "not_approved");
  assert.equal((await approveInvoice(accounts[0].client, successor.id, 0)).kind, "approved");
  const next = await cancelAndReplaceInvoice(accounts[1].client, successor.id, 1);
  assert.equal(next.kind, "replaced");
  assert.equal((await invoiceById(next.replacementId)).replaces_invoice_id, successor.id);
  assert.equal((await read(contract.id)).id, original.id);
  const rows = await admin.from("invoices").select("status").eq("contract_id", contract.id);
  assert.equal(rows.data.length, 3);
  assert.equal(rows.data.filter((row) => row.status !== "cancelled").length, 1);
});

void test("replacement rejects anonymous, forged, invalid and unrelated duplicate writes", async () => {
  const contract = await save();
  const original = await read(contract.id);
  assert.ok(
    (await anonymous.rpc("cancel_and_replace_invoice", { invoice_id: original.id, expected_revision: 0 })).error,
  );
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, original.id, 0)).kind, "not_approved");
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, "invalid", 0)).kind, "invalid");
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, original.id, -1)).kind, "invalid");
  assert.equal((await cancelAndReplaceInvoice(accounts[0].client, randomUUID(), 0)).kind, "missing");
  assert.ok((await accounts[0].client.from("invoices").update({ status: "cancelled" }).eq("id", original.id)).error);
  const duplicate = { ...original };
  delete duplicate.id;
  assert.equal((await admin.from("invoices").insert(duplicate)).error?.code, "23505");
  assert.equal((await approveInvoice(accounts[0].client, original.id, 0)).kind, "approved");
  const result = await cancelAndReplaceInvoice(accounts[0].client, original.id, 1);
  assert.equal(result.kind, "replaced");
  assert.equal((await admin.from("invoices").insert(duplicate)).error?.code, "23505");
  const other = await save();
  assert.equal(
    (
      await admin
        .from("invoices")
        .insert({ ...duplicate, contract_id: other.id, due_date: "2020-02-29", replaces_invoice_id: randomUUID() })
    ).error?.code,
    "23503",
  );
  assert.deepEqual((await getInvoice(accounts[1].client, original.id)).value, await invoiceById(original.id));
});

void test(
  "failed successor insertion rolls cancellation back and preserves the approved snapshot",
  { concurrency: false },
  async () => {
    const fixture = await approvedAmendedFixture();
    const { contract, approved } = fixture;
    const before = fixtureStateText(contract.id, approved.id);
    await withWitnessedSuccessorFailure(fixture, async (witness) => {
      assert.deepEqual(witness(), { value: "1", called: false });
      const invalid = await accounts[1].client.rpc("cancel_and_replace_invoice", {
        invoice_id: approved.id,
        expected_revision: -1,
      });
      assert.equal(invalid.error, null);
      assert.equal(invalid.data.kind, "invalid");
      assert.deepEqual(witness(), { value: "1", called: false }, "Prevalidation must not count as rollback execution");
      assert.equal(fixtureStateText(contract.id, approved.id), before);
      assert.equal((await cancelAndReplaceInvoice(accounts[1].client, approved.id, approved.revision)).kind, "invalid");
      assert.deepEqual(witness(), { value: "1", called: true }, "Failure must be witnessed after cancellation");
      assert.equal(
        fixtureStateText(contract.id, approved.id),
        before,
        "Failed replacement must preserve the complete fixture state",
      );
      const successors = await admin.from("invoices").select("id").eq("replaces_invoice_id", approved.id);
      assert.equal(successors.error, null);
      assert.deepEqual(successors.data, [], "Failed replacement must leave no orphan successor");
      assert.deepEqual(observedRecord("public.invoices", approved.id), approved);
    });
    assert.equal(fixtureStateText(contract.id, approved.id), before, "Fault teardown must not change business state");
  },
);

void test("replacement history does not split recurring due-date pagination or hide original records", async () => {
  const contract = await save(input({ end_date: "2020-12-31" }));
  assert.equal((await admin.rpc("generate_due_invoices", { scheduled_at: "2020-12-31T12:00:00Z" })).error, null);
  const first = await getRecurringInvoices(accounts[0].client, contract.id, "2020-01-31");
  assert.equal(first.kind, "success");
  assert.equal(first.value.invoices.length, 10);
  const boundary = first.value.invoices.at(-1);
  assert.equal((await approveInvoice(accounts[0].client, boundary.id, 0)).kind, "approved");
  const replacement = await cancelAndReplaceInvoice(accounts[0].client, boundary.id, 1);
  assert.equal(replacement.kind, "replaced");
  const again = await getRecurringInvoices(accounts[1].client, contract.id, "2020-01-31");
  assert.equal(again.value.next, first.value.next);
  assert.deepEqual(
    again.value.invoices.map((row) => row.id),
    first.value.invoices.map((row) => row.id),
  );
  assert.equal(again.value.invoices.at(-1).status, "cancelled");
  const last = await getRecurringInvoices(accounts[1].client, contract.id, again.value.next);
  assert.equal(last.value.invoices.length, 1);
  assert.equal(last.value.invoices[0].due_date, "2020-12-31");
  assert.equal(last.value.next, null);
});
