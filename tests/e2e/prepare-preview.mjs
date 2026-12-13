// Only the generated preview copy receives disposable bindings; root env files stay intact.
import { writeFileSync, existsSync } from "node:fs";
if (!existsSync("dist/server/wrangler.json")) throw new Error("Build the app before preparing E2E preview");
const target = new URL(process.env.SUPABASE_URL ?? "");
if (
  target.protocol !== "http:" ||
  !["127.0.0.1", "localhost"].includes(target.hostname) ||
  target.pathname !== "/" ||
  target.username ||
  target.password ||
  target.search ||
  target.hash ||
  process.env.E2E_DISPOSABLE !== "1" ||
  !process.env.SUPABASE_KEY
)
  throw new Error("Local E2E bindings required");
writeFileSync(
  "dist/server/.dev.vars",
  [`SUPABASE_URL=${target.origin}`, `SUPABASE_KEY=${process.env.SUPABASE_KEY}`, ""].join("\n"),
);
