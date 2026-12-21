import assert from "node:assert/strict";
import { test } from "node:test";
import { sentryEnvironment, sentryPrivacy } from "../../src/lib/observability/sentry-privacy.js";

const canary = "PRIVATE_PROVIDER_SQL_EMAIL_TOKEN_COOKIE_CAUSE_139";
const entity = "12345678-1234-4234-8234-123456789abc";
const policy = sentryPrivacy("server", "test");

void test("Sentry boundary preserves useful errors and source positions without private context", () => {
  const event = policy.beforeSend({
    type: undefined,
    message: canary,
    request: { url: "https://private.invalid/" + entity, headers: { Cookie: canary }, data: canary },
    user: { id: entity, email: canary },
    extra: { provider: { message: canary, cause: canary } },
    tags: { invoice_id: entity },
    exception: {
      values: [
        {
          type: canary,
          value: canary,
          stacktrace: {
            frames: [
              {
                filename: "http://localhost/src/middleware.ts?token=" + canary,
                function: canary,
                lineno: 12,
                colno: 8,
                context_line: canary,
                vars: { private: canary },
              },
              { filename: "https://private.invalid/" + entity + "?secret=" + canary },
            ],
          },
        },
      ],
    },
  });
  assert.equal(event.message, "Application error");
  assert.deepEqual(event.user, { ip_address: null });
  assert.equal(event.sdk?.settings?.infer_ip, "never");
  const first = event.exception?.values?.[0];
  assert.ok(first);
  assert.equal(first.value, "Application error");
  assert.deepEqual(first.stacktrace?.frames, [
    { filename: "app:///src/middleware.ts", lineno: 12, colno: 8, in_app: true },
  ]);
  for (const forbidden of [canary, entity, "private.invalid", "Cookie"])
    assert.ok(!JSON.stringify(event).includes(forbidden));
});

void test("allowlisted replacement operation survives without provider extensions", () => {
  const message = JSON.stringify({
    event: "invoice_replacement_failed",
    operation: "cancel_and_replace_invoice",
    stage: "rpc",
    category: "rpc_error",
    upstream_status: 503,
    provider: canary,
  });
  const event = policy.beforeSend({ type: undefined, message });
  assert.equal(event.message, "Invoice replacement failed");
  assert.deepEqual(event.tags, {
    application: "10devs",
    runtime: "server",
    operation: "cancel_and_replace_invoice",
    stage: "rpc",
    category: "rpc_error",
    upstream_status: 503,
  });
  assert.ok(!JSON.stringify(event).includes(canary));
  const log = policy.beforeSendLog({ level: "error", message, attributes: { cookie: canary, invoice: entity } });
  assert.equal(log.message, "Invoice replacement failed");
  assert.equal(log.attributes?.upstream_status, 503);
  assert.ok(!JSON.stringify(log).includes(canary));
  assert.ok(!JSON.stringify(log).includes(entity));
});

void test("traces and breadcrumbs retain signal while dropping URL and arbitrary data", () => {
  const span = policy.beforeSendSpan({
    trace_id: "a".repeat(32),
    span_id: "b".repeat(16),
    name: "/invoices/" + entity,
    start_timestamp: 1,
    end_timestamp: 2,
    status: "error",
    is_segment: true,
    attributes: { "http.url": canary, "db.query.text": canary },
  });
  assert.equal(span.name, "Application request");
  assert.equal(span.status, "error");
  assert.equal(span.trace_id, "a".repeat(32));
  assert.ok(!JSON.stringify(span).includes(canary));
  assert.ok(!JSON.stringify(span).includes(entity));
  assert.deepEqual(policy.beforeBreadcrumb({ category: "navigation", data: { from: canary, to: entity } }), {
    category: "navigation",
    message: "Page navigation",
    level: "info",
  });
  assert.equal(policy.beforeBreadcrumb({ category: "fetch", data: { url: canary } }), null);
  const transaction = policy.beforeSendTransaction({
    type: "transaction",
    transaction: canary,
    user: { id: entity, email: canary },
    request: { url: "https://private.invalid/" + entity },
    contexts: { trace: { trace_id: "a".repeat(32), span_id: "b".repeat(16), op: canary } },
    spans: [],
  });
  assert.equal(transaction.transaction, "Application request");
  assert.deepEqual(transaction.user, { ip_address: null });
  assert.equal(transaction.sdk?.settings?.infer_ip, "never");
  assert.ok(!JSON.stringify(transaction).includes(canary));
  assert.ok(!JSON.stringify(transaction).includes(entity));
});

void test("setup message exemption is bounded to explicit local setup; production trace rate is lower", () => {
  const message = "Sentry setup server error 1797500000000";
  assert.equal(sentryPrivacy("server", "local-setup").beforeSend({ type: undefined, message }).message, message);
  assert.equal(policy.beforeSend({ type: undefined, message }).message, "Application error");
  assert.equal(sentryPrivacy("browser", "production").tracesSampleRate, 0.1);
  assert.equal(policy.tracesSampleRate, 1);
  assert.equal(sentryEnvironment(canary, true), "production");
  assert.equal(sentryEnvironment("local-setup", true), "local-setup");
  assert.equal(policy.dataCollection.userInfo, false);
  assert.deepEqual(policy.dataCollection.httpBodies, []);
});
