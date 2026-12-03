import astro from "@astrojs/cloudflare/entrypoints/server";
import { protectedCrmPath } from "./lib/contracts/http";
import { runInvoiceSchedule, type InvoiceScheduleEnv } from "./lib/invoices/scheduler";

export default {
  async fetch(...args: Parameters<typeof astro.fetch>) {
    const response = (await astro.fetch(...args)) as Response;
    if (!protectedCrmPath(new URL(args[0].url).pathname)) return response;
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "private, no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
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
