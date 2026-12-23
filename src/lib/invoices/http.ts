import { anonymousCrmResponse } from "../contracts/http.js";
import type { InsuranceContract, ReadResult } from "../contracts/repository.js";
import { isUuid } from "../contracts/validation.js";
import type {
  Invoice,
  InvoiceMutationResult,
  InvoiceApprovalResult,
  InvoiceReplacementResult,
  InvoiceDeletionResult,
} from "./repository.js";
import { replacementInvoice } from "./presentation.js";
import { reportReplacementFailure } from "./replacement-diagnostics.js";
import { reportInvoiceDeletionFailure } from "./deletion-diagnostics.js";
import {
  invoiceEditableFields,
  validInvoiceRevision,
  validateInvoiceFields,
  type InvoiceErrors,
  type InvoiceFields,
} from "./validation.js";

export interface InvoiceFormState {
  values: Partial<Record<keyof InvoiceFields, string>>;
  errors: InvoiceErrors;
  revision: number | null;
  status: number;
  reloadRequired: boolean;
  message?: string;
}
export interface InvoiceRegenerationState {
  status: number;
  message: string;
  reloadRequired: true;
}
export type InvoiceApprovalState = InvoiceRegenerationState;
type ApprovalResponse = { response: Response; form?: never } | { form: InvoiceApprovalState; response?: never };
type Approve = (id: string, revision: number) => Promise<InvoiceApprovalResult>;
type EditResponse = { response: Response; form?: never } | { form: InvoiceFormState; response?: never };
type RegenerationResponse = { response: Response; form?: never } | { form: InvoiceRegenerationState; response?: never };
type Edit = (id: string, revision: number, fields: InvoiceFields) => Promise<InvoiceMutationResult>;
type Regenerate = (id: string, revision: number, contractRevision: number) => Promise<InvoiceMutationResult>;
const headers = { "Cache-Control": "private, no-store" };
export async function submitInvoiceDeletion(
  request: Request,
  userId: string | null,
  id: string,
  mutate: (id: string, revision: number, requested: boolean) => Promise<InvoiceDeletionResult>,
): Promise<Response> {
  const denied = boundary(request, userId, id);
  if (denied) return denied;
  let command;
  try {
    command = await readForm(request, ["action", "expected_revision"]);
  } catch {
    return Response.json({ error: "Reload the invoice review before submitting." }, { status: 400, headers });
  }
  const expected = revision(command.raw.expected_revision);
  if (
    command.unknown ||
    expected === null ||
    !["delete", "restore"].includes(String(command.raw.action)) ||
    typeof command.raw.action !== "string"
  )
    return Response.json({ error: "Reload the invoice review before submitting." }, { status: 422, headers });
  let result: InvoiceDeletionResult;
  try {
    result = await mutate(id, expected, command.raw.action === "delete");
  } catch {
    reportInvoiceDeletionFailure("unexpected_exception");
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "deleted":
    case "restored":
    case "already_deleted":
    case "already_active":
      return saved(id);
    case "missing":
      return missing();
    case "stale":
    case "not_eligible":
      return Response.json(
        { error: "This invoice cannot be changed from that review. Reload its details." },
        { status: 409, headers },
      );
    case "invalid":
      return Response.json({ error: "Reload the invoice review before submitting." }, { status: 422, headers });
    default:
      return Response.json({ error: "Invoice storage is temporarily unavailable." }, { status: 503, headers });
  }
}
function saved(id: string): Response {
  return new Response(null, { status: 303, headers: { ...headers, Location: "/invoices/" + id } });
}
function missing(): Response {
  return Response.json({ error: "Invoice not found." }, { status: 404, headers });
}
function boundary(request: Request, userId: string | null, id: string): Response | null {
  if (!userId) return anonymousCrmResponse("/api/invoices");
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    return Response.json({ error: "Submit this form from this application." }, { status: 403, headers });
  return isUuid(id) ? null : missing();
}
function revision(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return validInvoiceRevision(parsed) ? parsed : null;
}
async function readForm(request: Request, allowed: readonly string[]) {
  const form = await request.formData();
  const raw: Record<string, unknown> = {};
  let unknown = false;
  for (const key of form.keys()) {
    if (!allowed.includes(key)) unknown = true;
    const entries = form.getAll(key);
    raw[key] = entries.length === 1 ? entries[0] : entries;
  }
  return { raw, unknown };
}
export function invoiceEditForm(invoice: Invoice): InvoiceFormState {
  const values: InvoiceFormState["values"] = {};
  for (const field of invoiceEditableFields) values[field] = invoice[field] ?? "";
  const editable = invoice.status === "unapproved";
  return {
    values,
    errors: {},
    revision: invoice.revision,
    status: editable ? 200 : 409,
    reloadRequired: !editable,
    ...(editable ? {} : { message: "This invoice is no longer editable. Reload its details." }),
  };
}
export async function submitInvoiceEdit(
  request: Request,
  userId: string | null,
  id: string,
  edit: Edit,
): Promise<EditResponse> {
  const denied = boundary(request, userId, id);
  if (denied) return { response: denied };
  let read;
  try {
    read = await readForm(request, [...invoiceEditableFields, "expected_revision"]);
  } catch {
    return {
      form: {
        values: {},
        errors: { form: "The form could not be read. Reload the invoice edit form." },
        revision: null,
        status: 400,
        reloadRequired: true,
      },
    };
  }
  const values: InvoiceFormState["values"] = {};
  const fields: Record<string, unknown> = {};
  for (const field of invoiceEditableFields) {
    fields[field] = read.raw[field];
    if (typeof read.raw[field] === "string") values[field] = read.raw[field];
  }
  const expected = revision(read.raw.expected_revision);
  const base = { values, revision: expected, reloadRequired: false };
  if (expected === null)
    return {
      form: {
        ...base,
        errors: { form: "This edit form is invalid. Reload the invoice before saving." },
        status: 422,
        reloadRequired: true,
      },
    };
  if (read.unknown)
    return { form: { ...base, errors: { form: "Only the invoice correction fields can be changed." }, status: 422 } };
  const parsed = validateInvoiceFields(fields);
  if (!parsed.valid) return { form: { ...base, errors: parsed.errors, status: 422 } };
  let result: InvoiceMutationResult;
  try {
    result = await edit(id, expected, parsed.value);
  } catch {
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "saved":
      return { response: saved(id) };
    case "missing":
      return { response: missing() };
    case "invalid":
      return { form: { ...base, errors: result.errors, status: 422 } };
    case "stale":
      return {
        form: {
          ...base,
          errors: {},
          status: 409,
          reloadRequired: true,
          message:
            "This invoice changed after you opened it. Your entries are retained. Reload the invoice before saving.",
        },
      };
    case "not_editable":
      return {
        form: {
          ...base,
          errors: {},
          status: 409,
          reloadRequired: true,
          message: "This invoice is no longer editable. Your entries are retained. Reload its details.",
        },
      };
    case "unavailable":
      return {
        form: {
          ...base,
          errors: {},
          status: 503,
          message: "Invoice storage is temporarily unavailable. Your entries are retained. Try again.",
        },
      };
  }
}
export async function submitInvoiceRegeneration(
  request: Request,
  userId: string | null,
  id: string,
  regenerate: Regenerate,
): Promise<RegenerationResponse> {
  const denied = boundary(request, userId, id);
  if (denied) return { response: denied };
  const failure = (status: number, message: string): RegenerationResponse => ({
    form: { status, message, reloadRequired: true },
  });
  let read;
  try {
    read = await readForm(request, ["expected_revision", "expected_contract_revision", "action"]);
  } catch {
    return failure(400, "The confirmation could not be read. Open a fresh replacement preview.");
  }
  const expected = revision(read.raw.expected_revision);
  const expectedContract = revision(read.raw.expected_contract_revision);
  if (read.unknown || expected === null || expectedContract === null || read.raw.action !== "confirm")
    return failure(422, "Confirm the replacement from a fresh invoice preview.");
  let result: InvoiceMutationResult;
  try {
    result = await regenerate(id, expected, expectedContract);
  } catch {
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "saved":
      return { response: saved(id) };
    case "missing":
      return { response: missing() };
    case "stale":
      return failure(
        409,
        "The invoice or contract changed after this preview. Nothing was replaced. Open a fresh preview before confirming.",
      );
    case "not_editable":
      return failure(409, "This invoice is no longer editable. Nothing was replaced. Reload its details.");
    case "invalid":
      return failure(422, "The replacement could not be applied. Nothing was replaced. Open a fresh preview.");
    case "unavailable":
      return failure(503, "Invoice storage is temporarily unavailable. Open a fresh preview before trying again.");
  }
}
export async function invoiceDetail(
  id: string,
  load: (id: string) => Promise<ReadResult<Invoice | null>>,
): Promise<{ status: number; invoice: Invoice | null; message: string | null }> {
  if (!isUuid(id)) return { status: 404, invoice: null, message: "Invoice not found." };
  try {
    const result = await load(id);
    if (result.kind === "unavailable")
      return { status: 503, invoice: null, message: "Invoice information is temporarily unavailable. Please retry." };
    return result.value
      ? { status: 200, invoice: result.value, message: null }
      : { status: 404, invoice: null, message: "Invoice not found." };
  } catch {
    return { status: 503, invoice: null, message: "Invoice information is temporarily unavailable. Please retry." };
  }
}
export async function regenerationPreview(
  id: string,
  loadInvoice: (id: string) => Promise<ReadResult<Invoice | null>>,
  loadContract: (id: string) => Promise<ReadResult<InsuranceContract | null>>,
): Promise<{
  status: number;
  invoice: Invoice | null;
  contract: InsuranceContract | null;
  replacement: Invoice | null;
  message: string | null;
}> {
  const detail = await invoiceDetail(id, loadInvoice);
  const invoice = detail.invoice;
  const empty = { invoice, contract: null, replacement: null };
  if (!invoice) return { ...empty, status: detail.status, message: detail.message };
  if (invoice.status !== "unapproved") return { ...empty, status: 409, message: "This invoice is no longer editable." };
  try {
    const result = await loadContract(invoice.contract_id);
    if (result.kind === "unavailable")
      return {
        ...empty,
        status: 503,
        message: "Current contract details are unavailable. No replacement can be confirmed.",
      };
    if (!result.value)
      return { ...empty, status: 404, message: "The linked contract was not found. No replacement can be confirmed." };
    return {
      status: 200,
      invoice,
      contract: result.value,
      replacement: replacementInvoice(invoice, result.value),
      message: null,
    };
  } catch {
    return {
      ...empty,
      status: 503,
      message: "Current contract details are unavailable. No replacement can be confirmed.",
    };
  }
}

export async function submitInvoiceApproval(
  request: Request,
  userId: string | null,
  id: string,
  approve: Approve,
): Promise<ApprovalResponse> {
  const denied = boundary(request, userId, id);
  if (denied) return { response: denied };
  const failure = (status: number, message: string): ApprovalResponse => ({
    form: { status, message, reloadRequired: true },
  });
  let read;
  try {
    read = await readForm(request, ["expected_revision", "action"]);
  } catch {
    return failure(400, "The confirmation could not be read. Open a fresh approval review.");
  }
  const expected = revision(read.raw.expected_revision);
  if (read.unknown || expected === null || read.raw.action !== "confirm")
    return failure(422, "Confirm approval from a fresh invoice review.");
  let result: InvoiceApprovalResult;
  try {
    result = await approve(id, expected);
  } catch {
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "approved":
    case "already_approved":
      return { response: saved(id) };
    case "not_approvable":
      return failure(409, "This invoice cannot be approved. Reload its details.");
    case "missing":
      return { response: missing() };
    case "stale":
      return failure(
        409,
        "This invoice changed after your review. Nothing was approved. Open a fresh review before confirming.",
      );
    case "invalid":
      return failure(422, "Approval could not be applied. Open a fresh invoice review.");
    case "unavailable":
      return failure(503, "Invoice storage is temporarily unavailable. Open a fresh review before trying again.");
  }
}
export async function approvalReview(
  id: string,
  loadInvoice: (id: string) => Promise<ReadResult<Invoice | null>>,
): Promise<{ status: number; invoice: Invoice | null; canApprove: boolean; message: string | null }> {
  const detail = await invoiceDetail(id, loadInvoice);
  if (!detail.invoice) return { ...detail, canApprove: false };
  if (detail.invoice.status === "approved")
    return {
      ...detail,
      canApprove: false,
      message: "This invoice is already approved. Its snapshot and original approval are unchanged.",
    };
  if (detail.invoice.status !== "unapproved")
    return {
      ...detail,
      status: 409,
      canApprove: false,
      message: "This invoice cannot be approved. Reload its details.",
    };
  return { ...detail, canApprove: true };
}

export async function submitInvoiceReplacement(
  request: Request,
  userId: string | null,
  id: string,
  replace: (id: string, revision: number) => Promise<InvoiceReplacementResult>,
): Promise<ApprovalResponse> {
  const denied = boundary(request, userId, id);
  if (denied) return { response: denied };
  const failure = (status: number, message: string): ApprovalResponse => ({
    form: { status, message, reloadRequired: true },
  });
  let read;
  try {
    read = await readForm(request, ["expected_revision", "action"]);
  } catch {
    return failure(400, "The confirmation could not be read. Open a fresh cancellation review.");
  }
  const expected = revision(read.raw.expected_revision);
  if (read.unknown || expected === null || read.raw.action !== "confirm")
    return failure(422, "Confirm cancellation and replacement from a fresh review.");
  let result: InvoiceReplacementResult;
  try {
    result = await replace(id, expected);
  } catch {
    reportReplacementFailure("callback", "unexpected_exception");
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "replaced":
      return { response: saved(result.replacementId) };
    case "missing":
      return { response: missing() };
    case "stale":
      return failure(409, "This invoice changed after your review. Open a fresh review before confirming.");
    case "not_approved":
      return failure(409, "Only an approved invoice can be cancelled and replaced. Reload its details.");
    case "invalid":
      return failure(422, "Cancellation and replacement could not be applied. Open a fresh review.");
    case "unavailable":
      return failure(503, "Invoice storage is temporarily unavailable. Reload the invoice before trying again.");
  }
}

export async function cancellationReview(
  id: string,
  loadInvoice: (id: string) => Promise<ReadResult<Invoice | null>>,
): Promise<{ status: number; invoice: Invoice | null; canReplace: boolean; message: string | null }> {
  const detail = await invoiceDetail(id, loadInvoice);
  if (!detail.invoice) return { ...detail, canReplace: false };
  const canReplace = detail.invoice.status === "approved";
  return {
    ...detail,
    status: canReplace ? 200 : 409,
    canReplace,
    message: canReplace
      ? null
      : "Only an approved invoice can be cancelled and replaced. Open its details to view history.",
  };
}
