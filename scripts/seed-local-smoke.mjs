// Provision confirmed fixtures only in a disposable local Supabase stack.
import { createClient } from "@supabase/supabase-js";
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const fixtures = [
  { email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD },
  { email: process.env.SMOKE_SECOND_EMAIL, password: process.env.SMOKE_SECOND_PASSWORD },
];
function localTarget(value) {
  try {
    const target = new URL(value);
    return (
      ["http:", "https:"].includes(target.protocol) && ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname)
    );
  } catch {
    return false;
  }
}
if (
  !localTarget(url) ||
  !key ||
  !fixtures[0].email ||
  !fixtures[0].password ||
  Boolean(fixtures[1].email) !== Boolean(fixtures[1].password) ||
  fixtures[0].email === fixtures[1].email
) {
  console.error(
    "Local Supabase URL, service-role key, and complete distinct smoke account pairs are required. Hosted targets are forbidden.",
  );
  process.exit(1);
}
try {
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const fixture of fixtures.filter((account) => account.email && account.password)) {
    let existing = null;
    for (let page = 1; ; page++) {
      const result = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (result.error) throw new Error("Fixture lookup failed");
      existing = result.data.users.find((user) => user.email === fixture.email) ?? null;
      if (existing || result.data.users.length < 100) break;
    }
    const attributes = { email: fixture.email, password: fixture.password, email_confirm: true };
    const result = existing
      ? await admin.auth.admin.updateUserById(existing.id, attributes)
      : await admin.auth.admin.createUser(attributes);
    if (result.error) throw new Error("Provisioning failed");
  }
  console.log("Confirmed local smoke fixtures are ready.");
} catch {
  console.error("Could not provision local smoke fixtures; credentials and provider responses omitted.");
  process.exitCode = 1;
}
