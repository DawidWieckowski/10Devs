import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.js";
import { isUuid, normalizeAmount } from "../contracts/validation.js";
import type { ReadResult } from "../contracts/repository.js";
import { validInvoiceRevision, validateInvoiceFields, type InvoiceErrors } from "./validation.js";
import { reportReplacementFailure } from "./replacement-diagnostics.js";
import { reportInvoiceDeletionFailure } from "./deletion-diagnostics.js";

type Row = Database["public"]["Tables"]["invoices"]["Row"];
export type Invoice = Omit<Row, "amount"> & { amount: string };

// Cast in PostgreSQL so amounts never pass through JavaScript floating-point numbers.
const columns =
  "id,contract_id,due_date,created_at,customer_name,customer_address,customer_email,customer_phone,customer_tax_id,insurance_category,insured_subject,policy_number,payment_cycle,amount::text,currency,status,revision,approved_at,approved_by,cancelled_at,cancelled_by,replaces_invoice_id";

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
      .is("replaces_invoice_id", null)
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
      .is("replaces_invoice_id", null)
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

export type InvoiceMutationResult =
  { kind: "saved" | "stale" | "missing" | "not_editable" | "unavailable" } | { kind: "invalid"; errors: InvoiceErrors };

function mutationResult(data: unknown): InvoiceMutationResult {
  switch (data) {
    case "saved":
    case "stale":
    case "missing":
    case "not_editable":
      return { kind: data };
    case "invalid":
      return { kind: "invalid", errors: { form: "Review the invoice details and try again." } };
    default:
      return { kind: "unavailable" };
  }
}

export async function getInvoice(client: SupabaseClient<Database>, id: string): Promise<ReadResult<Invoice | null>> {
  if (!isUuid(id)) return { kind: "success", value: null };
  try {
    const { data, error } = await client.from("invoices").select(columns).eq("id", id).maybeSingle();
    if (error) return { kind: "unavailable" };
    if (!data) return { kind: "success", value: null };
    const amount = normalizeAmount(data.amount);
    return amount ? { kind: "success", value: { ...data, amount } } : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

export async function editInvoice(
  client: SupabaseClient<Database>,
  id: string,
  revision: number,
  raw: unknown,
): Promise<InvoiceMutationResult> {
  const parsed = validateInvoiceFields(raw);
  if (!parsed.valid) return { kind: "invalid", errors: parsed.errors };
  if (!isUuid(id) || !validInvoiceRevision(revision))
    return { kind: "invalid", errors: { form: "Reload the invoice before saving." } };
  try {
    const { data, error } = await client.rpc("edit_unapproved_invoice", {
      invoice_id: id,
      expected_revision: revision,
      fields: { ...parsed.value },
    });
    return error ? { kind: "unavailable" } : mutationResult(data);
  } catch {
    return { kind: "unavailable" };
  }
}

export async function regenerateInvoice(
  client: SupabaseClient<Database>,
  id: string,
  revision: number,
  contractRevision: number,
): Promise<InvoiceMutationResult> {
  if (!isUuid(id) || !validInvoiceRevision(revision) || !validInvoiceRevision(contractRevision))
    return { kind: "invalid", errors: { form: "Reload the invoice replacement preview." } };
  try {
    const { data, error } = await client.rpc("regenerate_unapproved_invoice", {
      invoice_id: id,
      expected_revision: revision,
      expected_contract_revision: contractRevision,
    });
    return error ? { kind: "unavailable" } : mutationResult(data);
  } catch {
    return { kind: "unavailable" };
  }
}

export interface InvoiceApprovalResult {
  kind: "approved" | "already_approved" | "not_approvable" | "stale" | "missing" | "invalid" | "unavailable";
}

export interface InvoiceDeletionResult {
  kind:
    | "deleted"
    | "restored"
    | "already_deleted"
    | "already_active"
    | "not_eligible"
    | "stale"
    | "missing"
    | "invalid"
    | "unavailable";
}

export async function setInvoiceDeleted(
  client: SupabaseClient<Database>,
  id: string,
  revision: number,
  requested: boolean,
): Promise<InvoiceDeletionResult> {
  if (!isUuid(id) || !validInvoiceRevision(revision) || typeof requested !== "boolean") return { kind: "invalid" };
  try {
    const { data, error, status } = await client.rpc("set_invoice_deleted", {
      invoice_id: id,
      expected_revision: revision,
      delete_requested: requested,
    });
    if (error) {
      reportInvoiceDeletionFailure(status === 0 ? "transport_error" : "rpc_error");
      return { kind: "unavailable" };
    }
    switch (data) {
      case "deleted":
      case "restored":
      case "already_deleted":
      case "already_active":
      case "not_eligible":
      case "stale":
      case "missing":
      case "invalid":
        return { kind: data };
      default:
        reportInvoiceDeletionFailure("invalid_response");
        return { kind: "unavailable" };
    }
  } catch {
    reportInvoiceDeletionFailure("unexpected_exception");
    return { kind: "unavailable" };
  }
}

export async function approveInvoice(
  client: SupabaseClient<Database>,
  id: string,
  revision: number,
): Promise<InvoiceApprovalResult> {
  if (!isUuid(id) || !validInvoiceRevision(revision)) return { kind: "invalid" };
  try {
    const { data, error } = await client.rpc("approve_invoice", {
      invoice_id: id,
      expected_revision: revision,
    });
    if (error) return { kind: "unavailable" };
    switch (data) {
      case "approved":
      case "already_approved":
      case "not_approvable":
      case "stale":
      case "missing":
      case "invalid":
        return { kind: data };
      default:
        return { kind: "unavailable" };
    }
  } catch {
    return { kind: "unavailable" };
  }
}

export type InvoiceReplacementResult =
  | { kind: "replaced"; replacementId: string }
  | { kind: "stale" | "missing" | "not_approved" | "invalid" | "unavailable" };

function replacementResult(data: unknown, status: number): InvoiceReplacementResult {
  if (data && typeof data === "object" && !Array.isArray(data) && "kind" in data) {
    if (data.kind === "replaced" && "replacement_id" in data && isUuid(data.replacement_id))
      return { kind: "replaced", replacementId: data.replacement_id };
    switch (data.kind) {
      case "stale":
      case "missing":
      case "not_approved":
      case "invalid":
        return { kind: data.kind };
    }
  }
  reportReplacementFailure("result", "invalid_response", status);
  return { kind: "unavailable" };
}

export async function cancelAndReplaceInvoice(
  client: SupabaseClient<Database>,
  id: string,
  revision: number,
): Promise<InvoiceReplacementResult> {
  if (!isUuid(id) || !validInvoiceRevision(revision)) return { kind: "invalid" };
  try {
    const { data, error, status } = await client.rpc("cancel_and_replace_invoice", {
      invoice_id: id,
      expected_revision: revision,
    });
    if (error) {
      reportReplacementFailure("rpc", status === 0 ? "transport_error" : "rpc_error", status);
      return { kind: "unavailable" };
    }
    return replacementResult(data, status);
  } catch {
    reportReplacementFailure("rpc", "unexpected_exception");
    return { kind: "unavailable" };
  }
}

export async function getInvoiceSuccessor(
  client: SupabaseClient<Database>,
  id: string,
): Promise<ReadResult<Invoice | null>> {
  if (!isUuid(id)) return { kind: "success", value: null };
  try {
    const { data, error } = await client.from("invoices").select(columns).eq("replaces_invoice_id", id).maybeSingle();
    if (error) return { kind: "unavailable" };
    if (!data) return { kind: "success", value: null };
    const amount = normalizeAmount(data.amount);
    return amount ? { kind: "success", value: { ...data, amount } } : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}
