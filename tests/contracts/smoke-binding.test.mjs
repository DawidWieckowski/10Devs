import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout, clearTimeout } from "node:timers";
import { createClient } from "@supabase/supabase-js";

void test("mutation smoke refuses an app that does not accept the local employee identity before writes", async () => {
  const url = process.env.SUPABASE_URL;
  assert.ok(
    url && ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname),
    "Disposable local Supabase required",
  );
  assert.ok(process.env.SUPABASE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const fixtures = [];
  let mutations = 0;
  let authenticatedChecks = 0;
  const app = createServer((request, response) => {
    if (request.method === "POST" && request.url === "/api/contracts") {
      mutations++;
      response.writeHead(303, { Location: "/contracts/11111111-1111-4111-8111-111111111111" });
    } else if (request.method === "POST" && request.url === "/api/auth/signin") {
      response.writeHead(302, { Location: "/" });
    } else if (request.headers.cookie && request.url === "/contracts/new") {
      authenticatedChecks++;
      response.writeHead(200, { "Content-Type": "text/html" });
      response.end('<body data-contract-user-id="different-project-user"></body>');
      return;
    } else response.writeHead(401);
    response.end();
  });
  try {
    for (let index = 0; index < 2; index++) {
      const email = `binding-${randomUUID()}@example.com`;
      const password = `Local-Binding-${randomUUID()}!`;
      const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      assert.equal(result.error, null);
      fixtures.push({ id: result.data.user.id, email, password });
    }
    await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
    const child = spawn(process.execPath, ["scripts/smoke-contracts.mjs"], {
      env: {
        ...process.env,
        BASE_URL: `http://127.0.0.1:${app.address().port}`,
        SMOKE_EMAIL: fixtures[0].email,
        SMOKE_PASSWORD: fixtures[0].password,
        SMOKE_SECOND_EMAIL: fixtures[1].email,
        SMOKE_SECOND_PASSWORD: fixtures[1].password,
      },
      stdio: "ignore",
    });
    const exit = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("Smoke preflight timed out"));
      }, 15000);
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
    });
    assert.equal(exit, 1);
    assert.ok(authenticatedChecks > 0, "Must verify the locally issued session against the app before writes");
    assert.equal(mutations, 0, "Unverified app must receive zero contract writes");
  } finally {
    if (app.listening) await new Promise((resolve) => app.close(resolve));
    for (const fixture of fixtures) {
      const contracts = await admin.from("insurance_contracts").select("id").eq("created_by", fixture.id);
      assert.equal(contracts.error, null);
      if (contracts.data.length) {
        const invoices = await admin
          .from("invoices")
          .delete()
          .in(
            "contract_id",
            contracts.data.map((row) => row.id),
          );
        assert.equal(invoices.error, null);
      }
      const removed = await admin.from("insurance_contracts").delete().eq("created_by", fixture.id);
      assert.equal(removed.error, null);
      assert.equal((await admin.auth.admin.deleteUser(fixture.id)).error, null);
    }
  }
});
