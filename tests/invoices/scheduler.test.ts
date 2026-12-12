/* eslint-disable no-console -- Tests capture console output without forwarding private fixture diagnostics. */
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  generateDueInvoices,
  invoiceBatchLimit,
  runInvoiceSchedule,
  warsawBillingDate,
} from "../../src/lib/invoices/scheduler.js";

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
    assert.equal(target.href, "http://127.0.0.1:54321/rest/v1/rpc/generate_due_invoices");
    assert.equal(init?.method, "POST");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("authorization"), "Bearer local-service-only");
    assert.equal(headers.get("apikey"), "local-service-only");
    assert.ok(typeof init.body === "string");
    assert.deepEqual(JSON.parse(init.body), { scheduled_at: "2026-11-10T23:00:00.000Z", batch_limit: 100 });
    return Promise.resolve(Response.json(7));
  };
  assert.deepEqual(
    await generateDueInvoices(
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
    await assert.rejects(generateDueInvoices(Date.now(), env, request));
  await assert.rejects(generateDueInvoices(NaN, {}, request));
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
    await assert.rejects(generateDueInvoices(Date.now(), env, () => Promise.resolve(result)));
});

const privateCanaries = {
  key: "SYNTHETIC_ONLY_SERVICE_KEY_R6",
  customer: "SYNTHETIC_ONLY_CUSTOMER_R6",
  message: "SYNTHETIC_ONLY_MESSAGE_R6",
  stack: "SYNTHETIC_ONLY_STACK_R6",
  cause: "SYNTHETIC_ONLY_CAUSE_R6",
};
const diagnosticMethods = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
  "trace",
  "dir",
  "dirxml",
  "table",
  "assert",
  "group",
  "groupCollapsed",
] as const;
interface DiagnosticCall {
  method: (typeof diagnosticMethods)[number];
  args: unknown[];
}

// Inspect non-enumerable Error fields and nested causes without serializing them away.
function containsPrivateValue(value: unknown, forbidden: readonly unknown[], seen = new Set<object>()): boolean {
  if (forbidden.some((item) => value === item)) return true;
  if (typeof value === "string") return forbidden.some((item) => typeof item === "string" && value.includes(item));
  if (value === null || typeof value !== "object" || seen.has(value)) return false;
  seen.add(value);
  if (
    value instanceof Error &&
    [value.message, value.stack, value.cause].some((item) => containsPrivateValue(item, forbidden, seen))
  )
    return true;
  return Reflect.ownKeys(value).some((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return (
      containsPrivateValue(String(key), forbidden, seen) ||
      (descriptor !== undefined && "value" in descriptor && containsPrivateValue(descriptor.value, forbidden, seen))
    );
  });
}

async function observeSchedule(t: TestContext, outbound: typeof fetch, invoke: () => Promise<void>) {
  const calls: DiagnosticCall[] = [];
  const requests: { target: Parameters<typeof fetch>[0]; init: Parameters<typeof fetch>[1] }[] = [];
  const originalFetch = globalThis.fetch;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Preserve identity for restoration checks; never call these references.
  const originalConsole = diagnosticMethods.map((method) => console[method]);
  let rejected = false;
  let failure: unknown;
  try {
    t.mock.method(globalThis, "fetch", (target: Parameters<typeof fetch>[0], init: Parameters<typeof fetch>[1]) => {
      requests.push({ target, init });
      return outbound(target, init);
    });
    for (const method of diagnosticMethods)
      t.mock.method(console, method, (...args: unknown[]) => {
        calls.push({ method, args });
      });
    try {
      await invoke();
    } catch (error) {
      rejected = true;
      failure = error;
    }
  } finally {
    t.mock.restoreAll();
    assert.ok(globalThis.fetch === originalFetch, "fetch restored after observation");
    assert.ok(
      diagnosticMethods.every((method, index) => console[method] === originalConsole[index]),
      "console restored after observation",
    );
  }
  return { calls, requests, rejected, failure };
}

void test(
  "diagnostic observer sees hidden Error details and restores globals on either callback outcome",
  { concurrency: false },
  async (t) => {
    const cause = new Error(privateCanaries.cause);
    const upstream = new Error(privateCanaries.message, { cause });
    upstream.stack = privateCanaries.stack;
    const nested: { error: Error; self?: unknown } = { error: upstream };
    nested.self = nested;
    for (const canary of [privateCanaries.message, privateCanaries.stack, privateCanaries.cause])
      assert.ok(containsPrivateValue(nested, [canary]), "observer detects each hidden diagnostic field");
    assert.ok(containsPrivateValue(nested, [upstream]), "observer detects raw error identity");
    assert.ok(
      !containsPrivateValue({ billing_date: "2026-11-11", inserted: 7 }, Object.values(privateCanaries)),
      "safe aggregates remain allowed",
    );
    for (const shouldThrow of [false, true]) {
      const observed = await observeSchedule(
        t,
        () => {
          throw new Error("unexpected outbound request");
        },
        async () => {
          console.error(nested);
          if (shouldThrow) throw upstream;
          await Promise.resolve();
        },
      );
      assert.equal(observed.rejected, shouldThrow);
      assert.equal(observed.requests.length, 0);
      assert.equal(observed.calls.length, 1);
      assert.ok(
        containsPrivateValue(observed.calls[0].args, [privateCanaries.cause]),
        "capture retains sensitive cause for inspection",
      );
      if (shouldThrow) assert.ok(observed.failure === upstream, "throwing callback remains observable after cleanup");
    }
  },
);

const scheduledTime = Date.parse("2026-11-10T23:00:00Z");
const syntheticEnv = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_SERVICE_ROLE_KEY: privateCanaries.key,
};

function assertSafeFailure(
  observed: Awaited<ReturnType<typeof observeSchedule>>,
  privateObjects: readonly unknown[] = [],
) {
  const forbidden = [...Object.values(privateCanaries), ...privateObjects];
  assert.ok(observed.rejected, "failed scheduled work must reject");
  assert.ok(observed.failure instanceof Error, "caller receives an operational Error");
  assert.ok(!containsPrivateValue(observed.failure, forbidden), "caller-visible diagnostic privacy");
  for (const call of observed.calls)
    assert.ok(!containsPrivateValue(call.args, forbidden), `console diagnostic privacy (${call.method})`);
  assert.ok(
    observed.calls.some((call) => call.args[0] === "invoice_batch_failed"),
    "failure remains observable",
  );
  assert.ok(!observed.calls.some((call) => call.args[0] === "invoice_batch"), "failed work must not claim success");
}

void test("failed scheduled work rejects visibly without private diagnostics", { concurrency: false }, async (t) => {
  const upstream = new Error(privateCanaries.message, { cause: new Error(privateCanaries.cause) });
  upstream.stack = privateCanaries.stack;
  const cases: { name: string; outbound: typeof fetch }[] = [
    { name: "transport error with private message, stack and cause", outbound: () => Promise.reject(upstream) },
    {
      name: "hostile non-success response",
      outbound: () =>
        Promise.resolve(
          new Response(`${privateCanaries.customer} ${privateCanaries.key}`, {
            status: 503,
            statusText: privateCanaries.message,
          }),
        ),
    },
    {
      name: "malformed successful JSON",
      outbound: () => Promise.resolve(new Response(`{"customer":"${privateCanaries.customer}"`)),
    },
    ...[-1, 1.5, 101, privateCanaries.customer].map((count) => ({
      name: typeof count === "string" ? "private string instead of count" : `invalid count ${count}`,
      outbound: () => Promise.resolve(Response.json(count)),
    })),
  ];
  for (const scenario of cases)
    await t.test(scenario.name, { concurrency: false }, async (caseContext) => {
      const observed = await observeSchedule(caseContext, scenario.outbound, () =>
        runInvoiceSchedule(scheduledTime, syntheticEnv),
      );
      assertSafeFailure(observed, [syntheticEnv, upstream, upstream.cause]);
      assert.equal(observed.requests.length, 1, "one intercepted RPC attempt");
    });
});

void test(
  "invalid scheduler configuration rejects safely before any outbound request",
  { concurrency: false },
  async (t) => {
    const cases = [
      { name: "missing URL", env: { SUPABASE_SERVICE_ROLE_KEY: privateCanaries.key } },
      { name: "missing service key", env: { SUPABASE_URL: syntheticEnv.SUPABASE_URL } },
      { name: "blank service key", env: { ...syntheticEnv, SUPABASE_SERVICE_ROLE_KEY: "  " } },
      { name: "malformed private URL", env: { ...syntheticEnv, SUPABASE_URL: `invalid-${privateCanaries.customer}` } },
      {
        name: "private URL userinfo",
        env: {
          ...syntheticEnv,
          SUPABASE_URL: `http://${privateCanaries.customer}:${privateCanaries.key}@127.0.0.1:54321`,
        },
      },
    ];
    for (const scenario of cases)
      await t.test(scenario.name, { concurrency: false }, async (caseContext) => {
        const observed = await observeSchedule(
          caseContext,
          () => {
            throw new Error("unexpected outbound request");
          },
          () => runInvoiceSchedule(scheduledTime, scenario.env),
        );
        assertSafeFailure(observed, [scenario.env]);
        assert.equal(observed.requests.length, 0, "configuration must be validated before an RPC attempt");
      });
  },
);

void test(
  "successful schedule logs aggregates and sends its secret only to trusted RPC auth headers",
  { concurrency: false },
  async (t) => {
    const observed = await observeSchedule(
      t,
      () => Promise.resolve(Response.json(7)),
      () => runInvoiceSchedule(scheduledTime, syntheticEnv),
    );
    assert.ok(!observed.rejected, "valid schedule resolves");
    assert.equal(observed.requests.length, 1);
    const { target, init } = observed.requests[0];
    assert.ok(target instanceof URL);
    assert.equal(target.href, "http://127.0.0.1:54321/rest/v1/rpc/generate_due_invoices");
    assert.equal(init?.method, "POST");
    const headers = new Headers(init.headers);
    assert.ok(headers.get("apikey") === privateCanaries.key, "trusted RPC receives its synthetic apikey");
    assert.ok(
      headers.get("authorization") === `Bearer ${privateCanaries.key}`,
      "trusted RPC receives its synthetic bearer credential",
    );
    headers.delete("apikey");
    headers.delete("authorization");
    assert.ok(
      !containsPrivateValue([target.href, init.body, [...headers]], Object.values(privateCanaries)),
      "private values stay out of request URL, body and other headers",
    );
    for (const call of observed.calls)
      assert.ok(
        !containsPrivateValue(call.args, [...Object.values(privateCanaries), syntheticEnv]),
        `successful console diagnostic privacy (${call.method})`,
      );
    assert.ok(
      !observed.calls.some((call) => call.args[0] === "invoice_batch_failed"),
      "successful work emits no failure diagnostic",
    );
    const aggregate = observed.calls.find((call) => call.args[0] === "invoice_batch")?.args[1];
    assert.ok(
      aggregate !== null && typeof aggregate === "object",
      "successful work remains observable through aggregates",
    );
    assert.ok(
      "billing_date" in aggregate && aggregate.billing_date === "2026-11-11",
      "aggregate uses the independently expected Warsaw billing date",
    );
    assert.ok("inserted" in aggregate && aggregate.inserted === 7, "aggregate reports the successful inserted count");
  },
);
