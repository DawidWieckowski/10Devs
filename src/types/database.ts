// Generated from local Supabase; normalized to repository lint conventions.
export interface Database {
  public: {
    Tables: {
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
          start_date?: string;
          submission_id?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      contract_text_valid: {
        Args: { maximum: number; required?: boolean; value: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
