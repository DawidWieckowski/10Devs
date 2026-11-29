export const paymentCycles = ["monthly", "semiannual", "annual"] as const;
export type PaymentCycle = (typeof paymentCycles)[number];

export interface ContractInput {
  submission_id: string;
  customer_name: string;
  customer_address: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_tax_id: string | null;
  policy_number: string | null;
  insurance_category: string;
  insured_subject: string;
  amount: string;
  currency: "PLN";
  start_date: string;
  end_date: string;
  payment_cycle: PaymentCycle;
}

export type ContractErrors = Partial<Record<keyof ContractInput | "form", string>>;
export type ContractTerms = Omit<ContractInput, "submission_id" | "currency">;
export type ValidationResult = { valid: true; value: ContractInput } | { valid: false; errors: ContractErrors };
type TermsResult = { valid: true; value: ContractTerms } | { valid: false; errors: ContractErrors };

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
}

export function normalizeAmount(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(text)) return null;
  const [rawWhole, fraction = ""] = text.replace(",", ".").split(".");
  const whole = rawWhole.replace(/^0+(?=\d)/, "");
  if (whole.length > 10) return null;
  const normalized = `${whole}.${fraction.padEnd(2, "0")}`;
  return normalized === "0.00" ? null : normalized;
}

export function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function validateContractTerms(input: unknown): TermsResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { valid: false, errors: { form: "Enter contract details." } };
  }
  const source = input as Record<string, unknown>;
  const errors: ContractErrors = {};
  function text(field: keyof ContractInput, maximum: number, required = false): string | null {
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
  const insurance_category = text("insurance_category", 200, true);
  const insured_subject = text("insured_subject", 2000, true);
  const policy_number = text("policy_number", 200);
  const customer_email = text("customer_email", 254);
  const customer_phone = text("customer_phone", 100);
  const customer_tax_id = text("customer_tax_id", 100);
  if (customer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email))
    errors.customer_email = "Enter a valid email address.";
  const amount = normalizeAmount(source.amount);
  if (!amount) errors.amount = "Enter a positive PLN amount up to 9,999,999,999.99 with at most two decimal places.";
  const startDate = calendarDate(source.start_date) ? source.start_date : null;
  const endDate = calendarDate(source.end_date) ? source.end_date : null;
  if (!startDate) errors.start_date = "Enter a valid start date.";
  if (!endDate) errors.end_date = "Enter a valid end date.";
  if (startDate && endDate && endDate < startDate) errors.end_date = "End date must be on or after start date.";
  const cycle = source.payment_cycle;
  if (cycle !== "monthly" && cycle !== "semiannual" && cycle !== "annual")
    errors.payment_cycle = "Select a supported payment cycle.";
  if (
    Object.keys(errors).length ||
    !customer_name ||
    !customer_address ||
    !insurance_category ||
    !insured_subject ||
    !amount ||
    !startDate ||
    !endDate ||
    (cycle !== "monthly" && cycle !== "semiannual" && cycle !== "annual")
  ) {
    return { valid: false, errors };
  }
  return {
    valid: true,
    value: {
      customer_name,
      customer_address,
      customer_email,
      customer_phone,
      customer_tax_id,
      policy_number,
      insurance_category,
      insured_subject,
      amount,
      start_date: startDate,
      end_date: endDate,
      payment_cycle: cycle,
    },
  };
}

export function validateContract(input: unknown): ValidationResult {
  const parsed = validateContractTerms(input);
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { valid: false, errors: { form: "Enter contract details." } };
  }
  const { submission_id, currency } = input as Record<string, unknown>;
  const errors: ContractErrors = parsed.valid ? {} : parsed.errors;
  if (!isUuid(submission_id)) errors.submission_id = "Start a new contract submission.";
  if (currency !== undefined && currency !== "PLN") errors.currency = "Currency must be PLN.";
  if (!parsed.valid || !isUuid(submission_id) || Object.keys(errors).length) return { valid: false, errors };
  return { valid: true, value: { ...parsed.value, submission_id: submission_id.toLowerCase(), currency: "PLN" } };
}
