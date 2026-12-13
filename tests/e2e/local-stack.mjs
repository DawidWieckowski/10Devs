// Explicit local-only provisioning; never connects to the retained development stack.
import { execFileSync } from "node:child_process";
import { Buffer } from "node:buffer";
import { randomBytes, createHmac } from "node:crypto";
import { mkdirSync, writeFileSync, readdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
const session = process.env.AO_SESSION_ID;
if (!session || !/^[a-z0-9-]+$/.test(session)) throw new Error("AO_SESSION_ID required");
const project = `${session}-e2e`;
const directory = join(tmpdir(), project);
mkdirSync(directory, { recursive: true });
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
const name = (kind) => `supabase_${kind}_${project}`;
function stopOwned() {
  const present = [];
  for (const kind of ["kong", "rest", "auth", "db"]) {
    if (!docker("container", "ls", "-a", "--filter", `name=^${name(kind)}$`, "--format", "{{.Names}}").trim()) continue;
    const [container] = JSON.parse(docker("inspect", name(kind)));
    if (container.Config.Labels["ao.session"] !== session) throw new Error("Container ownership mismatch");
    present.push(name(kind));
  }
  const networkExists = Boolean(
    docker("network", "ls", "--filter", `name=^${project}$`, "--format", "{{.Name}}").trim(),
  );
  if (networkExists) {
    const [network] = JSON.parse(docker("network", "inspect", project));
    if (network.Labels["ao.session"] !== session) throw new Error("Network ownership mismatch");
  }
  for (const container of present) docker("rm", "-f", "--volumes", container);
  if (networkExists) docker("network", "rm", project);
}
if (process.argv[2] === "stop") {
  stopOwned();
  console.log("Owned disposable stack removed");
  process.exit();
}
if (existsSync(".env.e2e") && !/^E2E_STACK_PROJECT=/m.test(readFileSync(".env.e2e", "utf8")))
  throw new Error("Existing unrelated .env.e2e must be preserved");
if (existsSync(".env.e2e") && !readFileSync(".env.e2e", "utf8").split(/\r?\n/).includes(`E2E_STACK_PROJECT=${project}`))
  throw new Error("Existing E2E bindings belong to another session");
const secret = randomBytes(40).toString("hex");
const password = randomBytes(24).toString("hex");
const token = (role) => {
  const body = [
    { alg: "HS256", typ: "JWT" },
    { role, iss: "supabase", exp: Math.floor(Date.now() / 1000) + 86400 },
  ]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
};
const anon = token("anon"),
  service = token("service_role");
docker("network", "create", "--label", `ao.session=${session}`, project);
try {
  function run(kind, image, env, extra = []) {
    const file = join(directory, `${kind}.env`);
    writeFileSync(
      file,
      Object.entries(env)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
    );
    docker(
      "run",
      "-d",
      "--name",
      name(kind),
      "--label",
      `ao.session=${session}`,
      "--network",
      project,
      "--env-file",
      file,
      ...extra,
      image,
    );
  }
  run("db", "public.ecr.aws/supabase/postgres:17.6.1.167", {
    POSTGRES_PASSWORD: password,
    JWT_SECRET: secret,
    POSTGRES_DB: "postgres",
  });
  for (let attempt = 0; ; attempt++) {
    try {
      docker("exec", name("db"), "pg_isready", "-h", "127.0.0.1", "-U", "postgres");
      break;
    } catch {
      if (attempt > 60) throw new Error("DB readiness failed");
      await delay(500);
    }
  }
  // The fresh image creates Supabase roles and schemas. Set only this new stack's role passwords.
  docker(
    "exec",
    name("db"),
    "psql",
    "-U",
    "supabase_admin",
    "-d",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    `ALTER ROLE authenticator WITH PASSWORD '${password}'; ALTER ROLE supabase_auth_admin WITH PASSWORD '${password}';`,
  );
  run("auth", "public.ecr.aws/supabase/gotrue:v2.196.0", {
    GOTRUE_API_HOST: "0.0.0.0",
    GOTRUE_API_PORT: "9999",
    API_EXTERNAL_URL: "http://127.0.0.1:55341",
    GOTRUE_SITE_URL: "http://localhost:4321",
    GOTRUE_DB_DRIVER: "postgres",
    GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@${name("db")}:5432/postgres`,
    GOTRUE_JWT_SECRET: secret,
    GOTRUE_JWT_AUD: "authenticated",
    GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated",
    GOTRUE_JWT_ADMIN_ROLES: "service_role",
    GOTRUE_MAILER_AUTOCONFIRM: "true",
    GOTRUE_DISABLE_SIGNUP: "true",
    GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
    GOTRUE_SMTP_HOST: "127.0.0.1",
    GOTRUE_SMTP_PORT: "1",
  });
  for (let attempt = 0; ; attempt++) {
    try {
      docker(
        "exec",
        name("db"),
        "psql",
        "-U",
        "supabase_admin",
        "-d",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        "SELECT id FROM auth.users LIMIT 0",
      );
      break;
    } catch {
      if (attempt > 60) throw new Error("Auth schema readiness failed");
      await delay(500);
    }
  }
  for (const file of readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    execFileSync(
      "docker",
      ["exec", "-i", name("db"), "psql", "-U", "supabase_admin", "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
      { input: readFileSync(join("supabase/migrations", file)), stdio: ["pipe", "ignore", "pipe"] },
    );
  }
  run("rest", "public.ecr.aws/supabase/postgrest:v16.2", {
    PGRST_DB_URI: `postgres://authenticator:${password}@${name("db")}:5432/postgres`,
    PGRST_DB_SCHEMAS: "public",
    PGRST_DB_ANON_ROLE: "anon",
    PGRST_JWT_SECRET: secret,
  });
  const kong = `_format_version: "1.1"\nservices:\n  - name: auth\n    url: http://${name("auth")}:9999/\n    routes:\n      - name: auth\n        paths: [/auth/v1/]\n        strip_path: true\n  - name: rest\n    url: http://${name("rest")}:3000/\n    routes:\n      - name: rest\n        paths: [/rest/v1/]\n        strip_path: true\n`;
  writeFileSync(join(directory, "kong.yml"), kong);
  run(
    "kong",
    "public.ecr.aws/supabase/kong:2.8.1",
    {
      KONG_DATABASE: "off",
      KONG_DECLARATIVE_CONFIG: "/config/kong.yml",
      KONG_DNS_ORDER: "LAST,A,CNAME",
      KONG_NGINX_WORKER_PROCESSES: "1",
    },
    [
      "-p",
      "127.0.0.1:55341:8000",
      "--mount",
      `type=bind,source=${resolve(directory, "kong.yml")},target=/config/kong.yml,readonly`,
    ],
  );
  const env = `SUPABASE_URL=http://127.0.0.1:55341\nSUPABASE_KEY=${anon}\nSUPABASE_SERVICE_ROLE_KEY=${service}\nE2E_STACK_PROJECT=${project}\nE2E_DISPOSABLE=1\n`;
  writeFileSync(".env.e2e", env);
  console.log(`Fresh labelled disposable stack ${project}; ignored runtime files written`);
} catch (error) {
  stopOwned();
  throw error;
}
