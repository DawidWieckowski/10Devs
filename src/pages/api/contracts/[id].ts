import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { amendContract } from "@/lib/contracts/repository";
import { submitAmendment } from "@/lib/contracts/http";

export const POST: APIRoute = async (context) => {
  const id = context.params.id ?? "";
  const result = await submitAmendment(
    context.request,
    context.locals.user?.id ?? null,
    id,
    async (contractId, revision, terms) => {
      const client = createClient(context.request.headers, context.cookies);
      return client ? amendContract(client, contractId, revision, terms) : { kind: "unavailable" };
    },
  );
  if (result.response) return result.response;
  context.locals.contractAmendment = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(
    new Request(new URL(`/contracts/${id}/edit`, context.url), { method: "GET", headers }),
  );
  return new Response(rendered.body, { status: rendered.status, headers: rendered.headers });
};
