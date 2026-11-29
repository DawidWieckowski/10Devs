import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { editInvoice } from "@/lib/invoices/repository";
import { submitInvoiceEdit } from "@/lib/invoices/http";
export const POST: APIRoute = async (context) => {
  const id = context.params.id ?? "";
  const result = await submitInvoiceEdit(
    context.request,
    context.locals.user?.id ?? null,
    id,
    (invoiceId, revision, fields) => {
      const client = createClient(context.request.headers, context.cookies);
      return client ? editInvoice(client, invoiceId, revision, fields) : Promise.resolve({ kind: "unavailable" });
    },
  );
  if (result.response) return result.response;
  context.locals.invoiceEdit = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(
    new Request(new URL("/invoices/" + id + "/edit", context.url), { method: "GET", headers }),
  );
  const responseHeaders = new Headers(rendered.headers);
  responseHeaders.set("Cache-Control", "private, no-store");
  return new Response(rendered.body, { status: result.form.status, headers: responseHeaders });
};
