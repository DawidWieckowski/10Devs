import astro from "@astrojs/cloudflare/entrypoints/server";
import { runInvoiceSchedule, type InvoiceScheduleEnv } from "./lib/invoices/scheduler";

export default {
  fetch: astro.fetch,
  async scheduled(
    event: { scheduledTime: number },
    env: InvoiceScheduleEnv,
    context: { waitUntil(promise: Promise<void>): void },
  ) {
    const batch = runInvoiceSchedule(event.scheduledTime, env);
    context.waitUntil(batch);
    await batch;
  },
};
