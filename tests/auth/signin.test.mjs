import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { test } from "node:test";
import { createTestHarness } from "wrangler";

const email = "synthetic-private-customer@example.invalid";
const password = "SYNTHETIC_PRIVATE_PASSWORD_746";
const privateToken = "SYNTHETIC_PRIVATE_PROVIDER_TOKEN_746";
const publicKey = "SYNTHETIC_PUBLIC_AUTH_KEY";
const privateValues = [email, password, privateToken];

function safe(value, audience) {
  for (const secret of privateValues) assert.ok(!value.includes(secret), `${audience} must exclude private canaries`);
}

function diagnosticText(value, seen = new Set()) {
  if (value === null || typeof value !== "object") return String(value);
  if (seen.has(value)) return "[cycle]";
  seen.add(value);
  const errorFields = value instanceof Error ? [value.message, value.stack, value.cause] : [];
  return [...errorFields, ...Object.values(value)].map((item) => diagnosticText(item, seen)).join("\n");
}

async function fixture(callback, configured = true) {
  const requests = [];
  let success = false;
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push({ method: request.method, url: request.url, body, key: request.headers.apikey });
    response.setHeader("Content-Type", "application/json");
    if (request.method !== "POST" || request.url !== "/auth/v1/token?grant_type=password") {
      response.writeHead(404);
      response.end("{}");
      return;
    }
    if (success) {
      const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
      response.end(
        JSON.stringify({
          access_token: `synthetic.${payload}.signature`,
          refresh_token: "synthetic-refresh-token",
          token_type: "bearer",
          expires_in: 3600,
          user: { id: "11111111-1111-4111-8111-111111111111", email, aud: "authenticated", role: "authenticated" },
        }),
      );
    } else {
      response.statusCode = 400;
      response.end(JSON.stringify({ code: "invalid_credentials", message: `${email} ${password} ${privateToken}` }));
    }
  });
  let harness;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    harness = createTestHarness({
      workers: [
        {
          configPath: "dist/server/wrangler.json",
          secrets: {
            SUPABASE_URL: configured ? `http://127.0.0.1:${server.address().port}` : "",
            SUPABASE_KEY: configured ? publicKey : "",
            SUPABASE_SERVICE_ROLE_KEY: "",
          },
        },
      ],
    });
    await harness.listen();
    await callback({
      app: harness.getWorker(),
      requests,
      logs: () => harness.getLogs(),
      succeed: () => {
        success = true;
      },
    });
  } finally {
    try {
      if (harness) await harness.close();
    } finally {
      server.closeAllConnections();
      if (server.listening)
        await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      assert.equal(server.listening, false, "Fake Auth server must close after every callback outcome");
    }
  }
}

async function signIn(app) {
  return app.fetch("http://localhost/api/auth/signin", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: "http://localhost" },
    body: new URLSearchParams({ email, password }),
  });
}

function delivered(requests) {
  assert.equal(requests.length, 1, "Exactly one trusted Auth request");
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].url, "/auth/v1/token?grant_type=password");
  const sent = JSON.parse(requests[0].body);
  assert.equal(sent.email, email);
  assert.equal(sent.password, password);
  assert.equal(requests[0].key, publicKey);
}

test("real built sign-in preserves safe failure and successful session audiences", { timeout: 90000 }, async (t) => {
  await t.test("hostile provider diagnostics stay out of public failure outputs", async () => {
    await fixture(async ({ app, requests, logs }) => {
      const response = await signIn(app);
      delivered(requests);
      assert.equal(response.status, 302);
      const location = new URL(response.headers.get("Location"), "http://localhost");
      safe(decodeURIComponent(location.href), "Failure Location");
      assert.equal(location.pathname, "/auth/signin", "Failure must not become successful navigation");
      assert.ok(location.searchParams.get("error"), "Failure must remain visible");
      assert.equal(response.headers.get("Set-Cookie"), null, "Failure must not establish a session");
      safe(JSON.stringify([...response.headers]), "Failure headers");
      safe(await response.text(), "Failure body");
      const page = await app.fetch(location.href);
      assert.equal(page.status, 200);
      const body = await page.text();
      safe(body, "Rendered failure page");
      assert.ok(body.includes(location.searchParams.get("error")), "Safe feedback must render");
      safe(diagnosticText(logs()), "Runtime logs");
      assert.equal(requests.length, 1, "Rendering failure must not authenticate again");
    });
  });
  await t.test("successful authentication keeps credentials at Auth and session in cookies", async () => {
    await fixture(async ({ app, requests, logs, succeed }) => {
      succeed();
      const response = await signIn(app);
      delivered(requests);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get("Location"), "/dashboard");
      const cookie = response.headers.get("Set-Cookie");
      assert.match(cookie ?? "", /auth-token/);
      const encoded = /auth-token=base64-([^;]+)/.exec(cookie)?.[1];
      assert.ok(encoded, "Success must establish the SDK session cookie");
      const session = JSON.parse(Buffer.from(encoded, "base64url").toString());
      assert.match(session.access_token, /^synthetic\./);
      assert.equal(session.refresh_token, "synthetic-refresh-token");
      const body = await response.text();
      safe(body, "Success body");
      safe(response.headers.get("Location"), "Success Location");
      const publicOutputs = `${body}\n${response.headers.get("Location")}\n${diagnosticText(logs())}`;
      assert.ok(!publicOutputs.includes(session.access_token));
      assert.ok(!publicOutputs.includes(session.refresh_token));
      safe(diagnosticText(logs()), "Success logs");
    });
  });
  await t.test("missing configuration fails visibly without an Auth request", async () => {
    await fixture(async ({ app, requests, logs }) => {
      const response = await signIn(app);
      assert.equal(response.status, 302);
      const location = new URL(response.headers.get("Location"), "http://localhost");
      assert.equal(location.pathname, "/auth/signin");
      assert.ok(location.searchParams.get("error"));
      assert.equal(response.headers.get("Set-Cookie"), null);
      safe(decodeURIComponent(location.href), "Unconfigured Location");
      safe(await response.text(), "Unconfigured body");
      safe(diagnosticText(logs()), "Unconfigured logs");
      assert.equal(requests.length, 0);
    }, false);
  });
});

test("built-route fixture releases resources after an assertion failure", { timeout: 30000 }, async () => {
  await assert.rejects(
    fixture(async () => {
      assert.fail("intentional fixture callback failure");
    }),
    {
      code: "ERR_ASSERTION",
      message: "intentional fixture callback failure",
    },
  );
});
