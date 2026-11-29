declare namespace App {
  interface Locals {
    user: import("@supabase/supabase-js").User | null;
    contractForm?: import("./lib/contracts/http").ContractFormState;
    contractAmendment?: import("./lib/contracts/http").AmendmentFormState;
  }
}
