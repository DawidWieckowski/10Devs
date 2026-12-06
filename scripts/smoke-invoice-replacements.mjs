// Run only against an empty, session-labelled disposable Supabase stack.
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { setInterval, clearInterval } from "node:timers";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const project = process.env.INVOICE_REPLACEMENT_TEST_PROJECT;
const session = process.env.AO_SESSION_ID;
function local(value) {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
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
if (
  !local(url) ||
  !key ||
  !serviceKey ||
  !session ||
  !/^[a-z0-9-]+$/.test(project ?? "") ||
  process.env.INVOICE_REPLACEMENT_SMOKE_DISPOSABLE !== "1"
) {
  console.error(
    "Replacement smoke requires loopback keys, a session-labelled disposable project and explicit disposable acknowledgment.",
  );
  process.exit(1);
}
// Verify the API port and database ownership before provisioning users or fixtures.
for (const kind of ["db", "kong"]) {
  const [container] = JSON.parse(
    execFileSync("docker", ["inspect", `supabase_${kind}_${project}`], { encoding: "utf8" }),
  );
  assert.equal(container.Config.Labels["ao.session"], session);
  assert.equal(container.State.Running, true);
  if (kind === "kong") {
    const bindings = container.NetworkSettings.Ports["8000/tcp"];
    assert.ok(bindings.some((binding) => binding.HostIp === "127.0.0.1" && binding.HostPort === new URL(url).port));
  }
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const users = [],
  contracts = [],
  harnesses = [];
const submissionId = randomUUID();
let app,
  origin,
  checks = 0;
const check = (name) => {
  checks++;
  console.log("PASS  " + name);
};
async function request(path, cookie, fields, status = 200, source = origin) {
  const response = await app.fetch(path, {
    method: fields ? "POST" : "GET",
    redirect: "manual",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(fields ? { Origin: source } : {}) },
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  });
  assert.equal(response.status, status, `${path}: expected ${status}, received ${response.status}`);
  assert.match(response.headers.get("Cache-Control") ?? "", /private.*no-store/);
  return { body: await response.text(), location: response.headers.get("Location") };
}
async function row(id) {
  const result = await admin.from("invoices").select("*,amount::text").eq("id", id).single();
  assert.equal(result.error, null);
  return result.data;
}
const confirm = (revision) => ({ expected_revision: String(revision), action: "confirm" });
try {
  const baseline = await admin.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(baseline.error, null);
  assert.equal(baseline.count, 0, "Disposable database must be empty");
  const { createTestHarness } = await import("wrangler");
  for (const scheduled of [false, true]) {
    const harness = createTestHarness({
      workers: [
        {
          configPath: resolve("dist/server/wrangler.json"),
          secrets: {
            SUPABASE_URL: url,
            SUPABASE_KEY: key,
            ...(scheduled ? { SUPABASE_SERVICE_ROLE_KEY: serviceKey } : {}),
          },
        },
      ],
    });
    harnesses.push(harness);
    const listening = await harness.listen();
    assert.ok(local(listening.url.origin));
    if (!scheduled) {
      app = harness.getWorker();
      origin = listening.url.origin;
      assert.ok(!(await app.getEnv()).SUPABASE_SERVICE_ROLE_KEY);
    }
  }
  for (let index = 0; index < 2; index++) {
    const email = `replacement-${randomUUID()}@example.com`,
      password = `Local-only-${randomUUID()}!`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.equal(created.error, null);
    const account = { id: created.data.user.id, email, password };
    users.push(account);
    const jar = new Map();
    const client = createServerClient(url, key, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (cookies) => {
          for (const { name, value } of cookies) jar.set(name, value);
        },
      },
    });
    const login = await client.auth.signInWithPassword({ email, password });
    assert.equal(login.error, null);
    const payload = JSON.parse(Buffer.from(login.data.session.access_token.split(".")[1], "base64url").toString());
    assert.equal(payload.iss, new URL("/auth/v1", url).href);
    account.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
    assert.ok((await request("/contracts/new", account.cookie)).body.includes(`data-contract-user-id="${account.id}"`));
  }
  check("Two disposable employees bound to the public-only built application");
  const [first, second] = users.map((user) => user.cookie);
  const fields = {
    submission_id: submissionId,
    customer_name: "Replacement fixture",
    customer_address: "Local address",
    customer_email: "",
    customer_phone: "",
    customer_tax_id: "",
    insurance_category: "Vehicle",
    insured_subject: "Fixture vehicle",
    policy_number: "LOCAL-S07",
    payment_cycle: "monthly",
    amount: "12.34",
    currency: "PLN",
    start_date: "2020-01-31",
    end_date: "2020-03-31",
  };
  const created = await request("/api/contracts", first, fields, 303);
  const contractId = created.location?.match(/^\/contracts\/([a-f0-9-]+)$/)?.[1];
  assert.ok(contractId);
  contracts.push(contractId);
  const initial = await admin.from("invoices").select("id").eq("contract_id", contractId).single();
  assert.equal(initial.error, null);
  const id = initial.data.id,
    path = `/api/invoices/${id}/replace`;
  await request(path, undefined, confirm(0), 401);
  await request(path, first, confirm(0), 403, "https://foreign.example");
  await request(path, first, { ...confirm(0), cancelled_by: users[1].id }, 422);
  await request(path, first, confirm(0), 409);
  assert.equal((await row(id)).status, "unapproved");
  check("Anonymous, cross-origin, forged fields and unapproved cancellation rejected");
  await request(`/api/invoices/${id}/approve`, first, confirm(0), 303);
  const approved = await row(id);
  const review = await request(`/invoices/${id}/replace`, first);
  assert.match(review.body, /Confirm cancellation and replacement/);
  assert.match(review.body, /retained in history/);
  assert.match(review.body, /12\.34 PLN/);
  await request(`/invoices/${id}`, first);
  assert.deepEqual(await row(id), approved, "Leaving review must not mutate");
  await request(path, first, confirm(0), 409);
  assert.deepEqual(await row(id), approved);
  check("Saved-snapshot review, non-mutating Back and stale revision rejection");
  const results = await Promise.all([request(path, first, confirm(1), 303), request(path, second, confirm(1), 303)]);
  assert.equal(results[0].location, results[1].location);
  const successorId = results[0].location?.split("/").at(-1);
  assert.ok(successorId);
  const successor = await row(successorId),
    cancelled = await row(id);
  assert.equal(cancelled.status, "cancelled");
  assert.ok(cancelled.cancelled_at && cancelled.cancelled_by);
  for (const [name, value] of Object.entries(approved))
    if (!["status", "revision", "cancelled_at", "cancelled_by"].includes(name))
      assert.deepEqual(cancelled[name], value, name);
  assert.equal(successor.replaces_invoice_id, id);
  assert.equal(successor.status, "unapproved");
  for (const name of [
    "contract_id",
    "due_date",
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
  ])
    assert.deepEqual(successor[name], approved[name], name);
  assert.equal((await request(path, second, confirm(1), 303)).location, results[0].location);
  assert.deepEqual(await row(id), cancelled);
  check("Competing confirmations and retry retain one copied successor and original approval history");
  for (const cookie of [first, second]) {
    const history = await request(`/invoices/${id}`, cookie);
    assert.match(history.body, /Cancelled/);
    assert.match(history.body, /Open replacement invoice/);
    assert.ok(!history.body.includes('href="/invoices/' + id + '/replace"'));
    const replacement = await request(`/invoices/${successorId}`, cookie);
    assert.match(replacement.body, /View cancelled predecessor/);
    assert.match(replacement.body, /Edit invoice/);
    assert.match(replacement.body, /Preview regeneration/);
  }
  await request(`/api/invoices/${id}/approve`, first, confirm(cancelled.revision), 409);
  await request(`/invoices/${id}/replace`, first, undefined, 409);
  check("Both employees navigate read-only cancelled history and editable successor; reapproval denied");
  const correction = Object.fromEntries(
    [
      "customer_name",
      "customer_address",
      "customer_email",
      "customer_phone",
      "customer_tax_id",
      "insurance_category",
      "insured_subject",
      "policy_number",
      "amount",
    ].map((name) => [name, successor[name] ?? ""]),
  );
  await request(`/api/invoices/${successorId}`, first, { ...correction, amount: "0.01", expected_revision: "0" }, 303);
  assert.equal((await row(successorId)).amount, "0.01");
  await request(
    `/api/invoices/${successorId}/regenerate`,
    second,
    { ...confirm(1), expected_contract_revision: "0" },
    303,
  );
  assert.equal((await row(successorId)).amount, "12.34");
  assert.deepEqual(await row(id), cancelled);
  check("Replacement supports existing edit and regeneration without changing original history");
  const scheduled = await harnesses[1]
    .getWorker()
    .scheduled({ scheduledTime: new Date("2020-03-31T12:00:00Z"), cron: "*/5 * * * *" });
  assert.equal(scheduled.outcome, "ok");
  const periodRows = await admin.from("invoices").select("*").eq("contract_id", contractId).order("due_date");
  assert.equal(periodRows.error, null);
  assert.equal(periodRows.data.length, 4);
  assert.equal(
    periodRows.data.filter((invoice) => invoice.due_date === "2020-01-31" && invoice.status !== "cancelled").length,
    1,
  );
  assert.deepEqual(await row(id), cancelled);
  const contract = await request(`/contracts/${contractId}`, second);
  assert.ok(contract.body.includes(`data-invoice-id="${id}"`));
  assert.match(contract.body, /Cancelled/);
  check("Actual built scheduled event preserves replacement history and generates later periods once");
  if (process.env.S07_BROWSER_STATE) {
    const browserInvoice = periodRows.data.find((invoice) => invoice.due_date === "2020-02-29");
    await request(`/api/invoices/${browserInvoice.id}/approve`, first, confirm(0), 303);
    const statePath = process.env.S07_BROWSER_STATE,
      stopFile = statePath + ".stop";
    writeFileSync(
      statePath,
      JSON.stringify({
        origin,
        contractId,
        invoiceId: browserInvoice.id,
        originalId: id,
        successorId,
        email: users[0].email,
        password: users[0].password,
        stopFile,
      }),
    );
    console.log(`Browser fixture ready at ${origin}; ${checks} smoke checks passed.`);
    await new Promise((done) => {
      const timer = setInterval(() => {
        if (existsSync(stopFile)) {
          clearInterval(timer);
          done();
        }
      }, 500);
    });
  }
  console.log(`Replacement smoke complete: ${checks} checks passed.`);
} finally {
  try {
    // Resolve the preallocated submission even if creation response validation failed.
    const found = await admin.from("insurance_contracts").select("id").eq("submission_id", submissionId);
    assert.equal(found.error, null);
    const ids = [...new Set([...contracts, ...found.data.map((contract) => contract.id)])];
    if (ids.length) {
      assert.equal((await admin.from("invoices").delete().in("contract_id", ids)).error, null);
      assert.equal((await admin.from("insurance_contracts").delete().in("id", ids)).error, null);
    }
    for (const user of users) assert.equal((await admin.auth.admin.deleteUser(user.id)).error, null);
  } finally {
    const closed = await Promise.allSettled(harnesses.map((harness) => harness.close()));
    for (const result of closed) if (result.status === "rejected") console.error("Smoke harness cleanup failed.");
  }
}
