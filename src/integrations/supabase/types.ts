export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          assigned_dispatcher_id: string
          created_at: string
          description: string | null
          id: string
          load_id: string | null
          type: string
        }
        Insert: {
          assigned_dispatcher_id: string
          created_at?: string
          description?: string | null
          id?: string
          load_id?: string | null
          type: string
        }
        Update: {
          assigned_dispatcher_id?: string
          created_at?: string
          description?: string | null
          id?: string
          load_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_accounting: {
        Row: {
          ach_account: string | null
          ach_routing: string | null
          bank_name: string | null
          carrier_id: string
          credit_limit: number | null
          factoring_company: string | null
          factoring_email: string | null
          factoring_phone: string | null
          notes: string | null
          payment_terms: string | null
          quick_pay_eligible: boolean | null
          remittance_email: string | null
          updated_at: string
        }
        Insert: {
          ach_account?: string | null
          ach_routing?: string | null
          bank_name?: string | null
          carrier_id: string
          credit_limit?: number | null
          factoring_company?: string | null
          factoring_email?: string | null
          factoring_phone?: string | null
          notes?: string | null
          payment_terms?: string | null
          quick_pay_eligible?: boolean | null
          remittance_email?: string | null
          updated_at?: string
        }
        Update: {
          ach_account?: string | null
          ach_routing?: string | null
          bank_name?: string | null
          carrier_id?: string
          credit_limit?: number | null
          factoring_company?: string | null
          factoring_email?: string | null
          factoring_phone?: string | null
          notes?: string | null
          payment_terms?: string | null
          quick_pay_eligible?: boolean | null
          remittance_email?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_accounting_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: true
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          carrier_id: string
          created_at: string
          field_changed: string | null
          id: string
          new_value: string | null
          old_value: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          carrier_id: string
          created_at?: string
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          carrier_id?: string
          created_at?: string
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_audit_log_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_comments: {
        Row: {
          attachment_path: string | null
          author_user_id: string | null
          body: string
          carrier_id: string
          created_at: string
          id: string
          pinned: boolean
          sentiment: string | null
          tag: string | null
        }
        Insert: {
          attachment_path?: string | null
          author_user_id?: string | null
          body: string
          carrier_id: string
          created_at?: string
          id?: string
          pinned?: boolean
          sentiment?: string | null
          tag?: string | null
        }
        Update: {
          attachment_path?: string | null
          author_user_id?: string | null
          body?: string
          carrier_id?: string
          created_at?: string
          id?: string
          pinned?: boolean
          sentiment?: string | null
          tag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_comments_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_compliance_logs: {
        Row: {
          carrier_id: string
          check_type: string
          checked_by: string | null
          created_at: string
          id: string
          note: string | null
          status: string
        }
        Insert: {
          carrier_id: string
          check_type: string
          checked_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          status?: string
        }
        Update: {
          carrier_id?: string
          check_type?: string
          checked_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_compliance_logs_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_contacts: {
        Row: {
          carrier_id: string
          created_at: string
          email: string | null
          extension: string | null
          id: string
          name: string
          phone: string | null
          role: string | null
        }
        Insert: {
          carrier_id: string
          created_at?: string
          email?: string | null
          extension?: string | null
          id?: string
          name: string
          phone?: string | null
          role?: string | null
        }
        Update: {
          carrier_id?: string
          created_at?: string
          email?: string | null
          extension?: string | null
          id?: string
          name?: string
          phone?: string | null
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_contacts_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_documents: {
        Row: {
          carrier_id: string
          created_at: string
          expires_at: string | null
          file_name: string | null
          file_path: string
          id: string
          type: string
          uploaded_by: string | null
        }
        Insert: {
          carrier_id: string
          created_at?: string
          expires_at?: string | null
          file_name?: string | null
          file_path: string
          id?: string
          type: string
          uploaded_by?: string | null
        }
        Update: {
          carrier_id?: string
          created_at?: string
          expires_at?: string | null
          file_name?: string | null
          file_path?: string
          id?: string
          type?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_documents_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_insurance: {
        Row: {
          agent_email: string | null
          agent_name: string | null
          agent_phone: string | null
          carrier_id: string
          coverage_amount: number | null
          coverage_type: string
          created_at: string
          expires_at: string | null
          id: string
          policy_number: string | null
          provider: string | null
        }
        Insert: {
          agent_email?: string | null
          agent_name?: string | null
          agent_phone?: string | null
          carrier_id: string
          coverage_amount?: number | null
          coverage_type?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          policy_number?: string | null
          provider?: string | null
        }
        Update: {
          agent_email?: string | null
          agent_name?: string | null
          agent_phone?: string | null
          carrier_id?: string
          coverage_amount?: number | null
          coverage_type?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          policy_number?: string | null
          provider?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_insurance_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_payments: {
        Row: {
          amount: number
          balance: number | null
          carrier_id: string | null
          carrier_invoice_number: string | null
          created_at: string
          created_by: string | null
          delivery_date: string | null
          dispatcher_id: string | null
          docs_bol: boolean
          docs_invoice: boolean
          docs_pod: boolean
          docs_ratecon: boolean
          due_date: string | null
          factoring_company_id: string | null
          hold_reason: string | null
          id: string
          internal_notes: string | null
          invoice_received_date: string | null
          load_id: string | null
          notes: string | null
          paid_amount: number
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          quick_pay: boolean
          scheduled_for: string | null
          status: Database["public"]["Enums"]["carrier_payment_status"]
          terms_days: number
          updated_at: string
        }
        Insert: {
          amount?: number
          balance?: number | null
          carrier_id?: string | null
          carrier_invoice_number?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          dispatcher_id?: string | null
          docs_bol?: boolean
          docs_invoice?: boolean
          docs_pod?: boolean
          docs_ratecon?: boolean
          due_date?: string | null
          factoring_company_id?: string | null
          hold_reason?: string | null
          id?: string
          internal_notes?: string | null
          invoice_received_date?: string | null
          load_id?: string | null
          notes?: string | null
          paid_amount?: number
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          quick_pay?: boolean
          scheduled_for?: string | null
          status?: Database["public"]["Enums"]["carrier_payment_status"]
          terms_days?: number
          updated_at?: string
        }
        Update: {
          amount?: number
          balance?: number | null
          carrier_id?: string | null
          carrier_invoice_number?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          dispatcher_id?: string | null
          docs_bol?: boolean
          docs_invoice?: boolean
          docs_pod?: boolean
          docs_ratecon?: boolean
          due_date?: string | null
          factoring_company_id?: string | null
          hold_reason?: string | null
          id?: string
          internal_notes?: string | null
          invoice_received_date?: string | null
          load_id?: string | null
          notes?: string | null
          paid_amount?: number
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          quick_pay?: boolean
          scheduled_for?: string | null
          status?: Database["public"]["Enums"]["carrier_payment_status"]
          terms_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_payments_factoring_company_id_fkey"
            columns: ["factoring_company_id"]
            isOneToOne: false
            referencedRelation: "factoring_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_trucks: {
        Row: {
          active: boolean
          carrier_id: string
          created_at: string
          driver_name: string | null
          id: string
          max_weight: number | null
          plate: string | null
          trailer_type: string | null
          truck_number: string | null
          truck_type: string | null
          vin: string | null
        }
        Insert: {
          active?: boolean
          carrier_id: string
          created_at?: string
          driver_name?: string | null
          id?: string
          max_weight?: number | null
          plate?: string | null
          trailer_type?: string | null
          truck_number?: string | null
          truck_type?: string | null
          vin?: string | null
        }
        Update: {
          active?: boolean
          carrier_id?: string
          created_at?: string
          driver_name?: string | null
          id?: string
          max_weight?: number | null
          plate?: string | null
          trailer_type?: string | null
          truck_number?: string | null
          truck_type?: string | null
          vin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrier_trucks_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carriers: {
        Row: {
          blacklist_reason: string | null
          blacklisted: boolean
          carrier_phone: string | null
          compliance_status: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          dba_name: string | null
          dispatch_email: string | null
          dot_number: string | null
          ein_number: string | null
          factoring_enabled: boolean
          fraud_risk: string | null
          id: string
          insurance_expiry: string | null
          internal_notes: string | null
          is_favorite: boolean
          last_used_at: string | null
          legal_name: string | null
          mc_number: string | null
          name: string
          notes: string | null
          safety_rating: string | null
          status: Database["public"]["Enums"]["partner_status"]
          updated_at: string
          website: string | null
          years_in_business: number | null
        }
        Insert: {
          blacklist_reason?: string | null
          blacklisted?: boolean
          carrier_phone?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          dba_name?: string | null
          dispatch_email?: string | null
          dot_number?: string | null
          ein_number?: string | null
          factoring_enabled?: boolean
          fraud_risk?: string | null
          id?: string
          insurance_expiry?: string | null
          internal_notes?: string | null
          is_favorite?: boolean
          last_used_at?: string | null
          legal_name?: string | null
          mc_number?: string | null
          name: string
          notes?: string | null
          safety_rating?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          website?: string | null
          years_in_business?: number | null
        }
        Update: {
          blacklist_reason?: string | null
          blacklisted?: boolean
          carrier_phone?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          dba_name?: string | null
          dispatch_email?: string | null
          dot_number?: string | null
          ein_number?: string | null
          factoring_enabled?: boolean
          fraud_risk?: string | null
          id?: string
          insurance_expiry?: string | null
          internal_notes?: string | null
          is_favorite?: boolean
          last_used_at?: string | null
          legal_name?: string | null
          mc_number?: string | null
          name?: string
          notes?: string | null
          safety_rating?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          website?: string | null
          years_in_business?: number | null
        }
        Relationships: []
      }
      company_email_settings: {
        Row: {
          credential_secret_name: string | null
          from_email: string | null
          from_name: string | null
          id: boolean
          provider: string
          reply_to: string | null
          sender_domain: string | null
          signature_html: string | null
          smtp_host: string | null
          smtp_port: number | null
          smtp_secure: boolean
          smtp_username: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          credential_secret_name?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: boolean
          provider?: string
          reply_to?: string | null
          sender_domain?: string | null
          signature_html?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_secure?: boolean
          smtp_username?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          credential_secret_name?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: boolean
          provider?: string
          reply_to?: string | null
          sender_domain?: string | null
          signature_html?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_secure?: boolean
          smtp_username?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      company_expenses: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          due_date: string | null
          expense_date: string
          frequency: Database["public"]["Enums"]["expense_frequency"] | null
          id: string
          next_due_date: string | null
          notes: string | null
          payment_method: string | null
          receipt_path: string | null
          recurring: boolean
          status: Database["public"]["Enums"]["expense_status"]
          title: string
          updated_at: string
          vendor: string | null
        }
        Insert: {
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          due_date?: string | null
          expense_date?: string
          frequency?: Database["public"]["Enums"]["expense_frequency"] | null
          id?: string
          next_due_date?: string | null
          notes?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          recurring?: boolean
          status?: Database["public"]["Enums"]["expense_status"]
          title: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          due_date?: string | null
          expense_date?: string
          frequency?: Database["public"]["Enums"]["expense_frequency"] | null
          id?: string
          next_due_date?: string | null
          notes?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          recurring?: boolean
          status?: Database["public"]["Enums"]["expense_status"]
          title?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_invoices: {
        Row: {
          amount: number
          balance: number | null
          created_at: string
          created_by: string | null
          dispatcher_id: string | null
          due_date: string | null
          factoring_company_id: string | null
          id: string
          internal_notes: string | null
          invoice_date: string
          invoice_number: string | null
          last_followup_at: string | null
          load_id: string | null
          notes: string | null
          paid_amount: number
          payment_method: string | null
          sent_at: string | null
          shipper_id: string | null
          status: Database["public"]["Enums"]["customer_invoice_status"]
          terms_days: number
          updated_at: string
          viewed_at: string | null
        }
        Insert: {
          amount?: number
          balance?: number | null
          created_at?: string
          created_by?: string | null
          dispatcher_id?: string | null
          due_date?: string | null
          factoring_company_id?: string | null
          id?: string
          internal_notes?: string | null
          invoice_date?: string
          invoice_number?: string | null
          last_followup_at?: string | null
          load_id?: string | null
          notes?: string | null
          paid_amount?: number
          payment_method?: string | null
          sent_at?: string | null
          shipper_id?: string | null
          status?: Database["public"]["Enums"]["customer_invoice_status"]
          terms_days?: number
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          amount?: number
          balance?: number | null
          created_at?: string
          created_by?: string | null
          dispatcher_id?: string | null
          due_date?: string | null
          factoring_company_id?: string | null
          id?: string
          internal_notes?: string | null
          invoice_date?: string
          invoice_number?: string | null
          last_followup_at?: string | null
          load_id?: string | null
          notes?: string | null
          paid_amount?: number
          payment_method?: string | null
          sent_at?: string | null
          shipper_id?: string | null
          status?: Database["public"]["Enums"]["customer_invoice_status"]
          terms_days?: number
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_invoices_factoring_company_id_fkey"
            columns: ["factoring_company_id"]
            isOneToOne: false
            referencedRelation: "factoring_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          assigned_dispatcher_id: string
          carrier_id: string | null
          created_at: string
          current_location: string | null
          email: string | null
          id: string
          license_number: string | null
          name: string
          phone: string | null
          status: string
          trailer_number: string | null
          truck_number: string | null
        }
        Insert: {
          assigned_dispatcher_id: string
          carrier_id?: string | null
          created_at?: string
          current_location?: string | null
          email?: string | null
          id?: string
          license_number?: string | null
          name: string
          phone?: string | null
          status?: string
          trailer_number?: string | null
          truck_number?: string | null
        }
        Update: {
          assigned_dispatcher_id?: string
          carrier_id?: string | null
          created_at?: string
          current_location?: string | null
          email?: string | null
          id?: string
          license_number?: string | null
          name?: string
          phone?: string | null
          status?: string
          trailer_number?: string | null
          truck_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drivers_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      email_domain_records: {
        Row: {
          created_at: string
          domain: string
          expected_value: string
          host: string
          id: string
          last_checked_at: string | null
          notes: string | null
          record_type: string
          status: string
        }
        Insert: {
          created_at?: string
          domain: string
          expected_value: string
          host: string
          id?: string
          last_checked_at?: string | null
          notes?: string | null
          record_type: string
          status?: string
        }
        Update: {
          created_at?: string
          domain?: string
          expected_value?: string
          host?: string
          id?: string
          last_checked_at?: string | null
          notes?: string | null
          record_type?: string
          status?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      expense_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          expense_id: string | null
          field_changed: string | null
          id: string
          new_value: string | null
          old_value: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          expense_id?: string | null
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          expense_id?: string | null
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          is_default: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      expense_files: {
        Row: {
          created_at: string
          expense_id: string
          file_name: string | null
          file_path: string
          id: string
          mime_type: string | null
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          expense_id: string
          file_name?: string | null
          file_path: string
          id?: string
          mime_type?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          expense_id?: string
          file_name?: string | null
          file_path?: string
          id?: string
          mime_type?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_files_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "company_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      factoring_companies: {
        Row: {
          address: string | null
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          mc_number: string | null
          name: string
          notes: string | null
          phone: string | null
          remittance_email: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          mc_number?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          remittance_email?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          mc_number?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          remittance_email?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      finance_settings: {
        Row: {
          id: boolean
          quick_pay_company_share: number
          quick_pay_factoring_share: number
          quick_pay_rate: number
          standard_factoring_rate: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: boolean
          quick_pay_company_share?: number
          quick_pay_factoring_share?: number
          quick_pay_rate?: number
          standard_factoring_rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          quick_pay_company_share?: number
          quick_pay_factoring_share?: number
          quick_pay_rate?: number
          standard_factoring_rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      invoice_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          field_changed: string | null
          id: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          new_value: string | null
          old_value: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          invoice_id?: string
          invoice_kind?: Database["public"]["Enums"]["invoice_kind"]
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      invoice_documents: {
        Row: {
          created_at: string
          doc_type: string
          file_name: string | null
          file_path: string
          id: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          doc_type: string
          file_name?: string | null
          file_path: string
          id?: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          doc_type?: string
          file_name?: string | null
          file_path?: string
          id?: string
          invoice_id?: string
          invoice_kind?: Database["public"]["Enums"]["invoice_kind"]
          uploaded_by?: string | null
        }
        Relationships: []
      }
      invoice_notes: {
        Row: {
          author_user_id: string | null
          body: string
          created_at: string
          id: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          pinned: boolean
        }
        Insert: {
          author_user_id?: string | null
          body: string
          created_at?: string
          id?: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          pinned?: boolean
        }
        Update: {
          author_user_id?: string | null
          body?: string
          created_at?: string
          id?: string
          invoice_id?: string
          invoice_kind?: Database["public"]["Enums"]["invoice_kind"]
          pinned?: boolean
        }
        Relationships: []
      }
      invoice_reminders: {
        Row: {
          channel: string
          id: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          sent_at: string
          sent_by: string | null
          template: string | null
        }
        Insert: {
          channel?: string
          id?: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          sent_at?: string
          sent_by?: string | null
          template?: string | null
        }
        Update: {
          channel?: string
          id?: string
          invoice_id?: string
          invoice_kind?: Database["public"]["Enums"]["invoice_kind"]
          sent_at?: string
          sent_by?: string | null
          template?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          assigned_dispatcher_id: string
          id: string
          issued_at: string
          load_id: string
          paid_at: string | null
          status: Database["public"]["Enums"]["invoice_status"]
        }
        Insert: {
          amount?: number
          assigned_dispatcher_id: string
          id?: string
          issued_at?: string
          load_id: string
          paid_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
        }
        Update: {
          amount?: number
          assigned_dispatcher_id?: string
          id?: string
          issued_at?: string
          load_id?: string
          paid_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
        }
        Relationships: [
          {
            foreignKeyName: "invoices_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      load_activity_log: {
        Row: {
          action: string
          actor_user_id: string | null
          assigned_dispatcher_id: string | null
          created_at: string
          field_changed: string | null
          id: string
          load_id: string
          new_value: string | null
          old_value: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          assigned_dispatcher_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          load_id: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          assigned_dispatcher_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          load_id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      load_documents: {
        Row: {
          assigned_dispatcher_id: string
          created_at: string
          file_name: string | null
          file_path: string
          id: string
          load_id: string
          type: Database["public"]["Enums"]["load_document_type"]
          uploaded_by: string | null
        }
        Insert: {
          assigned_dispatcher_id: string
          created_at?: string
          file_name?: string | null
          file_path: string
          id?: string
          load_id: string
          type?: Database["public"]["Enums"]["load_document_type"]
          uploaded_by?: string | null
        }
        Update: {
          assigned_dispatcher_id?: string
          created_at?: string
          file_name?: string | null
          file_path?: string
          id?: string
          load_id?: string
          type?: Database["public"]["Enums"]["load_document_type"]
          uploaded_by?: string | null
        }
        Relationships: []
      }
      load_notes: {
        Row: {
          assigned_dispatcher_id: string
          author_user_id: string | null
          body: string
          created_at: string
          id: string
          load_id: string
        }
        Insert: {
          assigned_dispatcher_id: string
          author_user_id?: string | null
          body: string
          created_at?: string
          id?: string
          load_id: string
        }
        Update: {
          assigned_dispatcher_id?: string
          author_user_id?: string | null
          body?: string
          created_at?: string
          id?: string
          load_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "load_notes_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      load_status_history: {
        Row: {
          actor_user_id: string | null
          assigned_dispatcher_id: string
          created_at: string
          from_status: string | null
          id: string
          load_id: string
          note: string | null
          to_status: string
        }
        Insert: {
          actor_user_id?: string | null
          assigned_dispatcher_id: string
          created_at?: string
          from_status?: string | null
          id?: string
          load_id: string
          note?: string | null
          to_status: string
        }
        Update: {
          actor_user_id?: string | null
          assigned_dispatcher_id?: string
          created_at?: string
          from_status?: string | null
          id?: string
          load_id?: string
          note?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "load_status_history_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      load_stops: {
        Row: {
          address: string | null
          appointment_time: string | null
          assigned_dispatcher_id: string
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          facility_name: string | null
          id: string
          instructions: string | null
          load_id: string
          sequence: number
          stop_type: string
        }
        Insert: {
          address?: string | null
          appointment_time?: string | null
          assigned_dispatcher_id: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_name?: string | null
          id?: string
          instructions?: string | null
          load_id: string
          sequence?: number
          stop_type?: string
        }
        Update: {
          address?: string | null
          appointment_time?: string | null
          assigned_dispatcher_id?: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_name?: string | null
          id?: string
          instructions?: string | null
          load_id?: string
          sequence?: number
          stop_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "load_stops_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      loads: {
        Row: {
          assigned_dispatcher_id: string
          booked_by_user_id: string | null
          carrier_id: string | null
          carrier_pay: number
          commodity: string | null
          created_at: string
          created_by_user_id: string | null
          customer_name: string | null
          delivery_address: string | null
          delivery_appointment_type: string | null
          delivery_date: string | null
          delivery_instructions: string | null
          delivery_time: string | null
          destination: string | null
          detention: number | null
          dimensions: string | null
          dispatcher_commission: number | null
          driver_id: string | null
          driver_instructions: string | null
          equipment_notes: string | null
          factoring_enabled: boolean
          factoring_fee: number | null
          freight_class: string | null
          gross_revenue: number
          hazmat: boolean | null
          hazmat_class: string | null
          id: string
          internal_notes: string | null
          invoice_status: string | null
          last_updated_by_user_id: string | null
          layover: number | null
          load_number: string
          load_value: number | null
          lumper_fee: number | null
          notes: string | null
          origin: string | null
          other_expenses: number
          pallet_count: number | null
          payment_status: string | null
          pickup_address: string | null
          pickup_appointment_type: string | null
          pickup_date: string | null
          pickup_instructions: string | null
          pickup_time: string | null
          piece_count: number | null
          quick_pay: boolean | null
          quick_pay_fee: number | null
          receiver_company: string | null
          receiver_contact: string | null
          receiver_phone: string | null
          shipment_id: string | null
          shipper_id: string | null
          special_handling: string | null
          status: Database["public"]["Enums"]["load_status"]
          temperature_controlled: boolean | null
          total_miles: number | null
          truck_type: Database["public"]["Enums"]["truck_type"] | null
          updated_at: string
          weight_lbs: number | null
        }
        Insert: {
          assigned_dispatcher_id: string
          booked_by_user_id?: string | null
          carrier_id?: string | null
          carrier_pay?: number
          commodity?: string | null
          created_at?: string
          created_by_user_id?: string | null
          customer_name?: string | null
          delivery_address?: string | null
          delivery_appointment_type?: string | null
          delivery_date?: string | null
          delivery_instructions?: string | null
          delivery_time?: string | null
          destination?: string | null
          detention?: number | null
          dimensions?: string | null
          dispatcher_commission?: number | null
          driver_id?: string | null
          driver_instructions?: string | null
          equipment_notes?: string | null
          factoring_enabled?: boolean
          factoring_fee?: number | null
          freight_class?: string | null
          gross_revenue?: number
          hazmat?: boolean | null
          hazmat_class?: string | null
          id?: string
          internal_notes?: string | null
          invoice_status?: string | null
          last_updated_by_user_id?: string | null
          layover?: number | null
          load_number: string
          load_value?: number | null
          lumper_fee?: number | null
          notes?: string | null
          origin?: string | null
          other_expenses?: number
          pallet_count?: number | null
          payment_status?: string | null
          pickup_address?: string | null
          pickup_appointment_type?: string | null
          pickup_date?: string | null
          pickup_instructions?: string | null
          pickup_time?: string | null
          piece_count?: number | null
          quick_pay?: boolean | null
          quick_pay_fee?: number | null
          receiver_company?: string | null
          receiver_contact?: string | null
          receiver_phone?: string | null
          shipment_id?: string | null
          shipper_id?: string | null
          special_handling?: string | null
          status?: Database["public"]["Enums"]["load_status"]
          temperature_controlled?: boolean | null
          total_miles?: number | null
          truck_type?: Database["public"]["Enums"]["truck_type"] | null
          updated_at?: string
          weight_lbs?: number | null
        }
        Update: {
          assigned_dispatcher_id?: string
          booked_by_user_id?: string | null
          carrier_id?: string | null
          carrier_pay?: number
          commodity?: string | null
          created_at?: string
          created_by_user_id?: string | null
          customer_name?: string | null
          delivery_address?: string | null
          delivery_appointment_type?: string | null
          delivery_date?: string | null
          delivery_instructions?: string | null
          delivery_time?: string | null
          destination?: string | null
          detention?: number | null
          dimensions?: string | null
          dispatcher_commission?: number | null
          driver_id?: string | null
          driver_instructions?: string | null
          equipment_notes?: string | null
          factoring_enabled?: boolean
          factoring_fee?: number | null
          freight_class?: string | null
          gross_revenue?: number
          hazmat?: boolean | null
          hazmat_class?: string | null
          id?: string
          internal_notes?: string | null
          invoice_status?: string | null
          last_updated_by_user_id?: string | null
          layover?: number | null
          load_number?: string
          load_value?: number | null
          lumper_fee?: number | null
          notes?: string | null
          origin?: string | null
          other_expenses?: number
          pallet_count?: number | null
          payment_status?: string | null
          pickup_address?: string | null
          pickup_appointment_type?: string | null
          pickup_date?: string | null
          pickup_instructions?: string | null
          pickup_time?: string | null
          piece_count?: number | null
          quick_pay?: boolean | null
          quick_pay_fee?: number | null
          receiver_company?: string | null
          receiver_contact?: string | null
          receiver_phone?: string | null
          shipment_id?: string | null
          shipper_id?: string | null
          special_handling?: string | null
          status?: Database["public"]["Enums"]["load_status"]
          temperature_controlled?: boolean | null
          total_miles?: number | null
          truck_type?: Database["public"]["Enums"]["truck_type"] | null
          updated_at?: string
          weight_lbs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "loads_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_shipper_id_fkey"
            columns: ["shipper_id"]
            isOneToOne: false
            referencedRelation: "shippers"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history: {
        Row: {
          amount: number
          id: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          note: string | null
          paid_at: string
          payment_method: string | null
          recorded_by: string | null
          reference: string | null
        }
        Insert: {
          amount?: number
          id?: string
          invoice_id: string
          invoice_kind: Database["public"]["Enums"]["invoice_kind"]
          note?: string | null
          paid_at?: string
          payment_method?: string | null
          recorded_by?: string | null
          reference?: string | null
        }
        Update: {
          amount?: number
          id?: string
          invoice_id?: string
          invoice_kind?: Database["public"]["Enums"]["invoice_kind"]
          note?: string | null
          paid_at?: string
          payment_method?: string | null
          recorded_by?: string | null
          reference?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          commission_pct: number
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          status: Database["public"]["Enums"]["account_status"]
        }
        Insert: {
          commission_pct?: number
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          status?: Database["public"]["Enums"]["account_status"]
        }
        Update: {
          commission_pct?: number
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          status?: Database["public"]["Enums"]["account_status"]
        }
        Relationships: []
      }
      ratecon_signatures: {
        Row: {
          assigned_dispatcher_id: string
          carrier_copy_sent_at: string | null
          carrier_id: string | null
          created_at: string
          created_by: string | null
          dispatcher_copy_sent_at: string | null
          expires_at: string
          id: string
          load_id: string
          original_pdf_path: string | null
          recipient_email: string
          signed_at: string | null
          signed_pdf_path: string | null
          signer_email: string | null
          signer_ip: string | null
          signer_name: string | null
          signer_user_agent: string | null
          token: string
        }
        Insert: {
          assigned_dispatcher_id: string
          carrier_copy_sent_at?: string | null
          carrier_id?: string | null
          created_at?: string
          created_by?: string | null
          dispatcher_copy_sent_at?: string | null
          expires_at?: string
          id?: string
          load_id: string
          original_pdf_path?: string | null
          recipient_email: string
          signed_at?: string | null
          signed_pdf_path?: string | null
          signer_email?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_user_agent?: string | null
          token: string
        }
        Update: {
          assigned_dispatcher_id?: string
          carrier_copy_sent_at?: string | null
          carrier_id?: string | null
          created_at?: string
          created_by?: string | null
          dispatcher_copy_sent_at?: string | null
          expires_at?: string
          id?: string
          load_id?: string
          original_pdf_path?: string | null
          recipient_email?: string
          signed_at?: string | null
          signed_pdf_path?: string | null
          signer_email?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_user_agent?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratecon_signatures_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratecon_signatures_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_activity_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: Json | null
          id: string
          shipment_id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          shipment_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          shipment_id?: string
        }
        Relationships: []
      }
      shipments: {
        Row: {
          assigned_dispatcher_id: string | null
          carrier_id: string | null
          commodity: string | null
          created_at: string
          created_by_user_id: string | null
          customer_rate: number | null
          customer_reference: string | null
          deleted_at: string | null
          delivery_address: string | null
          delivery_time: string | null
          destination: string | null
          driver_id: string | null
          id: string
          internal_notes: string | null
          last_status_update: string
          load_id: string | null
          notes: string | null
          origin: string | null
          pallet_count: number | null
          pickup_address: string | null
          pickup_time: string | null
          piece_count: number | null
          shipment_number: string
          shipper_id: string | null
          status: Database["public"]["Enums"]["shipment_status"]
          updated_at: string
          weight_lbs: number | null
        }
        Insert: {
          assigned_dispatcher_id?: string | null
          carrier_id?: string | null
          commodity?: string | null
          created_at?: string
          created_by_user_id?: string | null
          customer_rate?: number | null
          customer_reference?: string | null
          deleted_at?: string | null
          delivery_address?: string | null
          delivery_time?: string | null
          destination?: string | null
          driver_id?: string | null
          id?: string
          internal_notes?: string | null
          last_status_update?: string
          load_id?: string | null
          notes?: string | null
          origin?: string | null
          pallet_count?: number | null
          pickup_address?: string | null
          pickup_time?: string | null
          piece_count?: number | null
          shipment_number: string
          shipper_id?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          updated_at?: string
          weight_lbs?: number | null
        }
        Update: {
          assigned_dispatcher_id?: string | null
          carrier_id?: string | null
          commodity?: string | null
          created_at?: string
          created_by_user_id?: string | null
          customer_rate?: number | null
          customer_reference?: string | null
          deleted_at?: string | null
          delivery_address?: string | null
          delivery_time?: string | null
          destination?: string | null
          driver_id?: string | null
          id?: string
          internal_notes?: string | null
          last_status_update?: string
          load_id?: string | null
          notes?: string | null
          origin?: string | null
          pallet_count?: number | null
          pickup_address?: string | null
          pickup_time?: string | null
          piece_count?: number | null
          shipment_number?: string
          shipper_id?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          updated_at?: string
          weight_lbs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_shipper_id_fkey"
            columns: ["shipper_id"]
            isOneToOne: false
            referencedRelation: "shippers"
            referencedColumns: ["id"]
          },
        ]
      }
      shipper_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          field_changed: string | null
          id: string
          new_value: string | null
          old_value: string | null
          shipper_id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          shipper_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          shipper_id?: string
        }
        Relationships: []
      }
      shipper_billing: {
        Row: {
          ap_contact: string | null
          billing_company_name: string | null
          billing_email: string | null
          credit_limit: number | null
          factoring_company: string | null
          internal_notes: string | null
          invoice_delivery: string | null
          outstanding_balance: number | null
          payment_terms: string | null
          preferred_payment_method: string | null
          quick_pay_enabled: boolean | null
          shipper_id: string
          tax_info: string | null
          updated_at: string
        }
        Insert: {
          ap_contact?: string | null
          billing_company_name?: string | null
          billing_email?: string | null
          credit_limit?: number | null
          factoring_company?: string | null
          internal_notes?: string | null
          invoice_delivery?: string | null
          outstanding_balance?: number | null
          payment_terms?: string | null
          preferred_payment_method?: string | null
          quick_pay_enabled?: boolean | null
          shipper_id: string
          tax_info?: string | null
          updated_at?: string
        }
        Update: {
          ap_contact?: string | null
          billing_company_name?: string | null
          billing_email?: string | null
          credit_limit?: number | null
          factoring_company?: string | null
          internal_notes?: string | null
          invoice_delivery?: string | null
          outstanding_balance?: number | null
          payment_terms?: string | null
          preferred_payment_method?: string | null
          quick_pay_enabled?: boolean | null
          shipper_id?: string
          tax_info?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      shipper_comments: {
        Row: {
          attachment_path: string | null
          author_user_id: string | null
          body: string
          created_at: string
          id: string
          pinned: boolean
          sentiment: string | null
          shipper_id: string
          tag: string | null
        }
        Insert: {
          attachment_path?: string | null
          author_user_id?: string | null
          body: string
          created_at?: string
          id?: string
          pinned?: boolean
          sentiment?: string | null
          shipper_id: string
          tag?: string | null
        }
        Update: {
          attachment_path?: string | null
          author_user_id?: string | null
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          sentiment?: string | null
          shipper_id?: string
          tag?: string | null
        }
        Relationships: []
      }
      shipper_compliance_logs: {
        Row: {
          check_type: string
          checked_by: string | null
          created_at: string
          id: string
          note: string | null
          shipper_id: string
          status: string
        }
        Insert: {
          check_type: string
          checked_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          shipper_id: string
          status?: string
        }
        Update: {
          check_type?: string
          checked_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          shipper_id?: string
          status?: string
        }
        Relationships: []
      }
      shipper_contacts: {
        Row: {
          created_at: string
          email: string | null
          extension: string | null
          id: string
          mobile: string | null
          name: string
          phone: string | null
          preferred_contact: string | null
          role: string | null
          shipper_id: string
          title: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          extension?: string | null
          id?: string
          mobile?: string | null
          name: string
          phone?: string | null
          preferred_contact?: string | null
          role?: string | null
          shipper_id: string
          title?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          extension?: string | null
          id?: string
          mobile?: string | null
          name?: string
          phone?: string | null
          preferred_contact?: string | null
          role?: string | null
          shipper_id?: string
          title?: string | null
        }
        Relationships: []
      }
      shipper_documents: {
        Row: {
          created_at: string
          expires_at: string | null
          file_name: string | null
          file_path: string
          id: string
          shipper_id: string
          type: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          file_name?: string | null
          file_path: string
          id?: string
          shipper_id: string
          type: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          file_name?: string | null
          file_path?: string
          id?: string
          shipper_id?: string
          type?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      shipper_locations: {
        Row: {
          address: string | null
          appointment_type: string | null
          contact_name: string | null
          created_at: string
          dock_type: string | null
          facility_name: string
          hours: string | null
          id: string
          is_favorite: boolean
          loading_notes: string | null
          phone: string | null
          shipper_id: string
          special_instructions: string | null
        }
        Insert: {
          address?: string | null
          appointment_type?: string | null
          contact_name?: string | null
          created_at?: string
          dock_type?: string | null
          facility_name: string
          hours?: string | null
          id?: string
          is_favorite?: boolean
          loading_notes?: string | null
          phone?: string | null
          shipper_id: string
          special_instructions?: string | null
        }
        Update: {
          address?: string | null
          appointment_type?: string | null
          contact_name?: string | null
          created_at?: string
          dock_type?: string | null
          facility_name?: string
          hours?: string | null
          id?: string
          is_favorite?: boolean
          loading_notes?: string | null
          phone?: string | null
          shipper_id?: string
          special_instructions?: string | null
        }
        Relationships: []
      }
      shipper_preferences: {
        Row: {
          accessorial_preferences: string | null
          appointment_preferences: string | null
          commodity_types: string | null
          common_lanes: string | null
          hazmat: boolean | null
          preferred_carriers: string | null
          preferred_equipment: string | null
          shipper_id: string
          special_handling: string | null
          temperature_requirements: string | null
          updated_at: string
          weight_limits: string | null
        }
        Insert: {
          accessorial_preferences?: string | null
          appointment_preferences?: string | null
          commodity_types?: string | null
          common_lanes?: string | null
          hazmat?: boolean | null
          preferred_carriers?: string | null
          preferred_equipment?: string | null
          shipper_id: string
          special_handling?: string | null
          temperature_requirements?: string | null
          updated_at?: string
          weight_limits?: string | null
        }
        Update: {
          accessorial_preferences?: string | null
          appointment_preferences?: string | null
          commodity_types?: string | null
          common_lanes?: string | null
          hazmat?: boolean | null
          preferred_carriers?: string | null
          preferred_equipment?: string | null
          shipper_id?: string
          special_handling?: string | null
          temperature_requirements?: string | null
          updated_at?: string
          weight_limits?: string | null
        }
        Relationships: []
      }
      shippers: {
        Row: {
          address: string | null
          appointment_type: string | null
          billing_address: string | null
          blacklisted: boolean
          company_size: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          credit_hold: boolean
          credit_hold_reason: string | null
          credit_score: string | null
          dba_name: string | null
          ein_number: string | null
          id: string
          industry: string | null
          internal_notes: string | null
          is_preferred: boolean
          legal_name: string | null
          main_office_address: string | null
          mc_number: string | null
          name: string
          notes: string | null
          payment_terms: string | null
          pickup_address: string | null
          risk_score: string | null
          shipper_id_code: string | null
          status: Database["public"]["Enums"]["partner_status"]
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          appointment_type?: string | null
          billing_address?: string | null
          blacklisted?: boolean
          company_size?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          credit_hold?: boolean
          credit_hold_reason?: string | null
          credit_score?: string | null
          dba_name?: string | null
          ein_number?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          is_preferred?: boolean
          legal_name?: string | null
          main_office_address?: string | null
          mc_number?: string | null
          name: string
          notes?: string | null
          payment_terms?: string | null
          pickup_address?: string | null
          risk_score?: string | null
          shipper_id_code?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          appointment_type?: string | null
          billing_address?: string | null
          blacklisted?: boolean
          company_size?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          credit_hold?: boolean
          credit_hold_reason?: string | null
          credit_score?: string | null
          dba_name?: string | null
          ein_number?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          is_preferred?: boolean
          legal_name?: string | null
          main_office_address?: string | null
          mc_number?: string | null
          name?: string
          notes?: string | null
          payment_terms?: string | null
          pickup_address?: string | null
          risk_score?: string | null
          shipper_id_code?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      map_load_to_shipment_status: {
        Args: { _s: string }
        Returns: Database["public"]["Enums"]["shipment_status"]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      app_role: "super_admin" | "dispatcher"
      carrier_payment_status:
        | "awaiting_docs"
        | "invoice_received"
        | "ready"
        | "scheduled"
        | "paid"
        | "overdue"
        | "on_hold"
        | "ready_for_payment"
      customer_invoice_status:
        | "draft"
        | "sent"
        | "viewed"
        | "partial"
        | "paid"
        | "overdue"
        | "collections"
        | "ready"
      expense_frequency: "weekly" | "monthly" | "quarterly" | "yearly"
      expense_status: "paid" | "pending" | "overdue"
      invoice_kind: "customer" | "carrier"
      invoice_status: "pending" | "paid"
      load_document_type:
        | "rate_confirmation"
        | "pod"
        | "carrier_packet"
        | "invoice"
        | "insurance"
        | "lumper_receipt"
        | "bol"
        | "other"
      load_status:
        | "pending"
        | "in_transit"
        | "delivered"
        | "cancelled"
        | "paid"
        | "booked"
        | "tonu"
      partner_status: "approved" | "pending"
      shipment_status:
        | "pending"
        | "booked"
        | "assigned"
        | "picked_up"
        | "in_transit"
        | "at_delivery"
        | "delivered"
        | "cancelled"
        | "delayed"
        | "open"
        | "posted"
        | "covered"
      truck_type:
        | "dry_van"
        | "reefer"
        | "flatbed"
        | "step_deck"
        | "power_only"
        | "hotshot"
        | "box_truck"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_status: ["active", "suspended"],
      app_role: ["super_admin", "dispatcher"],
      carrier_payment_status: [
        "awaiting_docs",
        "invoice_received",
        "ready",
        "scheduled",
        "paid",
        "overdue",
        "on_hold",
        "ready_for_payment",
      ],
      customer_invoice_status: [
        "draft",
        "sent",
        "viewed",
        "partial",
        "paid",
        "overdue",
        "collections",
        "ready",
      ],
      expense_frequency: ["weekly", "monthly", "quarterly", "yearly"],
      expense_status: ["paid", "pending", "overdue"],
      invoice_kind: ["customer", "carrier"],
      invoice_status: ["pending", "paid"],
      load_document_type: [
        "rate_confirmation",
        "pod",
        "carrier_packet",
        "invoice",
        "insurance",
        "lumper_receipt",
        "bol",
        "other",
      ],
      load_status: [
        "pending",
        "in_transit",
        "delivered",
        "cancelled",
        "paid",
        "booked",
        "tonu",
      ],
      partner_status: ["approved", "pending"],
      shipment_status: [
        "pending",
        "booked",
        "assigned",
        "picked_up",
        "in_transit",
        "at_delivery",
        "delivered",
        "cancelled",
        "delayed",
        "open",
        "posted",
        "covered",
      ],
      truck_type: [
        "dry_van",
        "reefer",
        "flatbed",
        "step_deck",
        "power_only",
        "hotshot",
        "box_truck",
      ],
    },
  },
} as const
