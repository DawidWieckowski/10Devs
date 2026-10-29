import type { APIRoute } from "astro";

export const POST: APIRoute = () =>
  new Response("Public registration is disabled. Contact the administrator for access.", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
