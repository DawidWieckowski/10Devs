// Provision a disposable account only in the local Supabase CI stack.
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!url || !key || !email || !password || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname)) {
  console.error(
    "Local Supabase URL and smoke account environment variables are required. Hosted projects are forbidden.",
  );
  process.exit(1);
}
try {
  const response = await fetch(new URL("/auth/v1/admin/users", url), {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (!response.ok) throw new Error("Provisioning failed");
  console.log("Local smoke account created.");
} catch {
  console.error("Could not provision the local smoke account; credential and response details omitted.");
  process.exitCode = 1;
}
