import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Database } from "../../src/types/database";

export interface Account {
  id: string;
  email: string;
  password: string;
}
export function readAccounts(): Account[] {
  const parsed: unknown = JSON.parse(readFileSync("playwright/.auth/accounts.json", "utf8"));
  if (!Array.isArray(parsed)) throw new Error("Invalid local accounts file");
  return parsed.map((entry: unknown) => {
    if (
      typeof entry !== "object" ||
      entry === null ||
      !("id" in entry) ||
      typeof entry.id !== "string" ||
      !("email" in entry) ||
      typeof entry.email !== "string" ||
      !("password" in entry) ||
      typeof entry.password !== "string"
    )
      throw new Error("Invalid local account");
    return { id: entry.id, email: entry.email, password: entry.password };
  });
}
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}
interface Container {
  Config: { Labels: Record<string, string> };
  State: { Running: boolean };
  NetworkSettings: {
    Ports: Record<string, { HostIp: string; HostPort: string }[]>;
    Networks: Record<string, { NetworkID: string }>;
  };
}

export function adminClient() {
  const url = new URL(process.env.SUPABASE_URL ?? "");
  const project = process.env.E2E_STACK_PROJECT;
  const session = process.env.AO_SESSION_ID;
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !session ||
    !/^[a-z0-9-]+$/.test(session) ||
    process.env.E2E_DISPOSABLE !== "1" ||
    project !== `${session}-e2e`
  )
    throw new Error("Owned disposable local target required");
  const [network] = JSON.parse(execFileSync("docker", ["network", "inspect", project], { encoding: "utf8" })) as {
    Id: string;
    Labels: Record<string, string>;
  }[];
  expect(network.Labels["ao.session"]).toBe(session);
  for (const kind of ["db", "auth", "rest", "kong"]) {
    const [container] = JSON.parse(
      execFileSync("docker", ["inspect", `supabase_${kind}_${project}`], { encoding: "utf8" }),
    ) as Container[];
    expect(container.Config.Labels["ao.session"]).toBe(session);
    expect(container.State.Running).toBe(true);
    expect(container.NetworkSettings.Networks[project]).toEqual(expect.objectContaining({ NetworkID: network.Id }));
    if (kind === "kong")
      expect(container.NetworkSettings.Ports["8000/tcp"]).toContainEqual(
        expect.objectContaining({ HostIp: "127.0.0.1", HostPort: url.port }),
      );
  }
  return createClient<Database>(url.href, requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function createSource(admin: ReturnType<typeof adminClient>, user: string, marker: string) {
  const result = await admin
    .from("insurance_contracts")
    .insert({
      submission_id: randomUUID(),
      created_by: user,
      customer_name: marker,
      customer_address: "Synthetic local address",
      insurance_category: "Vehicle",
      insured_subject: `Synthetic subject ${marker}`,
      policy_number: `POLICY-${marker}`,
      amount: 12.34,
      currency: "PLN",
      start_date: "2020-01-31",
      end_date: "2020-03-31",
      payment_cycle: "monthly",
    })
    .select("id")
    .single();
  expect(result.error).toBeNull();
  if (!result.data) throw new Error("Source creation returned no record");
  return result.data.id;
}
export async function removeSources(admin: ReturnType<typeof adminClient>, ids: string[]) {
  if (!ids.length) return;
  expect((await admin.from("invoices").delete().in("contract_id", ids)).error).toBeNull();
  expect((await admin.from("insurance_contracts").delete().in("id", ids)).error).toBeNull();
  const remaining = await admin.from("insurance_contracts").select("id").in("id", ids);
  expect(remaining.error).toBeNull();
  expect(remaining.data).toEqual([]);
  const invoices = await admin.from("invoices").select("id").in("contract_id", ids);
  expect(invoices.error).toBeNull();
  expect(invoices.data).toEqual([]);
}
