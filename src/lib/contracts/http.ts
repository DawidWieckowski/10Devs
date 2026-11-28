import type { CreateResult, InsuranceContract, ReadResult } from "./repository.js";
import { isUuid, type ContractErrors, type ContractInput } from "./validation.js";

export interface ContractFormState {
  values: Partial<Record<keyof ContractInput, string>>;
  errors: ContractErrors;
  message?: string;
  status: number;
}

type SubmitResult = { response: Response } | { form: ContractFormState };
type SaveContract = (userId: string, input: unknown) => Promise<CreateResult>;

export function protectedCrmPath(path: string): boolean {
  return ["/dashboard", "/contracts", "/api/contracts"].some((root) => path === root || path.startsWith(root + "/"));
}

export function anonymousCrmResponse(path: string): Response {
  const headers = { "Cache-Control": "private, no-store" };
  if (path === "/api/contracts" || path.startsWith("/api/contracts/")) {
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
  const raw: Record<string, unknown> = {};
  try {
    const form = await request.formData();
    for (const key of [
      "submission_id",
      "customer_name",
      "customer_address",
      "customer_email",
      "customer_phone",
      "customer_tax_id",
      "policy_number",
      "insurance_category",
      "insured_subject",
      "amount",
      "currency",
      "start_date",
      "end_date",
      "payment_cycle",
    ]) {
      const entries = form.getAll(key);
      if (entries.length) raw[key] = entries.length === 1 ? entries[0] : entries;
    }
  } catch {
    return {
      form: { values: {}, errors: { form: "The form could not be read. Re-enter the contract details." }, status: 422 },
    };
  }
  const values: ContractFormState["values"] = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") values[key as keyof ContractInput] = value;
  }
  let result: CreateResult;
  try {
    result = await save(userId, raw);
  } catch {
    result = { kind: "unavailable" };
  }
  if (result.kind === "success") {
    return {
      response: new Response(null, {
        status: 303,
        headers: { Location: `/contracts/${result.value.id}`, "Cache-Control": "private, no-store" },
      }),
    };
  }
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
