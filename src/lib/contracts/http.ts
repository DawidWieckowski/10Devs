import type { AmendmentResult, CreateResult, InsuranceContract, ReadResult } from "./repository.js";
import {
  isUuid,
  validateContractTerms,
  type ContractErrors,
  type ContractInput,
  type ContractTerms,
} from "./validation.js";

export interface ContractFormState {
  values: Partial<Record<keyof ContractInput, string>>;
  errors: ContractErrors;
  message?: string;
  status: number;
}

type SubmitResult = { response: Response } | { form: ContractFormState };
type SaveContract = (userId: string, input: unknown) => Promise<CreateResult>;

export interface AmendmentFormState extends ContractFormState {
  revision: number | null;
}

type AmendmentResponse = { response: Response; form?: never } | { form: AmendmentFormState; response?: never };
type SaveAmendment = (id: string, revision: number, terms: ContractTerms) => Promise<AmendmentResult>;

const termsFields = [
  "customer_name",
  "customer_address",
  "customer_email",
  "customer_phone",
  "customer_tax_id",
  "policy_number",
  "insurance_category",
  "insured_subject",
  "amount",
  "start_date",
  "end_date",
  "payment_cycle",
] as const satisfies readonly (keyof ContractTerms)[];

async function readContractForm(request: Request, fields: readonly string[]) {
  const form = await request.formData();
  const raw: Record<string, unknown> = {};
  const values: ContractFormState["values"] = {};
  for (const key of fields) {
    const entries = form.getAll(key);
    if (entries.length === 0) continue;
    const entry = entries.length === 1 ? entries[0] : entries;
    raw[key] = entry;
    if (key !== "expected_revision" && typeof entry === "string") values[key as keyof ContractInput] = entry;
  }
  return { raw, values };
}

function savedContract(id: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `/contracts/${id}`, "Cache-Control": "private, no-store" },
  });
}

export function protectedCrmPath(path: string): boolean {
  return [
    "/dashboard",
    "/contracts",
    "/api/contracts",
    "/invoices",
    "/api/invoices",
    "/employees",
    "/api/employees",
  ].some((root) => path === root || path.startsWith(root + "/"));
}

export function anonymousCrmResponse(path: string): Response {
  const headers = { "Cache-Control": "private, no-store" };
  if (
    ["/api/contracts", "/api/invoices", "/api/employees"].some((root) => path === root || path.startsWith(root + "/"))
  ) {
    return Response.json({ error: "Sign in to access the CRM." }, { status: 401, headers });
  }
  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sign in required</title></head><body><main><h1>Sign in required</h1><p>Sign in to access the CRM.</p><a href="/auth/signin">Sign in</a></main></body></html>',
    { status: 401, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
  );
}

export async function submitContract(
  request: Request,
  userId: string | null,
  save: SaveContract,
): Promise<SubmitResult> {
  if (!userId) return { response: anonymousCrmResponse("/api/contracts") };
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return { response: Response.json({ error: "Submit this form from this application." }, { status: 403 }) };
  }
  let fields;
  try {
    fields = await readContractForm(request, ["submission_id", "currency", ...termsFields]);
  } catch {
    return {
      form: { values: {}, errors: { form: "The form could not be read. Re-enter the contract details." }, status: 422 },
    };
  }
  const { raw, values } = fields;
  let result: CreateResult;
  try {
    result = await save(userId, raw);
  } catch {
    result = { kind: "unavailable" };
  }
  if (result.kind === "success") return { response: savedContract(result.value.id) };
  if (result.kind === "invalid") return { form: { values, errors: result.errors, status: 422 } };
  if (result.kind === "conflict") {
    return {
      form: {
        values,
        errors: {},
        message:
          "This submission was already saved with different details. Reopen the original contract or start a new contract; it has not been overwritten.",
        status: 409,
      },
    };
  }
  return {
    form: {
      values,
      errors: {},
      message:
        "Contract storage is temporarily unavailable. Your entries are retained. Retry this save without starting a new form.",
      status: 503,
    },
  };
}

export async function submitAmendment(
  request: Request,
  userId: string | null,
  id: string,
  save: SaveAmendment,
): Promise<AmendmentResponse> {
  if (!userId) return { response: anonymousCrmResponse("/api/contracts") };
  const headers = { "Cache-Control": "private, no-store" };
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return { response: Response.json({ error: "Submit this form from this application." }, { status: 403, headers }) };
  }
  const notFound = () => Response.json({ error: "Contract not found." }, { status: 404, headers });
  if (!isUuid(id)) return { response: notFound() };

  let fields;
  try {
    fields = await readContractForm(request, [...termsFields, "expected_revision"]);
  } catch {
    return {
      form: {
        values: {},
        errors: { form: "The form could not be read. Reload the edit form." },
        revision: null,
        status: 400,
      },
    };
  }
  const { raw, values } = fields;
  const submittedRevision = raw.expected_revision;
  const revision =
    typeof submittedRevision === "string" && /^\d{1,10}$/.test(submittedRevision)
      ? Number(submittedRevision)
      : Number.NaN;
  const parsed = validateContractTerms(raw);
  if (!Number.isInteger(revision) || revision > 2147483647) {
    return {
      form: {
        values,
        errors: { form: "This edit form is invalid. Reload the contract." },
        revision: null,
        status: 422,
      },
    };
  }
  if (!parsed.valid) return { form: { values, errors: parsed.errors, revision, status: 422 } };

  let result: AmendmentResult;
  try {
    result = await save(id, revision, parsed.value);
  } catch {
    result = { kind: "unavailable" };
  }
  switch (result.kind) {
    case "saved":
      return { response: savedContract(id) };
    case "missing":
      return { response: notFound() };
    case "stale":
      return {
        form: {
          values,
          errors: {},
          revision,
          status: 409,
          message: "This contract was changed after you opened it. Reload the contract before saving.",
        },
      };
    case "start_locked":
      return {
        form: {
          values,
          errors: {
            start_date: "The start date can only change before billing begins, and the new date must be in the future.",
          },
          revision,
          status: 422,
        },
      };
    case "invalid":
      return {
        form: { values, errors: { form: "Review the contract details and try again." }, revision, status: 422 },
      };
    case "unavailable":
      return {
        form: {
          values,
          errors: {},
          revision,
          status: 503,
          message: "Contract storage is temporarily unavailable. Your entries are retained. Try again.",
        },
      };
  }
}

export function amendmentForm(contract: InsuranceContract): AmendmentFormState {
  const values: ContractFormState["values"] = {};
  for (const field of termsFields) values[field] = contract[field] ?? "";
  return { values, errors: {}, revision: contract.revision, status: 200 };
}

export async function contractDetail(
  id: string,
  load: (id: string) => Promise<ReadResult<InsuranceContract | null>>,
): Promise<{ status: number; contract: InsuranceContract | null; message: string | null }> {
  if (!isUuid(id)) return { status: 404, contract: null, message: "Contract not found." };
  const result = await load(id);
  if (result.kind === "unavailable")
    return { status: 503, contract: null, message: "Contracts are temporarily unavailable. Please retry." };
  if (!result.value) return { status: 404, contract: null, message: "Contract not found." };
  return { status: 200, contract: result.value, message: null };
}

export function contractReference(contract: Pick<InsuranceContract, "id" | "policy_number">): string {
  return contract.policy_number ?? `CRM-${contract.id}`;
}
