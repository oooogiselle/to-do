
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_usage": {
                  Row: {
                    "cost_usd": number,"id": number,"input_tokens": number,"model": string,"output_tokens": number,"ts": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_usd": number,"id"?: never,"input_tokens": number,"model": string,"output_tokens": number,"ts"?: string,"user_id": string
                  }
                  Update: {
                    "cost_usd"?: number,"id"?: never,"input_tokens"?: number,"model"?: string,"output_tokens"?: number,"ts"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assistant_chats": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"focus_task_id": string | null,"id": string,"last_message_at": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"focus_task_id"?: string | null,"id"?: string,"last_message_at"?: string,"title"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"focus_task_id"?: string | null,"id"?: string,"last_message_at"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assistant_chats_focus_task_id_fkey"
      columns: ["focus_task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"assistant_messages": {
                  Row: {
                    "blocks": NonNullable<Json>,"chat_id": string | null,"content": string,"created_at": string,"deleted_at": string | null,"error": string | null,"focus_task_id": string | null,"follow_ups": NonNullable<Json>,"guard": (string)[],"id": string,"requested_at": string | null,"resolved": NonNullable<Json>,"role": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocks"?: NonNullable<Json>,"chat_id"?: string | null,"content"?: string,"created_at"?: string,"deleted_at"?: string | null,"error"?: string | null,"focus_task_id"?: string | null,"follow_ups"?: NonNullable<Json>,"guard"?: (string)[],"id"?: string,"requested_at"?: string | null,"resolved"?: NonNullable<Json>,"role": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "blocks"?: NonNullable<Json>,"chat_id"?: string | null,"content"?: string,"created_at"?: string,"deleted_at"?: string | null,"error"?: string | null,"focus_task_id"?: string | null,"follow_ups"?: NonNullable<Json>,"guard"?: (string)[],"id"?: string,"requested_at"?: string | null,"resolved"?: NonNullable<Json>,"role"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assistant_messages_chat_id_fkey"
      columns: ["chat_id"]
isOneToOne: false
      referencedRelation: "assistant_chats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assistant_messages_focus_task_id_fkey"
      columns: ["focus_task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_events": {
                  Row: {
                    "all_day": boolean,"busy": boolean,"calendar_id": string,"color": string | null,"end": string,"gcal_event_id": string,"start": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day"?: boolean,"busy"?: boolean,"calendar_id": string,"color"?: string | null,"end": string,"gcal_event_id": string,"start": string,"title"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "all_day"?: boolean,"busy"?: boolean,"calendar_id"?: string,"color"?: string | null,"end"?: string,"gcal_event_id"?: string,"start"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_events_user_id_calendar_id_fkey"
      columns: ["user_id","calendar_id"]
isOneToOne: false
      referencedRelation: "calendars"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"calendar_sync_state": {
                  Row: {
                    "calendar_id": string,"channel_expires_at": string | null,"channel_id": string | null,"channel_token": string | null,"last_synced_at": string | null,"resource_id": string | null,"sync_token": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calendar_id": string,"channel_expires_at"?: string | null,"channel_id"?: string | null,"channel_token"?: string | null,"last_synced_at"?: string | null,"resource_id"?: string | null,"sync_token"?: string | null,"user_id": string
                  }
                  Update: {
                    "calendar_id"?: string,"channel_expires_at"?: string | null,"channel_id"?: string | null,"channel_token"?: string | null,"last_synced_at"?: string | null,"resource_id"?: string | null,"sync_token"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_sync_state_user_id_calendar_id_fkey"
      columns: ["user_id","calendar_id"]
isOneToOne: true
      referencedRelation: "calendars"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"calendars": {
                  Row: {
                    "color": string | null,"id": string,"is_primary": boolean,"is_tasks_calendar": boolean,"selected": boolean,"summary": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"id": string,"is_primary"?: boolean,"is_tasks_calendar"?: boolean,"selected"?: boolean,"summary": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "color"?: string | null,"id"?: string,"is_primary"?: boolean,"is_tasks_calendar"?: boolean,"selected"?: boolean,"summary"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"day_plan_items": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"plan_date": string,"position": number,"step_id": string | null,"task_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"plan_date": string,"position"?: number,"step_id"?: string | null,"task_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"plan_date"?: string,"position"?: number,"step_id"?: string | null,"task_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "day_plan_items_step_id_fkey"
      columns: ["step_id"]
isOneToOne: false
      referencedRelation: "steps"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plan_items_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"google_accounts": {
                  Row: {
                    "created_at": string,"email": string,"needs_reconnect": boolean,"refresh_token_enc": string,"scopes": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"needs_reconnect"?: boolean,"refresh_token_enc": string,"scopes": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"needs_reconnect"?: boolean,"refresh_token_enc"?: string,"scopes"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"imports": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"kind": Database["public"]['Enums']["import_kind"],"list_id": string | null,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["import_kind"],"list_id"?: string | null,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["import_kind"],"list_id"?: string | null,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "imports_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    }
                  ]
                },"lists": {
                  Row: {
                    "color": string,"created_at": string,"deleted_at": string | null,"id": string,"kind": string,"name": string,"sort_order": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: string,"name": string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket": string,"hits": number,"user_id": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"hits"?: number,"user_id": string,"window_start": string
                  }
                  Update: {
                    "bucket"?: string,"hits"?: number,"user_id"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"settings": {
                  Row: {
                    "created_at": string,"default_block_min": number,"scheduling": NonNullable<Json>,"someday_assistant": NonNullable<Json>,"timezone": string,"timezone_sync": boolean,"updated_at": string,"user_id": string,"working_hours": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_block_min"?: number,"scheduling"?: NonNullable<Json>,"someday_assistant"?: NonNullable<Json>,"timezone"?: string,"timezone_sync"?: boolean,"updated_at"?: string,"user_id"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"default_block_min"?: number,"scheduling"?: NonNullable<Json>,"someday_assistant"?: NonNullable<Json>,"timezone"?: string,"timezone_sync"?: boolean,"updated_at"?: string,"user_id"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"steps": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"done": boolean,"due_at": string | null,"estimate_min": number | null,"id": string,"order": number,"task_id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"done"?: boolean,"due_at"?: string | null,"estimate_min"?: number | null,"id"?: string,"order"?: number,"task_id": string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"done"?: boolean,"due_at"?: string | null,"estimate_min"?: number | null,"id"?: string,"order"?: number,"task_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "steps_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assistant_note": string | null,"color": string | null,"completed_at": string | null,"created_at": string,"deleted_at": string | null,"done_dates": (string)[],"due_at": string | null,"estimate_min": number | null,"horizon": string | null,"id": string,"idea_kind": string | null,"import_id": string | null,"link_url": string | null,"list_id": string | null,"notes": string,"overdue_kept_due": string | null,"priority": Database["public"]['Enums']["priority"],"repeat": string,"repeat_days": (number)[],"research": Json | null,"source_quote": string | null,"start_date": string | null,"status": Database["public"]['Enums']["task_status"],"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assistant_note"?: string | null,"color"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"done_dates"?: (string)[],"due_at"?: string | null,"estimate_min"?: number | null,"horizon"?: string | null,"id"?: string,"idea_kind"?: string | null,"import_id"?: string | null,"link_url"?: string | null,"list_id"?: string | null,"notes"?: string,"overdue_kept_due"?: string | null,"priority"?: Database["public"]['Enums']["priority"],"repeat"?: string,"repeat_days"?: (number)[],"research"?: Json | null,"source_quote"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "assistant_note"?: string | null,"color"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"done_dates"?: (string)[],"due_at"?: string | null,"estimate_min"?: number | null,"horizon"?: string | null,"id"?: string,"idea_kind"?: string | null,"import_id"?: string | null,"link_url"?: string | null,"list_id"?: string | null,"notes"?: string,"overdue_kept_due"?: string | null,"priority"?: Database["public"]['Enums']["priority"],"repeat"?: string,"repeat_days"?: (number)[],"research"?: Json | null,"source_quote"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "imports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    }
                  ]
                },"time_blocks": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"end": string,"gcal_event_id": string,"id": string,"start": string,"step_id": string | null,"task_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"end": string,"gcal_event_id": string,"id"?: string,"start": string,"step_id"?: string | null,"task_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"end"?: string,"gcal_event_id"?: string,"id"?: string,"start"?: string,"step_id"?: string | null,"task_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_blocks_step_id_fkey"
      columns: ["step_id"]
isOneToOne: false
      referencedRelation: "steps"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_blocks_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "ai_spend":
{ Args: { "p_since": string,"p_user"?: string }; Returns: number
                           },
"commit_import":
{ Args: { "payload": Json }; Returns: Json
                           },
"hit_rate_limit":
{ Args: { "p_bucket": string,"p_max": number,"p_user": string,"p_window_seconds": number }; Returns: boolean
                           },
"replace_steps":
{ Args: { "p_steps": Json,"p_task": string }; Returns: Json
                           },
"set_task_done_date":
{ Args: { "p_date": string,"p_done": boolean,"p_task": string }; Returns: {
              "assistant_note": string | null,
"color": string | null,
"completed_at": string | null,
"created_at": string,
"deleted_at": string | null,
"done_dates": (string)[],
"due_at": string | null,
"estimate_min": number | null,
"horizon": string | null,
"id": string,
"idea_kind": string | null,
"import_id": string | null,
"link_url": string | null,
"list_id": string | null,
"notes": string,
"overdue_kept_due": string | null,
"priority": Database["public"]['Enums']["priority"],
"repeat": string,
"repeat_days": (number)[],
"research": Json | null,
"source_quote": string | null,
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"title": string,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: false
        isSetofReturn: true
      } }
          }
          Enums: {
            "import_kind": "text"|"syllabus","priority": "none"|"low"|"med"|"high","task_status": "open"|"done"|"archived"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "import_kind": ["text", "syllabus"],"priority": ["none", "low", "med", "high"],"task_status": ["open", "done", "archived"]
          }
        }
} as const
