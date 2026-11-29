import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { regenerateInvoice } from "@/lib/invoices/repository";
import { submitInvoiceRegeneration } from "@/lib/invoices/http";
export const POST: APIRoute = async (context) => {
  const id = context.params.id ?? "";
  const result = await submitInvoiceRegeneration(
    context.request,
    context.locals.user?.id ?? null,
    id,
    (invoiceId, revision, contractRevision) => {
      const client = createClient(context.request.headers, context.cookies);
      return client
        ? regenerateInvoice(client, invoiceId, revision, contractRevision)
        : Promise.resolve({ kind: "unavailable" });
    },
  );
  if (result.response) return result.response;
  context.locals.invoiceRegeneration = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(
    new Request(new URL("/invoices/" + id + "/regenerate", context.url), { method: "GET", headers }),
  );
  const responseHeaders = new Headers(rendered.headers);
  responseHeaders.set("Cache-Control", "private, no-store");
  return new Response(rendered.body, { status: result.form.status, headers: responseHeaders });
};
