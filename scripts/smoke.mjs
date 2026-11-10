// Checks the deployed starter without creating or deleting users.
// Full auth checks require SMOKE_EMAIL and SMOKE_PASSWORD for an existing confirmed account.
const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const anonymousOnly = process.argv.includes("--anonymous");
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!anonymousOnly && (!email || !password)) {
  console.error(
    "Set SMOKE_EMAIL and SMOKE_PASSWORD for an existing confirmed account, or use --anonymous for access checks only.",
  );
  process.exit(1);
}
const jar = new Map();
function storeCookies(response) {
  for (const raw of response.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    if (attrs.some((attr) => /max-age=0/i.test(attr.trim()))) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}
async function request(path, { method = "GET", form } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
    headers: {
      Cookie: [...jar.entries()].map(([name, value]) => name + "=" + value).join("; "),
      Origin: BASE_URL,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  storeCookies(response);
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    cacheControl: response.headers.get("cache-control") ?? "",
    body: await response.text(),
  };
}
const steps = [
  ["home renders without signup links", () => request("/"), { status: 200, noSignup: true }],
  ["signin renders without signup links", () => request("/auth/signin"), { status: 200, noSignup: true }],
  ["signup page redirects", () => request("/auth/signup"), { status: 302, location: "/auth/signin" }],
  [
    "signup endpoint rejects even malformed input",
    () => request("/api/auth/signup", { method: "POST" }),
    { status: 403 },
  ],
  [
    "dashboard shows styled anonymous entry",
    () => request("/dashboard"),
    { status: 401, dashboardState: "anonymous", privateNoStore: true },
  ],
  [
    "dashboard trailing slash remains protected",
    () => request("/dashboard/"),
    { status: 401, dashboardState: "anonymous", privateNoStore: true },
  ],
  ["dashboard descendants remain protected", () => request("/dashboard/child"), { status: 401 }],
];
if (!anonymousOnly)
  steps.push(
    [
      "signin rejects wrong password",
      () => request("/api/auth/signin", { method: "POST", form: { email, password: password + "-invalid" } }),
      { status: 302, location: "/auth/signin?error=" },
    ],
    ["dashboard remains protected after rejected login", () => request("/dashboard"), { status: 401 }],
    [
      "signin accepts existing account",
      () => request("/api/auth/signin", { method: "POST", form: { email, password } }),
      { status: 302, location: "/dashboard" },
    ],
    [
      "dashboard renders with session",
      () => request("/dashboard"),
      { status: 200, dashboardState: "authenticated", privateNoStore: true },
    ],
    ["dashboard remains available after refresh", () => request("/dashboard"), { status: 200 }],
    ["signout clears session", () => request("/api/auth/signout", { method: "POST" }), { status: 302, location: "/" }],
    [
      "dashboard denies access after signout",
      () => request("/dashboard"),
      { status: 401, dashboardState: "anonymous", privateNoStore: true },
    ],
  );
let failed = 0;
for (const [name, run, expected] of steps) {
  try {
    const actual = await run();
    const ok =
      actual.status === expected.status &&
      (expected.location === undefined ||
        (expected.location.endsWith("?error=")
          ? actual.location.startsWith(expected.location)
          : actual.location === expected.location)) &&
      (!expected.noSignup || !/href=["']\/auth\/signup(?:["'?#])/i.test(actual.body)) &&
      (!expected.privateNoStore ||
        (/\bprivate\b/.test(actual.cacheControl) && /\bno-store\b/.test(actual.cacheControl))) &&
      (!expected.dashboardState ||
        (actual.body.includes(`data-dashboard-state="${expected.dashboardState}"`) &&
          (expected.dashboardState !== "anonymous" ||
            (actual.body.includes('href="/auth/signin"') &&
              /\bdata-contract-user-id(?:=""|(?=[\s>]))/.test(actual.body) &&
              !actual.body.includes('action="/api/auth/signout"')))));
    console.log((ok ? "PASS" : "FAIL") + "  " + name + "  HTTP " + actual.status);
    if (!ok) {
      failed++;
      console.log(
        "Expected HTTP " +
          expected.status +
          (expected.location ? " and the expected redirect" : "") +
          (expected.noSignup ? " with no signup link" : ""),
      );
    }
  } catch {
    failed++;
    console.error("FAIL  " + name + "  Request failed or timed out; response details omitted to protect credentials.");
  }
}
console.log(
  failed
    ? failed + " check(s) failed"
    : anonymousOnly
      ? "Anonymous checks passed. Authenticated flow NOT tested."
      : "All smoke checks passed.",
);
process.exitCode = failed ? 1 : 0;
