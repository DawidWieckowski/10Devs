import type { APIRoute } from "astro";
import { submitEmployee } from "@/lib/employees/http";
import { provisionEmployee } from "@/lib/employees/service";

export const POST: APIRoute = async (context) => {
  const result = await submitEmployee(context.request, context.locals.user, provisionEmployee);
  if ("response" in result) return result.response;
  context.locals.employeeForm = result.form;
  const headers = new Headers(context.request.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  const rendered = await context.rewrite(new Request(new URL("/employees", context.url), { method: "GET", headers }));
  return new Response(rendered.body, { status: result.form.status, headers: rendered.headers });
};
