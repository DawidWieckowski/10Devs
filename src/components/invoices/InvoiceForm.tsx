import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import type { InvoiceFormState } from "../../lib/invoices/http";
import type { InvoiceFields } from "../../lib/invoices/validation";

interface Props {
  id: string;
  state: InvoiceFormState;
}
const fields: {
  name: keyof InvoiceFields;
  label: string;
  maximum: number;
  required?: boolean;
  type?: string;
  multiline?: boolean;
}[] = [
  { name: "customer_name", label: "Customer name", maximum: 200, required: true },
  { name: "customer_address", label: "Postal address", maximum: 2000, required: true, multiline: true },
  { name: "customer_email", label: "Email", maximum: 254, type: "email" },
  { name: "customer_phone", label: "Phone", maximum: 100, type: "tel" },
  { name: "customer_tax_id", label: "Tax ID", maximum: 100 },
  { name: "insurance_category", label: "Insurance category", maximum: 200, required: true },
  { name: "insured_subject", label: "Insured-subject description", maximum: 2000, required: true, multiline: true },
  { name: "policy_number", label: "Policy number", maximum: 200 },
  { name: "amount", label: "Invoice amount (PLN)", maximum: 32, required: true },
];
const fieldClass =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";
export default function InvoiceForm({ id, state }: Props) {
  const [pending, setPending] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const hasErrors = Boolean(state.message) || Object.keys(state.errors).length > 0;
  const reloadRequired = state.reloadRequired || state.revision === null;
  useEffect(() => {
    if (hasErrors) summary.current?.focus();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.replace("/invoices/" + id + "/edit");
    };
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
    };
  }, [hasErrors, id]);
  return (
    <form
      method="POST"
      action={"/api/invoices/" + id}
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        if (pending || reloadRequired) {
          event.preventDefault();
          return;
        }
        setPending(true);
      }}
    >
      <input type="hidden" name="expected_revision" value={state.revision ?? ""} />
      <p className="text-muted-foreground text-sm">
        Required fields are marked *. These corrections affect this invoice only. Billing dates, currency and payment
        cycle stay unchanged.
      </p>
      {hasErrors && (
        <div
          ref={summary}
          role="alert"
          tabIndex={-1}
          aria-labelledby="invoice-errors-title"
          className="border-destructive focus-visible:ring-ring rounded-lg border p-4 outline-none focus-visible:ring-2"
        >
          <h2 id="invoice-errors-title" className="font-semibold">
            The invoice was not saved
          </h2>
          {state.message && <p className="mt-2">{state.message}</p>}
          <ul className="mt-2 list-inside list-disc">
            {Object.entries(state.errors).map(([name, message]) => (
              <li key={name}>
                {fields.some((field) => field.name === name) ? (
                  <a className="underline" href={"#" + name}>
                    {fields.find((field) => field.name === name)?.label}: {message}
                  </a>
                ) : (
                  message
                )}
              </li>
            ))}
          </ul>
          {reloadRequired && (
            <a className="mt-3 inline-block underline" href={"/invoices/" + id + "/edit"}>
              Reload invoice
            </a>
          )}
        </div>
      )}
      {fields.map((field) => {
        const error = state.errors[field.name];
        const props = {
          id: field.name,
          name: field.name,
          defaultValue: state.values[field.name] ?? "",
          maxLength: field.maximum,
          required: field.required,
          className: fieldClass,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error
            ? field.name + "-error"
            : field.name === "amount"
              ? "invoice-amount-hint"
              : undefined,
        } as const;
        return (
          <div key={field.name}>
            <label htmlFor={field.name} className="font-medium">
              {field.label}
              {field.required ? " *" : " (optional)"}
            </label>
            {field.multiline ? (
              <textarea {...props} rows={3} />
            ) : (
              <input
                {...props}
                type={field.type ?? "text"}
                inputMode={field.name === "amount" ? "decimal" : undefined}
              />
            )}
            {field.name === "amount" && (
              <p id="invoice-amount-hint" className="text-muted-foreground mt-1 text-sm">
                For example, 123.45 or 123,45. Positive PLN amount; at most two decimal places.
              </p>
            )}
            {error && (
              <p id={field.name + "-error"} className="text-destructive mt-1 text-sm">
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || reloadRequired}>
          {pending ? "Saving…" : "Save invoice changes"}
        </Button>
        <Button asChild variant="outline">
          <a href={"/invoices/" + id}>Cancel</a>
        </Button>
      </div>
    </form>
  );
}
