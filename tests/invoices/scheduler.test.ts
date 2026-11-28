import assert from "node:assert/strict";
import { test } from "node:test";
import { generateDueFirstInvoices, invoiceBatchLimit, warsawBillingDate } from "../../src/lib/invoices/scheduler.js";

void test("Warsaw billing date follows midnight across winter, summer and both DST changes", () => {
  const cases = [
    ["2026-11-10T22:59:59Z", "2026-11-10"],
    ["2026-11-10T23:00:00Z", "2026-11-11"],
    ["2026-06-10T21:59:59Z", "2026-06-10"],
    ["2026-06-10T22:00:00Z", "2026-06-11"],
    ["2026-03-29T00:59:59Z", "2026-03-29"],
    ["2026-03-29T01:00:00Z", "2026-03-29"],
    ["2026-10-25T00:59:59Z", "2026-10-25"],
    ["2026-10-25T01:00:00Z", "2026-10-25"],
  ];
  for (const [time, day] of cases) assert.equal(warsawBillingDate(Date.parse(time)), day);
  for (const time of [NaN, Infinity, Date.parse("+010000-01-01T00:00:00Z")])
    assert.throws(() => warsawBillingDate(time));
});
void test("scheduler sends one bounded service-role RPC with trusted event timestamp", async () => {
  let calls = 0;
  const request: typeof fetch = (target, init) => {
    calls++;
    assert.ok(target instanceof URL);
    assert.equal(target.href, "http://127.0.0.1:54321/rest/v1/rpc/generate_due_first_invoices");
    assert.equal(init?.method, "POST");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("authorization"), "Bearer local-service-only");
    assert.equal(headers.get("apikey"), "local-service-only");
    assert.ok(typeof init.body === "string");
    assert.deepEqual(JSON.parse(init.body), { scheduled_at: "2026-11-10T23:00:00.000Z", batch_limit: 100 });
    return Promise.resolve(Response.json(7));
  };
  assert.deepEqual(
    await generateDueFirstInvoices(
      Date.parse("2026-11-10T23:00:00Z"),
      {
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_SERVICE_ROLE_KEY: "local-service-only",
      },
      request,
      10000,
    ),
    { billingDate: "2026-11-11", inserted: 7 },
  );
  assert.equal(calls, 1);
  for (const [input, expected] of [
    [0, 1],
    [-5, 1],
    [1.9, 1],
    [101, 100],
    [NaN, 100],
    [Infinity, 100],
  ])
    assert.equal(invoiceBatchLimit(input), expected);
});
void test("missing configuration and invalid time fail before network calls", async () => {
  let calls = 0;
  const request: typeof fetch = () => {
    calls++;
    return Promise.resolve(Response.json(0));
  };
  for (const env of [
    {},
    { SUPABASE_URL: "http://127.0.0.1:54321" },
    { SUPABASE_URL: "http://user:secret@localhost", SUPABASE_SERVICE_ROLE_KEY: "key" },
  ])
    await assert.rejects(generateDueFirstInvoices(Date.now(), env, request));
  await assert.rejects(generateDueFirstInvoices(NaN, {}, request));
  assert.equal(calls, 0);
});
void test("failed RPC and invalid counts never claim success", async () => {
  const env = { SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SERVICE_ROLE_KEY: "local-only" };
  for (const result of [
    new Response("provider details", { status: 500 }),
    Response.json(101),
    Response.json(-1),
    Response.json("1"),
  ])
    await assert.rejects(generateDueFirstInvoices(Date.now(), env, () => Promise.resolve(result)));
});
