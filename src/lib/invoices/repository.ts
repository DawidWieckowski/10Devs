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

export const recurringInvoicePageSize = 10;

export async function getRecurringInvoices(
  client: SupabaseClient<Database>,
  contractId: string,
  after: string,
): Promise<ReadResult<{ invoices: Invoice[]; next: string | null }>> {
  try {
    const { data, error } = await client
      .from("invoices")
      .select(columns)
      .eq("contract_id", contractId)
      .gt("due_date", after)
      .order("due_date", { ascending: true })
      .limit(recurringInvoicePageSize + 1);
    if (error) return { kind: "unavailable" };

    const invoices: Invoice[] = [];
    for (const row of data.slice(0, recurringInvoicePageSize)) {
      const amount = normalizeAmount(row.amount);
      if (!amount) return { kind: "unavailable" };
      invoices.push({ ...row, amount });
    }
    const next = data.length > recurringInvoicePageSize ? (invoices.at(-1)?.due_date ?? null) : null;
    return { kind: "success", value: { invoices, next } };
  } catch {
    return { kind: "unavailable" };
  }
}
