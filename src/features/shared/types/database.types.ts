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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      allowed_user: {
        Row: {
          created_at: string
          email: string
          id: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: boolean
          user_id?: string
        }
        Relationships: []
      }
      authorized_users: {
        Row: {
          created_at: string
          email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          expiry_alert_days: number
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          expiry_alert_days?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          expiry_alert_days?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          active: boolean
          created_at: string
          default_alert_threshold: number | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          default_alert_threshold?: number | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          default_alert_threshold?: number | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          alert_threshold: number | null
          category_id: string
          created_at: string
          id: string
          name: string
          tracks_expiry: boolean
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          alert_threshold?: number | null
          category_id: string
          created_at?: string
          id?: string
          name: string
          tracks_expiry?: boolean
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          alert_threshold?: number | null
          category_id?: string
          created_at?: string
          id?: string
          name?: string
          tracks_expiry?: boolean
          unit?: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_entries: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          note: string | null
          product_id: string
          purchased_at: string
          quantity_initial: number
          quantity_remaining: number
          total_cost: number
          unit_cost: number
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          note?: string | null
          product_id: string
          purchased_at?: string
          quantity_initial: number
          quantity_remaining: number
          total_cost: number
          unit_cost: number
          voided_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          note?: string | null
          product_id?: string
          purchased_at?: string
          quantity_initial?: number
          quantity_remaining?: number
          total_cost?: number
          unit_cost?: number
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_alerts"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock"
            referencedColumns: ["product_id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string
          entry_id: string
          id: string
          moved_at: string
          note: string | null
          product_id: string
          quantity: number
          reason: Database["public"]["Enums"]["movement_reason"]
          reversed_of: string | null
          unit_cost_snapshot: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          entry_id: string
          id?: string
          moved_at?: string
          note?: string | null
          product_id: string
          quantity: number
          reason: Database["public"]["Enums"]["movement_reason"]
          reversed_of?: string | null
          unit_cost_snapshot: number
        }
        Update: {
          created_at?: string
          created_by?: string
          entry_id?: string
          id?: string
          moved_at?: string
          note?: string | null
          product_id?: string
          quantity?: number
          reason?: Database["public"]["Enums"]["movement_reason"]
          reversed_of?: string | null
          unit_cost_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "stock_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "v_expiring_batches"
            referencedColumns: ["entry_id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_alerts"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_reversed_of_fkey"
            columns: ["reversed_of"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_expiring_batches: {
        Row: {
          category_name: string | null
          days_until_expiry: number | null
          entry_id: string | null
          expires_at: string | null
          product_id: string | null
          product_name: string | null
          purchased_at: string | null
          quantity_initial: number | null
          quantity_remaining: number | null
          remaining_value: number | null
          status: string | null
          unit: Database["public"]["Enums"]["product_unit"] | null
          unit_cost: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_alerts"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock"
            referencedColumns: ["product_id"]
          },
        ]
      }
      v_low_stock_alerts: {
        Row: {
          active: boolean | null
          category_id: string | null
          category_name: string | null
          effective_alert_threshold: number | null
          is_low_stock: boolean | null
          next_expiry_date: string | null
          product_id: string | null
          product_name: string | null
          total_quantity: number | null
          total_value: number | null
          tracks_expiry: boolean | null
          unit: Database["public"]["Enums"]["product_unit"] | null
          weighted_avg_unit_cost: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      v_product_stock: {
        Row: {
          active: boolean | null
          category_id: string | null
          category_name: string | null
          effective_alert_threshold: number | null
          is_low_stock: boolean | null
          next_expiry_date: string | null
          product_id: string | null
          product_name: string | null
          total_quantity: number | null
          total_value: number | null
          tracks_expiry: boolean | null
          unit: Database["public"]["Enums"]["product_unit"] | null
          weighted_avg_unit_cost: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_cost_balance: {
        Args: { p_end_date: string; p_start_date: string }
        Returns: Json
      }
      is_allowed_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      register_exit: {
        Args: {
          p_note?: string
          p_product_id: string
          p_quantity: number
          p_reason: Database["public"]["Enums"]["movement_reason"]
        }
        Returns: {
          created_at: string
          created_by: string
          entry_id: string
          id: string
          moved_at: string
          note: string | null
          product_id: string
          quantity: number
          reason: Database["public"]["Enums"]["movement_reason"]
          reversed_of: string | null
          unit_cost_snapshot: number
        }[]
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reverse_movement: {
        Args: { p_movement_id: string; p_note?: string }
        Returns: {
          created_at: string
          created_by: string
          entry_id: string
          id: string
          moved_at: string
          note: string | null
          product_id: string
          quantity: number
          reason: Database["public"]["Enums"]["movement_reason"]
          reversed_of: string | null
          unit_cost_snapshot: number
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      void_entry: {
        Args: { p_entry_id: string; p_note?: string }
        Returns: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          note: string | null
          product_id: string
          purchased_at: string
          quantity_initial: number
          quantity_remaining: number
          total_cost: number
          unit_cost: number
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      movement_reason: "uso" | "vencimento_descarte" | "outro"
      product_unit: "kg" | "l" | "unidade"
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
      movement_reason: ["uso", "vencimento_descarte", "outro"],
      product_unit: ["kg", "l", "unidade"],
    },
  },
} as const
