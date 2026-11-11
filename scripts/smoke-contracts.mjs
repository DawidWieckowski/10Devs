// Mutation checks are restricted to disposable local app/database targets.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4321";
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const fixtures = [
  { email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD },
  { email: process.env.SMOKE_SECOND_EMAIL, password: process.env.SMOKE_SECOND_PASSWORD },
];
function localTarget(value) {
  try {
    const target = new URL(value);
    return (
      ["http:", "https:"].includes(target.protocol) &&
      ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) &&
      !target.username &&
      !target.password
    );
  } catch {
    return false;
  }
}
if (
  !localTarget(base) ||
  !localTarget(url) ||
  !key ||
  !serviceKey ||
  fixtures.some((account) => !account.email || !account.password) ||
  fixtures[0].email === fixtures[1].email
) {
  console.error(
    "Contract smoke requires loopback BASE_URL and SUPABASE_URL, database keys, and two distinct confirmed SMOKE account pairs. Hosted targets are forbidden before any writes.",
  );
  process.exit(1);
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const anonymous = createClient(url, key, options);
const submissions = new Set();
const columns =
  "id,submission_id,customer_name,customer_address,customer_email,customer_phone,customer_tax_id,policy_number,insurance_category,insured_subject,amount::text,currency,start_date,end_date,payment_cycle";
let passed = 0;
let failure = false;
function check(condition, name) {
  assert.ok(condition, name);
  passed++;
  console.log("PASS  " + name);
}
function session(jar = new Map()) {
  return async (path, form, origin = new URL(base).origin) => {
    const response = await fetch(new URL(path, base), {
      method: form ? "POST" : "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: {
        Cookie: [...jar].map(([name, value]) => name + "=" + value).join("; "),
        Origin: origin,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? new URLSearchParams(form) : undefined,
    });
    for (const raw of response.headers.getSetCookie()) {
      const [pair, ...attributes] = raw.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index);
      if (attributes.some((attribute) => /max-age=0/i.test(attribute.trim()))) jar.delete(name);
      else jar.set(name, pair.slice(index + 1));
    }
    return {
      status: response.status,
      location: response.headers.get("location"),
      cacheControl: response.headers.get("cache-control"),
      body: await response.text(),
    };
  };
}

async function localEmployeeSession(fixture) {
  const jar = new Map();
  const local = createServerClient(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  });
  const signedIn = await local.auth.signInWithPassword(fixture);
  assert.equal(signedIn.error, null, "Local fixture login failed");
  const token = signedIn.data.session?.access_token;
  assert.ok(token && signedIn.data.user, "Local fixture session missing");
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  assert.equal(claims.iss, new URL("/auth/v1", url).href, "Session issuer is not the configured local Supabase");
  const verified = await anonymous.auth.getUser(token);
  assert.equal(verified.error, null, "Local session verification failed");
  assert.equal(verified.data.user?.id, signedIn.data.user.id, "Local fixture identity differs");
  const request = session(jar);
  const page = await request("/contracts/new");
  check(
    page.status === 200 && page.body.includes('data-contract-user-id="' + signedIn.data.user.id + '"'),
    "Application accepts the verified local employee session",
  );
  return request;
}

function form(overrides = {}) {
  const submission_id = randomUUID();
  submissions.add(submission_id);
  return {
    submission_id,
    customer_name: "Disposable smoke customer",
    customer_address: "Example Street 1, Warsaw",
    customer_email: "",
    customer_phone: "",
    customer_tax_id: "",
    policy_number: "LOCAL-SMOKE-SAME-POLICY",
    insurance_category: "Vehicle",
    insured_subject: "Disposable insured subject",
    amount: "1200.00",
    currency: "PLN",
    start_date: "2020-01-01",
    end_date: "2020-01-01",
    payment_cycle: "monthly",
    ...overrides,
  };
}
async function invoicesFor(contractId) {
  const result = await admin
    .from("invoices")
    .select(
      "id,contract_id,due_date,customer_name,customer_address,customer_email,customer_phone,customer_tax_id,policy_number,insurance_category,insured_subject,payment_cycle,amount::text,currency,status",
    )
    .eq("contract_id", contractId);
  assert.equal(result.error, null, "Invoice lookup failed");
  return result.data;
}
async function firstInvoice(contract, expected) {
  const invoices = await invoicesFor(contract.id);
  assert.equal(invoices.length, 1, "Exactly one first invoice");
  const invoice = invoices[0];
  for (const field of [
    "customer_name",
    "customer_address",
    "customer_email",
    "customer_phone",
    "customer_tax_id",
    "policy_number",
    "insurance_category",
    "insured_subject",
    "payment_cycle",
    "amount",
    "currency",
  ])
    assert.equal(invoice[field], expected[field], "Invoice snapshot: " + field);
  assert.equal(invoice.due_date, expected.start_date);
  assert.equal(invoice.status, "unapproved");
  return invoice;
}
try {
  const first = await localEmployeeSession(fixtures[0]);
  const second = await localEmployeeSession(fixtures[1]);
  const unsigned = session();
  for (const path of ["/dashboard", "/contracts", "/contracts/new", "/api/contracts"])
    check((await unsigned(path)).status === 401, "Anonymous CRM request denied: " + path);
  const cycles = ["monthly", "semiannual", "annual"];
  let savedLocation;
  for (const payment_cycle of cycles) {
    const input = form({
      payment_cycle,
      customer_email: "invoice@example.com",
      customer_phone: "+48 123",
      customer_tax_id: "SMOKE-TAX",
    });
    const saved = await first("/api/contracts", input);
    check(
      saved.status === 303 && /^\/contracts\/[a-f0-9-]+$/.test(saved.location ?? ""),
      "Save " + payment_cycle + " contract with historical same-day dates",
    );
    savedLocation ??= saved.location;
    const stored = await admin
      .from("insurance_contracts")
      .select(columns)
      .eq("submission_id", input.submission_id)
      .single();
    assert.equal(stored.error, null);
    const expected = { ...input };
    for (const [name, value] of Object.entries(expected))
      assert.equal(stored.data[name], value, "Exact persisted field: " + name);
    check(true, "Exact persisted values, category, subject, amount, and contact fields for " + payment_cycle);
    const invoice = await firstInvoice(stored.data, expected);
    check(true, "One exact first invoice snapshot for " + payment_cycle);
    const detail = await second(saved.location);
    check(
      detail.status === 200 && detail.body.includes("1200.00 PLN") && detail.body.includes(input.customer_name),
      "Second employee reopens " + payment_cycle + " contract",
    );
    for (const request of [first, second]) {
      const reopened = await request(saved.location);
      const snapshot = reopened.body.split('data-invoice-id="' + invoice.id + '"')[1]?.split("</dl>")[0] ?? "";
      check(
        reopened.status === 200 &&
          reopened.cacheControl?.includes("no-store") &&
          reopened.body.includes('data-invoice-id="' + invoice.id + '"') &&
          snapshot.includes("Unapproved") &&
          snapshot.includes(invoice.id) &&
          snapshot.includes(invoice.amount + " PLN") &&
          snapshot.includes(invoice.due_date) &&
          snapshot.includes(invoice.customer_name) &&
          snapshot.includes(invoice.customer_address) &&
          snapshot.includes(invoice.customer_email) &&
          snapshot.includes(invoice.customer_phone) &&
          snapshot.includes(invoice.customer_tax_id) &&
          snapshot.includes(invoice.insurance_category) &&
          snapshot.includes(invoice.policy_number) &&
          snapshot.includes(invoice.insured_subject),
        "Employee reopens the persisted first invoice snapshot",
      );
    }
  }
  const retryInput = form();
  const retries = await Promise.all(Array.from({ length: 4 }, () => first("/api/contracts", retryInput)));
  check(
    retries.every((result) => result.status === 303) && new Set(retries.map((result) => result.location)).size === 1,
    "Concurrent retries return one canonical saved contract",
  );
  const retryContractId = retries[0].location.split("/").at(-1);
  const retryInvoice = await firstInvoice(
    { id: retryContractId },
    { ...retryInput, customer_email: null, customer_phone: null, customer_tax_id: null },
  );
  const replay = await first("/api/contracts", retryInput);
  check(
    replay.location === retries[0].location && (await invoicesFor(retryContractId))[0].id === retryInvoice.id,
    "Retry preserves one first invoice identity",
  );
  const count = await admin
    .from("insurance_contracts")
    .select("id", { head: true, count: "exact" })
    .eq("submission_id", retryInput.submission_id);
  check(!count.error && count.count === 1, "Concurrent retries persist exactly one row");
  const changed = await first("/api/contracts", { ...retryInput, amount: "2.00" });
  check(
    changed.status === 409 && changed.body.includes(retryInput.submission_id),
    "Changed-payload retry conflicts and retains identity",
  );
  const original = await admin
    .from("insurance_contracts")
    .select("amount::text")
    .eq("submission_id", retryInput.submission_id)
    .single();
  check(!original.error && original.data.amount === "1200.00", "Conflicting retry does not overwrite saved amount");
  const independent = await first("/api/contracts", form());
  check(
    independent.status === 303 && independent.location !== retries[0].location,
    "Independent submission with equal policy number remains valid",
  );
  const futureInput = form({ start_date: "9999-12-31", end_date: "9999-12-31" });
  const future = await first("/api/contracts", futureInput);
  check(future.status === 303, "Future contract saves successfully");
  const futureId = future.location.split("/").at(-1);
  check((await invoicesFor(futureId)).length === 0, "Future contract creates no invoice early");
  const futurePage = await second(future.location);
  check(
    futurePage.status === 200 &&
      futurePage.body.includes('data-invoice-state="pending"') &&
      futurePage.body.includes("9999-12-31") &&
      !futurePage.body.includes("data-invoice-id="),
    "Future contract shows its first due date without a saved invoice",
  );
  for (const invalid of [
    { amount: "1.234" },
    { amount: "10000000000" },
    { start_date: "2023-02-29" },
    { end_date: "2019-12-31" },
  ]) {
    const input = form(invalid);
    const response = await first("/api/contracts", input);
    const stored = await admin.from("insurance_contracts").select("id").eq("submission_id", input.submission_id);
    check(
      response.status === 422 &&
        response.body.includes(input.submission_id) &&
        !stored.error &&
        stored.data.length === 0,
      "Invalid " + Object.keys(invalid)[0] + " rejected without persistence",
    );
  }
  check(
    Boolean((await anonymous.from("insurance_contracts").select("id")).error),
    "Anonymous direct database reads denied",
  );
  check(
    Boolean((await anonymous.from("insurance_contracts").insert(form())).error),
    "Anonymous direct database writes denied",
  );
  check(
    (await first("/api/contracts", form(), "https://foreign.example")).status === 403,
    "Cross-origin contract mutation denied",
  );
  check((await second("/contracts")).body.includes(savedLocation), "Second employee finds shared contract in list");
  check(
    (await first("/api/auth/signout", {})).status === 302 && (await first("/contracts")).status === 401,
    "Signout revokes CRM access",
  );
} catch {
  failure = true;
  console.error("FAIL  Contract smoke failed; credentials, customer payloads, and provider responses omitted.");
} finally {
  if (submissions.size) {
    try {
      const contracts = await admin
        .from("insurance_contracts")
        .select("id")
        .in("submission_id", [...submissions]);
      assert.equal(contracts.error, null, "Disposable contract lookup failed");
      if (contracts.data.length) {
        const invoices = await admin
          .from("invoices")
          .delete()
          .in(
            "contract_id",
            contracts.data.map((row) => row.id),
          );
        assert.equal(invoices.error, null, "Disposable invoice cleanup failed");
      }
      const result = await admin
        .from("insurance_contracts")
        .delete()
        .in("submission_id", [...submissions]);
      if (result.error) {
        failure = true;
        console.error("FAIL  Disposable contract cleanup failed; inspect local fixtures before rerunning.");
      }
    } catch {
      failure = true;
      console.error("FAIL  Disposable contract cleanup failed; inspect local fixtures before rerunning.");
    }
  }
}
console.log(passed + " contract smoke checks passed" + (failure ? "; run failed." : "."));
process.exitCode = failure ? 1 : 0;
