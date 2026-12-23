import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { setInvoiceDeleted } from "@/lib/invoices/repository";
import { submitInvoiceDeletion } from "@/lib/invoices/http";

export const POST: APIRoute = async (context) =>
  submitInvoiceDeletion(
    context.request,
    context.locals.user?.id ?? null,
    context.params.id ?? "",
    (id, revision, requested) => {
      const client = createClient(context.request.headers, context.cookies);
      return client ? setInvoiceDeleted(client, id, revision, requested) : Promise.resolve({ kind: "unavailable" });
    },
  );
