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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      abuse_requests: {
        Row: {
          created_at: string
          duration_minutes: number
          event_type: string
          id: string
          reason: string | null
          requested_date: string
          requested_time: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes?: number
          event_type: string
          id?: string
          reason?: string | null
          requested_date: string
          requested_time: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          event_type?: string
          id?: string
          reason?: string | null
          requested_date?: string
          requested_time?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      active_players: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          last_seen: string
          mode: string
          room_code: string | null
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_seen?: string
          mode: string
          room_code?: string | null
          user_id?: string | null
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_seen?: string
          mode?: string
          room_code?: string | null
          user_id?: string | null
          username?: string
        }
        Relationships: []
      }
      ad_exemptions: {
        Row: {
          granted_at: string
          granted_by: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by: string
          id?: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      ad_signups: {
        Row: {
          ad_id: string | null
          created_at: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
          username: string
        }
        Update: {
          ad_id?: string | null
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_signups_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_abuse_events: {
        Row: {
          created_at: string
          created_by: string
          event_type: string
          expires_at: string
          id: string
          is_active: boolean
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          event_type: string
          expires_at: string
          id?: string
          is_active?: boolean
          metadata?: Json | null
        }
        Update: {
          created_at?: string
          created_by?: string
          event_type?: string
          expires_at?: string
          id?: string
          is_active?: boolean
          metadata?: Json | null
        }
        Relationships: []
      }
      admin_abuse_schedule: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number
          event_type: string
          id: string
          is_activated: boolean
          scheduled_date: string
          scheduled_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number
          event_type: string
          id?: string
          is_activated?: boolean
          scheduled_date: string
          scheduled_time: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number
          event_type?: string
          id?: string
          is_activated?: boolean
          scheduled_date?: string
          scheduled_time?: string
        }
        Relationships: []
      }
      ads: {
        Row: {
          created_at: string
          created_by: string
          description: string
          expires_at: string | null
          id: string
          image_url: string | null
          is_active: boolean
          target_url: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description: string
          expires_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          target_url: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          expires_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          target_url?: string
          title?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          messages: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      ai_manager_log: {
        Row: {
          command: string
          created_at: string
          id: string
          owner_id: string
          response: string | null
        }
        ComputedFields: never
        Insert: {
          command: string
          created_at?: string
          id?: string
          owner_id: string
          response?: string | null
        }
        Update: {
          command?: string
          created_at?: string
          id?: string
          owner_id?: string
          response?: string | null
        }
        Relationships: []
      }
      alt_detections: {
        Row: {
          alt_user_id: string
          alt_username: string
          created_at: string
          detection_details: Json | null
          detection_method: string
          id: string
          primary_user_id: string
          primary_username: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          alt_user_id: string
          alt_username: string
          created_at?: string
          detection_details?: Json | null
          detection_method: string
          id?: string
          primary_user_id: string
          primary_username: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          alt_user_id?: string
          alt_username?: string
          created_at?: string
          detection_details?: Json | null
          detection_method?: string
          id?: string
          primary_user_id?: string
          primary_username?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      anti_cheat_settings: {
        Row: {
          ban_hours: number
          enabled: boolean
          id: string
          max_accuracy_percent: number
          max_afk_ms: number
          max_flamethrower_kills: number
          max_map_bounds_multiplier: number
          max_score_per_minute: number
          max_session_score: number
          rapid_kill_threshold: number
          rapid_kill_window_seconds: number
          speed_hack_threshold: number
          teleport_distance_threshold: number
          updated_at: string
          updated_by: string | null
          warnings_before_ban: number
        }
        ComputedFields: never
        Insert: {
          ban_hours?: number
          enabled?: boolean
          id?: string
          max_accuracy_percent?: number
          max_afk_ms?: number
          max_flamethrower_kills?: number
          max_map_bounds_multiplier?: number
          max_score_per_minute?: number
          max_session_score?: number
          rapid_kill_threshold?: number
          rapid_kill_window_seconds?: number
          speed_hack_threshold?: number
          teleport_distance_threshold?: number
          updated_at?: string
          updated_by?: string | null
          warnings_before_ban?: number
        }
        Update: {
          ban_hours?: number
          enabled?: boolean
          id?: string
          max_accuracy_percent?: number
          max_afk_ms?: number
          max_flamethrower_kills?: number
          max_map_bounds_multiplier?: number
          max_score_per_minute?: number
          max_session_score?: number
          rapid_kill_threshold?: number
          rapid_kill_window_seconds?: number
          speed_hack_threshold?: number
          teleport_distance_threshold?: number
          updated_at?: string
          updated_by?: string | null
          warnings_before_ban?: number
        }
        Relationships: []
      }
      app_config: {
        Row: {
          created_at: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      auth_outage_status: {
        Row: {
          alert_claimed_at: string | null
          alert_sent: boolean
          auth_down: boolean
          checked_at: string | null
          consecutive_failures: number
          forced_temporary: boolean
          id: boolean
          outage_started_at: string | null
          probe_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          alert_claimed_at?: string | null
          alert_sent?: boolean
          auth_down?: boolean
          checked_at?: string | null
          consecutive_failures?: number
          forced_temporary?: boolean
          id?: boolean
          outage_started_at?: string | null
          probe_started_at?: string | null
        }
        Update: {
          alert_claimed_at?: string | null
          alert_sent?: boolean
          auth_down?: boolean
          checked_at?: string | null
          consecutive_failures?: number
          forced_temporary?: boolean
          id?: boolean
          outage_started_at?: string | null
          probe_started_at?: string | null
        }
        Relationships: []
      }
      ban_reason_durations: {
        Row: {
          hours: number
          label: string
          reason_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hours: number
          label: string
          reason_key: string
          updated_at?: string
        }
        Update: {
          hours?: number
          label?: string
          reason_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      bans: {
        Row: {
          banned_at: string
          banned_by: string
          expires_at: string
          hours: number
          id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_at?: string
          banned_by: string
          expires_at: string
          hours: number
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_at?: string
          banned_by?: string
          expires_at?: string
          hours?: number
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      beta_tasks: {
        Row: {
          assigned_by: string
          completed_at: string | null
          created_at: string
          description: string
          feedback: string | null
          id: string
          status: string
          tester_user_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          completed_at?: string | null
          created_at?: string
          description: string
          feedback?: string | null
          id?: string
          status?: string
          tester_user_id: string
          title: string
        }
        Update: {
          assigned_by?: string
          completed_at?: string | null
          created_at?: string
          description?: string
          feedback?: string | null
          id?: string
          status?: string
          tester_user_id?: string
          title?: string
        }
        Relationships: []
      }
      beta_testers: {
        Row: {
          granted_at: string
          granted_by: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by: string
          id?: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      broadcasts: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_active: boolean
          message: string
          show_on_first_login: boolean | null
          target_user_id: string | null
          target_username: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message: string
          show_on_first_login?: boolean | null
          target_user_id?: string | null
          target_username?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message?: string
          show_on_first_login?: boolean | null
          target_user_id?: string | null
          target_username?: string | null
          title?: string | null
        }
        Relationships: []
      }
      building_materials: {
        Row: {
          metal: number
          stone: number
          updated_at: string
          user_id: string
          window_kills: number
          window_start: string
          wood: number
        }
        ComputedFields: never
        Insert: {
          metal?: number
          stone?: number
          updated_at?: string
          user_id: string
          window_kills?: number
          window_start?: string
          wood?: number
        }
        Update: {
          metal?: number
          stone?: number
          updated_at?: string
          user_id?: string
          window_kills?: number
          window_start?: string
          wood?: number
        }
        Relationships: []
      }
      chat_permissions: {
        Row: {
          can_use_commands: boolean
          granted_at: string
          granted_by: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_use_commands?: boolean
          granted_at?: string
          granted_by?: string | null
          id?: string
          user_id: string
        }
        Update: {
          can_use_commands?: boolean
          granted_at?: string
          granted_by?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_warnings: {
        Row: {
          created_at: string
          id: string
          is_chat_banned: boolean
          last_warning_at: string | null
          user_id: string
          warning_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_chat_banned?: boolean
          last_warning_at?: string | null
          user_id: string
          warning_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_chat_banned?: boolean
          last_warning_at?: string | null
          user_id?: string
          warning_count?: number
        }
        Relationships: []
      }
      class_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          description: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          max_students: number | null
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_students?: number | null
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_students?: number | null
          name?: string
        }
        Relationships: []
      }
      class_math_problems: {
        Row: {
          answer: string
          class_code_id: string | null
          created_at: string
          created_by: string
          id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          class_code_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          question: string
        }
        Update: {
          answer?: string
          class_code_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_math_problems_class_code_id_fkey"
            columns: ["class_code_id"]
            isOneToOne: false
            referencedRelation: "class_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_code_id: string
          id: string
          ip_address: string | null
          is_ip_blocked: boolean | null
          joined_at: string
          session_ends_at: string | null
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          class_code_id: string
          id?: string
          ip_address?: string | null
          is_ip_blocked?: boolean | null
          joined_at?: string
          session_ends_at?: string | null
          user_id: string
          username: string
        }
        Update: {
          class_code_id?: string
          id?: string
          ip_address?: string | null
          is_ip_blocked?: boolean | null
          joined_at?: string
          session_ends_at?: string | null
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_code_id_fkey"
            columns: ["class_code_id"]
            isOneToOne: false
            referencedRelation: "class_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_gamemodes: {
        Row: {
          allowed_weapons: string[]
          ammo_infinite: boolean
          auto_heal: boolean
          auto_heal_rate: number
          bg_color_bottom: string
          bg_color_top: string
          created_at: string
          creator_id: string
          creator_notes: string | null
          creator_username: string
          damage_mult: number
          description: string | null
          difficulty_ramp: number
          enemies_per_wave: number
          enemy_color: string
          enemy_health: number
          enemy_size_mult: number
          enemy_speed_mult: number
          fog_density: number
          fog_enabled: boolean
          friendly_fire: boolean
          gravity_mult: number
          id: string
          is_public: boolean
          lives: number
          map_background: string | null
          max_enemies: number
          minimap_enabled: boolean
          name: string
          pickup_chance: number
          player_health: number
          player_size_mult: number
          player_speed_mult: number
          reviewed_at: string | null
          reviewed_by: string | null
          score_multiplier: number
          shield_duration: number
          shield_on_spawn: boolean
          show_health_gui: boolean
          show_score: boolean
          slug: string
          spawn_interval: number
          status: string
          time_limit: number
          updated_at: string
          wave_mode: boolean
        }
        ComputedFields: never
        Insert: {
          allowed_weapons?: string[]
          ammo_infinite?: boolean
          auto_heal?: boolean
          auto_heal_rate?: number
          bg_color_bottom?: string
          bg_color_top?: string
          created_at?: string
          creator_id: string
          creator_notes?: string | null
          creator_username: string
          damage_mult?: number
          description?: string | null
          difficulty_ramp?: number
          enemies_per_wave?: number
          enemy_color?: string
          enemy_health?: number
          enemy_size_mult?: number
          enemy_speed_mult?: number
          fog_density?: number
          fog_enabled?: boolean
          friendly_fire?: boolean
          gravity_mult?: number
          id?: string
          is_public?: boolean
          lives?: number
          map_background?: string | null
          max_enemies?: number
          minimap_enabled?: boolean
          name: string
          pickup_chance?: number
          player_health?: number
          player_size_mult?: number
          player_speed_mult?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          score_multiplier?: number
          shield_duration?: number
          shield_on_spawn?: boolean
          show_health_gui?: boolean
          show_score?: boolean
          slug: string
          spawn_interval?: number
          status?: string
          time_limit?: number
          updated_at?: string
          wave_mode?: boolean
        }
        Update: {
          allowed_weapons?: string[]
          ammo_infinite?: boolean
          auto_heal?: boolean
          auto_heal_rate?: number
          bg_color_bottom?: string
          bg_color_top?: string
          created_at?: string
          creator_id?: string
          creator_notes?: string | null
          creator_username?: string
          damage_mult?: number
          description?: string | null
          difficulty_ramp?: number
          enemies_per_wave?: number
          enemy_color?: string
          enemy_health?: number
          enemy_size_mult?: number
          enemy_speed_mult?: number
          fog_density?: number
          fog_enabled?: boolean
          friendly_fire?: boolean
          gravity_mult?: number
          id?: string
          is_public?: boolean
          lives?: number
          map_background?: string | null
          max_enemies?: number
          minimap_enabled?: boolean
          name?: string
          pickup_chance?: number
          player_health?: number
          player_size_mult?: number
          player_speed_mult?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          score_multiplier?: number
          shield_duration?: number
          shield_on_spawn?: boolean
          show_health_gui?: boolean
          show_score?: boolean
          slug?: string
          spawn_interval?: number
          status?: string
          time_limit?: number
          updated_at?: string
          wave_mode?: boolean
        }
        Relationships: []
      }
      custom_skins: {
        Row: {
          created_at: string
          created_by: string
          id: string
          image_data: string
          is_active: boolean
          name: string
          price_coins: number
          price_gems: number
          price_gold: number
          special_power: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          image_data: string
          is_active?: boolean
          name: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
          special_power?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          image_data?: string
          is_active?: boolean
          name?: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
          special_power?: string | null
        }
        Relationships: []
      }
      custom_weapons: {
        Row: {
          ammo: number
          bullet_speed: number
          bullets_per_shot: number | null
          color: string
          created_at: string
          created_by: string
          damage: number
          description: string | null
          fire_rate: number
          game_mode: string | null
          id: string
          is_active: boolean
          is_default: boolean
          is_enabled: boolean
          is_melee: boolean
          name: string
          price_coins: number
          price_gems: number
          spread: number
          updated_at: string
          weapon_key: string | null
        }
        ComputedFields: never
        Insert: {
          ammo?: number
          bullet_speed?: number
          bullets_per_shot?: number | null
          color?: string
          created_at?: string
          created_by: string
          damage?: number
          description?: string | null
          fire_rate?: number
          game_mode?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_enabled?: boolean
          is_melee?: boolean
          name: string
          price_coins?: number
          price_gems?: number
          spread?: number
          updated_at?: string
          weapon_key?: string | null
        }
        Update: {
          ammo?: number
          bullet_speed?: number
          bullets_per_shot?: number | null
          color?: string
          created_at?: string
          created_by?: string
          damage?: number
          description?: string | null
          fire_rate?: number
          game_mode?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_enabled?: boolean
          is_melee?: boolean
          name?: string
          price_coins?: number
          price_gems?: number
          spread?: number
          updated_at?: string
          weapon_key?: string | null
        }
        Relationships: []
      }
      daily_rewards: {
        Row: {
          claimed_at: string
          id: string
          reward_type: string
          reward_value: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          id?: string
          reward_type: string
          reward_value: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          reward_type?: string
          reward_value?: string
          user_id?: string
        }
        Relationships: []
      }
      deleted_accounts: {
        Row: {
          account_data: Json | null
          deleted_at: string
          deleted_by: string
          deletion_reason: string | null
          expires_at: string
          id: string
          original_user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          account_data?: Json | null
          deleted_at?: string
          deleted_by: string
          deletion_reason?: string | null
          expires_at?: string
          id?: string
          original_user_id: string
          username: string
        }
        Update: {
          account_data?: Json | null
          deleted_at?: string
          deleted_by?: string
          deletion_reason?: string | null
          expires_at?: string
          id?: string
          original_user_id?: string
          username?: string
        }
        Relationships: []
      }
      dragon_claims: {
        Row: {
          claimed_at: string
          id: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          id?: string
          user_id: string
          username: string
        }
        Update: {
          claimed_at?: string
          id?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      equipped_loadout: {
        Row: {
          equipped_power: string | null
          id: string
          slot_1: string | null
          slot_2: string | null
          slot_3: string | null
          slot_4: string | null
          slot_5: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          equipped_power?: string | null
          id?: string
          slot_1?: string | null
          slot_2?: string | null
          slot_3?: string | null
          slot_4?: string | null
          slot_5?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          equipped_power?: string | null
          id?: string
          slot_1?: string | null
          slot_2?: string | null
          slot_3?: string | null
          slot_4?: string | null
          slot_5?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      equipped_pet: {
        Row: {
          id: string
          pet_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          pet_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          pet_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipped_pet_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_locks: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          label: string
          min_role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          label?: string
          min_role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          label?: string
          min_role?: string
          updated_at?: string
        }
        Relationships: []
      }
      feedback_messages: {
        Row: {
          content: string
          created_at: string
          feedback_type: string
          from_user_id: string
          from_username: string
          id: string
          is_processed: boolean
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          feedback_type?: string
          from_user_id: string
          from_username: string
          id?: string
          is_processed?: boolean
        }
        Update: {
          content?: string
          created_at?: string
          feedback_type?: string
          from_user_id?: string
          from_username?: string
          id?: string
          is_processed?: boolean
        }
        Relationships: []
      }
      food_pass_progress: {
        Row: {
          claimed_tiers: number[]
          current_tier: number
          daily_reward_date: string | null
          daily_reward_day: number
          daily_reward_upgraded: boolean
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_tiers?: number[]
          current_tier?: number
          daily_reward_date?: string | null
          daily_reward_day?: number
          daily_reward_upgraded?: boolean
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          claimed_tiers?: number[]
          current_tier?: number
          daily_reward_date?: string | null
          daily_reward_day?: number
          daily_reward_upgraded?: boolean
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      food_pass_tiers: {
        Row: {
          created_at: string
          id: string
          power_unlock: string | null
          reward_type: string
          reward_value: number
          score_required: number
          skin_id: string | null
          tier: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          power_unlock?: string | null
          reward_type: string
          reward_value?: number
          score_required: number
          skin_id?: string | null
          tier: number
        }
        Update: {
          created_at?: string
          id?: string
          power_unlock?: string | null
          reward_type?: string
          reward_value?: number
          score_required?: number
          skin_id?: string | null
          tier?: number
        }
        Relationships: [
          {
            foreignKeyName: "food_pass_tiers_skin_id_fkey"
            columns: ["skin_id"]
            isOneToOne: false
            referencedRelation: "custom_skins"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_messages: {
        Row: {
          clip_id: string | null
          content: string | null
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          clip_id?: string | null
          content?: string | null
          created_at?: string
          id?: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          clip_id?: string | null
          content?: string | null
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_messages_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: false
            referencedRelation: "game_recordings"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_settings: {
        Row: {
          allow_join_anytime: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_join_anytime?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_join_anytime?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: []
      }
      game_invites: {
        Row: {
          created_at: string
          expires_at: string
          from_user_id: string
          from_username: string
          id: string
          mode: string
          room_code: string | null
          to_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          from_user_id: string
          from_username: string
          id?: string
          mode: string
          room_code?: string | null
          to_user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          from_user_id?: string
          from_username?: string
          id?: string
          mode?: string
          room_code?: string | null
          to_user_id?: string
        }
        Relationships: []
      }
      game_recordings: {
        Row: {
          clip_start_seconds: number
          created_at: string
          duration_seconds: number
          file_size: number | null
          file_url: string | null
          id: string
          is_clip: boolean
          kills: number | null
          mode: string
          score: number | null
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          clip_start_seconds?: number
          created_at?: string
          duration_seconds?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_clip?: boolean
          kills?: number | null
          mode: string
          score?: number | null
          user_id: string
          username: string
        }
        Update: {
          clip_start_seconds?: number
          created_at?: string
          duration_seconds?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_clip?: boolean
          kills?: number | null
          mode?: string
          score?: number | null
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      game_rooms: {
        Row: {
          code: string
          created_at: string
          ended_at: string | null
          host_id: string
          id: string
          max_players: number
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          ended_at?: string | null
          host_id: string
          id?: string
          max_players?: number
          started_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          ended_at?: string | null
          host_id?: string
          id?: string
          max_players?: number
          started_at?: string | null
        }
        Relationships: []
      }
      game_settings: {
        Row: {
          beta_preview_url: string | null
          boss_disabled: boolean
          created_at: string
          disabled_message: string | null
          event_theme: string | null
          id: string
          leaderboard_public: boolean
          lobby_background: string | null
          multiplayer_disabled: boolean
          normal_disabled: boolean | null
          normal_disabled_message: string | null
          ranked_disabled: boolean | null
          school_disabled: boolean | null
          school_disabled_message: string | null
          solo_disabled: boolean
          updated_at: string
          website_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          beta_preview_url?: string | null
          boss_disabled?: boolean
          created_at?: string
          disabled_message?: string | null
          event_theme?: string | null
          id?: string
          leaderboard_public?: boolean
          lobby_background?: string | null
          multiplayer_disabled?: boolean
          normal_disabled?: boolean | null
          normal_disabled_message?: string | null
          ranked_disabled?: boolean | null
          school_disabled?: boolean | null
          school_disabled_message?: string | null
          solo_disabled?: boolean
          updated_at?: string
          website_enabled?: boolean
        }
        Update: {
          beta_preview_url?: string | null
          boss_disabled?: boolean
          created_at?: string
          disabled_message?: string | null
          event_theme?: string | null
          id?: string
          leaderboard_public?: boolean
          lobby_background?: string | null
          multiplayer_disabled?: boolean
          normal_disabled?: boolean | null
          normal_disabled_message?: string | null
          ranked_disabled?: boolean | null
          school_disabled?: boolean | null
          school_disabled_message?: string | null
          solo_disabled?: boolean
          updated_at?: string
          website_enabled?: boolean
        }
        Relationships: []
      }
      game_updates: {
        Row: {
          created_at: string
          created_by: string
          description: string
          id: string
          is_beta: boolean
          is_released: boolean
          is_seasonal: boolean
          name: string
          released_at: string | null
          season: string | null
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description: string
          id?: string
          is_beta?: boolean
          is_released?: boolean
          is_seasonal?: boolean
          name: string
          released_at?: string | null
          season?: string | null
          summary?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          is_beta?: boolean
          is_released?: boolean
          is_seasonal?: boolean
          name?: string
          released_at?: string | null
          season?: string | null
          summary?: string | null
        }
        Relationships: []
      }
      global_chat: {
        Row: {
          created_at: string
          id: string
          message: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      helper_reward_claims: {
        Row: {
          discord_username: string
          last_weekly_reward_at: string
          linked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          discord_username: string
          last_weekly_reward_at?: string
          linked_at?: string
          user_id: string
        }
        Update: {
          discord_username?: string
          last_weekly_reward_at?: string
          linked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      infinite_currency_backup: {
        Row: {
          coins: number
          created_at: string
          gems: number
          gold: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins: number
          created_at?: string
          gems: number
          gold: number
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          gems?: number
          gold?: number
          user_id?: string
        }
        Relationships: []
      }
      ip_bans: {
        Row: {
          banned_at: string
          banned_by: string
          expires_at: string | null
          id: string
          ip_address: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          banned_at?: string
          banned_by: string
          expires_at?: string | null
          id?: string
          ip_address: string
          reason?: string | null
        }
        Update: {
          banned_at?: string
          banned_by?: string
          expires_at?: string | null
          id?: string
          ip_address?: string
          reason?: string | null
        }
        Relationships: []
      }
      kill_stats: {
        Row: {
          created_at: string
          deaths: number
          id: string
          kills: number
          room_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deaths?: number
          id?: string
          kills?: number
          room_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          deaths?: number
          id?: string
          kills?: number
          room_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kill_stats_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      "link-account": {
        Row: {
          foodfps_username: string | null
          status: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          foodfps_username?: string | null
          status?: string | null
          username: string
        }
        Update: {
          foodfps_username?: string | null
          status?: string | null
          username?: string
        }
        Relationships: []
      }
      live_events: {
        Row: {
          enabled: boolean
          ends_at: string | null
          id: string
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          ends_at?: string | null
          id: string
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          ends_at?: string | null
          id?: string
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      live_game_routes: {
        Row: {
          created_at: string
          room_key: string
          server_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          room_key: string
          server_id: string
        }
        Update: {
          created_at?: string
          room_key?: string
          server_id?: string
        }
        Relationships: []
      }
      login_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_login_date: string
          longest_streak: number
          total_logins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_login_date?: string
          longest_streak?: number
          total_logins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_login_date?: string
          longest_streak?: number
          total_logins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          from_user_id: string
          from_username: string
          id: string
          is_appeal: boolean
          is_feedback: boolean
          is_read: boolean
          subject: string
          to_user_id: string
          to_username: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          from_user_id: string
          from_username: string
          id?: string
          is_appeal?: boolean
          is_feedback?: boolean
          is_read?: boolean
          subject: string
          to_user_id: string
          to_username: string
        }
        Update: {
          content?: string
          created_at?: string
          from_user_id?: string
          from_username?: string
          id?: string
          is_appeal?: boolean
          is_feedback?: boolean
          is_read?: boolean
          subject?: string
          to_user_id?: string
          to_username?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          banned: boolean
          broadcasts: boolean
          created_at: string
          enabled: boolean
          gamemode_approved: boolean
          id: string
          leaderboard: boolean
          mentioned: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned?: boolean
          broadcasts?: boolean
          created_at?: string
          enabled?: boolean
          gamemode_approved?: boolean
          id?: string
          leaderboard?: boolean
          mentioned?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          banned?: boolean
          broadcasts?: boolean
          created_at?: string
          enabled?: boolean
          gamemode_approved?: boolean
          id?: string
          leaderboard?: boolean
          mentioned?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      offends: {
        Row: {
          created_at: string
          id: string
          offended_by: string
          offender_id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          offended_by: string
          offender_id: string
          reason?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          offended_by?: string
          offender_id?: string
          reason?: string | null
        }
        Relationships: []
      }
      open_world_progress: {
        Row: {
          created_at: string
          discovered_pois: string[]
          id: string
          last_x: number
          last_z: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discovered_pois?: string[]
          id?: string
          last_x?: number
          last_z?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discovered_pois?: string[]
          id?: string
          last_x?: number
          last_z?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pet_upgrades: {
        Row: {
          id: string
          level: number
          pet_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          level?: number
          pet_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          level?: number
          pet_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_upgrades_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      pets: {
        Row: {
          attack_range: number
          color: string
          created_at: string
          damage: number
          description: string | null
          emoji: string
          fire_rate: number
          id: string
          is_active: boolean
          move_data: NonNullable<Json>
          move_speed: number
          move_type: string
          name: string
          pet_key: string
          rarity: Database["public"]["Enums"]["pet_rarity"]
        }
        ComputedFields: never
        Insert: {
          attack_range?: number
          color?: string
          created_at?: string
          damage?: number
          description?: string | null
          emoji?: string
          fire_rate?: number
          id?: string
          is_active?: boolean
          move_data?: NonNullable<Json>
          move_speed?: number
          move_type?: string
          name: string
          pet_key: string
          rarity: Database["public"]["Enums"]["pet_rarity"]
        }
        Update: {
          attack_range?: number
          color?: string
          created_at?: string
          damage?: number
          description?: string | null
          emoji?: string
          fire_rate?: number
          id?: string
          is_active?: boolean
          move_data?: NonNullable<Json>
          move_speed?: number
          move_type?: string
          name?: string
          pet_key?: string
          rarity?: Database["public"]["Enums"]["pet_rarity"]
        }
        Relationships: []
      }
      player_currencies: {
        Row: {
          coins: number
          created_at: string
          gems: number
          gold: number
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          created_at?: string
          gems?: number
          gold?: number
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          gems?: number
          gold?: number
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      player_custom_skins: {
        Row: {
          id: string
          purchased_at: string
          skin_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          purchased_at?: string
          skin_id: string
          user_id: string
        }
        Update: {
          id?: string
          purchased_at?: string
          skin_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_custom_skins_skin_id_fkey"
            columns: ["skin_id"]
            isOneToOne: false
            referencedRelation: "custom_skins"
            referencedColumns: ["id"]
          },
        ]
      }
      player_inventory: {
        Row: {
          id: string
          is_equipped: boolean
          item_id: string
          item_type: string
          purchased_at: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_equipped?: boolean
          item_id: string
          item_type: string
          purchased_at?: string
          quantity?: number
          user_id: string
        }
        Update: {
          id?: string
          is_equipped?: boolean
          item_id?: string
          item_type?: string
          purchased_at?: string
          quantity?: number
          user_id?: string
        }
        Relationships: []
      }
      player_owned_skins: {
        Row: {
          id: string
          purchased_at: string
          skin_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          purchased_at?: string
          skin_id: string
          user_id: string
        }
        Update: {
          id?: string
          purchased_at?: string
          skin_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_owned_skins_skin_id_fkey"
            columns: ["skin_id"]
            isOneToOne: false
            referencedRelation: "player_skins"
            referencedColumns: ["id"]
          },
        ]
      }
      player_pets: {
        Row: {
          id: string
          obtained_at: string
          obtained_via: string
          pet_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          obtained_at?: string
          obtained_via?: string
          pet_id: string
          user_id: string
        }
        Update: {
          id?: string
          obtained_at?: string
          obtained_via?: string
          pet_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_pets_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      player_progress: {
        Row: {
          created_at: string
          id: string
          unlocked_weapons: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          unlocked_weapons?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          unlocked_weapons?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      player_quests: {
        Row: {
          claimed: boolean
          completed: boolean
          completed_at: string | null
          expires_at: string | null
          id: string
          progress: number
          quest_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed?: boolean
          completed?: boolean
          completed_at?: string | null
          expires_at?: string | null
          id?: string
          progress?: number
          quest_id: string
          started_at?: string
          user_id: string
        }
        Update: {
          claimed?: boolean
          completed?: boolean
          completed_at?: string | null
          expires_at?: string | null
          id?: string
          progress?: number
          quest_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_quests_quest_id_fkey"
            columns: ["quest_id"]
            isOneToOne: false
            referencedRelation: "quests"
            referencedColumns: ["id"]
          },
        ]
      }
      player_skins: {
        Row: {
          color: string
          created_at: string
          id: string
          image_data: string | null
          is_seasonal: boolean
          name: string
          price_coins: number
          price_gems: number
          price_gold: number
          season: string | null
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          id?: string
          image_data?: string | null
          is_seasonal?: boolean
          name: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
          season?: string | null
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          image_data?: string | null
          is_seasonal?: boolean
          name?: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
          season?: string | null
        }
        Relationships: []
      }
      potion_inventory: {
        Row: {
          materials: NonNullable<Json>
          next_collect_at: string
          next_material: string
          potions: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          materials?: NonNullable<Json>
          next_collect_at?: string
          next_material?: string
          potions?: NonNullable<Json>
          user_id: string
        }
        Update: {
          materials?: NonNullable<Json>
          next_collect_at?: string
          next_material?: string
          potions?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          boss_level: number
          created_at: string
          forgot_password_disabled: boolean
          id: string
          last_score_update_at: string | null
          ranked_rank: string | null
          ranked_tier: number | null
          status: Database["public"]["Enums"]["user_status"] | null
          terms_accepted: boolean
          terms_accepted_at: string | null
          total_score: number
          tutorial_completed: boolean
          updated_at: string
          user_id: string
          username: string
          voice_terms_accepted: boolean
          voice_terms_accepted_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          boss_level?: number
          created_at?: string
          forgot_password_disabled?: boolean
          id?: string
          last_score_update_at?: string | null
          ranked_rank?: string | null
          ranked_tier?: number | null
          status?: Database["public"]["Enums"]["user_status"] | null
          terms_accepted?: boolean
          terms_accepted_at?: string | null
          total_score?: number
          tutorial_completed?: boolean
          updated_at?: string
          user_id: string
          username: string
          voice_terms_accepted?: boolean
          voice_terms_accepted_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          boss_level?: number
          created_at?: string
          forgot_password_disabled?: boolean
          id?: string
          last_score_update_at?: string | null
          ranked_rank?: string | null
          ranked_tier?: number | null
          status?: Database["public"]["Enums"]["user_status"] | null
          terms_accepted?: boolean
          terms_accepted_at?: string | null
          total_score?: number
          tutorial_completed?: boolean
          updated_at?: string
          user_id?: string
          username?: string
          voice_terms_accepted?: boolean
          voice_terms_accepted_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_vapid_keys: {
        Row: {
          created_at: string
          id: string
          private_key: string
          public_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          private_key: string
          public_key: string
        }
        Update: {
          created_at?: string
          id?: string
          private_key?: string
          public_key?: string
        }
        Relationships: []
      }
      quest_chains: {
        Row: {
          active: boolean
          created_at: string
          description: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      quests: {
        Row: {
          active: boolean
          chain_id: string | null
          chain_order: number
          created_at: string
          created_by: string | null
          description: string
          id: string
          map: string | null
          name: string
          objective_type: string
          objective_value: number
          quest_type: string
          reward_coins: number
          reward_gems: number
          reward_gold: number
          reward_xp: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          chain_id?: string | null
          chain_order?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          map?: string | null
          name: string
          objective_type: string
          objective_value?: number
          quest_type: string
          reward_coins?: number
          reward_gems?: number
          reward_gold?: number
          reward_xp?: number
        }
        Update: {
          active?: boolean
          chain_id?: string | null
          chain_order?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          map?: string | null
          name?: string
          objective_type?: string
          objective_value?: number
          quest_type?: string
          reward_coins?: number
          reward_gems?: number
          reward_gold?: number
          reward_xp?: number
        }
        Relationships: []
      }
      ranked_matches: {
        Row: {
          created_at: string
          enemies_killed: number
          id: string
          rank_earned: string | null
          tier_earned: number | null
          user_id: string
          victory: boolean
          waves_completed: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enemies_killed?: number
          id?: string
          rank_earned?: string | null
          tier_earned?: number | null
          user_id: string
          victory?: boolean
          waves_completed?: number
        }
        Update: {
          created_at?: string
          enemies_killed?: number
          id?: string
          rank_earned?: string | null
          tier_earned?: number | null
          user_id?: string
          victory?: boolean
          waves_completed?: number
        }
        Relationships: []
      }
      ranked_reward_claims: {
        Row: {
          claimed_at: string
          rank: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          rank: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          rank?: string
          user_id?: string
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          action_type: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      recording_reviews: {
        Row: {
          confidence: number | null
          created_at: string
          duration_seconds: number
          ended_at: string | null
          error: string | null
          findings: NonNullable<Json>
          game_mode: string | null
          id: string
          match_id: string
          model: string | null
          raw_deleted_at: string | null
          recording_count: number
          started_at: string | null
          status: string
          summary: string | null
          telemetry: NonNullable<Json>
          updated_at: string
          user_id: string
          username: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          error?: string | null
          findings?: NonNullable<Json>
          game_mode?: string | null
          id?: string
          match_id: string
          model?: string | null
          raw_deleted_at?: string | null
          recording_count?: number
          started_at?: string | null
          status?: string
          summary?: string | null
          telemetry?: NonNullable<Json>
          updated_at?: string
          user_id: string
          username?: string
          verdict?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          error?: string | null
          findings?: NonNullable<Json>
          game_mode?: string | null
          id?: string
          match_id?: string
          model?: string | null
          raw_deleted_at?: string | null
          recording_count?: number
          started_at?: string | null
          status?: string
          summary?: string | null
          telemetry?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          username?: string
          verdict?: string | null
        }
        Relationships: []
      }
      recovery_questions: {
        Row: {
          answer: string
          created_at: string
          id: string
          question: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          question: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          question?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      redeem_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          current_uses: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          reward_type: string
          reward_value: number
          skin_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          current_uses?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          reward_type: string
          reward_value?: number
          skin_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          current_uses?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          reward_type?: string
          reward_value?: number
          skin_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redeem_codes_skin_id_fkey"
            columns: ["skin_id"]
            isOneToOne: false
            referencedRelation: "custom_skins"
            referencedColumns: ["id"]
          },
        ]
      }
      redeemed_codes: {
        Row: {
          code_id: string
          id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          id?: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          code_id?: string
          id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redeemed_codes_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "redeem_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      room_players: {
        Row: {
          health: number | null
          id: string
          is_alive: boolean | null
          joined_at: string
          last_update: string
          position_x: number | null
          position_y: number | null
          room_id: string
          score: number | null
          user_id: string | null
          username: string
          weapon: string | null
        }
        ComputedFields: never
        Insert: {
          health?: number | null
          id?: string
          is_alive?: boolean | null
          joined_at?: string
          last_update?: string
          position_x?: number | null
          position_y?: number | null
          room_id: string
          score?: number | null
          user_id?: string | null
          username: string
          weapon?: string | null
        }
        Update: {
          health?: number | null
          id?: string
          is_alive?: boolean | null
          joined_at?: string
          last_update?: string
          position_x?: number | null
          position_y?: number | null
          room_id?: string
          score?: number | null
          user_id?: string | null
          username?: string
          weapon?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "room_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      session_recordings: {
        Row: {
          created_at: string
          duration_seconds: number
          file_size: number
          game_mode: string | null
          id: string
          match_id: string | null
          page_url: string | null
          recording_data: NonNullable<Json>
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number
          file_size?: number
          game_mode?: string | null
          id?: string
          match_id?: string | null
          page_url?: string | null
          recording_data?: NonNullable<Json>
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          file_size?: number
          game_mode?: string | null
          id?: string
          match_id?: string | null
          page_url?: string | null
          recording_data?: NonNullable<Json>
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      shooter1_abuse_events: {
        Row: {
          ended_at: string | null
          id: string
          kind: string
          started_at: string
          started_by: string
          started_by_name: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          kind?: string
          started_at?: string
          started_by: string
          started_by_name: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          kind?: string
          started_at?: string
          started_by?: string
          started_by_name?: string
        }
        Relationships: []
      }
      shooter1_bans: {
        Row: {
          banned_by: string
          created_at: string
          expires_at: string | null
          id: string
          lifted_at: string | null
          reason: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          expires_at?: string | null
          id?: string
          lifted_at?: string | null
          reason: string
          user_id: string
          username: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          lifted_at?: string | null
          reason?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      shooter1_owned_guns: {
        Row: {
          gun_id: string
          id: string
          purchased_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          gun_id: string
          id?: string
          purchased_at?: string
          user_id: string
        }
        Update: {
          gun_id?: string
          id?: string
          purchased_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          item_id: string
          item_type: string
          name: string
          price_coins: number
          price_gems: number
          price_gold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          item_id: string
          item_type: string
          name: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          item_id?: string
          item_type?: string
          name?: string
          price_coins?: number
          price_gems?: number
          price_gold?: number
        }
        Relationships: []
      }
      slack_join_log: {
        Row: {
          last_sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent_at?: string
          user_id: string
        }
        Update: {
          last_sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_approved: boolean
          is_pending: boolean
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_approved?: boolean
          is_pending?: boolean
          user_id: string
          username: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_approved?: boolean
          is_pending?: boolean
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      staff_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      sus_evidence: {
        Row: {
          banned_at: string | null
          batch_id: string
          confidence: number | null
          created_at: string
          error: string | null
          events: NonNullable<Json>
          flags: NonNullable<Json>
          game_mode: string
          id: string
          reasoning: string | null
          source: string
          status: string
          supporting_review_id: string | null
          user_id: string
          verdict: string | null
          verification_notes: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          banned_at?: string | null
          batch_id: string
          confidence?: number | null
          created_at?: string
          error?: string | null
          events?: NonNullable<Json>
          flags?: NonNullable<Json>
          game_mode: string
          id?: string
          reasoning?: string | null
          source?: string
          status?: string
          supporting_review_id?: string | null
          user_id: string
          verdict?: string | null
          verification_notes?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          banned_at?: string | null
          batch_id?: string
          confidence?: number | null
          created_at?: string
          error?: string | null
          events?: NonNullable<Json>
          flags?: NonNullable<Json>
          game_mode?: string
          id?: string
          reasoning?: string | null
          source?: string
          status?: string
          supporting_review_id?: string | null
          user_id?: string
          verdict?: string | null
          verification_notes?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sus_evidence_supporting_review_id_fkey"
            columns: ["supporting_review_id"]
            isOneToOne: false
            referencedRelation: "recording_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sus_evidence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sus_watches: {
        Row: {
          created_at: string
          enabled: boolean
          user_id: string
          watched_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          user_id: string
          watched_by: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          user_id?: string
          watched_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "sus_watches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      tournament_participants: {
        Row: {
          id: string
          is_bot: boolean
          joined_at: string
          kills: number
          placement: number | null
          tournament_id: string
          user_id: string
          username: string
          verified_kills: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_bot?: boolean
          joined_at?: string
          kills?: number
          placement?: number | null
          tournament_id: string
          user_id: string
          username: string
          verified_kills?: number
        }
        Update: {
          id?: string
          is_bot?: boolean
          joined_at?: string
          kills?: number
          placement?: number | null
          tournament_id?: string
          user_id?: string
          username?: string
          verified_kills?: number
        }
        Relationships: [
          {
            foreignKeyName: "tournament_participants_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_wishes: {
        Row: {
          created_at: string
          id: string
          tournament_id: string | null
          user_id: string
          username: string
          wish: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tournament_id?: string | null
          user_id: string
          username: string
          wish: string
        }
        Update: {
          created_at?: string
          id?: string
          tournament_id?: string | null
          user_id?: string
          username?: string
          wish?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_wishes_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          max_players: number
          name: string
          starts_at: string
          status: string
          winner_user_id: string | null
          winner_username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          max_players?: number
          name?: string
          starts_at: string
          status?: string
          winner_user_id?: string | null
          winner_username?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          max_players?: number
          name?: string
          starts_at?: string
          status?: string
          winner_user_id?: string | null
          winner_username?: string | null
        }
        Relationships: []
      }
      truck_court_cases: {
        Row: {
          created_at: string
          driver_statement: string
          evidence: NonNullable<Json>
          fine_amount: number
          id: string
          owner_decision_note: string | null
          owner_id: string | null
          owner_username: string | null
          reason: string
          reviewed_at: string | null
          session_started_at: string | null
          status: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_statement: string
          evidence?: NonNullable<Json>
          fine_amount: number
          id?: string
          owner_decision_note?: string | null
          owner_id?: string | null
          owner_username?: string | null
          reason: string
          reviewed_at?: string | null
          session_started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          driver_statement?: string
          evidence?: NonNullable<Json>
          fine_amount?: number
          id?: string
          owner_decision_note?: string | null
          owner_id?: string | null
          owner_username?: string | null
          reason?: string
          reviewed_at?: string | null
          session_started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      truck_court_messages: {
        Row: {
          case_id: string
          created_at: string
          id: string
          message: string
          sender_id: string
          sender_role: string
          sender_username: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          message: string
          sender_id: string
          sender_role: string
          sender_username: string
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          message?: string
          sender_id?: string
          sender_role?: string
          sender_username?: string
        }
        Relationships: [
          {
            foreignKeyName: "truck_court_messages_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "truck_court_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      voice_channel_members: {
        Row: {
          channel_id: string
          id: string
          invited_by: string
          joined_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          id?: string
          invited_by: string
          joined_at?: string
          user_id: string
          username: string
        }
        Update: {
          channel_id?: string
          id?: string
          invited_by?: string
          joined_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "voice_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_channels: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          is_public: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          is_public?: boolean
          name: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          is_public?: boolean
          name?: string
        }
        Relationships: []
      }
      voice_reports: {
        Row: {
          channel_id: string | null
          created_at: string
          id: string
          reason: string
          reported_user_id: string
          reported_username: string
          reporter_id: string
          reviewed: boolean
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          created_at?: string
          id?: string
          reason: string
          reported_user_id: string
          reported_username: string
          reporter_id: string
          reviewed?: boolean
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          reported_user_id?: string
          reported_username?: string
          reporter_id?: string
          reviewed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "voice_reports_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "voice_channels"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_player_currency: {
        Args: {
          _coins?: number
          _gems?: number
          _gold?: number
          _user_id: string
        }
        Returns: boolean
      }
      admin_set_player_stats: {
        Args: {
          _ranked_rank: string
          _ranked_tier: number
          _target_user_id: string
          _total_score: number
        }
        Returns: boolean
      }
      are_friends: { Args: { _a: string; _b: string }; Returns: boolean }
      assign_daily_quests: { Args: Record<PropertyKey, never>; Returns: number }
      assign_fake_rank: {
        Args: { _rank: string; _target_user_id: string }
        Returns: boolean
      }
      award_kill_materials: { Args: { _kills: number }; Returns: Json }
      buy_daily_reward_boost: { Args: { _kind: string }; Returns: boolean }
      buy_shooter1_gun: { Args: { _gun_id: string }; Returns: Json }
      can_try_potions: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_view_shared_clip: { Args: { _path: string }; Returns: boolean }
      check_rate_limit_and_ban: {
        Args: { _action_type: string; _user_id: string }
        Returns: boolean
      }
      claim_auth_health_probe: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      claim_auth_outage_alert: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      claim_daily_reward: { Args: { _skip?: boolean }; Returns: Json }
      claim_food_pass: { Args: { _tier?: number }; Returns: Json }
      claim_helper_weekly_reward: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_quest_reward: { Args: { _player_quest_id: string }; Returns: Json }
      claim_ranked_reward: { Args: { _rank: string }; Returns: boolean }
      complete_auth_health_probe: {
        Args: { _healthy: boolean }
        Returns: undefined
      }
      complete_discord_link: {
        Args: { _discord_username: string; _foodfps_username: string }
        Returns: Json
      }
      consume_health_pack: { Args: { _item_id: string }; Returns: boolean }
      credit_validated_currency: {
        Args: {
          _coins?: number
          _gems?: number
          _gold?: number
          _user_id: string
        }
        Returns: boolean
      }
      daily_reward_status: { Args: Record<PropertyKey, never>; Returns: Json }
      find_same_ip_players: {
        Args: { _ip: string }
        Returns: {
          user_id: string
          username: string
        }[]
      }
      food_pass_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          power_unlock: string
          reward_type: string
          reward_value: number
          score_required: number
          skin_id: string
          tier: number
        }[]
      }
      get_ban_hours_for_reason: { Args: { _reason: string }; Returns: number }
      get_ban_info: {
        Args: { _user_id: string }
        Returns: {
          expires_at: string
          hours_remaining: number
          reason: string
        }[]
      }
      get_class_info: {
        Args: { _user_id: string }
        Returns: {
          class_name: string
          school_mode_only: boolean
          session_ends_at: string
        }[]
      }
      get_display_ranks: {
        Args: { _user_ids: string[] }
        Returns: {
          rank: string
          user_id: string
        }[]
      }
      get_helper_users: {
        Args: { _user_ids: string[] }
        Returns: {
          user_id: string
        }[]
      }
      gift_currency: {
        Args: {
          _coins?: number
          _gems?: number
          _gold?: number
          _target_username: string
        }
        Returns: boolean
      }
      grant_all_pets_to_owner: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_ad_exemption: { Args: { _user_id: string }; Returns: boolean }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hatch_egg: {
        Args: { _egg_tier: Database["public"]["Enums"]["egg_tier"] }
        Returns: string
      }
      increment_quest_progress: {
        Args: { _amount?: number; _objective_type: string }
        Returns: number
      }
      infinite_currency_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_class_member: { Args: { _user_id: string }; Returns: boolean }
      is_owner: { Args: { _user_id: string }; Returns: boolean }
      is_shooter1_banned: { Args: { _user_id: string }; Returns: boolean }
      is_truck_court_owner: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_user_banned: { Args: { _user_id: string }; Returns: boolean }
      join_class: { Args: { _code: string }; Returns: Json }
      mark_truck_court_case_paid: {
        Args: { p_case_id: string }
        Returns: undefined
      }
      open_mystery_drop: { Args: { _tier: string }; Returns: Json }
      potion_action: {
        Args: { _action: string; _item?: string }
        Returns: Json
      }
      purchase_economy_item: {
        Args: { _id: string; _kind: string }
        Returns: Json
      }
      record_alt_detection: {
        Args: {
          _alt_user_id: string
          _alt_username: string
          _details?: Json
          _method: string
          _primary_user_id: string
          _primary_username: string
        }
        Returns: boolean
      }
      record_anti_cheat_offend: { Args: { _reason: string }; Returns: Json }
      redeem_reward_code: { Args: { _code: string }; Returns: Json }
      resolve_live_game_server: {
        Args: { _preferred_server?: string; _room_key: string }
        Returns: string
      }
      respond_friend_request: {
        Args: { _accept: boolean; _id: string }
        Returns: boolean
      }
      send_friend_request: { Args: { _username: string }; Returns: string }
      set_quest_progress_max: {
        Args: { _objective_type: string; _value: number }
        Returns: number
      }
      shooter1_can_use_gun: {
        Args: { _gun_id: string; _user_id: string }
        Returns: boolean
      }
      spend_wall_material: { Args: { _kind: string }; Returns: Json }
      sus_apply_ban: { Args: { _evidence_id: string }; Returns: boolean }
      sus_set_watch: {
        Args: { _enabled: boolean; _user_id: string }
        Returns: undefined
      }
      sus_status: { Args: Record<PropertyKey, never>; Returns: boolean }
      sus_verify_evidence: {
        Args: { _evidence_id: string; _notes: string; _review_id: string }
        Returns: boolean
      }
      sync_infinite_currency: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      track_login_reward: { Args: Record<PropertyKey, never>; Returns: Json }
      try_claim_dragon: { Args: Record<PropertyKey, never>; Returns: boolean }
      upgrade_pet: { Args: { _pet_id: string }; Returns: number }
    }
    Enums: {
      app_role:
        | "admin"
        | "moderator"
        | "user"
        | "teacher"
        | "owner"
        | "creator"
        | "fake_admin"
        | "fake_owner"
        | "helper"
      egg_tier: "wood" | "bronze" | "silver" | "gold" | "diamond"
      pet_rarity: "common" | "rare" | "epic" | "legendary" | "dragon"
      user_status: "active" | "offline"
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
      app_role: [
        "admin",
        "moderator",
        "user",
        "teacher",
        "owner",
        "creator",
        "fake_admin",
        "fake_owner",
        "helper",
      ],
      egg_tier: ["wood", "bronze", "silver", "gold", "diamond"],
      pet_rarity: ["common", "rare", "epic", "legendary", "dragon"],
      user_status: ["active", "offline"],
    },
  },
} as const
