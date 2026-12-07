import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { createContract, getContract } from "@/lib/contracts/repository";
import { submitContractCopy } from "@/lib/contracts/copy";

export const POST: APIRoute = async (context) => {
  const id = context.params.id ?? "";
  const client = createClient(context.request.headers, context.cookies);
  const result = await submitContractCopy(
    context.request,
    context.locals.user?.id ?? null,
    id,
    (value) => (client ? getContract(client, value) : Promise.resolve({ kind: "unavailable" })),
    (user, input) => (client ? createContract(client, user, input) : Promise.resolve({ kind: "unavailable" })),
  );
  if ("response" in result) return result.response;
  context.locals.contractCopy = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(
    new Request(new URL(`/contracts/${id}/copy`, context.url), { method: "GET", headers }),
  );
  return new Response(rendered.body, { status: result.form.status, headers: rendered.headers });
};
