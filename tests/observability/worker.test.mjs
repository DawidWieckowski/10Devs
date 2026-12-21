import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { setTimeout, clearTimeout } from "node:timers";
import { gunzipSync, inflateSync, brotliDecompressSync } from "node:zlib";
import { test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { createTestHarness } from "wrangler";

const id = "12345678-1234-4234-8234-123456789abc";
const actor = "12345678-1234-4234-8234-123456789aaa";
const successor = "12345678-1234-4234-8234-123456789abd";
const privateValues = [
  "PRIVATE_PROVIDER_MESSAGE_139",
  "PRIVATE_SQL_DETAIL_139",
  "private-customer-139@example.test",
  "PRIVATE_TOKEN_139",
  actor,
];

function decodeEnvelope(raw, encoding) {
  if (encoding === "gzip") raw = gunzipSync(raw);
  if (encoding === "deflate") raw = inflateSync(raw);
  if (encoding === "br") raw = brotliDecompressSync(raw);
  const text = raw.toString("utf8");
  const lines = text.trim().split("\n");
  const items = [];
  for (let index = 1; index < lines.length; index += 2) {
    const header = JSON.parse(lines[index]);
    items.push({ type: header.type, payload: JSON.parse(lines[index + 1]) });
  }
  return { text, items };
}

void test(
  "actual Worker middleware emits useful sanitized Sentry envelopes and preserves replacement responses",
  { timeout: 60000 },
  async () => {
    const envelopes = [];
    const requests = [];
    const waiters = new Set();
    let mode = "backend",
      harness;
    const user = { id: actor, email: privateValues[2], aud: "authenticated", role: "authenticated" };
    const invoice = {
      id,
      contract_id: "12345678-1234-4234-8234-123456789def",
      created_at: "2026-11-29T12:00:00Z",
      due_date: "2020-01-31",
      customer_name: "Synthetic approved customer",
      customer_address: "Synthetic address",
      customer_email: null,
      customer_phone: null,
      customer_tax_id: null,
      insurance_category: "Vehicle",
      insured_subject: "Synthetic vehicle",
      policy_number: null,
      payment_cycle: "monthly",
      amount: "123.45",
      currency: "PLN",
      status: "approved",
      revision: 3,
      approved_at: "2026-11-29T12:00:00Z",
      approved_by: actor,
      cancelled_at: null,
      cancelled_by: null,
      replaces_invoice_id: null,
    };
    const ingest = createServer(async (request, response) => {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      response.setHeader("Access-Control-Allow-Origin", "*");
      if (request.method === "POST") {
        envelopes.push(decodeEnvelope(Buffer.concat(chunks), request.headers["content-encoding"]));
        for (const waiter of waiters) waiter();
      }
      response.end("{}");
    });
    const backend = createServer(async (request, response) => {
      for await (const chunk of request) void chunk;
      requests.push(request.url);
      response.setHeader("Content-Type", "application/json");
      if (request.url === "/auth/v1/token?grant_type=password") {
        const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString(
          "base64url",
        );
        response.end(
          JSON.stringify({
            access_token: "synthetic." + payload + ".signature",
            refresh_token: privateValues[3],
            expires_in: 3600,
            token_type: "bearer",
            user,
          }),
        );
      } else if (request.url === "/auth/v1/user") response.end(JSON.stringify(user));
      else if (request.url.startsWith("/rest/v1/invoices?")) response.end(JSON.stringify(invoice));
      else if (request.url === "/rest/v1/rpc/cancel_and_replace_invoice") {
        if (mode === "backend") {
          response.statusCode = 503;
          response.end(
            JSON.stringify({ code: privateValues[0], message: privateValues.join(" "), details: privateValues[1] }),
          );
        } else
          response.end(
            JSON.stringify(mode === "success" ? { kind: "replaced", replacement_id: successor } : { kind: "stale" }),
          );
      } else {
        response.statusCode = 500;
        response.end("{}");
      }
    });
    const items = () => envelopes.flatMap((envelope) => envelope.items);
    const awaitCondition = (predicate) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiters.delete(check);
          reject(new Error("Expected Sentry envelope did not arrive"));
        }, 15000);
        function check() {
          if (predicate()) {
            clearTimeout(timer);
            waiters.delete(check);
            resolve();
          }
        }
        waiters.add(check);
        check();
      });
    try {
      await new Promise((resolve) => ingest.listen(0, "127.0.0.1", resolve));
      await new Promise((resolve) => backend.listen(0, "127.0.0.1", resolve));
      const url = "http://127.0.0.1:" + backend.address().port;
      const jar = new Map();
      const client = createServerClient(url, "SYNTHETIC_PUBLIC_KEY", {
        cookies: {
          getAll: () => [...jar].map(([name, value]) => ({ name, value })),
          setAll: (values) => values.forEach(({ name, value }) => jar.set(name, value)),
        },
      });
      assert.equal(
        (await client.auth.signInWithPassword({ email: user.email, password: "synthetic-local-password" })).error,
        null,
      );
      harness = createTestHarness({
        workers: [
          {
            configPath: "dist/server/wrangler.json",
            secrets: {
              SUPABASE_URL: url,
              SUPABASE_KEY: "SYNTHETIC_PUBLIC_KEY",
              SUPABASE_SERVICE_ROLE_KEY: "",
              PUBLIC_SENTRY_DSN: "http://public@127.0.0.1:" + ingest.address().port + "/1",
              SENTRY_ENVIRONMENT: "test",
              SENTRY_RELEASE: "10devs@test",
            },
          },
        ],
      });
      const listening = await harness.listen();
      const app = harness.getWorker();
      const request = async (revision = "3") => {
        const response = await app.fetch(
          new URL("/api/invoices/" + id + "/replace?private=" + privateValues[0], listening.url.origin).href,
          {
            method: "POST",
            redirect: "manual",
            headers: {
              Origin: listening.url.origin,
              Cookie: [...jar].map(([name, value]) => name + "=" + value).join("; "),
              "X-Private": privateValues[3],
            },
            body: new URLSearchParams({ action: "confirm", expected_revision: revision }),
          },
        );
        assert.match(response.headers.get("Cache-Control") ?? "", /private.*no-store/);
        return { response, body: await response.text() };
      };
      const failure = await request();
      assert.equal(failure.response.status, 503);
      assert.ok(failure.body.includes("Invoice storage is temporarily unavailable."));
      await awaitCondition(
        () =>
          items().some((item) => item.type === "event") &&
          items().some((item) => item.type === "log") &&
          items().some((item) => item.type === "span"),
      );
      const errors = items().filter((item) => item.type === "event");
      assert.equal(errors.length, 1, "One replacement failure issue event");
      assert.equal(errors[0].payload.message, "Invoice replacement failed");
      assert.equal(errors[0].payload.tags.operation, "cancel_and_replace_invoice");
      assert.equal(errors[0].payload.tags.upstream_status, 503);
      assert.equal(errors[0].payload.sdk.settings.infer_ip, "never");
      assert.equal(errors[0].payload.user.ip_address, null);
      const logBodies = items().filter((item) => item.type === "log");
      assert.ok(JSON.stringify(logBodies).includes("Invoice replacement failed"), "Safe log reaches real transport");
      assert.ok(
        JSON.stringify(items().filter((item) => item.type === "span")).includes("Application request"),
        "Sanitized trace reaches real transport",
      );
      for (const forbidden of [...privateValues, id, "private.invalid", "X-Private"])
        assert.ok(
          !envelopes.some((envelope) => envelope.text.includes(forbidden)),
          "Sentry envelopes exclude private canaries and entity IDs",
        );
      mode = "stale";
      assert.equal((await request()).response.status, 409);
      const beforeInvalid = requests.filter((path) => path === "/rest/v1/rpc/cancel_and_replace_invoice").length;
      assert.equal((await request("bad")).response.status, 422);
      assert.equal(requests.filter((path) => path === "/rest/v1/rpc/cancel_and_replace_invoice").length, beforeInvalid);
      mode = "success";
      const success = await request();
      assert.equal(success.response.status, 303);
      assert.equal(success.response.headers.get("Location"), "/invoices/" + successor);
      await app.fetch(new URL("/", listening.url.origin).href);
      await awaitCondition(() => items().filter((item) => item.type === "span").length > 1);
      assert.equal(
        items().filter((item) => item.type === "event").length,
        1,
        "Expected outcomes must not generate error noise",
      );
      for (const forbidden of [...privateValues, id]) assert.ok(!JSON.stringify(items()).includes(forbidden));
    } finally {
      try {
        if (harness) await harness.close();
      } finally {
        for (const server of [backend, ingest]) {
          server.closeAllConnections();
          if (server.listening)
            await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
          assert.equal(server.listening, false);
        }
      }
    }
  },
);
