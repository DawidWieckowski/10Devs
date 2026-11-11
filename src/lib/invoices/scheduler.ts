export interface InvoiceScheduleEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export function warsawBillingDate(scheduledTime: number): string {
  const date = new Date(scheduledTime);
  if (
    !Number.isFinite(scheduledTime) ||
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() < 1 ||
    date.getUTCFullYear() > 9999
  )
    throw new Error("Invalid invoice scheduled timestamp");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (name: string) => parts.find((value) => value.type === name)?.value ?? "";
  return [part("year").padStart(4, "0"), part("month"), part("day")].join("-");
}

export function invoiceBatchLimit(requested = 100): number {
  return Number.isFinite(requested) ? Math.max(1, Math.min(100, Math.trunc(requested))) : 100;
}

export async function generateDueFirstInvoices(
  scheduledTime: number,
  env: InvoiceScheduleEnv,
  request: typeof fetch = fetch,
  requestedLimit = 100,
): Promise<{ billingDate: string; inserted: number }> {
  const billingDate = warsawBillingDate(scheduledTime);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY?.trim())
    throw new Error("Invoice scheduler configuration missing");
  const target = new URL(env.SUPABASE_URL);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.pathname !== "/" ||
    target.search ||
    target.hash
  )
    throw new Error("Invoice scheduler URL invalid");
  const limit = invoiceBatchLimit(requestedLimit);
  const response = await request(new URL("/rest/v1/rpc/generate_due_first_invoices", target), {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ scheduled_at: new Date(scheduledTime).toISOString(), batch_limit: limit }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Invoice scheduler request failed");
  const inserted: unknown = await response.json();
  if (typeof inserted !== "number" || !Number.isInteger(inserted) || inserted < 0 || inserted > limit)
    throw new Error("Invoice scheduler result invalid");
  return { billingDate, inserted };
}

export async function runInvoiceSchedule(scheduledTime: number, env: InvoiceScheduleEnv): Promise<void> {
  try {
    const result = await generateDueFirstInvoices(scheduledTime, env);
    console.info("first_invoice_batch", { billing_date: result.billingDate, inserted: result.inserted });
  } catch {
    console.error("first_invoice_batch_failed");
    throw new Error("First invoice batch failed");
  }
}
