import { amendmentForm, anonymousCrmResponse, contractDetail, submitContract, type ContractFormState } from "./http.js";
import type { CreateResult, InsuranceContract, ReadResult } from "./repository.js";

export function copyContractForm(source: InsuranceContract, submissionId: string): ContractFormState {
  return {
    values: { ...amendmentForm(source).values, start_date: "", submission_id: submissionId, currency: "PLN" },
    errors: {},
    status: 200,
  };
}

export async function submitContractCopy(
  request: Request,
  userId: string | null,
  sourceId: string,
  load: (id: string) => Promise<ReadResult<InsuranceContract | null>>,
  save: (userId: string, input: unknown) => Promise<CreateResult>,
): Promise<{ response: Response } | { form: ContractFormState }> {
  const headers = { "Cache-Control": "private, no-store" };
  if (!userId) return { response: anonymousCrmResponse("/api/contracts") };
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return { response: Response.json({ error: "Submit this form from this application." }, { status: 403, headers }) };
  }
  let detail;
  try {
    detail = await contractDetail(sourceId, load);
  } catch {
    return { response: Response.json({ error: "Contracts are temporarily unavailable." }, { status: 503, headers }) };
  }
  if (!detail.contract) {
    return { response: Response.json({ error: detail.message }, { status: detail.status, headers }) };
  }
  try {
    const form = await request.clone().formData();
    const allowed = Object.keys(copyContractForm(detail.contract, "").values);
    const values: ContractFormState["values"] = {};
    for (const key of allowed) {
      const entries = form.getAll(key);
      if (entries.length === 1 && typeof entries[0] === "string") values[key as keyof typeof values] = entries[0];
    }
    if (
      [...form.keys()].some((key) => !allowed.includes(key)) ||
      form
        .getAll("submission_id")
        .some((value) => typeof value === "string" && value.toLowerCase() === detail.contract?.submission_id)
    ) {
      return {
        form: {
          values,
          errors: { form: "Start a new copy. Source identity and saved metadata cannot be submitted." },
          status: 422,
        },
      };
    }
  } catch {
    return { form: { values: {}, errors: { form: "The form could not be read. Reload the copy." }, status: 422 } };
  }
  return submitContract(request, userId, save);
}
