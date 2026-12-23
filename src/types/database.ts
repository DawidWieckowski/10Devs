// Generated from local Supabase; normalized to repository lint conventions.
export interface Database {
  public: {
    Tables: {
      invoices: {
        Row: {
          id: string;
          contract_id: string;
          due_date: string;
          created_at: string;
          customer_name: string;
          customer_address: string;
          customer_email: string | null;
          customer_phone: string | null;
          customer_tax_id: string | null;
          insurance_category: string;
          insured_subject: string;
          policy_number: string | null;
          payment_cycle: string;
          amount: number;
          currency: string;
          status: string;
          revision: number;
          approved_at: string | null;
          approved_by: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          replaces_invoice_id: string | null;
        };
        Insert: {
          id?: string;
          contract_id: string;
          due_date: string;
          created_at?: string;
          customer_name: string;
          customer_address: string;
          customer_email?: string | null;
          customer_phone?: string | null;
          customer_tax_id?: string | null;
          insurance_category: string;
          insured_subject: string;
          policy_number?: string | null;
          payment_cycle: string;
          amount: number;
          currency?: string;
          status?: string;
          revision?: number;
          approved_at?: string | null;
          approved_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          replaces_invoice_id?: string | null;
        };
        Update: {
          id?: string;
          contract_id?: string;
          due_date?: string;
          created_at?: string;
          customer_name?: string;
          customer_address?: string;
          customer_email?: string | null;
          customer_phone?: string | null;
          customer_tax_id?: string | null;
          insurance_category?: string;
          insured_subject?: string;
          policy_number?: string | null;
          payment_cycle?: string;
          amount?: number;
          currency?: string;
          status?: string;
          revision?: number;
          approved_at?: string | null;
          approved_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          replaces_invoice_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_contract_id_fkey";
            columns: ["contract_id"];
            isOneToOne: false;
            referencedRelation: "insurance_contracts";
            referencedColumns: ["id"];
          },
        ];
      };
      insurance_contracts: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string;
          currency: string;
          customer_address: string;
          customer_email: string | null;
          customer_name: string;
          customer_phone: string | null;
          customer_tax_id: string | null;
          end_date: string;
          id: string;
          insurance_category: string;
          insured_subject: string;
          payment_cycle: string;
          policy_number: string | null;
          revision: number;
          start_date: string;
          submission_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string;
          currency?: string;
          customer_address: string;
          customer_email?: string | null;
          customer_name: string;
          customer_phone?: string | null;
          customer_tax_id?: string | null;
          end_date: string;
          id?: string;
          insurance_category: string;
          insured_subject: string;
          payment_cycle: string;
          policy_number?: string | null;
          revision?: number;
          start_date: string;
          submission_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string;
          currency?: string;
          customer_address?: string;
          customer_email?: string | null;
          customer_name?: string;
          customer_phone?: string | null;
          customer_tax_id?: string | null;
          end_date?: string;
          id?: string;
          insurance_category?: string;
          insured_subject?: string;
          payment_cycle?: string;
          policy_number?: string | null;
          revision?: number;
          start_date?: string;
          submission_id?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_invoice_deleted: {
        Args: { invoice_id: string; expected_revision: number; delete_requested: boolean };
        Returns: string;
      };
      cancel_and_replace_invoice: {
        Args: { invoice_id: string; expected_revision: number };
        Returns: { kind: string; replacement_id?: string };
      };
      approve_invoice: {
        Args: { invoice_id: string; expected_revision: number };
        Returns: string;
      };
      edit_unapproved_invoice: {
        Args: { invoice_id: string; expected_revision: number; fields: Record<string, string | null> };
        Returns: string;
      };
      regenerate_unapproved_invoice: {
        Args: { invoice_id: string; expected_revision: number; expected_contract_revision: number };
        Returns: string;
      };
      amend_contract: {
        Args: { contract_id: string; expected_revision: number; terms: Record<string, string | null> };
        Returns: string;
      };
      match_contract_submission: {
        Args: { submission: string; terms: Record<string, string | null> };
        Returns: boolean;
      };
      generate_due_first_invoices: {
        Args: { scheduled_at: string; batch_limit?: number };
        Returns: number;
      };
      generate_due_invoices: {
        Args: { scheduled_at: string; batch_limit?: number };
        Returns: number;
      };
      contract_text_valid: {
        Args: { maximum: number; required?: boolean; value: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
