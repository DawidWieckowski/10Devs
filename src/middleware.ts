import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";
import { anonymousCrmResponse, protectedCrmPath } from "@/lib/contracts/http";

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);
  context.locals.user = null;
  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      context.locals.user = user ?? null;
    } catch {
      context.locals.user = null;
    }
  }
  const protectedRoute = protectedCrmPath(context.url.pathname);
  const dashboardPage = context.url.pathname === "/dashboard" || context.url.pathname === "/dashboard/";
  if (protectedRoute && !context.locals.user && !dashboardPage) return anonymousCrmResponse(context.url.pathname);
  const response = await next();
  if (protectedRoute) response.headers.set("Cache-Control", "private, no-store");
  return response;
});
