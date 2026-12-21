// @ts-check
import { defineConfig, envField } from "astro/config";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import cloudflare from "@astrojs/cloudflare";
import sentry from "@sentry/astro/integration";

// https://astro.build/config
export default defineConfig({
  output: "server",
  session: false,
  integrations: [
    react(),
    sentry({
      enabled: { client: true, server: false },
      autoInstrumentation: { requestHandler: false },
      sourcemaps: { upload: false, injectDebugIds: false, delete: false },
      release: { create: false, finalize: false, inject: false },
      telemetry: false,
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { sourcemap: "hidden" },
  },
  adapter: cloudflare({ imageService: "passthrough" }),
  env: {
    schema: {
      PUBLIC_SENTRY_DSN: envField.string({ context: "client", access: "public", optional: true }),
      PUBLIC_SENTRY_ENVIRONMENT: envField.string({ context: "client", access: "public", optional: true }),
      PUBLIC_SENTRY_RELEASE: envField.string({ context: "client", access: "public", optional: true }),
      SUPABASE_URL: envField.string({ context: "server", access: "secret", optional: true }),
      SUPABASE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      SUPABASE_SERVICE_ROLE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
});
