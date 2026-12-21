import { defineMiddleware } from "astro:middleware";
import type { APIContext, MiddlewareNext } from "astro";
import { createClient } from "@/lib/supabase";
import { anonymousCrmResponse, protectedCrmPath } from "@/lib/contracts/http";
import { env } from "cloudflare:workers";
import * as Sentry from "@sentry/cloudflare";
import { wrapRequestHandler } from "@sentry/cloudflare/request";
import { sentryEnvironment, sentryPrivacy } from "@/lib/observability/sentry-privacy";

Sentry.setAsyncLocalStorageAsyncContextStrategy();

async function authenticateAndDispatch(context: APIContext, next: MiddlewareNext): Promise<Response> {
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
}

export const onRequest = defineMiddleware((context, next) => {
  const bindings = env;
  const dsn = typeof bindings.PUBLIC_SENTRY_DSN === "string" ? bindings.PUBLIC_SENTRY_DSN : undefined;
  if (!dsn) return authenticateAndDispatch(context, next);
  const environment = sentryEnvironment(bindings.SENTRY_ENVIRONMENT, import.meta.env.PROD);
  const release = typeof bindings.SENTRY_RELEASE === "string" ? bindings.SENTRY_RELEASE : undefined;
  return wrapRequestHandler(
    {
      options: {
        dsn,
        environment,
        ...sentryPrivacy("server", environment, release),
        integrations: [
          Sentry.captureConsoleIntegration({ levels: ["warn", "error"] }),
          Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
        ],
      },
      request: context.request,
      context: context.locals.cfContext,
    },
    () => Sentry.withScope(() => authenticateAndDispatch(context, next)),
  );
});
