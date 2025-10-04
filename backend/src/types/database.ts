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
      }
      tasks: {
        Row: {
          id: string
          name: string
          deadline: string
          urgency_level: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown: Json | null
          relevant_info: Json | null
          link: string | null
          completed: boolean
          user_id: string
          calendar_event_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          deadline: string
          urgency_level: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown?: Json | null
          relevant_info?: Json | null
          link?: string | null
          completed?: boolean
          user_id: string
          calendar_event_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          deadline?: string
          urgency_level?: 'catnap' | 'radar' | 'staredown' | 'codered'
          breakdown?: Json | null
          relevant_info?: Json | null
          link?: string | null
          completed?: boolean
          user_id?: string
          calendar_event_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      task_steps: {
        Row: {
          id: string
          task_id: string
          description: string
          completed: boolean
          order_index: number
          created_at: string
        }
        Insert: {
          id?: string
          task_id: string
          description: string
          completed?: boolean
          order_index: number
          created_at?: string
        }
        Update: {
          id?: string
          task_id?: string
          description?: string
          completed?: boolean
          order_index?: number
          created_at?: string
        }
      }
      calendar_integrations: {
        Row: {
          id: string
          user_id: string
          provider: 'google' | 'outlook' | 'apple'
          access_token: string | null
          refresh_token: string | null
          expires_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          provider: 'google' | 'outlook' | 'apple'
          access_token?: string | null
          refresh_token?: string | null
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          provider?: 'google' | 'outlook' | 'apple'
          access_token?: string | null
          refresh_token?: string | null
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      urgency_level: 'catnap' | 'radar' | 'staredown' | 'codered'
    }
  }
}