import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { setInterval, clearInterval } from "node:timers";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { associateAdministrator } from "./associate-administrator.mjs";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const project = process.env.EMPLOYEE_TEST_PROJECT;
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
  !/^employee-[a-z0-9-]+$/.test(project ?? "") ||
  process.env.EMPLOYEE_TEST_DISPOSABLE !== "1"
) {
  throw new Error(
    "Employee smoke requires explicit loopback credentials and a session-owned disposable employee project.",
  );
}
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
const operator = createClient(url, serviceKey, options);
const users = [];
const pendingEmails = [];
const secrets = [serviceKey];
const contracts = [];
const harnesses = [];
let app,
  origin,
  checks = 0;
const check = (name) => {
  checks++;
  console.log("PASS  " + name);
};
function safe(value) {
  for (const secret of secrets)
    assert.ok(!value.includes(secret), "Response/client asset exposed a private credential");
}
async function request(path, cookie, fields, status = 200, source = origin, worker = app) {
  const response = await worker.fetch(new URL(path, origin).href, {
    method: fields ? "POST" : "GET",
    redirect: "manual",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(fields ? { Origin: source } : {}) },
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  });
  assert.equal(response.status, status, `${path}: expected ${status}, received ${response.status}`);
  if (
    path.startsWith("/employees") ||
    path.startsWith("/api/employees") ||
    path.startsWith("/contracts") ||
    path.startsWith("/invoices")
  )
    assert.match(response.headers.get("Cache-Control") ?? "", /private.*no-store/);
  const body = await response.text();
  safe(body);
  safe(JSON.stringify([...response.headers]));
  return { body, location: response.headers.get("Location") };
}
async function fixture(confirmed = true) {
  const account = { email: `s08-${randomUUID()}@example.com`, password: `Local-${randomUUID()}!` };
  secrets.push(account.password);
  const created = await operator.auth.admin.createUser({ ...account, email_confirm: confirmed });
  assert.equal(created.error, null);
  account.id = created.data.user.id;
  users.push(account);
  return account;
}
async function login(account) {
  const jar = new Map();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  });
  assert.equal(
    (await client.auth.signInWithPassword({ email: account.email, password: account.password })).error,
    null,
  );
  return { client, cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
}
async function remember(email, password) {
  const found = await operator.auth.admin.listUsers({ perPage: 1000 });
  assert.equal(found.error, null);
  const account = found.data.users.find((user) => user.email === email);
  assert.ok(account);
  users.push({ id: account.id, email, password });
  return account;
}
try {
  const baseline = await operator.from("insurance_contracts").select("id", { count: "exact", head: true });
  assert.equal(baseline.error, null);
  assert.equal(baseline.count, 0, "Use an empty disposable contract database");
  const { createTestHarness } = await import("wrangler");
  for (const privileged of [true, false]) {
    const harness = createTestHarness({
      workers: [
        {
          configPath: resolve(process.env.EMPLOYEE_BUILD_CONFIG ?? "dist/server/wrangler.json"),
          secrets: {
            SUPABASE_URL: url,
            SUPABASE_KEY: key,
            ...(privileged ? { SUPABASE_SERVICE_ROLE_KEY: serviceKey } : {}),
          },
        },
      ],
    });
    harnesses.push(harness);
    const listening = await harness.listen();
    assert.ok(local(listening.url.origin));
    if (privileged) {
      app = harness.getWorker();
      origin = listening.url.origin;
    }
  }
  const administrator = await fixture(),
    employee = await fixture(),
    unconfirmed = await fixture(false);
  await assert.rejects(associateAdministrator(operator, "not-a-uuid"));
  await assert.rejects(associateAdministrator(operator, unconfirmed.id));
  await operator.auth.admin.updateUserById(administrator.id, { app_metadata: { preserved: "operator-test" } });
  await associateAdministrator(operator, administrator.id);
  const trusted = await operator.auth.admin.getUserById(administrator.id);
  assert.equal(trusted.data.user.app_metadata.preserved, "operator-test");
  const a = await login(administrator),
    e = await login(employee);
  await request("/employees", undefined, undefined, 401);
  await request("/api/employees", undefined, { email: "denied@example.com", password: "denied-private-password" }, 401);
  await request("/employees", e.cookie, undefined, 403);
  await request("/api/employees", e.cookie, { email: "denied@example.com", password: "denied-private-password" }, 403);
  const spoof = await e.client.auth.updateUser({
    data: { crm_role: "administrator", role: "administrator", app_metadata: { crm_role: "administrator" } },
  });
  assert.equal(spoof.error, null);
  const directSpoof = await fetch(new URL("/auth/v1/user", url), {
    method: "PUT",
    headers: {
      apikey: key,
      Authorization: `Bearer ${(await e.client.auth.getSession()).data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ app_metadata: { crm_role: "administrator" } }),
  });
  assert.ok([200, 400, 403, 422].includes(directSpoof.status));
  const currentEmployee = await operator.auth.admin.getUserById(employee.id);
  assert.notEqual(currentEmployee.data.user.app_metadata.crm_role, "administrator");
  await request("/api/employees", e.cookie, { email: "denied@example.com", password: "denied-private-password" }, 403);
  assert.doesNotMatch((await request("/contracts", e.cookie)).body, /href="\/employees"/);
  check("Confirmed UUID operator association; anonymous/employee denials and real metadata spoofing");
  await request(
    "/api/employees",
    a.cookie,
    { email: "denied@example.com", password: "denied-private-password" },
    403,
    "https://attacker.example",
  );
  for (const fields of [
    {},
    { email: "broken", password: "tiny" },
    { email: "x@example.com", password: "valid-private-pass", role: "administrator" },
    new URLSearchParams([
      ["email", "x@example.com"],
      ["email", "y@example.com"],
      ["password", "valid-private-pass"],
    ]),
  ])
    await request("/api/employees", a.cookie, fields, 422);
  await request("/employees", a.cookie);
  check("Built form rejects malformed, missing, duplicate, injected-role and cross-origin input");
  const email = `s08-created-${randomUUID()}@example.com`,
    password = `Private-${randomUUID()}!`;
  secrets.push(password);
  pendingEmails.push(email);
  const statuses = await Promise.all(
    [0, 1].map(async () => {
      const response = await app.fetch("/api/employees", {
        method: "POST",
        redirect: "manual",
        headers: { Cookie: a.cookie, Origin: origin },
        body: new URLSearchParams({ email, password }),
      });
      safe(await response.text());
      return response.status;
    }),
  );
  assert.deepEqual(statuses.sort(), [303, 409]);
  const created = await remember(email, password);
  assert.equal(created.app_metadata.crm_role, "employee");
  assert.ok(created.email_confirmed_at);
  const changedPassword = `Different-${randomUUID()}!`;
  secrets.push(changedPassword);
  await request("/api/employees", a.cookie, { email, password: changedPassword }, 409);
  const createdSession = await login({ email, password });
  assert.ok(
    (await request("/contracts", createdSession.cookie)).body.includes(`data-contract-user-id="${created.id}"`),
  );
  assert.notEqual(
    (await createClient(url, key, options).auth.signInWithPassword({ email, password: changedPassword })).error,
    null,
  );
  await request("/api/employees", a.cookie, { email: administrator.email, password: changedPassword }, 409);
  assert.equal(
    (await operator.auth.admin.getUserById(administrator.id)).data.user.app_metadata.crm_role,
    "administrator",
  );
  await login(administrator);
  check("Concurrent and repeated creation yields one confirmed employee; original passwords and roles unchanged");
  const fields = {
    submission_id: randomUUID(),
    customer_name: "S08 shared customer",
    customer_address: "Local address",
    customer_email: "",
    customer_phone: "",
    customer_tax_id: "",
    policy_number: "S08-SHARED",
    insurance_category: "Vehicle",
    insured_subject: "S08 test",
    amount: "12.34",
    currency: "PLN",
    start_date: "2020-01-31",
    end_date: "2020-03-31",
    payment_cycle: "monthly",
  };
  const saved = await request("/api/contracts", a.cookie, fields, 303);
  const contractId = saved.location.split("/").at(-1);
  contracts.push(contractId);
  for (const cookie of [a.cookie, e.cookie, createdSession.cookie]) await request(`/contracts/${contractId}`, cookie);
  const invoices = await operator.from("invoices").select("id").eq("contract_id", contractId);
  assert.equal(invoices.error, null);
  const invoiceId = invoices.data[0].id;
  await request(`/api/invoices/${invoiceId}/approve`, a.cookie, { expected_revision: "0", action: "confirm" }, 303);
  await request(`/invoices/${invoiceId}`, createdSession.cookie);
  check("Administrator creates shared contract and approves invoice; employees read identical CRM records");
  await operator.auth.admin.updateUserById(administrator.id, { app_metadata: { crm_role: "employee" } });
  await request("/api/employees", a.cookie, { email: "revoked@example.com", password: "revoked-private-pass" }, 403);
  await request("/employees", a.cookie, undefined, 403);
  await associateAdministrator(operator, administrator.id);
  await request("/employees", a.cookie);
  await request(
    "/api/employees",
    a.cookie,
    { email: "no-config@example.com", password: "missing-private-pass" },
    503,
    origin,
    harnesses[1].getWorker(),
  );
  await request("/api/auth/signup", undefined, { email: "public@example.com", password: "public-private-pass" }, 403);
  const signup = await createClient(url, key, options).auth.signUp({
    email: `public-${randomUUID()}@example.com`,
    password: "public-private-pass",
  });
  if (!signup.error && signup.data.user) users.push({ id: signup.data.user.id });
  assert.equal(signup.error?.code, "signup_disabled");
  check(
    "Current-record revocation defeats stale cookie role; missing service secret fails closed; public signup disabled",
  );
  const assetDir = resolve(dirname(process.env.EMPLOYEE_BUILD_CONFIG ?? "dist/server/wrangler.json"), "../client");
  function scan(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = resolve(dir, entry.name);
      if (entry.isDirectory()) scan(file);
      else safe(readFileSync(file, "utf8"));
    }
  }
  scan(assetDir);
  check("Responses, headers and complete built client assets contain no private fixture passwords or service key");
  if (process.env.S08_BROWSER_STATE) {
    const statePath = process.env.S08_BROWSER_STATE,
      stopFile = statePath + ".stop";
    writeFileSync(
      statePath,
      JSON.stringify({
        origin,
        administrator,
        employee,
        created: { email, password, id: created.id },
        contractId,
        invoiceId,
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
  console.log(`Employee smoke complete: ${checks} checks passed.`);
} finally {
  try {
    if (contracts.length) {
      assert.equal((await operator.from("invoices").delete().in("contract_id", contracts)).error, null);
      assert.equal((await operator.from("insurance_contracts").delete().in("id", contracts)).error, null);
    }
    if (pendingEmails.length) {
      const found = await operator.auth.admin.listUsers({ perPage: 1000 });
      assert.equal(found.error, null);
      for (const user of found.data.users) {
        if (pendingEmails.includes(user.email) && !users.some((known) => known.id === user.id))
          users.push({ id: user.id });
      }
    }
    for (const user of users) assert.equal((await operator.auth.admin.deleteUser(user.id)).error, null);
  } finally {
    for (const harness of harnesses) await harness.close();
  }
}
