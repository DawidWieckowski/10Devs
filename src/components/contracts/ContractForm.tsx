import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ContractFormState } from "../../lib/contracts/http";
import type { ContractInput } from "../../lib/contracts/validation";
import {
  activateDraftUser,
  clearContractDraft,
  readContractDraft,
  saveContractDraft,
  type DraftStorage,
} from "../../lib/contracts/draft";

interface Props {
  state: ContractFormState;
  userId: string;
  edit?: { id: string; revision: number | null };
  copy?: { id: string };
}
const fieldClass =
  "mt-1 w-full rounded-lg border border-white/30 bg-slate-900 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-300";
const fields: {
  name: keyof ContractInput;
  label: string;
  required?: boolean;
  type?: string;
  maximum: number;
  multiline?: boolean;
}[] = [
  { name: "customer_name", label: "Customer name", required: true, maximum: 200 },
  { name: "customer_address", label: "Postal address", required: true, maximum: 2000, multiline: true },
  { name: "customer_email", label: "Email", type: "email", maximum: 254 },
  { name: "customer_phone", label: "Phone", type: "tel", maximum: 100 },
  { name: "customer_tax_id", label: "Tax ID", maximum: 100 },
  { name: "policy_number", label: "Policy number", maximum: 200 },
  { name: "insurance_category", label: "Insurance category", required: true, maximum: 200 },
  { name: "insured_subject", label: "Insured-subject description", required: true, maximum: 2000, multiline: true },
  { name: "amount", label: "Amount per invoice (PLN)", required: true, maximum: 32 },
  { name: "start_date", label: "Start date", required: true, type: "date", maximum: 10 },
  { name: "end_date", label: "End date", required: true, type: "date", maximum: 10 },
];

function draftStorage(): DraftStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function subscribeToDraft(listener: () => void) {
  window.addEventListener("contract-draft-change", listener);
  return () => {
    window.removeEventListener("contract-draft-change", listener);
  };
}

export default function ContractForm({ state, userId, edit, copy }: Props) {
  const [pending, setPending] = useState(false);
  const editPath = edit ? `/contracts/${edit.id}/edit` : null;
  const copyPath = copy ? `/contracts/${copy.id}/copy` : null;
  const draftScope = copy?.id ?? "";
  const reloadRequired = Boolean(edit && (edit.revision === null || state.status === 409));
  const serverSubmissionId = state.values.submission_id ?? "";
  const draftSubmissionId = useCallback(
    () =>
      editPath
        ? ""
        : (readContractDraft(draftStorage(), userId, state.status >= 400, draftScope)?.submission_id ??
          serverSubmissionId),
    [editPath, serverSubmissionId, state.status, userId, draftScope],
  );
  const submissionId = useSyncExternalStore(subscribeToDraft, draftSubmissionId, () => serverSubmissionId);
  const summary = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const draftStatus = useRef<HTMLParagraphElement>(null);
  const persistDraft = useCallback(
    (form: HTMLFormElement) => {
      const values = Object.fromEntries(new FormData(form));
      const saved = saveContractDraft(draftStorage(), userId, values, draftScope);
      window.dispatchEvent(new Event("contract-draft-change"));
      if (draftStatus.current)
        draftStatus.current.textContent = saved
          ? "Draft saved in this tab."
          : "Draft storage is unavailable. Keep this page open until you save the contract.";
    },
    [userId, draftScope],
  );
  function discardDraft() {
    clearContractDraft(draftStorage(), userId, undefined, draftScope);
  }
  const hasErrors = Boolean(state.message) || Object.keys(state.errors).length > 0;
  useEffect(() => {
    if (editPath) {
      if (hasErrors) summary.current?.focus();
      function restoreEdit(event: PageTransitionEvent) {
        if (event.persisted && editPath) window.location.replace(editPath);
      }
      window.addEventListener("pageshow", restoreEdit);
      return () => {
        window.removeEventListener("pageshow", restoreEdit);
      };
    }
    const storage = draftStorage();
    activateDraftUser(storage, userId);
    window.dispatchEvent(new Event("contract-draft-change"));
    const recovered = readContractDraft(storage, userId, state.status >= 400, draftScope);
    const form = formRef.current;
    if (recovered && form) {
      for (const [name, value] of Object.entries(recovered)) {
        if (name === "submission_id") continue;
        const field = form.elements.namedItem(name);
        if (
          field instanceof window.HTMLInputElement ||
          field instanceof window.HTMLTextAreaElement ||
          field instanceof window.HTMLSelectElement
        )
          field.value = value;
      }
      if (draftStatus.current) draftStatus.current.textContent = "Draft restored from this tab.";
    } else if (state.status >= 400 && form) {
      persistDraft(form);
    } else if (!storage && draftStatus.current) {
      draftStatus.current.textContent =
        "Draft storage is unavailable. Keep this page open until you save the contract.";
    }
    if (hasErrors) summary.current?.focus();
    function resetPending(event: PageTransitionEvent) {
      // Reopen a GET form so bfcache cannot resurrect saved drafts or replay an error POST.
      if (event.persisted) {
        window.location.replace(copyPath ?? "/contracts/new");
        return;
      }
      setPending(false);
    }
    window.addEventListener("pageshow", resetPending);
    return () => {
      window.removeEventListener("pageshow", resetPending);
    };
  }, [editPath, copyPath, draftScope, hasErrors, state, userId, persistDraft]);

  return (
    <form
      ref={formRef}
      onChange={(event) => {
        if (!edit) persistDraft(event.currentTarget);
      }}
      method="POST"
      action={edit ? `/api/contracts/${edit.id}` : copy ? `/api/contracts/${copy.id}/copy` : "/api/contracts"}
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        if (pending || reloadRequired) {
          event.preventDefault();
          return;
        }
        if (!edit) persistDraft(event.currentTarget);
        setPending(true);
      }}
    >
      {edit ? (
        <input type="hidden" name="expected_revision" value={edit.revision ?? ""} />
      ) : (
        <>
          <input type="hidden" name="submission_id" value={submissionId} />
          <input type="hidden" name="currency" value="PLN" />
        </>
      )}
      <p className="text-sm text-blue-100">
        Required fields are marked *. Amount is charged on each invoice, not divided over the contract.
      </p>
      {!edit && (
        <p ref={draftStatus} role="status" className="text-sm text-blue-100">
          Your draft stays in this tab while you are signed in.
        </p>
      )}
      {hasErrors && (
        <div
          ref={summary}
          tabIndex={-1}
          role="alert"
          aria-labelledby="contract-errors-title"
          className="rounded-lg border border-red-300 bg-red-950/40 p-4 focus:outline-2 focus:outline-red-200"
        >
          <h2 id="contract-errors-title" className="font-semibold">
            The contract was not saved
          </h2>
          {state.message && <p className="mt-2">{state.message}</p>}
          <ul className="mt-2 list-inside list-disc">
            {Object.entries(state.errors).map(([name, error]) => (
              <li key={name}>
                {fields.some((field) => field.name === name) || name === "payment_cycle" ? (
                  <a href={`#${name}`} className="underline">
                    {fields.find((field) => field.name === name)?.label ?? "Payment cycle"}: {error}
                  </a>
                ) : (
                  error
                )}
              </li>
            ))}
          </ul>
          {editPath ? (
            reloadRequired && (
              <a href={editPath} className="mt-2 inline-block underline">
                Reload contract
              </a>
            )
          ) : (
            <a href={copyPath ?? "/contracts/new"} onClick={discardDraft} className="mt-2 inline-block underline">
              {copy ? "Start a new copy" : "Start a new contract"}
            </a>
          )}
        </div>
      )}
      {fields.map((field) => {
        const error = state.errors[field.name];
        const properties = {
          id: field.name,
          name: field.name,
          defaultValue: state.values[field.name] ?? "",
          required: field.required,
          maxLength: field.maximum,
          className: fieldClass,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? `${field.name}-error` : field.name === "amount" ? "amount-hint" : undefined,
        } as const;
        return (
          <div key={field.name}>
            <label htmlFor={field.name} className="font-medium">
              {field.label}
              {field.required ? " *" : " (optional)"}
            </label>
            {field.multiline ? (
              <textarea {...properties} rows={3} />
            ) : (
              <input
                {...properties}
                type={field.type ?? "text"}
                inputMode={field.name === "amount" ? "decimal" : undefined}
                min={field.type === "date" ? "0001-01-01" : undefined}
                max={field.type === "date" ? "9999-12-31" : undefined}
              />
            )}
            {field.name === "amount" && (
              <p id="amount-hint" className="mt-1 text-sm text-blue-100">
                For example, 1200.00 or 1200,00. PLN only; at most two decimal places.
              </p>
            )}
            {error && (
              <p id={`${field.name}-error`} className="mt-1 text-sm text-red-200">
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div>
        <label htmlFor="payment_cycle" className="font-medium">
          Payment cycle *
        </label>
        <select
          id="payment_cycle"
          name="payment_cycle"
          defaultValue={state.values.payment_cycle ?? "monthly"}
          required
          className={fieldClass}
          aria-invalid={state.errors.payment_cycle ? true : undefined}
          aria-describedby={state.errors.payment_cycle ? "payment_cycle-error" : undefined}
        >
          {state.values.payment_cycle && !["monthly", "semiannual", "annual"].includes(state.values.payment_cycle) && (
            <option value={state.values.payment_cycle}>Select a supported cycle</option>
          )}
          <option value="monthly">Monthly</option>
          <option value="semiannual">Semiannual</option>
          <option value="annual">Annual</option>
        </select>
        {state.errors.payment_cycle && (
          <p id="payment_cycle-error" className="mt-1 text-sm text-red-200">
            {state.errors.payment_cycle}
          </p>
        )}
      </div>
      <p className="text-sm text-blue-100">
        {edit
          ? "Start date can only change before billing begins, and the new date must be in the future. The end date is inclusive."
          : "Past and ended contracts are allowed. End date must be on or after start date."}
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <button
          type="submit"
          disabled={pending || reloadRequired}
          className="rounded-lg bg-purple-600 px-5 py-3 font-semibold hover:bg-purple-500 disabled:opacity-60"
        >
          {pending ? "Saving…" : edit ? "Save changes" : copy ? "Save copied contract" : "Save contract"}
        </button>
        {edit ? (
          <a href={`/contracts/${edit.id}`} className="underline">
            Cancel
          </a>
        ) : copy ? (
          <a href={`/contracts/${copy.id}`} onClick={discardDraft} className="underline">
            Cancel copy
          </a>
        ) : (
          <a href="/contracts/new" onClick={discardDraft} className="underline">
            Discard draft
          </a>
        )}
        <a href="/contracts" className="underline">
          Back to contracts
        </a>
      </div>
    </form>
  );
}
