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
      admin_actions: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          target_user_id: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      admin_notes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          note: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          note: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          note?: string
          user_id?: string
        }
        Relationships: []
      }
      indstillinger: {
        Row: {
          arbejde_adresse: string | null
          default_email: string | null
          hjem_adresse: string | null
          høj_sats: number
          lav_sats: number
          tærskel_km: number
          user_id: string
        }
        Insert: {
          arbejde_adresse?: string | null
          default_email?: string | null
          hjem_adresse?: string | null
          høj_sats?: number
          lav_sats?: number
          tærskel_km?: number
          user_id: string
        }
        Update: {
          arbejde_adresse?: string | null
          default_email?: string | null
          hjem_adresse?: string | null
          høj_sats?: number
          lav_sats?: number
          tærskel_km?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "indstillinger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kunder: {
        Row: {
          adresse: string | null
          created_at: string
          cvr: string | null
          email: string | null
          id: string
          lat: number | null
          lng: number | null
          navn: string
          noter: string | null
          user_id: string
        }
        Insert: {
          adresse?: string | null
          created_at?: string
          cvr?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          navn: string
          noter?: string | null
          user_id: string
        }
        Update: {
          adresse?: string | null
          created_at?: string
          cvr?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          navn?: string
          noter?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kunder_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_payments: {
        Row: {
          amount_dkk: number
          created_at: string
          created_by: string
          id: string
          note: string | null
          payment_date: string
          user_id: string
        }
        Insert: {
          amount_dkk: number
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          payment_date: string
          user_id: string
        }
        Update: {
          amount_dkk?: number
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          payment_date?: string
          user_id?: string
        }
        Relationships: []
      }
      odometer_readings: {
        Row: {
          created_at: string
          dato: string
          id: string
          km: number
          type: string
          user_id: string
          year: number | null
        }
        Insert: {
          created_at?: string
          dato?: string
          id?: string
          km: number
          type: string
          user_id: string
          year?: number | null
        }
        Update: {
          created_at?: string
          dato?: string
          id?: string
          km?: number
          type?: string
          user_id?: string
          year?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          cvr: string | null
          email: string | null
          hjem_adresse: string | null
          hjem_lat: number | null
          hjem_lng: number | null
          id: string
          last_active_at: string | null
          navn: string | null
          onboarding_completed: boolean
          plan: string
          suspended: boolean
          trial_ends_at: string | null
          updated_at: string
          virksomhedsnavn: string | null
        }
        Insert: {
          created_at?: string
          cvr?: string | null
          email?: string | null
          hjem_adresse?: string | null
          hjem_lat?: number | null
          hjem_lng?: number | null
          id: string
          last_active_at?: string | null
          navn?: string | null
          onboarding_completed?: boolean
          plan?: string
          suspended?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          virksomhedsnavn?: string | null
        }
        Update: {
          created_at?: string
          cvr?: string | null
          email?: string | null
          hjem_adresse?: string | null
          hjem_lat?: number | null
          hjem_lng?: number | null
          id?: string
          last_active_at?: string | null
          navn?: string | null
          onboarding_completed?: boolean
          plan?: string
          suspended?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          virksomhedsnavn?: string | null
        }
        Relationships: []
      }
      roadmap_phases: {
        Row: {
          budget: string | null
          created_at: string
          focus: string | null
          goal_users: string | null
          id: string
          period: string | null
          phase_number: number
          sort_order: number
          title: string
        }
        Insert: {
          budget?: string | null
          created_at?: string
          focus?: string | null
          goal_users?: string | null
          id?: string
          period?: string | null
          phase_number: number
          sort_order?: number
          title: string
        }
        Update: {
          budget?: string | null
          created_at?: string
          focus?: string | null
          goal_users?: string | null
          id?: string
          period?: string | null
          phase_number?: number
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      roadmap_tasks: {
        Row: {
          category: string
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          created_at: string
          day_label: string
          id: string
          milestone: string | null
          phase_id: string
          sort_order: number
          task_text: string
          week_meta: string | null
          week_title: string
        }
        Insert: {
          category: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          day_label: string
          id?: string
          milestone?: string | null
          phase_id: string
          sort_order?: number
          task_text: string
          week_meta?: string | null
          week_title: string
        }
        Update: {
          category?: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          day_label?: string
          id?: string
          milestone?: string | null
          phase_id?: string
          sort_order?: number
          task_text?: string
          week_meta?: string | null
          week_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_tasks_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "roadmap_phases"
            referencedColumns: ["id"]
          },
        ]
      }
      training_data: {
        Row: {
          created_at: string
          id: string
          parsed_json: Json | null
          raw_transcript: string | null
          user_corrections: Json | null
          user_id_hash: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          parsed_json?: Json | null
          raw_transcript?: string | null
          user_corrections?: Json | null
          user_id_hash?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          parsed_json?: Json | null
          raw_transcript?: string | null
          user_corrections?: Json | null
          user_id_hash?: string | null
        }
        Relationships: []
      }
      trips: {
        Row: {
          beløb: number
          created_at: string
          dato: string
          formål: string
          fra_adresse: string | null
          fra_lat: number | null
          fra_lng: number | null
          id: string
          km: number
          kunde_id: string | null
          mellemstop: Json | null
          noter: string | null
          parsed_json: Json | null
          raw_transcript: string | null
          retur: boolean
          sats: number
          status: string
          til_adresse: string | null
          til_lat: number | null
          til_lng: number | null
          user_id: string
        }
        Insert: {
          beløb: number
          created_at?: string
          dato: string
          formål: string
          fra_adresse?: string | null
          fra_lat?: number | null
          fra_lng?: number | null
          id?: string
          km: number
          kunde_id?: string | null
          mellemstop?: Json | null
          noter?: string | null
          parsed_json?: Json | null
          raw_transcript?: string | null
          retur?: boolean
          sats: number
          status?: string
          til_adresse?: string | null
          til_lat?: number | null
          til_lng?: number | null
          user_id: string
        }
        Update: {
          beløb?: number
          created_at?: string
          dato?: string
          formål?: string
          fra_adresse?: string | null
          fra_lat?: number | null
          fra_lng?: number | null
          id?: string
          km?: number
          kunde_id?: string | null
          mellemstop?: Json | null
          noter?: string | null
          parsed_json?: Json | null
          raw_transcript?: string | null
          retur?: boolean
          sats?: number
          status?: string
          til_adresse?: string | null
          til_lat?: number | null
          til_lng?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_kunde_id_fkey"
            columns: ["kunde_id"]
            isOneToOne: false
            referencedRelation: "kunder"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
