import { isAdministrator, type EmployeeIdentity } from "./authorization.js";

export interface EmployeeFormState {
  email: string;
  errors: { email?: string; password?: string; form?: string };
  status: number;
}
export type ProvisionResult = "created" | "duplicate" | "unavailable";
export interface EmployeeInput {
  email: string;
  password: string;
}
const headers = { "Cache-Control": "private, no-store" };

export async function submitEmployee(
  request: Request,
  user: EmployeeIdentity | null,
  provision: (input: EmployeeInput) => Promise<ProvisionResult>,
): Promise<{ response: Response } | { form: EmployeeFormState }> {
  if (!user) return { response: Response.json({ error: "Sign in to access the CRM." }, { status: 401, headers }) };
  if (!isAdministrator(user)) {
    return { response: Response.json({ error: "Administrator access required." }, { status: 403, headers }) };
  }
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return { response: Response.json({ error: "Submit this form from this application." }, { status: 403, headers }) };
  }
  const form: EmployeeFormState = { email: "", errors: {}, status: 422 };
  let fields: FormData;
  try {
    fields = await request.formData();
  } catch {
    form.errors.form = "The form could not be read. Re-enter the account details.";
    return { form };
  }
  if ([...fields.keys()].some((key) => key !== "email" && key !== "password")) {
    form.errors.form = "This form is invalid. Reload the employee form.";
    return { form };
  }
  const emails = fields.getAll("email");
  const passwords = fields.getAll("password");
  const email = emails.length === 1 && typeof emails[0] === "string" ? emails[0].trim().toLowerCase() : "";
  const password = passwords.length === 1 && typeof passwords[0] === "string" ? passwords[0] : "";
  form.email = email.slice(0, 254);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    form.errors.email = "Enter one valid email address (maximum 254 characters).";
  }
  if (password.length < 6 || new TextEncoder().encode(password).length > 72) {
    form.errors.password = "Enter one password with at least 6 characters and at most 72 UTF-8 bytes.";
  }
  if (Object.keys(form.errors).length) return { form };
  let result: ProvisionResult;
  try {
    result = await provision({ email, password });
  } catch {
    result = "unavailable";
  }
  if (result === "created") {
    return { response: new Response(null, { status: 303, headers: { ...headers, Location: "/employees?created=1" } }) };
  }
  form.status = result === "duplicate" ? 409 : 503;
  form.errors.form =
    result === "duplicate"
      ? "An account with this email already exists. Its access and password have not changed."
      : "Account creation is temporarily unavailable. Check whether the account was created before retrying.";
  return { form };
}
