// Global synthetic dispatch: empty disposable local stack only.
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const accounts = [
  [process.env.SMOKE_EMAIL, process.env.SMOKE_PASSWORD],
  [process.env.SMOKE_SECOND_EMAIL, process.env.SMOKE_SECOND_PASSWORD],
];
function loopback(value) {
  try {
    const p = new URL(value);
    return (
      ["http:", "https:"].includes(p.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(p.hostname) &&
      !p.username &&
      !p.password &&
      p.pathname === "/" &&
      !p.search &&
      !p.hash
    );
  } catch {
    return false;
  }
}
if (
  !loopback(url) ||
  !key ||
  !serviceKey ||
  accounts.some((pair) => pair.some((value) => !value)) ||
  accounts[0][0] === accounts[1][0] ||
  process.env.INVOICE_APPROVAL_SMOKE_DISPOSABLE !== "1"
) {
  console.error(
    "Approval smoke requires local keys, two employees and INVOICE_APPROVAL_SMOKE_DISPOSABLE=1. Hosted targets are forbidden before writes.",
  );
  process.exit(1);
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, options);
const anonymous = createClient(url, key, options);
const harnesses = [];
const ids = [];
const submissionId = randomUUID();
let app, scheduler, origin;
let creationAttempted = false;
let stage = "local preflight",
  failed = false,
  passed = 0;
function check(name) {
  passed++;
  console.log("PASS  " + name);
}
async function rows() {
  const result = await admin.from("invoices").select("*,amount::text").in("contract_id", ids).order("due_date");
  assert.equal(result.error, null);
  return result.data;
}
async function request(path, cookie, fields, expected = 200, source = origin) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (fields) headers.Origin = source;
  const response = await app.fetch(path, {
    method: fields ? "POST" : "GET",
    redirect: "manual",
    headers,
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  });
  if (response.status !== expected)
    console.error("HTTP mismatch: " + path + " expected " + expected + " received " + response.status);
  assert.equal(response.status, expected);
  if (!/private.*no-store/.test(response.headers.get("Cache-Control") ?? ""))
    console.error("Cache policy mismatch: " + path + " status " + response.status);
  assert.match(response.headers.get("Cache-Control") ?? "", /private.*no-store/);
  return { body: await response.text(), location: response.headers.get("Location") };
}
function preview(body) {
  return Object.fromEntries(
    ["expected_revision", "expected_contract_revision"]
      .map((name) => {
        const match = body.match(new RegExp('name="' + name + '"[^>]*value="([^"]*)"'));
        assert.ok(match);
        return [name, match[1]];
      })
      .concat([["action", "confirm"]]),
  );
}
const fields = {
  customer_name: "Approval fixture",
  customer_address: "Local address",
  customer_email: "fixture@example.com",
  customer_phone: "123456789",
  customer_tax_id: "1234567890",
  insurance_category: "Vehicle",
  insured_subject: "Fixture vehicle",
  policy_number: "LOCAL-S06",
  payment_cycle: "monthly",
  amount: "12.34",
  start_date: "2099-01-31",
  end_date: "2099-04-30",
};
function edit(row, amount) {
  return Object.fromEntries(
    [
      "customer_name",
      "customer_address",
      "customer_email",
      "customer_phone",
      "customer_tax_id",
      "insurance_category",
      "insured_subject",
      "policy_number",
    ]
      .map((name) => [name, row[name] ?? ""])
      .concat([
        ["amount", amount],
        ["expected_revision", String(row.revision)],
      ]),
  );
}
async function event(at) {
  assert.equal((await scheduler.scheduled({ scheduledTime: new Date(at), cron: "*/5 * * * *" })).outcome, "ok");
}
function approval(body) {
  const match = body.match(/name="expected_revision"[^>]*value="([^"]*)"/);
  assert.ok(match);
  assert.ok(body.includes('id="invoice-approval-form"'));
  return { expected_revision: match[1], action: "confirm" };
}
function snapshot(body, id) {
  const match = body.match(new RegExp('<dl[^>]*data-invoice-approval="' + id + '"[^>]*>([\\s\\S]*?)<\\/dl>'));
  assert.ok(match);
  return match[1];
}
function preservesSnapshot(before, after) {
  for (const [name, value] of Object.entries(before))
    if (!["status", "revision", "approved_at", "approved_by"].includes(name))
      assert.deepEqual(after[name], value, name);
  assert.equal(after.status, "approved");
  assert.equal(after.revision, before.revision + 1);
  assert.ok(after.approved_at && Number.isFinite(Date.parse(after.approved_at)));
}
try {
  const settings = { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] };
  const status = JSON.parse(
    process.platform === "win32"
      ? execFileSync("cmd.exe", ["/d", "/s", "/c", "npx.cmd supabase status -o json"], settings)
      : execFileSync("npx", ["supabase", "status", "-o", "json"], settings),
  );
  assert.equal(status.API_URL, url);
  assert.equal(status.ANON_KEY, key);
  assert.equal(status.SERVICE_ROLE_KEY, serviceKey);
  const baseline = await admin.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(baseline.error, null);
  assert.equal(baseline.count, 0);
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
    assert.ok(loopback(listening.url.origin));
    const worker = harness.getWorker(),
      env = await worker.getEnv();
    assert.equal(env.SUPABASE_URL, url);
    assert.equal(env.SUPABASE_KEY, key);
    if (scheduled) {
      assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, serviceKey);
      scheduler = worker;
    } else {
      assert.ok(!env.SUPABASE_SERVICE_ROLE_KEY);
      app = worker;
      origin = listening.url.origin;
    }
  }
  stage = "local employee binding";
  const employees = [];
  for (const [email, password] of accounts) {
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
    const token = login.data.session?.access_token;
    assert.ok(token && login.data.user);
    assert.equal(
      JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).iss,
      new URL("/auth/v1", url).href,
    );
    assert.equal((await anonymous.auth.getUser(token)).data.user?.id, login.data.user.id);
    const cookie = [...jar].map(([name, value]) => name + "=" + value).join("; ");
    assert.ok(
      (await request("/contracts/new", cookie)).body.includes('data-contract-user-id="' + login.data.user.id + '"'),
    );
    employees.push({ id: login.data.user.id, cookie });
  }
  assert.notEqual(employees[0].id, employees[1].id);
  check("Both local employees accepted by public-only built app before writes");
  const [first, second] = employees.map((value) => value.cookie);
  stage = "tracked fixture creation";
  creationAttempted = true;
  const saved = await request(
    "/api/contracts",
    first,
    { ...fields, currency: "PLN", submission_id: submissionId },
    303,
  );
  const id = saved.location?.match(/^\/contracts\/([a-f0-9-]+)$/)?.[1];
  assert.ok(id);
  ids.push(id);
  await event("2099-02-28T12:00:00Z");
  let invoices = await rows();
  assert.equal(invoices.length, 2);
  const invoice = invoices[0],
    recurring = invoices[1];
  for (const cookie of [first, second]) {
    const contractPage = await request("/contracts/" + id, cookie);
    for (const row of invoices) {
      assert.ok(contractPage.body.includes("/invoices/" + row.id));
      assert.ok((await request("/invoices/" + row.id, cookie)).body.includes("Review approval"));
    }
  }
  check("Both employees navigate first and recurring invoices to approval review");
  stage = "exact saved review and cancellation";
  const initialReview = await request("/invoices/" + invoice.id + "/approve", first);
  assert.match(initialReview.body, /Approval makes this saved invoice read-only/);
  const reviewedSnapshot = snapshot(initialReview.body, invoice.id);
  for (const name of [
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
  ])
    assert.ok(reviewedSnapshot.includes(fields[name]), name);
  assert.ok(reviewedSnapshot.includes(invoice.id) && reviewedSnapshot.includes(invoice.due_date));
  assert.ok(initialReview.body.includes("Cancel"));
  const cancelled = await rows();
  await request("/invoices/" + invoice.id, first);
  assert.deepEqual(await rows(), cancelled);
  check("Exact saved review, explicit warning and cancel navigation make no write");
  stage = "stale review after correction";
  await request("/api/invoices/" + invoice.id, second, edit(invoice, "98.76"), 303);
  const edited = (await rows())[0];
  const staleEdit = await request("/api/invoices/" + invoice.id + "/approve", first, approval(initialReview.body), 409);
  assert.ok(!staleEdit.body.includes('id="invoice-approval-form"') && staleEdit.body.includes("Open a fresh review"));
  assert.deepEqual((await rows())[0], edited);
  stage = "stale review after regeneration";
  const correctedReview = await request("/invoices/" + invoice.id + "/approve", first);
  assert.ok(snapshot(correctedReview.body, invoice.id).includes("98.76"));
  const replacement = await request("/invoices/" + invoice.id + "/regenerate", second);
  await request("/api/invoices/" + invoice.id + "/regenerate", second, preview(replacement.body), 303);
  const regenerated = (await rows())[0];
  const staleRegeneration = await request(
    "/api/invoices/" + invoice.id + "/approve",
    first,
    approval(correctedReview.body),
    409,
  );
  assert.ok(!staleRegeneration.body.includes('id="invoice-approval-form"'));
  assert.deepEqual((await rows())[0], regenerated);
  check("Corrections and regeneration invalidate old approval reviews without approving unseen changes");
  stage = "independent saved snapshot and competing approvals";
  const firstReview = await request("/invoices/" + invoice.id + "/approve", first);
  const secondReview = await request("/invoices/" + invoice.id + "/approve", second);
  const firstConfirmation = approval(firstReview.body),
    secondConfirmation = approval(secondReview.body);
  const contract = await admin.from("insurance_contracts").select("revision").eq("id", id).single();
  assert.equal(contract.error, null);
  await request(
    "/api/contracts/" + id,
    second,
    { ...fields, amount: "45.67", expected_revision: String(contract.data.revision) },
    303,
  );
  assert.ok(snapshot(firstReview.body, invoice.id).includes("12.34"));
  assert.ok(!snapshot(firstReview.body, invoice.id).includes("45.67"));
  const afterAmendmentReview = await request("/invoices/" + invoice.id + "/approve", first);
  assert.ok(snapshot(afterAmendmentReview.body, invoice.id).includes("12.34"));
  assert.ok(!snapshot(afterAmendmentReview.body, invoice.id).includes("45.67"));
  const beforeApproval = await rows();
  const confirmations = await Promise.all([
    request("/api/invoices/" + invoice.id + "/approve", first, firstConfirmation, 303),
    request("/api/invoices/" + invoice.id + "/approve", second, secondConfirmation, 303),
  ]);
  for (const result of confirmations) assert.equal(result.location, "/invoices/" + invoice.id);
  const approved = (await rows())[0];
  preservesSnapshot(beforeApproval[0], approved);
  assert.ok(employees.some((employee) => employee.id === approved.approved_by));
  assert.equal(approved.amount, "12.34");
  assert.equal((await rows()).length, 2);
  assert.deepEqual((await rows())[1], beforeApproval[1]);
  const approvedTime = new Date(approved.approved_at).toISOString().replace("T", " ").replace("Z", " UTC");
  const originalApproval = approved;
  for (const cookie of [first, second])
    await request("/api/invoices/" + invoice.id + "/approve", cookie, firstConfirmation, 303);
  assert.deepEqual((await rows())[0], originalApproval);
  check("Concurrent and repeated approval transition once, preserving the saved snapshot and original attribution");
  stage = "approved record correction boundaries";
  await request("/api/invoices/" + invoice.id, first, edit(regenerated, "88.88"), 409);
  await request("/api/invoices/" + invoice.id + "/regenerate", second, preview(replacement.body), 409);
  for (const cookie of [first, second]) {
    await request("/invoices/" + invoice.id + "/edit", cookie, null, 409);
    await request("/invoices/" + invoice.id + "/regenerate", cookie, null, 409);
    const details = await request("/invoices/" + invoice.id, cookie);
    assert.ok(
      details.body.includes("Approved") &&
        details.body.includes(approved.approved_by) &&
        details.body.includes(approvedTime),
    );
    assert.ok(
      !details.body.includes("Review approval") &&
        !details.body.includes("Edit invoice") &&
        !details.body.includes("Preview regeneration"),
    );
    const readonly = await request("/invoices/" + invoice.id + "/approve", cookie);
    assert.ok(readonly.body.includes("already approved") && !readonly.body.includes('id="invoice-approval-form"'));
  }
  assert.deepEqual((await rows())[0], originalApproval);
  check("Approved records are shared read-only and old correction or regeneration forms cannot change them");
  stage = "recurring approval and shared contract display";
  const recurringReview = await request("/invoices/" + recurring.id + "/approve", second);
  const recurringConfirmation = approval(recurringReview.body);
  await request("/api/invoices/" + recurring.id + "/approve", second, recurringConfirmation, 303);
  invoices = await rows();
  preservesSnapshot(recurring, invoices[1]);
  assert.equal(invoices[1].approved_by, employees[1].id);
  for (const cookie of [first, second]) {
    const contractPage = await request("/contracts/" + id, cookie);
    assert.equal((contractPage.body.match(/Approved at/g) ?? []).length, 2);
    assert.ok(contractPage.body.includes(approved.approved_by) && contractPage.body.includes(employees[1].id));
  }
  check("First and recurring invoices retain approval metadata in both employees' contract displays");
  stage = "approval access boundaries";
  const secured = await rows();
  for (const row of secured) {
    await request("/invoices/" + row.id + "/approve", null, null, 401);
    await request(
      "/api/invoices/" + row.id + "/approve",
      null,
      { expected_revision: String(row.revision), action: "confirm" },
      401,
    );
    await request(
      "/api/invoices/" + row.id + "/approve",
      first,
      { expected_revision: String(row.revision), action: "confirm" },
      403,
      "https://untrusted.invalid",
    );
  }
  await request(
    "/api/invoices/" + invoice.id + "/approve",
    first,
    { ...firstConfirmation, approved_by: employees[0].id },
    422,
  );
  assert.deepEqual(await rows(), secured);
  check("Anonymous, cross-origin and forged-attribution submissions fail closed with private no-store responses");
  stage = "scheduled approval preservation";
  await event("2099-03-31T12:00:00Z");
  invoices = await rows();
  assert.equal(invoices.length, 3);
  for (const prior of secured)
    assert.deepEqual(
      invoices.find((row) => row.id === prior.id),
      prior,
    );
  assert.equal(invoices[2].due_date, "2099-03-31");
  assert.equal(invoices[2].amount, "45.67");
  assert.equal(invoices[2].status, "unapproved");
  assert.equal(invoices[2].approved_at, null);
  assert.equal(invoices[2].approved_by, null);
  await event("2099-03-31T12:00:00Z");
  assert.deepEqual(await rows(), invoices);
  await event("2100-04-30T12:00:00Z");
  const finished = await rows();
  assert.equal(finished.length, 4);
  for (const prior of invoices)
    assert.deepEqual(
      finished.find((row) => row.id === prior.id),
      prior,
    );
  assert.equal(finished[3].due_date, "2099-04-30");
  assert.equal(finished[3].status, "unapproved");
  assert.equal(finished[3].approved_at, null);
  assert.equal(finished[3].approved_by, null);
  await event("2100-04-30T12:00:00Z");
  assert.deepEqual(await rows(), finished);
  check("Actual built scheduling preserves approved snapshots and creates later unapproved periods once");
} catch {
  failed = true;
  console.error("FAIL  Approval smoke failed at " + stage + "; secrets and provider responses omitted.");
} finally {
  for (const harness of harnesses.reverse()) {
    try {
      await harness.close();
    } catch {
      failed = true;
    }
  }
  if (creationAttempted) {
    const tracked = await admin.from("insurance_contracts").select("id").eq("submission_id", submissionId);
    if (tracked.error) failed = true;
    else for (const row of tracked.data) if (!ids.includes(row.id)) ids.push(row.id);
    if (ids.length) {
      const removed = await admin.from("invoices").delete().in("contract_id", ids);
      if (removed.error) failed = true;
      else if ((await admin.from("insurance_contracts").delete().in("id", ids)).error) failed = true;
    }
  }
}
console.log(passed + " approval smoke checks passed" + (failed ? "; run failed." : "."));
process.exitCode = failed ? 1 : 0;
