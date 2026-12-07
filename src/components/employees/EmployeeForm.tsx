import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import type { EmployeeFormState } from "@/lib/employees/http";

export default function EmployeeForm({ state }: { state: EmployeeFormState }) {
  const [pending, setPending] = useState(false);
  const input =
    "mt-2 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";
  function submit(event: SubmitEvent<HTMLFormElement>) {
    if (pending) event.preventDefault();
    else setPending(true);
  }
  return (
    <form method="POST" action="/api/employees" className="space-y-6" onSubmit={submit} aria-busy={pending} noValidate>
      {state.errors.form && (
        <p role="alert" className="border-destructive text-foreground rounded-lg border p-4">
          {state.errors.form}
        </p>
      )}
      <div>
        <label htmlFor="employee-email" className="block font-medium">
          Employee email
        </label>
        <input
          id="employee-email"
          name="email"
          type="email"
          autoComplete="off"
          required
          maxLength={254}
          defaultValue={state.email}
          aria-invalid={Boolean(state.errors.email)}
          aria-describedby={state.errors.email ? "employee-email-error" : undefined}
          className={input}
        />
        {state.errors.email && (
          <p id="employee-email-error" className="text-foreground mt-2 text-sm">
            {state.errors.email}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="employee-password" className="block font-medium">
          Initial password
        </label>
        <input
          id="employee-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          aria-invalid={Boolean(state.errors.password)}
          aria-describedby="employee-password-hint employee-password-error"
          className={input}
        />
        <p id="employee-password-hint" className="text-muted-foreground mt-2 text-sm">
          At least 6 characters; maximum 72 UTF-8 bytes. Share privately with the employee.
        </p>
        <p id="employee-password-error" className="text-foreground mt-2 text-sm">
          {state.errors.password}
        </p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create employee"}
      </Button>
    </form>
  );
}
