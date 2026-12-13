/* eslint-disable no-console -- Intercept the application error channel without forwarding synthetic failures. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database.js";
import { cancelAndReplaceInvoice } from "../../src/lib/invoices/repository.js";
import { submitInvoiceReplacement } from "../../src/lib/invoices/http.js";

const id = "12345678-1234-4234-8234-123456789abc";
const user = "12345678-1234-4234-8234-123456789aaa";
const successor = "12345678-1234-4234-8234-123456789abd";
const privateValue = "PRIVATE_PROVIDER_SQL_EMAIL_TOKEN_STACK_CAUSE_896";

void test("replacement unexpected failures emit one bounded diagnostic while expected outcomes stay quiet", async (t) => {
  const cases = [
    { name: "backend", category: "rpc_error", upstream: 503, status: 503 },
    { name: "transport", category: "transport_error", upstream: 0, status: 503 },
    { name: "malformed", category: "invalid_response", upstream: 200, status: 503 },
    { name: "invalid successor", category: "invalid_response", upstream: 200, status: 503 },
    { name: "repository exception", category: "unexpected_exception", upstream: 0, status: 503 },
    { name: "callback exception", category: "unexpected_exception", upstream: 0, status: 503 },
    { name: "stale", status: 409 },
    { name: "missing", status: 404 },
    { name: "not_approved", status: 409 },
    { name: "invalid", status: 422 },
    { name: "invalid form", status: 422 },
    { name: "anonymous", status: 401 },
    { name: "success", status: 303 },
  ];
  for (const entry of cases) {
    await t.test(entry.name, async (t) => {
      const calls: unknown[][] = [];
      let requests = 0;
      t.mock.method(console, "error", (...args: unknown[]) => calls.push(args));
      t.mock.method(globalThis, "fetch", () => {
        throw new Error("Default network is forbidden");
      });
      try {
        const client = createClient<Database>("http://127.0.0.1:55341", "synthetic-key", {
          accessToken: () => Promise.resolve(privateValue),
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: () => {
              requests++;
              if (entry.name === "transport") return Promise.reject(new Error(privateValue));
              const payload =
                entry.name === "backend"
                  ? { code: privateValue, message: privateValue, details: privateValue, hint: privateValue }
                  : entry.name === "malformed"
                    ? null
                    : entry.name === "success" || entry.name === "invalid successor"
                      ? { kind: "replaced", replacement_id: entry.name === "success" ? successor : privateValue }
                      : { kind: entry.name };
              return Promise.resolve(
                new Response(JSON.stringify(payload), {
                  status: entry.name === "backend" ? 503 : 200,
                  headers: { "Content-Type": "application/json" },
                }),
              );
            },
          },
        });
        if (entry.name === "repository exception")
          t.mock.method(client, "rpc", () => {
            throw new Error(privateValue, { cause: new Error(privateValue) });
          });
        const result = await submitInvoiceReplacement(
          new Request("http://localhost/api/invoices/" + id + "/replace", {
            method: "POST",
            headers: { Origin: "http://localhost" },
            body: new URLSearchParams({
              action: "confirm",
              expected_revision: entry.name === "invalid form" ? "bad" : "3",
            }),
          }),
          entry.name === "anonymous" ? null : user,
          id,
          (invoiceId, revision) => {
            if (entry.name === "callback exception") throw new Error(privateValue);
            return cancelAndReplaceInvoice(client, invoiceId, revision);
          },
        );
        assert.equal(result.response?.status ?? result.form?.status, entry.status);
        if (entry.status === 503) {
          assert.equal(
            result.form?.message,
            "Invoice storage is temporarily unavailable. Reload the invoice before trying again.",
          );
          assert.equal(result.form.reloadRequired, true);
        }
        if (entry.category) {
          assert.equal(calls.length, 1, "Unexpected failure must emit exactly one error event");
          assert.equal(calls[0].length, 1);
          assert.equal(typeof calls[0][0], "string");
          assert.deepEqual(JSON.parse(calls[0][0] as string), {
            event: "invoice_replacement_failed",
            operation: "cancel_and_replace_invoice",
            stage:
              entry.name === "callback exception"
                ? "callback"
                : entry.category === "invalid_response"
                  ? "result"
                  : "rpc",
            category: entry.category,
            upstream_status: entry.upstream,
          });
        } else assert.deepEqual(calls, [], "Expected outcome must not create monitoring noise");
        const outputs = JSON.stringify({ result, calls });
        for (const forbidden of [privateValue, id, user])
          assert.ok(!JSON.stringify(calls).includes(forbidden), "Event excludes raw diagnostics and entity IDs");
        assert.ok(!outputs.includes(privateValue), "All returned/logged outputs retain diagnostic privacy");
        if (["invalid form", "anonymous", "repository exception", "callback exception"].includes(entry.name))
          assert.equal(requests, 0);
        else assert.equal(requests, 1);
      } finally {
        t.mock.restoreAll();
      }
    });
  }
});
