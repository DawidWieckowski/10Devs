import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setInterval, clearInterval } from "node:timers";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_KEY,
  serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const project = process.env.COPY_TEST_PROJECT,
  session = process.env.AO_SESSION_ID;
function local(value) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(u.hostname) &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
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
  process.env.COPY_TEST_DISPOSABLE !== "1"
)
  throw new Error("Copy smoke requires loopback keys, explicit disposable acknowledgement and a session-owned stack.");
for (const kind of ["db", "kong"]) {
  const [container] = JSON.parse(
    execFileSync("docker", ["inspect", `supabase_${kind}_${project}`], { encoding: "utf8" }),
  );
  assert.equal(container.Config.Labels["ao.session"], session);
  assert.equal(container.State.Running, true);
  if (kind === "kong")
    assert.ok(
      container.NetworkSettings.Ports["8000/tcp"].some(
        (binding) => binding.HostIp === "127.0.0.1" && binding.HostPort === new URL(url).port,
      ),
    );
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const operator = createClient(url, serviceKey, options),
  users = [];
let harness,
  app,
  origin,
  sourceId,
  sourceSnapshot,
  checks = 0;
const check = (name) => {
  checks++;
  console.log("PASS  " + name);
};
function sql(query) {
  return execFileSync(
    "docker",
    [
      "exec",
      `supabase_db_${project}`,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-At",
      "-c",
      query,
    ],
    { encoding: "utf8" },
  ).trim();
}
function snapshot(id) {
  assert.match(id, /^[a-f0-9-]{36}$/);
  return sql(
    `select jsonb_build_object('contract',to_jsonb(c),'history',(select jsonb_agg(to_jsonb(r) order by revision) from contract_history.revisions r where contract_id=c.id),'invoices',(select jsonb_agg(to_jsonb(i) order by due_date,id) from public.invoices i where contract_id=c.id))::text from public.insurance_contracts c where id='${id}';`,
  );
}
async function count() {
  const result = await operator.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(result.error, null);
  return result.count;
}
async function row(id) {
  const result = await operator.from("insurance_contracts").select("*,amount::text").eq("id", id).single();
  assert.equal(result.error, null);
  return result.data;
}
async function invoices(id) {
  const result = await operator.from("invoices").select("*,amount::text").eq("contract_id", id).order("due_date");
  assert.equal(result.error, null);
  return result.data;
}
async function request(path, cookie, fields, status = 200, source = origin) {
  const response = await app.fetch(new URL(path, origin).href, {
    method: fields ? "POST" : "GET",
    redirect: "manual",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(fields ? { Origin: source } : {}) },
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  });
  assert.equal(response.status, status, `${path}: expected${status}, got${response.status}`);
  assert.match(response.headers.get("Cache-Control") ?? "", /private.*no-store/);
  const body = await response.text();
  for (const secret of [serviceKey, ...users.map((user) => user.password)])
    assert.ok(!body.includes(secret), "Private credential in response");
  return { body, location: response.headers.get("Location") };
}
function field(html, name) {
  const textarea = html.match(new RegExp(`<textarea\\b[^>]*name="${name}"[^>]*>([\\s\\S]*?)</textarea>`))?.[1];
  if (textarea !== undefined) return textarea;
  const tag = html.match(new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`))?.[0];
  return tag?.match(/\bvalue="([^"]*)"/)?.[1] ?? "";
}
async function schedule(date) {
  assert.equal((await app.scheduled({ scheduledTime: new Date(date), cron: "*/5 * * * *" })).outcome, "ok");
}
try {
  assert.equal(await count(), 0, "Use an empty disposable contract database");
  const { createTestHarness } = await import("wrangler");
  harness = createTestHarness({
    workers: [
      {
        configPath: resolve(process.env.COPY_BUILD_CONFIG ?? "dist/server/wrangler.json"),
        secrets: { SUPABASE_URL: url, SUPABASE_KEY: key, SUPABASE_SERVICE_ROLE_KEY: serviceKey },
      },
    ],
  });
  const listening = await harness.listen();
  assert.ok(local(listening.url.origin));
  origin = listening.url.origin;
  app = harness.getWorker();
  for (let index = 0; index < 2; index++) {
    const user = { email: `s09-${randomUUID()}@example.com`, password: `Local-${randomUUID()}!` };
    const created = await operator.auth.admin.createUser({ ...user, email_confirm: true });
    assert.equal(created.error, null);
    user.id = created.data.user.id;
    users.push(user);
    assert.equal(sql(`select count(*) from auth.users where id='${user.id}'`), "1", "API/database binding mismatch");
    const jar = new Map();
    user.client = createServerClient(url, key, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (cookies) => {
          for (const { name, value } of cookies) jar.set(name, value);
        },
      },
    });
    assert.equal(
      (await user.client.auth.signInWithPassword({ email: user.email, password: user.password })).error,
      null,
    );
    user.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }
  const input = {
    submission_id: randomUUID(),
    customer_name: "Original customer",
    customer_address: "Original address",
    customer_email: "",
    customer_phone: "",
    customer_tax_id: "TAX-ORIGINAL",
    policy_number: "SOURCE-" + "LONG-".repeat(30),
    insurance_category: "Vehicle",
    insured_subject: "Original insured subject",
    amount: "12.34",
    currency: "PLN",
    start_date: "2020-01-31",
    end_date: "2020-03-31",
    payment_cycle: "monthly",
  };
  const created = await request("/api/contracts", users[0].cookie, input, 303);
  sourceId = created.location.split("/").at(-1);
  await schedule("2020-03-31T12:00:00Z");
  const initialInvoices = await invoices(sourceId);
  assert.equal(initialInvoices.length, 3);
  await request(
    `/api/invoices/${initialInvoices[0].id}/approve`,
    users[0].cookie,
    { expected_revision: "0", action: "confirm" },
    303,
  );
  const amended = {
    ...input,
    customer_name: "Current amended source",
    customer_address: "Current address",
    insured_subject: "Current insured subject",
    amount: "99.99",
    payment_cycle: "annual",
  };
  delete amended.submission_id;
  delete amended.currency;
  await request(`/api/contracts/${sourceId}`, users[0].cookie, { ...amended, expected_revision: "0" }, 303);
  const current = await row(sourceId);
  assert.equal(current.revision, 1);
  sourceSnapshot = snapshot(sourceId);
  assert.ok(sourceSnapshot.includes("Current amended source"));
  const path = `/contracts/${sourceId}/copy`,
    post = `/api/contracts/${sourceId}/copy`;
  await request(path, undefined, undefined, 401);
  await request(post, undefined, {}, 401);
  await request(post, users[0].cookie, {}, 403, "https://foreign.example");
  await request("/contracts/bad/copy", users[0].cookie, undefined, 404);
  await request(`/api/contracts/${randomUUID()}/copy`, users[0].cookie, {}, 404);
  const prepared = await request(path, users[1].cookie);
  assert.equal(field(prepared.body, "customer_name"), current.customer_name);
  assert.equal(field(prepared.body, "insured_subject"), current.insured_subject);
  assert.equal(field(prepared.body, "amount"), current.amount);
  assert.equal(field(prepared.body, "start_date"), "");
  assert.equal(field(prepared.body, "end_date"), current.end_date);
  assert.notEqual(field(prepared.body, "submission_id"), current.submission_id);
  assert.match(prepared.body, /No dates are shifted automatically/);
  await request(`/contracts/${sourceId}`, users[1].cookie);
  assert.equal(await count(), 1);
  assert.equal(snapshot(sourceId), sourceSnapshot);
  check("Authenticated current amended seed, explicit start, safe Back/GET and access guards without mutation");
  const copyFields = {
    ...input,
    submission_id: field(prepared.body, "submission_id"),
    customer_name: current.customer_name,
    customer_address: current.customer_address,
    insured_subject: current.insured_subject,
    amount: current.amount,
    payment_cycle: current.payment_cycle,
    start_date: "2020-01-31",
  };
  for (const invalid of [
    { start_date: "" },
    { start_date: "2023-02-29" },
    { start_date: "2031-01-01" },
    { amount: "1.234" },
    { submission_id: current.submission_id },
    { created_by: users[0].id },
  ])
    await request(post, users[1].cookie, { ...copyFields, ...invalid }, 422);
  assert.equal(await count(), 1);
  assert.equal(snapshot(sourceId), sourceSnapshot);
  check("Invalid dates, amount, source identity and forged metadata create nothing and preserve raw history/invoices");
  const copies = [];
  for (const cycle of ["monthly", "semiannual", "annual"]) {
    const fields = {
      ...copyFields,
      submission_id: randomUUID(),
      customer_name: "Copied " + cycle,
      customer_address: "Edited copied address",
      insured_subject: "Edited copied subject",
      amount: "123.45",
      payment_cycle: cycle,
      start_date: "2020-01-31",
      end_date: "2021-01-31",
    };
    const results = await Promise.all([0, 1].map(() => request(post, users[1].cookie, fields, 303)));
    assert.equal(results[0].location, results[1].location);
    const id = results[0].location.split("/").at(-1);
    copies.push(id);
    const copy = await row(id);
    assert.notEqual(id, sourceId);
    assert.notEqual(copy.submission_id, current.submission_id);
    assert.equal(copy.created_by, users[1].id);
    assert.equal(copy.revision, 0);
    for (const [name, value] of Object.entries(fields)) assert.equal(copy[name] ?? "", value, name);
    const first = await invoices(id);
    assert.equal(first.length, 1);
    assert.equal(first[0].status, "unapproved");
    assert.equal(first[0].due_date, "2020-01-31");
    assert.equal(first[0].amount, "123.45");
    await request(post, users[1].cookie, fields, 303);
    await request(post, users[1].cookie, { ...fields, amount: "777.77" }, 409);
    await request(`/contracts/${id}`, users[0].cookie);
    assert.equal(snapshot(sourceId), sourceSnapshot);
  }
  await schedule("2021-01-31T12:00:00Z");
  for (const [index, expected] of [13, 3, 2].entries()) {
    const rows = await invoices(copies[index]);
    assert.equal(rows.length, expected);
    assert.equal(rows.at(-1).due_date, "2021-01-31");
    assert.equal(new Set(rows.map((invoice) => invoice.due_date)).size, rows.length);
  }
  assert.equal(snapshot(sourceId), sourceSnapshot);
  await schedule("2021-01-31T12:00:00Z");
  assert.equal(snapshot(sourceId), sourceSnapshot);
  check(
    "Edited independent copies, shared access, concurrent/repeated submit uniqueness and all-cycle inclusive scheduling",
  );
  const future = await request(
    post,
    users[1].cookie,
    { ...copyFields, submission_id: randomUUID(), start_date: "2090-02-28", end_date: "2090-02-28" },
    303,
  );
  const futureId = future.location.split("/").at(-1);
  assert.equal((await invoices(futureId)).length, 0);
  await schedule("2090-02-28T12:00:00Z");
  assert.equal((await invoices(futureId)).length, 1);
  assert.equal((await invoices(futureId))[0].due_date, "2090-02-28");
  assert.equal(snapshot(sourceId), sourceSnapshot);
  check(
    "Future pending and equal-bound first invoice behavior; original contract/history/approved invoices byte-for-byte unchanged",
  );
  if (process.env.S09_BROWSER_STATE) {
    const statePath = process.env.S09_BROWSER_STATE,
      stopFile = statePath + ".stop";
    writeFileSync(
      statePath,
      JSON.stringify({
        origin,
        sourceId,
        sourceSnapshot,
        source: current,
        baselineCount: await count(),
        users: users.map(({ id, email, password }) => ({ id, email, password })),
        copies,
        stopFile,
      }),
    );
    console.log(`Browser fixture ready at ${origin}; ${checks} copy smoke groups passed.`);
    await new Promise((done) => {
      const timer = setInterval(() => {
        if (existsSync(stopFile)) {
          clearInterval(timer);
          done();
        }
      }, 500);
    });
  }
  console.log(`Copy smoke complete: ${checks} groups passed.`);
} finally {
  try {
    for (const user of users) {
      const owned = await operator.from("insurance_contracts").select("id").eq("created_by", user.id);
      assert.equal(owned.error, null);
      if (owned.data.length) {
        const ids = owned.data.map((contract) => contract.id);
        assert.equal((await operator.from("invoices").delete().in("contract_id", ids)).error, null);
        assert.equal((await operator.from("insurance_contracts").delete().in("id", ids)).error, null);
      }
    }
    for (const user of users) assert.equal((await operator.auth.admin.deleteUser(user.id)).error, null);
  } finally {
    if (harness) await harness.close();
  }
}
