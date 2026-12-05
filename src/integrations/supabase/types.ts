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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          created_at: string
          id: string
          mac_address: string | null
          name: string
          notes: string | null
          phone: string
          phone_model: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mac_address?: string | null
          name: string
          notes?: string | null
          phone: string
          phone_model?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          mac_address?: string | null
          name?: string
          notes?: string | null
          phone?: string
          phone_model?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount_pesewas: number
          created_at: string
          duration_minutes: number
          gateway: string
          gateway_response: string | null
          id: string
          name: string
          network: string | null
          package_id: string | null
          package_name: string
          paid_at: string | null
          phone: string
          reference: string
          status: string
          subscription_id: string | null
          updated_at: string
          voucher_code: string | null
        }
        ComputedFields: never
        Insert: {
          amount_pesewas: number
          created_at?: string
          duration_minutes: number
          gateway: string
          gateway_response?: string | null
          id?: string
          name: string
          network?: string | null
          package_id?: string | null
          package_name: string
          paid_at?: string | null
          phone: string
          reference: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
          voucher_code?: string | null
        }
        Update: {
          amount_pesewas?: number
          created_at?: string
          duration_minutes?: number
          gateway?: string
          gateway_response?: string | null
          id?: string
          name?: string
          network?: string | null
          package_id?: string | null
          package_name?: string
          paid_at?: string | null
          phone?: string
          reference?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
          voucher_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          active: boolean
          created_at: string
          duration_minutes: number
          id: string
          name: string
          price_pesewas: number
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          duration_minutes: number
          id?: string
          name: string
          price_pesewas: number
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          duration_minutes?: number
          id?: string
          name?: string
          price_pesewas?: number
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          fee_percent: number
          id: number
          junipay_client_id: string | null
          junipay_enabled: boolean
          junipay_private_key: string | null
          junipay_token: string | null
          paystack_enabled: boolean
          paystack_secret_key: string | null
          updated_at: string
          wifi_name: string | null
        }
        ComputedFields: never
        Insert: {
          fee_percent?: number
          id?: number
          junipay_client_id?: string | null
          junipay_enabled?: boolean
          junipay_private_key?: string | null
          junipay_token?: string | null
          paystack_enabled?: boolean
          paystack_secret_key?: string | null
          updated_at?: string
          wifi_name?: string | null
        }
        Update: {
          fee_percent?: number
          id?: number
          junipay_client_id?: string | null
          junipay_enabled?: boolean
          junipay_private_key?: string | null
          junipay_token?: string | null
          paystack_enabled?: boolean
          paystack_secret_key?: string | null
          updated_at?: string
          wifi_name?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          footer_text: string
          id: number
          logo_url: string | null
          site_name: string
          support_phone: string | null
          tagline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          footer_text?: string
          id?: number
          logo_url?: string | null
          site_name?: string
          support_phone?: string | null
          tagline?: string
          updated_at?: string
        }
        Update: {
          footer_text?: string
          id?: number
          logo_url?: string | null
          site_name?: string
          support_phone?: string | null
          tagline?: string
          updated_at?: string
        }
        Relationships: []
      }
      sms_logs: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          kind: string
          message: string
          phone: string
          provider: string | null
          provider_response: string | null
          status: string
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          kind?: string
          message: string
          phone: string
          provider?: string | null
          provider_response?: string | null
          status?: string
          subscription_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          kind?: string
          message?: string
          phone?: string
          provider?: string | null
          provider_response?: string | null
          status?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_logs_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_settings: {
        Row: {
          admin_phone: string | null
          admin_reminder_template: string
          arkesel_api_key: string | null
          arkesel_sender_id: string | null
          created_at: string
          id: number
          nalo_auth_key: string | null
          nalo_password: string | null
          nalo_sender_id: string | null
          nalo_username: string | null
          reminder_days: number[]
          reminder_send_time: string
          reminder_template: string | null
          reminder_timezone: string
          test_phone: string | null
          updated_at: string
          voucher_template: string | null
        }
        ComputedFields: never
        Insert: {
          admin_phone?: string | null
          admin_reminder_template?: string
          arkesel_api_key?: string | null
          arkesel_sender_id?: string | null
          created_at?: string
          id?: number
          nalo_auth_key?: string | null
          nalo_password?: string | null
          nalo_sender_id?: string | null
          nalo_username?: string | null
          reminder_days?: number[]
          reminder_send_time?: string
          reminder_template?: string | null
          reminder_timezone?: string
          test_phone?: string | null
          updated_at?: string
          voucher_template?: string | null
        }
        Update: {
          admin_phone?: string | null
          admin_reminder_template?: string
          arkesel_api_key?: string | null
          arkesel_sender_id?: string | null
          created_at?: string
          id?: number
          nalo_auth_key?: string | null
          nalo_password?: string | null
          nalo_sender_id?: string | null
          nalo_username?: string | null
          reminder_days?: number[]
          reminder_send_time?: string
          reminder_template?: string | null
          reminder_timezone?: string
          test_phone?: string | null
          updated_at?: string
          voucher_template?: string | null
        }
        Relationships: []
      }
      splash_screens: {
        Row: {
          image: string
          size: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          image: string
          size: string
          updated_at?: string
        }
        Update: {
          image?: string
          size?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancelled: boolean
          created_at: string
          customer_id: string
          duration_days: number
          expires_at: string | null
          expiry_date: string | null
          id: string
          package_id: string | null
          start_date: string
          updated_at: string
          voucher_code: string
          wifi_name: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled?: boolean
          created_at?: string
          customer_id: string
          duration_days?: number
          expires_at?: string | null
          expiry_date?: never
          id?: string
          package_id?: string | null
          start_date: string
          updated_at?: string
          voucher_code: string
          wifi_name?: string | null
        }
        Update: {
          cancelled?: boolean
          created_at?: string
          customer_id?: string
          duration_days?: number
          expires_at?: string | null
          expiry_date?: never
          id?: string
          package_id?: string | null
          start_date?: string
          updated_at?: string
          voucher_code?: string
          wifi_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      voucher_stock: {
        Row: {
          assigned_at: string | null
          code: string
          created_at: string
          id: string
          package_id: string | null
          subscription_id: string | null
          updated_at: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          code: string
          created_at?: string
          id?: string
          package_id?: string | null
          subscription_id?: string | null
          updated_at?: string
          used?: boolean
        }
        Update: {
          assigned_at?: string | null
          code?: string
          created_at?: string
          id?: string
          package_id?: string | null
          subscription_id?: string | null
          updated_at?: string
          used?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "voucher_stock_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_stock_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      wifi_networks: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      fulfil_order: { Args: { _order_id: string }; Returns: string }
    }
    Enums: {
      app_role: "admin"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin"],
    },
  },
} as const
