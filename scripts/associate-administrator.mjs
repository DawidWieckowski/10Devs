import { createClient } from "@supabase/supabase-js";
import { pathToFileURL } from "node:url";

export async function associateAdministrator(client, userId) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId ?? "")) {
    throw new Error("Supply the confirmed account UUID explicitly.");
  }
  const { data, error } = await client.auth.admin.getUserById(userId);
  if (error || !data.user?.email || !data.user.email_confirmed_at) {
    throw new Error("The selected account must exist and have a confirmed email.");
  }
  const updated = await client.auth.admin.updateUserById(userId, {
    app_metadata: { ...data.user.app_metadata, crm_role: "administrator" },
  });
  if (updated.error || updated.data.user?.app_metadata.crm_role !== "administrator") {
    throw new Error("Administrator association failed; inspect the account through protected operator tools.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || process.argv.length !== 3)
      throw new Error("Set protected server credentials and supply one confirmed account UUID.");
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    await associateAdministrator(client, process.argv[2]);
    console.log("Administrator authority associated with the selected confirmed account.");
  } catch {
    console.error(
      "Association failed. Verify the confirmed UUID and protected service configuration; no credentials are printed.",
    );
    process.exitCode = 1;
  }
}
