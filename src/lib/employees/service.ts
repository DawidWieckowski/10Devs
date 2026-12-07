import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from "astro:env/server";
import type { EmployeeInput, ProvisionResult } from "./http";

export async function provisionEmployee(input: EmployeeInput): Promise<ProvisionResult> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return "unavailable";
  const client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const attributes = {
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: { crm_role: "employee" },
  };
  let result = await client.auth.admin.createUser(attributes);
  // Concurrent duplicate inserts can surface as an unclassified Auth 500.
  // A bounded create-only retry resolves uniqueness without changing an account.
  if ((result.error?.status ?? 0) >= 500) result = await client.auth.admin.createUser(attributes);
  const { data, error } = result;
  if (error?.code === "email_exists" || error?.code === "user_already_exists") return "duplicate";
  return error ? "unavailable" : data.user.id ? "created" : "unavailable";
}
