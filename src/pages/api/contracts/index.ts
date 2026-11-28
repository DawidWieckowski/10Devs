import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { createContract } from "@/lib/contracts/repository";
import { submitContract } from "@/lib/contracts/http";

export const POST: APIRoute = async (context) => {
  const result = await submitContract(context.request, context.locals.user?.id ?? null, async (userId, input) => {
    const client = createClient(context.request.headers, context.cookies);
    return client ? createContract(client, userId, input) : { kind: "unavailable" };
  });
  if ("response" in result) return result.response;
  context.locals.contractForm = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(
    new Request(new URL("/contracts/new", context.url), { method: "GET", headers }),
  );
  return new Response(rendered.body, { status: result.form.status, headers: rendered.headers });
};
