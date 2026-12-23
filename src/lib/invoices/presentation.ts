import type { InsuranceContract } from "../contracts/repository.js";
import type { ReadResult } from "../contracts/repository.js";
import type { Invoice } from "./repository.js";

export type FirstInvoiceState =
  | { kind: "ready"; invoice: Invoice }
  | { kind: "pending"; dueDate: string }
  | { kind: "missing" }
  | { kind: "unavailable" };

export function firstInvoiceState(
  result: ReadResult<Invoice | null>,
  startDate: string,
  now = new Date(),
): FirstInvoiceState {
  if (result.kind === "unavailable") return { kind: "unavailable" };
  if (result.value) return { kind: "ready", invoice: result.value };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => parts.find((value) => value.type === name)?.value ?? "";
  const today = [part("year").padStart(4, "0"), part("month"), part("day")].join("-");
  return startDate > today ? { kind: "pending", dueDate: startDate } : { kind: "missing" };
}

export function invoiceEntries(invoice: Invoice): [string, string][] {
  return [
    ["Invoice ID", invoice.id],
    ["Due date", invoice.due_date],
    [
      "Status",
      invoice.status === "approved"
        ? "Approved"
        : invoice.status === "unapproved"
          ? "Unapproved"
          : invoice.status === "cancelled"
            ? "Cancelled"
            : invoice.status === "deleted"
              ? "Deleted"
              : "Unavailable",
    ],
    ["Customer name", invoice.customer_name],
    ["Postal address", invoice.customer_address],
    ["Email", invoice.customer_email ?? "Not supplied"],
    ["Phone", invoice.customer_phone ?? "Not supplied"],
    ["Tax ID", invoice.customer_tax_id ?? "Not supplied"],
    ["Insurance category", invoice.insurance_category],
    ["Insured subject", invoice.insured_subject],
    ["Policy number", invoice.policy_number ?? "Not supplied"],
    ["Payment cycle", invoice.payment_cycle],
    ["Amount", invoice.amount + " " + invoice.currency],
    ...invoiceApprovalEntries(invoice),
    ...(invoice.status === "cancelled"
      ? ([
          [
            "Cancelled at",
            invoice.cancelled_at
              ? new Date(invoice.cancelled_at).toISOString().replace("T", " ").replace("Z", " UTC")
              : "Unavailable",
          ],
          ["Cancelled by (employee reference)", invoice.cancelled_by ?? "Unavailable"],
        ] as [string, string][])
      : []),
    ...(invoice.replaces_invoice_id ? ([["Replaces invoice", invoice.replaces_invoice_id]] as [string, string][]) : []),
  ];
}

export function replacementInvoice(invoice: Invoice, contract: InsuranceContract): Invoice {
  return {
    ...invoice,
    customer_name: contract.customer_name,
    customer_address: contract.customer_address,
    customer_email: contract.customer_email,
    customer_phone: contract.customer_phone,
    customer_tax_id: contract.customer_tax_id,
    insurance_category: contract.insurance_category,
    insured_subject: contract.insured_subject,
    policy_number: contract.policy_number,
    payment_cycle: contract.payment_cycle,
    amount: contract.amount,
    currency: contract.currency,
  };
}

export function invoiceApprovalEntries(invoice: Invoice): [string, string][] {
  if (invoice.status !== "approved" && invoice.status !== "cancelled") return [];
  const timestamp = invoice.approved_at ? new Date(invoice.approved_at) : null;
  const time =
    timestamp && Number.isFinite(timestamp.getTime())
      ? timestamp.toISOString().replace("T", " ").replace("Z", " UTC")
      : "Unavailable";
  return [
    ["Approved at", time],
    ["Approved by (employee reference)", invoice.approved_by ?? "Unavailable"],
  ];
}
