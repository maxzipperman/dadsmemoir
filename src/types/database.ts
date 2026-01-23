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
      profiles: {
        Row: {
          id: string
          email: string | null
          display_name: string | null
          role: 'writer' | 'family'
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          display_name?: string | null
          role?: 'writer' | 'family'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          display_name?: string | null
          role?: 'writer' | 'family'
          created_at?: string
          updated_at?: string
        }
      }
      prompts: {
        Row: {
          id: string
          category: string
          prompt_text: string
          created_at: string
        }
        Insert: {
          id?: string
          category: string
          prompt_text: string
          created_at?: string
        }
        Update: {
          id?: string
          category?: string
          prompt_text?: string
          created_at?: string
        }
      }
      tags: {
        Row: {
          id: string
          user_id: string | null
          name: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          created_at?: string
        }
      }
      entries: {
        Row: {
          id: string
          user_id: string
          prompt_id: string | null
          custom_prompt: string | null
          content: string
          summary: string | null
          shared_with_family: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          prompt_id?: string | null
          custom_prompt?: string | null
          content?: string
          summary?: string | null
          shared_with_family?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          prompt_id?: string | null
          custom_prompt?: string | null
          content?: string
          summary?: string | null
          shared_with_family?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      entry_tags: {
        Row: {
          entry_id: string
          tag_id: string
        }
        Insert: {
          entry_id: string
          tag_id: string
        }
        Update: {
          entry_id?: string
          tag_id?: string
        }
      }
    }
    Functions: {
      search_entries: {
        Args: {
          search_query: string
          user_uuid: string
        }
        Returns: Database['public']['Tables']['entries']['Row'][]
      }
    }
  }
}

export type Profile = Database['public']['Tables']['profiles']['Row']
export type Prompt = Database['public']['Tables']['prompts']['Row']
export type Tag = Database['public']['Tables']['tags']['Row']
export type Entry = Database['public']['Tables']['entries']['Row']
export type EntryTag = Database['public']['Tables']['entry_tags']['Row']

export type EntryWithTags = Entry & {
  tags: Tag[]
  prompt?: Prompt | null
}
