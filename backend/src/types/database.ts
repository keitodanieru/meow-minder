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
      users: {
        Row: {
          id: string
          email: string
          name: string
          calendar_integrations: Json | null
          preferences: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          name: string
          calendar_integrations?: Json | null
          preferences?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string
          calendar_integrations?: Json | null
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
          breakdown: Json
          relevant_info: Json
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
          breakdown: Json
          relevant_info: Json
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
          breakdown?: Json
          relevant_info?: Json
          link?: string | null
          completed?: boolean
          user_id?: string
          calendar_event_id?: string | null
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