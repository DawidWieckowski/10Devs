import { normalizeAmount } from "../contracts/validation.js";

export const invoiceEditableFields = [
  "customer_name",
  "customer_address",
  "customer_email",
  "customer_phone",
  "customer_tax_id",
  "insurance_category",
  "insured_subject",
  "policy_number",
  "amount",
] as const;

export interface InvoiceFields {
  customer_name: string;
  customer_address: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_tax_id: string | null;
  insurance_category: string;
  insured_subject: string;
  policy_number: string | null;
  amount: string;
}
export type InvoiceErrors = Partial<Record<keyof InvoiceFields | "form", string>>;
export type InvoiceValidation = { valid: true; value: InvoiceFields } | { valid: false; errors: InvoiceErrors };

export function validInvoiceRevision(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 2147483647;
}

export function validateInvoiceFields(input: unknown): InvoiceValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { valid: false, errors: { form: "Enter invoice details." } };
  const source = input as Record<string, unknown>;
  const errors: InvoiceErrors = {};
  if (Object.keys(source).some((field) => !invoiceEditableFields.some((allowed) => allowed === field)))
    errors.form = "Only the invoice correction fields can be changed.";
  function text(field: keyof InvoiceFields, maximum: number, required = false): string | null {
    const raw = source[field];
    if (!required && (raw === undefined || raw === null)) return null;
    if (typeof raw !== "string") {
      errors[field] = "Enter text.";
      return null;
    }
    const value = raw.trim();
    if (required && !value) errors[field] = "This field is required.";
    if (Array.from(value).length > maximum || value.includes("\0"))
      errors[field] = `Use at most ${maximum} valid characters.`;
    return value || null;
  }
  const customer_name = text("customer_name", 200, true);
  const customer_address = text("customer_address", 2000, true);
  const customer_email = text("customer_email", 254);
  const customer_phone = text("customer_phone", 100);
  const customer_tax_id = text("customer_tax_id", 100);
  const insurance_category = text("insurance_category", 200, true);
  const insured_subject = text("insured_subject", 2000, true);
  const policy_number = text("policy_number", 200);
  if (customer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email))
    errors.customer_email = "Enter a valid email address.";
  const amount = normalizeAmount(source.amount);
  if (!amount) errors.amount = "Enter a positive PLN amount up to 9,999,999,999.99 with at most two decimal places.";
  if (
    Object.keys(errors).length ||
    !customer_name ||
    !customer_address ||
    !insurance_category ||
    !insured_subject ||
    !amount
  )
    return { valid: false, errors };
  return {
    valid: true,
    value: {
      customer_name,
      customer_address,
      customer_email,
      customer_phone,
      customer_tax_id,
      insurance_category,
      insured_subject,
      policy_number,
      amount,
    },
  };
}
