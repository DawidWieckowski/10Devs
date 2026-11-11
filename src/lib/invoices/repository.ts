import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.js";
import { isUuid, normalizeAmount } from "../contracts/validation.js";
import type { ReadResult } from "../contracts/repository.js";

type Row = Database["public"]["Tables"]["invoices"]["Row"];
export type Invoice = Omit<Row, "amount"> & { amount: string };

// Cast in PostgreSQL so amounts never pass through JavaScript floating-point numbers.
const columns =
  "id,contract_id,due_date,created_at,customer_name,customer_address,customer_email,customer_phone,customer_tax_id,insurance_category,insured_subject,policy_number,payment_cycle,amount::text,currency,status";

export async function getFirstInvoice(
  client: SupabaseClient<Database>,
  contractId: string,
): Promise<ReadResult<Invoice | null>> {
  if (!isUuid(contractId)) return { kind: "success", value: null };
  try {
    const { data, error } = await client
      .from("invoices")
      .select(columns)
      .eq("contract_id", contractId)
      .order("due_date", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) return { kind: "unavailable" };
    if (!data) return { kind: "success", value: null };
    const amount = normalizeAmount(data.amount);
    return amount ? { kind: "success", value: { ...data, amount } } : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}
