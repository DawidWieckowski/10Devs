import * as Sentry from "@sentry/astro";
import { PUBLIC_SENTRY_DSN, PUBLIC_SENTRY_ENVIRONMENT, PUBLIC_SENTRY_RELEASE } from "astro:env/client";
import { sentryEnvironment, sentryPrivacy } from "./src/lib/observability/sentry-privacy";

const environment = sentryEnvironment(PUBLIC_SENTRY_ENVIRONMENT, import.meta.env.PROD);

Sentry.init({
  dsn: PUBLIC_SENTRY_DSN,
  enabled: Boolean(PUBLIC_SENTRY_DSN),
  environment,
  ...sentryPrivacy("browser", environment, PUBLIC_SENTRY_RELEASE),
  transportOptions: { fetchOptions: { credentials: "omit", referrerPolicy: "no-referrer" } },
  integrations: (defaults) => [
    ...defaults.filter((integration) => !["BrowserSession", "ConversationId"].includes(integration.name)),
    Sentry.browserTracingIntegration(),
    Sentry.captureConsoleIntegration({ levels: ["warn", "error"] }),
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
  ],
});
