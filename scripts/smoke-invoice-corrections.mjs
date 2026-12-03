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
  process.env.INVOICE_CORRECTION_SMOKE_DISPOSABLE !== "1"
) {
  console.error(
    "Correction smoke requires local keys, two employees and INVOICE_CORRECTION_SMOKE_DISPOSABLE=1. Hosted targets are forbidden before writes.",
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
  customer_name: "Correction fixture",
  customer_address: "Local address",
  customer_email: "fixture@example.com",
  customer_phone: "123456789",
  customer_tax_id: "1234567890",
  insurance_category: "Vehicle",
  insured_subject: "Fixture vehicle",
  policy_number: "LOCAL-S05",
  payment_cycle: "monthly",
  amount: "12.34",
  start_date: "2099-01-31",
  end_date: "2099-03-31",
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
  stage = "shared navigation";
  for (const cookie of [first, second]) {
    const page = await request("/contracts/" + id, cookie);
    for (const row of invoices) {
      assert.ok(page.body.includes("/invoices/" + row.id));
      await request("/invoices/" + row.id, cookie);
      await request("/invoices/" + row.id + "/edit", cookie);
    }
  }
  check("Both employees reopen first and recurring invoices");
  stage = "manual edits and cancellation";
  const originalEdit = edit(invoice, "98.76");
  await request("/api/invoices/" + invoice.id, first, originalEdit, 303);
  assert.ok((await request("/invoices/" + invoice.id, second)).body.includes("98.76"));
  await request("/api/invoices/" + recurring.id, second, edit(recurring, "23.45"), 303);
  assert.ok((await request("/invoices/" + recurring.id, first)).body.includes("23.45"));
  const initialPreview = await request("/invoices/" + invoice.id + "/regenerate", second);
  assert.match(initialPreview.body, /manual corrections will be lost/i);
  const replacement = initialPreview.body.match(/<dl[^>]*data-invoice-replacement[^>]*>([\s\S]*?)<\/dl>/)?.[1];
  assert.ok(replacement?.includes("12.34") && replacement.includes(fields.customer_name));
  const cancelled = await rows();
  await request("/invoices/" + invoice.id, second);
  assert.deepEqual(await rows(), cancelled);
  check("Exact edits persist across employees; replacement preview and cancellation preserve data");
  stage = "revision conflicts and regeneration";
  await request("/api/invoices/" + invoice.id, first, edit((await rows())[0], "99.87"), 303);
  const stale = await request("/api/invoices/" + invoice.id + "/regenerate", second, preview(initialPreview.body), 409);
  assert.ok(!stale.body.includes('id="invoice-regeneration-form"'));
  const contractPreview = await request("/invoices/" + invoice.id + "/regenerate", first);
  const contract = await admin.from("insurance_contracts").select("revision").eq("id", id).single();
  assert.equal(contract.error, null);
  const amended = {
    ...fields,
    amount: "45.67",
    customer_name: "Current amended customer",
    customer_email: "",
    customer_phone: "",
    customer_tax_id: "",
    policy_number: "",
    expected_revision: String(contract.data.revision),
  };
  await request("/api/contracts/" + id, second, amended, 303);
  const staleContract = await request(
    "/api/invoices/" + invoice.id + "/regenerate",
    first,
    preview(contractPreview.body),
    409,
  );
  assert.ok(!staleContract.body.includes('id="invoice-regeneration-form"'));
  const fresh = await request("/invoices/" + invoice.id + "/regenerate", second),
    confirmation = preview(fresh.body);
  assert.ok(fresh.body.includes(amended.customer_name) && fresh.body.includes("45.67"));
  await request("/api/invoices/" + invoice.id + "/regenerate", second, confirmation, 303);
  const current = (await rows())[0];
  assert.equal(current.amount, "45.67");
  assert.equal(current.customer_name, amended.customer_name);
  for (const name of ["customer_email", "customer_phone", "customer_tax_id", "policy_number"])
    assert.equal(current[name], null);
  for (const name of ["id", "contract_id", "due_date", "created_at"]) assert.equal(current[name], invoice[name]);
  assert.equal((await rows()).length, 2);
  await request("/api/invoices/" + invoice.id + "/regenerate", first, confirmation, 409);
  await request("/api/invoices/" + invoice.id, first, originalEdit, 409);
  assert.deepEqual((await rows())[0], current);
  check("Both stale revisions and replay preserve latest snapshot, identity and period count");
  stage = "access boundaries";
  for (const suffix of ["", "/edit", "/regenerate"]) await request("/invoices/" + invoice.id + suffix, null, null, 401);
  for (const [path, payload] of [
    ["/api/invoices/" + invoice.id, edit(current, "88.88")],
    ["/api/invoices/" + invoice.id + "/regenerate", confirmation],
  ]) {
    await request(path, null, payload, 401);
    await request(path, first, payload, 403, "https://untrusted.invalid");
  }
  assert.deepEqual((await rows())[0], current);
  check("Anonymous and cross-origin requests fail closed; all responses private no-store");
  stage = "scheduled preservation";
  const preserved = await rows();
  await event("2099-03-31T12:00:00Z");
  invoices = await rows();
  assert.equal(invoices.length, 3);
  for (const prior of preserved)
    assert.deepEqual(
      invoices.find((row) => row.id === prior.id),
      prior,
    );
  assert.equal(invoices[2].due_date, "2099-03-31");
  assert.equal(invoices[2].amount, "45.67");
  await event("2100-03-31T12:00:00Z");
  assert.deepEqual(await rows(), invoices);
  check("Built scheduled events retain corrected snapshots and generate later periods once");
} catch {
  failed = true;
  console.error("FAIL  Correction smoke failed at " + stage + "; secrets and provider responses omitted.");
} finally {
  for (const harness of harnesses.reverse()) {
    try {
      await harness.close();
    } catch {
      failed = true;
    }
  }
  const tracked = await admin.from("insurance_contracts").select("id").eq("submission_id", submissionId);
  if (tracked.error) failed = true;
  else for (const row of tracked.data) if (!ids.includes(row.id)) ids.push(row.id);
  if (ids.length) {
    const removed = await admin.from("invoices").delete().in("contract_id", ids);
    if (removed.error) failed = true;
    else if ((await admin.from("insurance_contracts").delete().in("id", ids)).error) failed = true;
  }
}
console.log(passed + " correction smoke checks passed" + (failed ? "; run failed." : "."));
process.exitCode = failed ? 1 : 0;
