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
      carriers: {
        Row: {
          carrier_phone: string | null
          compliance_status: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          dot_number: string | null
          id: string
          insurance_expiry: string | null
          mc_number: string | null
          name: string
          notes: string | null
          status: Database["public"]["Enums"]["partner_status"]
        }
        Insert: {
          carrier_phone?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          dot_number?: string | null
          id?: string
          insurance_expiry?: string | null
          mc_number?: string | null
          name: string
          notes?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
        }
        Update: {
          carrier_phone?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          dot_number?: string | null
          id?: string
          insurance_expiry?: string | null
          mc_number?: string | null
          name?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
        }
        Relationships: []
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
            foreignKeyName: "loads_shipper_id_fkey"
            columns: ["shipper_id"]
            isOneToOne: false
            referencedRelation: "shippers"
            referencedColumns: ["id"]
          },
        ]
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
      shippers: {
        Row: {
          address: string | null
          appointment_type: string | null
          billing_address: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          credit_score: string | null
          id: string
          mc_number: string | null
          name: string
          notes: string | null
          payment_terms: string | null
          pickup_address: string | null
          status: Database["public"]["Enums"]["partner_status"]
        }
        Insert: {
          address?: string | null
          appointment_type?: string | null
          billing_address?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          credit_score?: string | null
          id?: string
          mc_number?: string | null
          name: string
          notes?: string | null
          payment_terms?: string | null
          pickup_address?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
        }
        Update: {
          address?: string | null
          appointment_type?: string | null
          billing_address?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          credit_score?: string | null
          id?: string
          mc_number?: string | null
          name?: string
          notes?: string | null
          payment_terms?: string | null
          pickup_address?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      account_status: "active" | "suspended"
      app_role: "super_admin" | "dispatcher"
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
