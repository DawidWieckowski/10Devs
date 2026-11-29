// This test dispatches future timestamps globally: use an empty disposable stack only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
function loopback(value) {
  try {
    const parsed = new URL(value);
    return (
      ["http:", "https:"].includes(parsed.protocol) &&
      ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) &&
      !parsed.username &&
      !parsed.password &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash
    );
  } catch {
    return false;
  }
}
if (!loopback(url) || !key || !serviceKey || !email || !password || process.env.INVOICE_SMOKE_DISPOSABLE !== "1") {
  console.error(
    "Invoice scheduled smoke requires loopback Supabase, local keys/account, and INVOICE_SMOKE_DISPOSABLE=1 for an empty disposable stack. Hosted targets are forbidden before writes.",
  );
  process.exit(1);
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const anonymous = createClient(url, key, options);
const ids = [];
let harness;
let worker;
let passed = 0;
let failed = false;
let stage = "local stack preflight";
function check(condition, name) {
  assert.ok(condition, name);
  passed++;
  console.log("PASS  " + name);
}
async function fixture(userId, start_date, end_date = start_date) {
  const result = await admin
    .from("insurance_contracts")
    .insert({
      submission_id: randomUUID(),
      created_by: userId,
      customer_name: "Scheduled fixture",
      customer_address: "Local test address",
      customer_email: null,
      customer_phone: null,
      customer_tax_id: null,
      policy_number: null,
      insurance_category: "Vehicle",
      insured_subject: "Scheduled fixture vehicle",
      payment_cycle: "monthly",
      amount: "9999999999.99",
      currency: "PLN",
      start_date,
      end_date,
    })
    .select("id")
    .single();
  assert.equal(result.error, null);
  ids.push(result.data.id);
  return result.data.id;
}
async function invoices() {
  const result = await admin
    .from("invoices")
    .select("id,contract_id,due_date,amount::text,status,customer_name")
    .in("contract_id", ids);
  assert.equal(result.error, null);
  return result.data;
}
async function event(at) {
  const result = await worker.scheduled({ scheduledTime: new Date(at), cron: "*/5 * * * *" });
  assert.equal(result.outcome, "ok", "Built scheduled event failed");
}

try {
  // Compare the configured API and keys with this checkout's actual local stack.
  const statusText =
    process.platform === "win32"
      ? execFileSync("cmd.exe", ["/d", "/s", "/c", "npx.cmd supabase status -o json"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        })
      : execFileSync("npx", ["supabase", "status", "-o", "json"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
  const status = JSON.parse(statusText);
  assert.equal(status.API_URL, url);
  assert.equal(status.ANON_KEY, key);
  assert.equal(status.SERVICE_ROLE_KEY, serviceKey);
  const baseline = await admin.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(baseline.error, null);
  assert.equal(baseline.count, 0, "Scheduled smoke requires an empty disposable contract database");
  check(true, "Local stack identity and empty disposable contract database verified");
  stage = "dedicated built Worker startup";
  // The installed programmatic harness dispatches a real scheduled event with
  // explicit time; CLI --test-scheduled does not support time in this version.
  const { createTestHarness } = await import("wrangler");
  harness = createTestHarness({
    workers: [
      {
        configPath: resolve("dist/server/wrangler.json"),
        secrets: { SUPABASE_URL: url, SUPABASE_KEY: key, SUPABASE_SERVICE_ROLE_KEY: serviceKey },
      },
    ],
  });
  const session = await harness.listen();
  assert.ok(loopback(session.url.origin));
  worker = harness.getWorker();
  const runtime = await worker.getEnv();
  assert.equal(runtime.SUPABASE_URL, url);
  assert.equal(runtime.SUPABASE_KEY, key);
  assert.equal(runtime.SUPABASE_SERVICE_ROLE_KEY, serviceKey);
  stage = "local employee identity binding";
  const jar = new Map();
  const local = createServerClient(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  });
  const login = await local.auth.signInWithPassword({ email, password });
  assert.equal(login.error, null);
  const token = login.data.session?.access_token;
  assert.ok(token && login.data.user);
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  assert.equal(claims.iss, new URL("/auth/v1", url).href);
  assert.equal((await anonymous.auth.getUser(token)).data.user?.id, login.data.user.id);
  const bound = await worker.fetch("/contracts/new", {
    headers: { Cookie: [...jar].map(([name, value]) => name + "=" + value).join("; ") },
  });
  assert.equal(bound.status, 200);
  check(
    (await bound.text()).includes('data-contract-user-id="' + login.data.user.id + '"'),
    "Built Worker accepts verified local employee identity before mutation",
  );
  stage = "disposable fixture creation";
  const historical = await fixture(login.data.user.id, "2020-01-31", "2020-03-31");
  assert.equal((await admin.from("invoices").delete().eq("contract_id", historical)).error, null);
  const future = await fixture(login.data.user.id, "2099-03-29");
  check(
    (await invoices()).length === 0,
    "Historical backfill and future-start fixtures have no invoice before dispatch",
  );
  const started = performance.now();
  stage = "historical recurring dispatch";
  await event("2099-03-28T12:00:00Z");
  let rows = await invoices();
  check(
    rows.length === 3 &&
      rows.every((row) => row.contract_id === historical) &&
      rows
        .map((row) => row.due_date)
        .sort()
        .join() === "2020-01-31,2020-02-29,2020-03-31",
    "Built event backfills all missing historical periods through the inclusive end date",
  );
  stage = "future first-period dispatch";
  await event("2099-03-29T12:00:00Z");
  rows = await invoices();
  check(
    rows.length === 4 && rows.some((row) => row.contract_id === future && row.due_date === "2099-03-29"),
    "Built event creates future contract first invoice when due",
  );
  check(
    rows.every(
      (row) =>
        row.amount === "9999999999.99" && row.status === "unapproved" && row.customer_name === "Scheduled fixture",
    ),
    "Scheduled snapshots retain exact amount, customer and unapproved status",
  );
  const identities = rows.map((row) => row.id).sort();
  stage = "retry and expired contract dispatch";
  await event("2100-03-29T12:00:00Z");
  check(
    JSON.stringify((await invoices()).map((row) => row.id).sort()) === JSON.stringify(identities),
    "Repeated and delayed built events add no duplicate or post-expiry periods",
  );
  stage = "employee recurring invoice history";
  const detail = await worker.fetch("/contracts/" + historical, {
    headers: { Cookie: [...jar].map(([name, value]) => name + "=" + value).join("; ") },
  });
  assert.equal(detail.status, 200);
  const history = await detail.text();
  check(
    history.includes("Recurring invoices") &&
      rows
        .filter((row) => row.contract_id === historical)
        .every((row) => history.includes('data-invoice-id="' + row.id + '"')),
    "Employee can open every recovered snapshot from the contract detail",
  );
  console.log(
    "Local three-event wall time: " + Math.round(performance.now() - started) + " ms; not a production CPU estimate.",
  );
} catch {
  failed = true;
  console.error(
    "FAIL  Scheduled invoice smoke failed at " +
      stage +
      "; credentials, runtime output and provider responses omitted.",
  );
} finally {
  if (harness) {
    try {
      await harness.close();
    } catch {
      failed = true;
    }
  }
  if (ids.length) {
    const removedInvoices = await admin.from("invoices").delete().in("contract_id", ids);
    if (removedInvoices.error) failed = true;
    else if ((await admin.from("insurance_contracts").delete().in("id", ids)).error) failed = true;
  }
}
console.log(passed + " scheduled invoice smoke checks passed" + (failed ? "; run failed." : "."));
process.exitCode = failed ? 1 : 0;
