export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string
          email: string | null
          name: string | null
          preferences: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          name?: string | null
          preferences?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          name?: string | null
          preferences?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_id_fkey"
            columns: ["id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      tasks: {
        Row: {
          id: string
          user_id: string | null
          name: string
          deadline: string
          urgency_level: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown: Json | null
          relevant_info: Json | null
          link: string | null
          completed: boolean | null
          calendar_event_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          deadline: string
          urgency_level: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown?: Json | null
          relevant_info?: Json | null
          link?: string | null
          completed?: boolean | null
          calendar_event_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          deadline?: string
          urgency_level?: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown?: Json | null
          relevant_info?: Json | null
          link?: string | null
          completed?: boolean | null
          calendar_event_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      task_steps: {
        Row: {
          id: string
          task_id: string | null
          description: string
          completed: boolean | null
          order_index: number
          created_at: string
        }
        Insert: {
          id?: string
          task_id?: string | null
          description: string
          completed?: boolean | null
          order_index: number
          created_at?: string
        }
        Update: {
          id?: string
          task_id?: string | null
          description?: string
          completed?: boolean | null
          order_index?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_steps_task_id_fkey"
            columns: ["task_id"]
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          }
        ]
      }
      calendar_integrations: {
        Row: {
          id: string
          user_id: string | null
          provider: 'google' | 'outlook' | 'apple'
          access_token: string | null
          refresh_token: string | null
          expires_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          provider: 'google' | 'outlook' | 'apple'
          access_token?: string | null
          refresh_token?: string | null
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          provider?: 'google' | 'outlook' | 'apple'
          access_token?: string | null
          refresh_token?: string | null
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_integrations_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}