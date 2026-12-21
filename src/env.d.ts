declare namespace App {
  interface Locals {
    user: import("@supabase/supabase-js").User | null;
    employeeForm?: import("./lib/employees/http").EmployeeFormState;
    contractForm?: import("./lib/contracts/http").ContractFormState;
    contractCopy?: import("./lib/contracts/http").ContractFormState;
    invoiceEdit?: import("./lib/invoices/http").InvoiceFormState;
    invoiceReplacement?: import("./lib/invoices/http").InvoiceApprovalState;
    invoiceApproval?: import("./lib/invoices/http").InvoiceApprovalState;
    invoiceRegeneration?: import("./lib/invoices/http").InvoiceRegenerationState;
    contractAmendment?: import("./lib/contracts/http").AmendmentFormState;
  }
}

declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
