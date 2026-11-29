import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.js";
import { isUuid, normalizeAmount, validateContract, type ContractErrors, type ContractTerms } from "./validation.js";

type Client = SupabaseClient<Database>;
type Row = Database["public"]["Tables"]["insurance_contracts"]["Row"];
export type InsuranceContract = Omit<Row, "amount"> & { amount: string };
export type ReadResult<T> = { kind: "success"; value: T } | { kind: "unavailable" };
export type CreateResult =
  | { kind: "success"; value: InsuranceContract; created: boolean }
  | { kind: "invalid"; errors: ContractErrors }
  | { kind: "conflict" }
  | { kind: "unavailable" };

export interface AmendmentResult {
  kind: "saved" | "stale" | "missing" | "start_locked" | "invalid" | "unavailable";
}

// PostgreSQL casts before JSON serialization, preventing numeric -> JS number conversion.
const columns =
  "id,submission_id,created_by,created_at,revision,policy_number,customer_name,customer_address,customer_email,customer_phone,customer_tax_id,insurance_category,insured_subject,amount::text,currency,start_date,end_date,payment_cycle";

function exactContract(row: Omit<Row, "amount"> & { amount: string }): InsuranceContract | null {
  const amount = normalizeAmount(row.amount);
  return amount ? { ...row, amount } : null;
}

export async function createContract(client: Client, userId: string, raw: unknown): Promise<CreateResult> {
  const parsed = validateContract(raw);
  if (!parsed.valid) return { kind: "invalid", errors: parsed.errors };
  if (!isUuid(userId)) return { kind: "unavailable" };
  try {
    const input = parsed.value;
    // Generated numeric types say number; PostgREST also accepts a decimal JSON string.
    // Keep this assertion at the wire boundary so no amount enters floating-point arithmetic.
    const insert = { ...input, created_by: userId, amount: input.amount as unknown as number };
    const { data, error } = await client.from("insurance_contracts").insert(insert).select(columns).single();
    if (!error) {
      const value = exactContract(data);
      return value ? { kind: "success", value, created: true } : { kind: "unavailable" };
    }
    if (error.code !== "23505") return { kind: "unavailable" };
    // A conflicting INSERT waits for the winning transaction before this lookup.
    const existing = await client
      .from("insurance_contracts")
      .select(columns)
      .eq("submission_id", input.submission_id)
      .maybeSingle();
    if (existing.error || !existing.data) return { kind: "unavailable" };
    const value = exactContract(existing.data);
    if (!value) return { kind: "unavailable" };
    if (value.created_by !== userId) return { kind: "conflict" };
    const { submission_id: submissionId, currency: _currency, ...terms } = input;
    const match = await client.rpc("match_contract_submission", { submission: submissionId, terms });
    if (match.error) return { kind: "unavailable" };
    return match.data ? { kind: "success", value, created: false } : { kind: "conflict" };
  } catch {
    return { kind: "unavailable" };
  }
}

export async function amendContract(
  client: Client,
  id: string,
  revision: number,
  terms: ContractTerms,
): Promise<AmendmentResult> {
  try {
    const { data, error } = await client.rpc("amend_contract", {
      contract_id: id,
      expected_revision: revision,
      terms,
    });
    if (error) return { kind: "unavailable" };
    switch (data) {
      case "saved":
      case "stale":
      case "missing":
      case "start_locked":
      case "invalid":
        return { kind: data };
      default:
        return { kind: "unavailable" };
    }
  } catch {
    return { kind: "unavailable" };
  }
}

export async function getContract(client: Client, id: string): Promise<ReadResult<InsuranceContract | null>> {
  if (!isUuid(id)) return { kind: "success", value: null };
  try {
    const { data, error } = await client.from("insurance_contracts").select(columns).eq("id", id).maybeSingle();
    if (error) return { kind: "unavailable" };
    if (!data) return { kind: "success", value: null };
    const value = exactContract(data);
    return value ? { kind: "success", value } : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

export async function listContracts(client: Client, page = 1): Promise<ReadResult<InsuranceContract[]>> {
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) return { kind: "unavailable" };
  try {
    const offset = (page - 1) * 25;
    const { data, error } = await client
      .from("insurance_contracts")
      .select(columns)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + 24);
    if (error) return { kind: "unavailable" };
    const values = data.map(exactContract);
    return values.every((value): value is InsuranceContract => value !== null)
      ? { kind: "success", value: values }
      : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}
