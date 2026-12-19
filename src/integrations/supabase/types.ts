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
      admin_courtesy_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          notas: string | null
          plan: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          notas?: string | null
          plan?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          notas?: string | null
          plan?: string
        }
        Relationships: []
      }
      admin_module_overrides: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          module: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          module: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          module?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_log: {
        Row: {
          cached_input_tokens: number | null
          created_at: string
          funcion: string
          id: string
          input_tokens: number | null
          modelo: string
          output_tokens: number | null
          total_tokens: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached_input_tokens?: number | null
          created_at?: string
          funcion: string
          id?: string
          input_tokens?: number | null
          modelo: string
          output_tokens?: number | null
          total_tokens?: number | null
          user_id?: string | null
        }
        Update: {
          cached_input_tokens?: number | null
          created_at?: string
          funcion?: string
          id?: string
          input_tokens?: number | null
          modelo?: string
          output_tokens?: number | null
          total_tokens?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor: string
          confidence: number | null
          created_at: string
          description: string
          entity_id: string | null
          entity_type: string
          id: string
          new_value: Json | null
          previous_value: Json | null
          resolved_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string
          confidence?: number | null
          created_at?: string
          description: string
          entity_id?: string | null
          entity_type: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
          resolved_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          action?: string
          actor?: string
          confidence?: number | null
          created_at?: string
          description?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
          resolved_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_webhook_events: {
        Row: {
          created_at: string
          event_id: string
          event_type: string
          id: number
          outcome: string
          payload: NonNullable<Json>
          provider: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          event_type: string
          id?: never
          outcome?: string
          payload: NonNullable<Json>
          provider: string
        }
        Update: {
          created_at?: string
          event_id?: string
          event_type?: string
          id?: never
          outcome?: string
          payload?: NonNullable<Json>
          provider?: string
        }
        Relationships: []
      }
      biz_crm_contactos: {
        Row: {
          canal_origen: string | null
          cargo: string | null
          created_at: string
          email: string | null
          empresa: string | null
          estado: string
          fecha_proxima_accion: string | null
          id: string
          linkedin: string | null
          moneda: string
          nombre_contacto: string
          notas: string | null
          probabilidad: number | null
          proxima_accion: string | null
          sitio_web: string | null
          telefono: string | null
          updated_at: string
          user_id: string
          valor_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          canal_origen?: string | null
          cargo?: string | null
          created_at?: string
          email?: string | null
          empresa?: string | null
          estado?: string
          fecha_proxima_accion?: string | null
          id: string
          linkedin?: string | null
          moneda?: string
          nombre_contacto: string
          notas?: string | null
          probabilidad?: number | null
          proxima_accion?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          user_id: string
          valor_estimado?: number | null
        }
        Update: {
          canal_origen?: string | null
          cargo?: string | null
          created_at?: string
          email?: string | null
          empresa?: string | null
          estado?: string
          fecha_proxima_accion?: string | null
          id?: string
          linkedin?: string | null
          moneda?: string
          nombre_contacto?: string
          notas?: string | null
          probabilidad?: number | null
          proxima_accion?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          user_id?: string
          valor_estimado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "biz_crm_contactos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      business_assistant_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_assistant_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      business_blindspots: {
        Row: {
          action: string
          action_route: string | null
          category: Database["public"]["Enums"]["blindspot_category"]
          created_at: string
          detected_at: string
          dismissed_at: string | null
          entity_id: string | null
          entity_type: string | null
          fingerprint: string
          id: string
          impact: string
          metric_label: string | null
          metric_value: number | null
          resolved_at: string | null
          title: string
          updated_at: string
          urgency: Database["public"]["Enums"]["blindspot_urgency"]
          user_id: string
          why: string
        }
        ComputedFields: never
        Insert: {
          action: string
          action_route?: string | null
          category: Database["public"]["Enums"]["blindspot_category"]
          created_at?: string
          detected_at?: string
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          fingerprint: string
          id?: string
          impact: string
          metric_label?: string | null
          metric_value?: number | null
          resolved_at?: string | null
          title: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["blindspot_urgency"]
          user_id: string
          why: string
        }
        Update: {
          action?: string
          action_route?: string | null
          category?: Database["public"]["Enums"]["blindspot_category"]
          created_at?: string
          detected_at?: string
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          fingerprint?: string
          id?: string
          impact?: string
          metric_label?: string | null
          metric_value?: number | null
          resolved_at?: string | null
          title?: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["blindspot_urgency"]
          user_id?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_blindspots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      business_health_snapshots: {
        Row: {
          computed_at: string
          created_at: string
          delta: number
          id: string
          narrative: string | null
          previous_score: number | null
          score: number
          snapshot_date: string
          sub_scores: NonNullable<Json>
          top_reasons: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          created_at?: string
          delta?: number
          id?: string
          narrative?: string | null
          previous_score?: number | null
          score: number
          snapshot_date?: string
          sub_scores?: NonNullable<Json>
          top_reasons?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          computed_at?: string
          created_at?: string
          delta?: number
          id?: string
          narrative?: string | null
          previous_score?: number | null
          score?: number
          snapshot_date?: string
          sub_scores?: NonNullable<Json>
          top_reasons?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_health_snapshots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      business_profile: {
        Row: {
          booking_calendar_url: string | null
          ciudad: string | null
          created_at: string
          deletion_requested_at: string | null
          deletion_scheduled_for: string | null
          dias_laborales: number[]
          horario_fin: string
          horario_inicio: string
          industria: string | null
          nombre_negocio: string | null
          onboarding_completado: boolean
          tamano_equipo: string | null
          telefono_contacto: string | null
          tipo_negocio: string | null
          updated_at: string
          user_id: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          booking_calendar_url?: string | null
          ciudad?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          deletion_scheduled_for?: string | null
          dias_laborales?: number[]
          horario_fin?: string
          horario_inicio?: string
          industria?: string | null
          nombre_negocio?: string | null
          onboarding_completado?: boolean
          tamano_equipo?: string | null
          telefono_contacto?: string | null
          tipo_negocio?: string | null
          updated_at?: string
          user_id: string
          zona_horaria?: string
        }
        Update: {
          booking_calendar_url?: string | null
          ciudad?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          deletion_scheduled_for?: string | null
          dias_laborales?: number[]
          horario_fin?: string
          horario_inicio?: string
          industria?: string | null
          nombre_negocio?: string | null
          onboarding_completado?: boolean
          tamano_equipo?: string | null
          telefono_contacto?: string | null
          tipo_negocio?: string | null
          updated_at?: string
          user_id?: string
          zona_horaria?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_profile_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      calculation_runs: {
        Row: {
          calculation_type: string
          created_at: string
          formula_version: string
          id: string
          inputs: NonNullable<Json>
          notes: string[]
          outputs: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calculation_type: string
          created_at?: string
          formula_version?: string
          id?: string
          inputs?: NonNullable<Json>
          notes?: string[]
          outputs?: NonNullable<Json>
          user_id: string
        }
        Update: {
          calculation_type?: string
          created_at?: string
          formula_version?: string
          id?: string
          inputs?: NonNullable<Json>
          notes?: string[]
          outputs?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calculation_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      ceo_reports: {
        Row: {
          created_at: string
          headline: string | null
          health_score: number | null
          id: string
          metrics: NonNullable<Json>
          period: Database["public"]["Enums"]["ceo_report_period"]
          period_end: string
          period_start: string
          priorities: NonNullable<Json>
          risks: NonNullable<Json>
          summary_md: string | null
          updated_at: string
          user_id: string
          wins: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          headline?: string | null
          health_score?: number | null
          id?: string
          metrics?: NonNullable<Json>
          period: Database["public"]["Enums"]["ceo_report_period"]
          period_end: string
          period_start: string
          priorities?: NonNullable<Json>
          risks?: NonNullable<Json>
          summary_md?: string | null
          updated_at?: string
          user_id: string
          wins?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          headline?: string | null
          health_score?: number | null
          id?: string
          metrics?: NonNullable<Json>
          period?: Database["public"]["Enums"]["ceo_report_period"]
          period_end?: string
          period_start?: string
          priorities?: NonNullable<Json>
          risks?: NonNullable<Json>
          summary_md?: string | null
          updated_at?: string
          user_id?: string
          wins?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "ceo_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborators: {
        Row: {
          activo: boolean
          created_at: string
          email: string
          id: string
          nombre: string | null
          owner_user_id: string
          permisos: NonNullable<Json>
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          email: string
          id?: string
          nombre?: string | null
          owner_user_id?: string
          permisos?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string
          email?: string
          id?: string
          nombre?: string | null
          owner_user_id?: string
          permisos?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      courtesy_access_grants: {
        Row: {
          created_at: string
          email: string
          granted_by: string | null
          notas: string | null
          plan: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          granted_by?: string | null
          notas?: string | null
          plan?: string
        }
        Update: {
          created_at?: string
          email?: string
          granted_by?: string | null
          notas?: string | null
          plan?: string
        }
        Relationships: []
      }
      crm_acquisition_channels: {
        Row: {
          active: boolean
          color: string
          created_at: string
          id: string
          label: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          label: string
          slug: string
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          label?: string
          slug?: string
        }
        Relationships: []
      }
      crm_bot_config: {
        Row: {
          bot_enabled: boolean
          custom_prompt: string | null
          id: boolean
          instance_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bot_enabled?: boolean
          custom_prompt?: string | null
          id?: boolean
          instance_name?: string
          updated_at?: string
        }
        Update: {
          bot_enabled?: boolean
          custom_prompt?: string | null
          id?: boolean
          instance_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_bot_knowledge: {
        Row: {
          content: string
          created_at: string
          embedding: string | null
          id: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          source?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          source?: string | null
        }
        Relationships: []
      }
      crm_citas_diagnostico: {
        Row: {
          calendar_event_id: string | null
          created_at: string
          duracion_min: number
          email_prospecto: string | null
          es_pagada: boolean
          estado: string
          fecha_hora: string
          id: string
          meet_link: string | null
          moneda: string | null
          monto: number | null
          nombre_prospecto: string
          notas: string | null
          oportunidad_id: string | null
          source: string
          telefono_prospecto: string | null
        }
        ComputedFields: never
        Insert: {
          calendar_event_id?: string | null
          created_at?: string
          duracion_min?: number
          email_prospecto?: string | null
          es_pagada?: boolean
          estado?: string
          fecha_hora: string
          id?: string
          meet_link?: string | null
          moneda?: string | null
          monto?: number | null
          nombre_prospecto: string
          notas?: string | null
          oportunidad_id?: string | null
          source?: string
          telefono_prospecto?: string | null
        }
        Update: {
          calendar_event_id?: string | null
          created_at?: string
          duracion_min?: number
          email_prospecto?: string | null
          es_pagada?: boolean
          estado?: string
          fecha_hora?: string
          id?: string
          meet_link?: string | null
          moneda?: string | null
          monto?: number | null
          nombre_prospecto?: string
          notas?: string | null
          oportunidad_id?: string | null
          source?: string
          telefono_prospecto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_citas_diagnostico_oportunidad_id_fkey"
            columns: ["oportunidad_id"]
            isOneToOne: false
            referencedRelation: "crm_oportunidades"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_contenido_potencial: {
        Row: {
          autor: string | null
          comentario_sugerido: string | null
          detectado_en: string
          estado: string
          id: string
          plataforma: string
          razon: string | null
          resumen: string | null
          score_potencial: number | null
          url_publicacion: string
        }
        ComputedFields: never
        Insert: {
          autor?: string | null
          comentario_sugerido?: string | null
          detectado_en?: string
          estado?: string
          id?: string
          plataforma?: string
          razon?: string | null
          resumen?: string | null
          score_potencial?: number | null
          url_publicacion: string
        }
        Update: {
          autor?: string | null
          comentario_sugerido?: string | null
          detectado_en?: string
          estado?: string
          id?: string
          plataforma?: string
          razon?: string | null
          resumen?: string | null
          score_potencial?: number | null
          url_publicacion?: string
        }
        Relationships: []
      }
      crm_interacciones: {
        Row: {
          canal: string
          contenido: string | null
          created_by: string | null
          enlace: string | null
          id: string
          metadata: NonNullable<Json>
          ocurrido_en: string
          oportunidad_id: string
          tipo: string
          whatsapp_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          canal: string
          contenido?: string | null
          created_by?: string | null
          enlace?: string | null
          id?: string
          metadata?: NonNullable<Json>
          ocurrido_en?: string
          oportunidad_id: string
          tipo: string
          whatsapp_message_id?: string | null
        }
        Update: {
          canal?: string
          contenido?: string | null
          created_by?: string | null
          enlace?: string | null
          id?: string
          metadata?: NonNullable<Json>
          ocurrido_en?: string
          oportunidad_id?: string
          tipo?: string
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_interacciones_oportunidad_id_fkey"
            columns: ["oportunidad_id"]
            isOneToOne: false
            referencedRelation: "crm_oportunidades"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_oportunidades: {
        Row: {
          apollo_data: Json | null
          apollo_enriched_at: string | null
          canal_origen: string
          closed_at: string | null
          comision_porcentaje: number | null
          comision_valor: number | null
          confirmada: boolean
          created_at: string
          email: string | null
          email_message_id: string | null
          empresa: string | null
          estado: string
          fecha_siguiente_accion: string | null
          fuente_url: string | null
          id: string
          memoria_resumen: string | null
          memoria_updated_at: string | null
          moneda: string | null
          nombre_contacto: string
          notas: string | null
          origen: string
          playbook_email: string | null
          playbook_generated_at: string | null
          playbook_linkedin_conectar: boolean | null
          playbook_linkedin_mensaje: string | null
          playbook_linkedin_nota: string | null
          playbook_whatsapp_mensaje: string | null
          probabilidad: number | null
          servicio_id: string | null
          siguiente_accion: string | null
          sitio_web: string | null
          telefono: string | null
          updated_at: string
          valor_estimado: number | null
          vendedor: string | null
        }
        ComputedFields: never
        Insert: {
          apollo_data?: Json | null
          apollo_enriched_at?: string | null
          canal_origen?: string
          closed_at?: string | null
          comision_porcentaje?: number | null
          comision_valor?: number | null
          confirmada?: boolean
          created_at?: string
          email?: string | null
          email_message_id?: string | null
          empresa?: string | null
          estado?: string
          fecha_siguiente_accion?: string | null
          fuente_url?: string | null
          id?: string
          memoria_resumen?: string | null
          memoria_updated_at?: string | null
          moneda?: string | null
          nombre_contacto: string
          notas?: string | null
          origen?: string
          playbook_email?: string | null
          playbook_generated_at?: string | null
          playbook_linkedin_conectar?: boolean | null
          playbook_linkedin_mensaje?: string | null
          playbook_linkedin_nota?: string | null
          playbook_whatsapp_mensaje?: string | null
          probabilidad?: number | null
          servicio_id?: string | null
          siguiente_accion?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          valor_estimado?: number | null
          vendedor?: string | null
        }
        Update: {
          apollo_data?: Json | null
          apollo_enriched_at?: string | null
          canal_origen?: string
          closed_at?: string | null
          comision_porcentaje?: number | null
          comision_valor?: number | null
          confirmada?: boolean
          created_at?: string
          email?: string | null
          email_message_id?: string | null
          empresa?: string | null
          estado?: string
          fecha_siguiente_accion?: string | null
          fuente_url?: string | null
          id?: string
          memoria_resumen?: string | null
          memoria_updated_at?: string | null
          moneda?: string | null
          nombre_contacto?: string
          notas?: string | null
          origen?: string
          playbook_email?: string | null
          playbook_generated_at?: string | null
          playbook_linkedin_conectar?: boolean | null
          playbook_linkedin_mensaje?: string | null
          playbook_linkedin_nota?: string | null
          playbook_whatsapp_mensaje?: string | null
          probabilidad?: number | null
          servicio_id?: string | null
          siguiente_accion?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          valor_estimado?: number | null
          vendedor?: string | null
        }
        Relationships: []
      }
      crm_resenas: {
        Row: {
          calificacion: number | null
          confirmada: boolean
          created_at: string
          detectada_en: string
          email_from: string | null
          email_message_id: string | null
          email_subject: string | null
          id: string
          link: string | null
          origen: string
          plataforma: string
          resenador: string | null
          respondida: boolean
          texto: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calificacion?: number | null
          confirmada?: boolean
          created_at?: string
          detectada_en?: string
          email_from?: string | null
          email_message_id?: string | null
          email_subject?: string | null
          id?: string
          link?: string | null
          origen?: string
          plataforma: string
          resenador?: string | null
          respondida?: boolean
          texto?: string | null
          updated_at?: string
        }
        Update: {
          calificacion?: number | null
          confirmada?: boolean
          created_at?: string
          detectada_en?: string
          email_from?: string | null
          email_message_id?: string | null
          email_subject?: string | null
          id?: string
          link?: string | null
          origen?: string
          plataforma?: string
          resenador?: string | null
          respondida?: boolean
          texto?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_review_sources: {
        Row: {
          created_at: string
          enabled: boolean
          gmail_query: string | null
          id: string
          last_scanned_at: string | null
          nombre: string
          plataforma: string
          profile_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          gmail_query?: string | null
          id?: string
          last_scanned_at?: string | null
          nombre: string
          plataforma: string
          profile_url: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          gmail_query?: string | null
          id?: string
          last_scanned_at?: string | null
          nombre?: string
          plataforma?: string
          profile_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_team_members: {
        Row: {
          created_at: string
          email: string
          nombre: string | null
          rol: string
          telefono_notificaciones: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          nombre?: string | null
          rol?: string
          telefono_notificaciones?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          nombre?: string | null
          rol?: string
          telefono_notificaciones?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      crm_whatsapp_instances: {
        Row: {
          connected_at: string | null
          connected_phone: string | null
          created_at: string
          instance_name: string
          last_error: string | null
          pairing_code: string | null
          qr_code: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          connected_phone?: string | null
          created_at?: string
          instance_name: string
          last_error?: string | null
          pairing_code?: string | null
          qr_code?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string | null
          connected_phone?: string | null
          created_at?: string
          instance_name?: string
          last_error?: string | null
          pairing_code?: string | null
          qr_code?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_simulations: {
        Row: {
          created_at: string
          id: string
          inputs: NonNullable<Json>
          question: string
          recommendation: string | null
          result: NonNullable<Json>
          scenario_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inputs?: NonNullable<Json>
          question: string
          recommendation?: string | null
          result?: NonNullable<Json>
          scenario_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          inputs?: NonNullable<Json>
          question?: string
          recommendation?: string | null
          result?: NonNullable<Json>
          scenario_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_simulations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flag_changes: {
        Row: {
          a: string
          created_at: string
          de: string | null
          flag_key: string
          id: number
          motivo: string | null
          por: string | null
        }
        ComputedFields: never
        Insert: {
          a: string
          created_at?: string
          de?: string | null
          flag_key: string
          id?: number
          motivo?: string | null
          por?: string | null
        }
        Update: {
          a?: string
          created_at?: string
          de?: string | null
          flag_key?: string
          id?: number
          motivo?: string | null
          por?: string | null
        }
        Relationships: []
      }
      feature_flag_users: {
        Row: {
          added_at: string
          email: string
          flag_key: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
          flag_key: string
        }
        Update: {
          added_at?: string
          email?: string
          flag_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_flag_users_flag_key_fkey"
            columns: ["flag_key"]
            isOneToOne: false
            referencedRelation: "feature_flags"
            referencedColumns: ["key"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          descripcion: string | null
          estado: string
          key: string
          nombre: string
          plan_minimo: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          estado?: string
          key: string
          nombre: string
          plan_minimo?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          estado?: string
          key?: string
          nombre?: string
          plan_minimo?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ferova_knowledge: {
        Row: {
          area: string | null
          bitacora: NonNullable<Json>
          compartir_arriba: boolean
          content: string
          created_at: string
          created_by: string | null
          enlace_origen: string | null
          estado: string
          fecha_revision: string | null
          id: string
          org_id: string | null
          owner_user_id: string | null
          publicar_abajo: boolean
          revisado_por: string | null
          source: string | null
          tags: string[]
          tipo: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          bitacora?: NonNullable<Json>
          compartir_arriba?: boolean
          content: string
          created_at?: string
          created_by?: string | null
          enlace_origen?: string | null
          estado?: string
          fecha_revision?: string | null
          id?: string
          org_id?: string | null
          owner_user_id?: string | null
          publicar_abajo?: boolean
          revisado_por?: string | null
          source?: string | null
          tags?: string[]
          tipo?: string
          title: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          bitacora?: NonNullable<Json>
          compartir_arriba?: boolean
          content?: string
          created_at?: string
          created_by?: string | null
          enlace_origen?: string | null
          estado?: string
          fecha_revision?: string | null
          id?: string
          org_id?: string | null
          owner_user_id?: string | null
          publicar_abajo?: boolean
          revisado_por?: string | null
          source?: string | null
          tags?: string[]
          tipo?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ferova_knowledge_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ferova_knowledge_embeddings: {
        Row: {
          content_chunk: string
          created_at: string
          embedding: string | null
          id: string
          knowledge_id: string
        }
        ComputedFields: never
        Insert: {
          content_chunk: string
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_id: string
        }
        Update: {
          content_chunk?: string
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ferova_knowledge_embeddings_knowledge_id_fkey"
            columns: ["knowledge_id"]
            isOneToOne: false
            referencedRelation: "ferova_knowledge"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_abonos: {
        Row: {
          fecha: string
          id: string
          monto: number
          notas: string | null
          tipo_pago: string | null
          user_id: string
          venta_id: string
        }
        ComputedFields: never
        Insert: {
          fecha: string
          id?: string
          monto?: number
          notas?: string | null
          tipo_pago?: string | null
          user_id: string
          venta_id: string
        }
        Update: {
          fecha?: string
          id?: string
          monto?: number
          notas?: string | null
          tipo_pago?: string | null
          user_id?: string
          venta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_abonos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_accounts: {
        Row: {
          activo: boolean
          corte_dia: number | null
          created_at: string
          cupo: number | null
          id: string
          moneda: string
          nombre: string
          notas: string | null
          pago_dia: number | null
          saldo_inicial: number
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          corte_dia?: number | null
          created_at?: string
          cupo?: number | null
          id?: string
          moneda?: string
          nombre: string
          notas?: string | null
          pago_dia?: number | null
          saldo_inicial?: number
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activo?: boolean
          corte_dia?: number | null
          created_at?: string
          cupo?: number | null
          id?: string
          moneda?: string
          nombre?: string
          notas?: string | null
          pago_dia?: number | null
          saldo_inicial?: number
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_budget_monthly: {
        Row: {
          categoria: string
          created_at: string
          id: string
          moneda: string
          monto_presupuestado: number
          notas: string | null
          origen: string
          periodo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          id?: string
          moneda?: string
          monto_presupuestado?: number
          notas?: string | null
          origen?: string
          periodo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          categoria?: string
          created_at?: string
          id?: string
          moneda?: string
          monto_presupuestado?: number
          notas?: string | null
          origen?: string
          periodo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_budget_monthly_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_clientes: {
        Row: {
          activo: boolean
          declarante: boolean
          entregables: string | null
          fecha_creacion: string
          id: string
          kpis: string | null
          marca_info: string | null
          nombre: string
          notas: string | null
          objetivos: string | null
          progreso: number | null
          responsable: string | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          declarante?: boolean
          entregables?: string | null
          fecha_creacion: string
          id: string
          kpis?: string | null
          marca_info?: string | null
          nombre: string
          notas?: string | null
          objetivos?: string | null
          progreso?: number | null
          responsable?: string | null
          tipo: string
          user_id: string
        }
        Update: {
          activo?: boolean
          declarante?: boolean
          entregables?: string | null
          fecha_creacion?: string
          id?: string
          kpis?: string | null
          marca_info?: string | null
          nombre?: string
          notas?: string | null
          objetivos?: string | null
          progreso?: number | null
          responsable?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_clientes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_config: {
        Row: {
          horas_objetivo_mes: number
          ibc_porcentaje: number
          margen_minimo: number
          meta_ventas_mensual: number
          retencion_servicio_min_uvt: number
          salario_propuesto: number
          smmlv: number
          tarifa_iva: number
          tarifa_pension: number
          tarifa_ret_declarante: number
          tarifa_ret_no_declarante: number
          tarifa_salud: number
          tope_no_declarante_uvt: number
          tope_no_paga_renta_uvt: number
          tope_responsable_iva_uvt: number
          trm: number
          umbral_perdida_horas: number
          updated_at: string
          user_id: string
          uvt: number
        }
        ComputedFields: never
        Insert: {
          horas_objetivo_mes?: number
          ibc_porcentaje?: number
          margen_minimo?: number
          meta_ventas_mensual?: number
          retencion_servicio_min_uvt?: number
          salario_propuesto?: number
          smmlv?: number
          tarifa_iva?: number
          tarifa_pension?: number
          tarifa_ret_declarante?: number
          tarifa_ret_no_declarante?: number
          tarifa_salud?: number
          tope_no_declarante_uvt?: number
          tope_no_paga_renta_uvt?: number
          tope_responsable_iva_uvt?: number
          trm?: number
          umbral_perdida_horas?: number
          updated_at?: string
          user_id: string
          uvt?: number
        }
        Update: {
          horas_objetivo_mes?: number
          ibc_porcentaje?: number
          margen_minimo?: number
          meta_ventas_mensual?: number
          retencion_servicio_min_uvt?: number
          salario_propuesto?: number
          smmlv?: number
          tarifa_iva?: number
          tarifa_pension?: number
          tarifa_ret_declarante?: number
          tarifa_ret_no_declarante?: number
          tarifa_salud?: number
          tope_no_declarante_uvt?: number
          tope_no_paga_renta_uvt?: number
          tope_responsable_iva_uvt?: number
          trm?: number
          umbral_perdida_horas?: number
          updated_at?: string
          user_id?: string
          uvt?: number
        }
        Relationships: [
          {
            foreignKeyName: "finance_config_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_debt_payments: {
        Row: {
          created_at: string
          debt_id: string
          fecha: string
          id: string
          monto: number
          notas: string | null
          pago_egreso_id: string | null
          payment_method_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          debt_id: string
          fecha: string
          id?: string
          monto: number
          notas?: string | null
          pago_egreso_id?: string | null
          payment_method_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          debt_id?: string
          fecha?: string
          id?: string
          monto?: number
          notas?: string | null
          pago_egreso_id?: string | null
          payment_method_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_debt_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "finance_debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_debt_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "finance_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_debt_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_debts: {
        Row: {
          account_id: string | null
          created_at: string
          cuotas: number | null
          estado: string
          fecha_corte: string | null
          fecha_limite: string | null
          id: string
          moneda: string
          nombre: string
          notas: string | null
          saldo_inicial: number
          tasa: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          cuotas?: number | null
          estado?: string
          fecha_corte?: string | null
          fecha_limite?: string | null
          id?: string
          moneda?: string
          nombre: string
          notas?: string | null
          saldo_inicial: number
          tasa?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          cuotas?: number | null
          estado?: string
          fecha_corte?: string | null
          fecha_limite?: string | null
          id?: string
          moneda?: string
          nombre?: string
          notas?: string | null
          saldo_inicial?: number
          tasa?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_debts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_debts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_herramienta_servicios: {
        Row: {
          herramienta_id: string
          servicio_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          herramienta_id: string
          servicio_id: string
          user_id: string
        }
        Update: {
          herramienta_id?: string
          servicio_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_herramienta_servicios_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_herramientas: {
        Row: {
          id: string
          moneda: string
          monto: number
          nombre: string
          notas: string | null
          tipo_cobro: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          moneda?: string
          monto?: number
          nombre: string
          notas?: string | null
          tipo_cobro?: string
          user_id: string
        }
        Update: {
          id?: string
          moneda?: string
          monto?: number
          nombre?: string
          notas?: string | null
          tipo_cobro?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_herramientas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_horas: {
        Row: {
          cliente_id: string | null
          descripcion: string | null
          fecha: string
          horas: number
          id: string
          servicio_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          descripcion?: string | null
          fecha: string
          horas?: number
          id: string
          servicio_id?: string | null
          user_id: string
        }
        Update: {
          cliente_id?: string | null
          descripcion?: string | null
          fecha?: string
          horas?: number
          id?: string
          servicio_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_horas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_otros_gastos: {
        Row: {
          categoria: string
          comprobante_nombre: string | null
          comprobante_url: string | null
          id: string
          moneda: string
          monto: number
          nombre: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          comprobante_nombre?: string | null
          comprobante_url?: string | null
          id: string
          moneda?: string
          monto?: number
          nombre: string
          user_id: string
        }
        Update: {
          categoria?: string
          comprobante_nombre?: string | null
          comprobante_url?: string | null
          id?: string
          moneda?: string
          monto?: number
          nombre?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_otros_gastos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_pagos_egresos: {
        Row: {
          account_id: string | null
          categoria: string
          comprobante_nombre: string | null
          comprobante_url: string | null
          concepto: string
          fecha: string
          id: string
          iva: number
          metodo_pago: string | null
          moneda: string
          monto: number
          notas: string | null
          origen: string
          origen_ref: string | null
          retencion: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          categoria: string
          comprobante_nombre?: string | null
          comprobante_url?: string | null
          concepto: string
          fecha: string
          id: string
          iva?: number
          metodo_pago?: string | null
          moneda?: string
          monto?: number
          notas?: string | null
          origen?: string
          origen_ref?: string | null
          retencion?: number
          user_id: string
        }
        Update: {
          account_id?: string | null
          categoria?: string
          comprobante_nombre?: string | null
          comprobante_url?: string | null
          concepto?: string
          fecha?: string
          id?: string
          iva?: number
          metodo_pago?: string | null
          moneda?: string
          monto?: number
          notas?: string | null
          origen?: string
          origen_ref?: string | null
          retencion?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_pagos_egresos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_payables: {
        Row: {
          account_id: string | null
          concepto: string | null
          created_at: string
          documento_nombre: string | null
          documento_url: string | null
          estado: string
          factura: string | null
          fecha_pago_real: string | null
          id: string
          moneda: string
          monto_pagado: number | null
          notas: string | null
          pago_egreso_id: string | null
          payment_method_id: string | null
          proveedor: string
          updated_at: string
          user_id: string
          valor: number
          vencimiento: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          concepto?: string | null
          created_at?: string
          documento_nombre?: string | null
          documento_url?: string | null
          estado?: string
          factura?: string | null
          fecha_pago_real?: string | null
          id?: string
          moneda?: string
          monto_pagado?: number | null
          notas?: string | null
          pago_egreso_id?: string | null
          payment_method_id?: string | null
          proveedor: string
          updated_at?: string
          user_id: string
          valor: number
          vencimiento?: string | null
        }
        Update: {
          account_id?: string | null
          concepto?: string | null
          created_at?: string
          documento_nombre?: string | null
          documento_url?: string | null
          estado?: string
          factura?: string | null
          fecha_pago_real?: string | null
          id?: string
          moneda?: string
          monto_pagado?: number | null
          notas?: string | null
          pago_egreso_id?: string | null
          payment_method_id?: string | null
          proveedor?: string
          updated_at?: string
          user_id?: string
          valor?: number
          vencimiento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_payables_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payables_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "finance_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payables_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_payment_methods: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
          notas: string | null
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
          notas?: string | null
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
          notas?: string | null
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_receivable_payments: {
        Row: {
          account_id: string | null
          created_at: string
          fecha: string
          id: string
          monto: number
          notas: string | null
          payment_method_id: string | null
          receivable_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          fecha: string
          id?: string
          monto: number
          notas?: string | null
          payment_method_id?: string | null
          receivable_id: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          notas?: string | null
          payment_method_id?: string | null
          receivable_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_receivable_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receivable_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "finance_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receivable_payments_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "finance_receivables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receivable_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_receivables: {
        Row: {
          cliente_id: string | null
          concepto: string
          created_at: string
          documento_nombre: string | null
          documento_url: string | null
          estado: string
          factura: string | null
          id: string
          moneda: string
          notas: string | null
          updated_at: string
          user_id: string
          valor: number
          vencimiento: string | null
          venta_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          concepto: string
          created_at?: string
          documento_nombre?: string | null
          documento_url?: string | null
          estado?: string
          factura?: string | null
          id?: string
          moneda?: string
          notas?: string | null
          updated_at?: string
          user_id: string
          valor: number
          vencimiento?: string | null
          venta_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          concepto?: string
          created_at?: string
          documento_nombre?: string | null
          documento_url?: string | null
          estado?: string
          factura?: string | null
          id?: string
          moneda?: string
          notas?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
          vencimiento?: string | null
          venta_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_receivables_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_servicios: {
        Row: {
          aplica_iva: boolean
          costo_entrega_estimado: number | null
          costo_unitario: number
          descripcion: string | null
          id: string
          incluye: string | null
          margen_objetivo: number | null
          market_reference_notes: string | null
          no_incluye: string | null
          nombre: string
          precio_habitual: number | null
          precio_habitual_moneda: string
          precio_ofrecido: number | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aplica_iva?: boolean
          costo_entrega_estimado?: number | null
          costo_unitario?: number
          descripcion?: string | null
          id: string
          incluye?: string | null
          margen_objetivo?: number | null
          market_reference_notes?: string | null
          no_incluye?: string | null
          nombre: string
          precio_habitual?: number | null
          precio_habitual_moneda?: string
          precio_ofrecido?: number | null
          tipo?: string
          user_id: string
        }
        Update: {
          aplica_iva?: boolean
          costo_entrega_estimado?: number | null
          costo_unitario?: number
          descripcion?: string | null
          id?: string
          incluye?: string | null
          margen_objetivo?: number | null
          market_reference_notes?: string | null
          no_incluye?: string | null
          nombre?: string
          precio_habitual?: number | null
          precio_habitual_moneda?: string
          precio_ofrecido?: number | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_servicios_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_ventas: {
        Row: {
          account_id: string | null
          adelanto: number
          cantidad: number
          cliente_id: string
          comision_pasarela_fija: number
          comision_pasarela_porcentaje: number
          comision_retiro: number
          costo_unitario: number
          created_by: string | null
          estado_pago: string
          fecha: string
          id: string
          iva: number
          moneda: string
          notas: string | null
          numero_factura: string | null
          pasarela_pago: string | null
          precio_venta_unitario: number
          retencion: number
          servicio_id: string
          tipo: string
          trm_conversion: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          adelanto?: number
          cantidad?: number
          cliente_id: string
          comision_pasarela_fija?: number
          comision_pasarela_porcentaje?: number
          comision_retiro?: number
          costo_unitario?: number
          created_by?: string | null
          estado_pago?: string
          fecha: string
          id: string
          iva?: number
          moneda?: string
          notas?: string | null
          numero_factura?: string | null
          pasarela_pago?: string | null
          precio_venta_unitario?: number
          retencion?: number
          servicio_id: string
          tipo?: string
          trm_conversion?: number | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          adelanto?: number
          cantidad?: number
          cliente_id?: string
          comision_pasarela_fija?: number
          comision_pasarela_porcentaje?: number
          comision_retiro?: number
          costo_unitario?: number
          created_by?: string | null
          estado_pago?: string
          fecha?: string
          id?: string
          iva?: number
          moneda?: string
          notas?: string | null
          numero_factura?: string | null
          pasarela_pago?: string | null
          precio_venta_unitario?: number
          retencion?: number
          servicio_id?: string
          tipo?: string
          trm_conversion?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_ventas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      google_workspace_connections: {
        Row: {
          connected: boolean
          connected_email: string | null
          created_at: string
          expires_at: string | null
          last_error: string | null
          scopes: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected?: boolean
          connected_email?: string | null
          created_at?: string
          expires_at?: string | null
          last_error?: string | null
          scopes?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          connected?: boolean
          connected_email?: string | null
          created_at?: string
          expires_at?: string | null
          last_error?: string | null
          scopes?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      marketing_campaign_metrics: {
        Row: {
          campaign_id: string
          citas: number
          citas_efectivas: number
          clics: number
          comision: number
          costo_entrega: number
          costo_profesional: number
          created_at: string
          id: string
          impresiones: number
          inversion: number
          leads: number
          leads_calificados: number
          ltv: number
          notas: string | null
          periodo: string
          ticket_promedio: number
          updated_at: string
          user_id: string
          ventas: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          citas?: number
          citas_efectivas?: number
          clics?: number
          comision?: number
          costo_entrega?: number
          costo_profesional?: number
          created_at?: string
          id?: string
          impresiones?: number
          inversion?: number
          leads?: number
          leads_calificados?: number
          ltv?: number
          notas?: string | null
          periodo: string
          ticket_promedio?: number
          updated_at?: string
          user_id: string
          ventas?: number
        }
        Update: {
          campaign_id?: string
          citas?: number
          citas_efectivas?: number
          clics?: number
          comision?: number
          costo_entrega?: number
          costo_profesional?: number
          created_at?: string
          id?: string
          impresiones?: number
          inversion?: number
          leads?: number
          leads_calificados?: number
          ltv?: number
          notas?: string | null
          periodo?: string
          ticket_promedio?: number
          updated_at?: string
          user_id?: string
          ventas?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_metrics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaigns: {
        Row: {
          account_id: string | null
          canal: string | null
          cliente_id: string | null
          created_at: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          id: string
          moneda: string
          nombre: string
          notas: string | null
          payment_method_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          canal?: string | null
          cliente_id?: string | null
          created_at?: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: string
          moneda?: string
          nombre: string
          notas?: string | null
          payment_method_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          canal?: string | null
          cliente_id?: string | null
          created_at?: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: string
          moneda?: string
          nombre?: string
          notas?: string | null
          payment_method_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaigns_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaigns_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "finance_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaigns_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      operating_kpi_days: {
        Row: {
          calificadas: number
          contactos: number
          fecha: string
          respuestas: number
          seguimientos: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calificadas?: number
          contactos?: number
          fecha: string
          respuestas?: number
          seguimientos?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          calificadas?: number
          contactos?: number
          fecha?: string
          respuestas?: number
          seguimientos?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operating_kpi_days_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      operating_kpi_settings: {
        Row: {
          meta_anual_mrr: number
          metas: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          meta_anual_mrr?: number
          metas?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          meta_anual_mrr?: number
          metas?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operating_kpi_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          org_id: string
          permisos: NonNullable<Json>
          rol: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          org_id: string
          permisos?: NonNullable<Json>
          rol?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          org_id?: string
          permisos?: NonNullable<Json>
          rol?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          org_id: string
          permisos: NonNullable<Json>
          rol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id: string
          permisos?: NonNullable<Json>
          rol?: string
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          permisos?: NonNullable<Json>
          rol?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          comparte_por_defecto: boolean
          created_at: string
          created_by: string | null
          data_user_id: string | null
          id: string
          invite_email: string | null
          managed_account_id: string | null
          nombre: string
          parent_org_id: string | null
        }
        ComputedFields: never
        Insert: {
          comparte_por_defecto?: boolean
          created_at?: string
          created_by?: string | null
          data_user_id?: string | null
          id?: string
          invite_email?: string | null
          managed_account_id?: string | null
          nombre: string
          parent_org_id?: string | null
        }
        Update: {
          comparte_por_defecto?: boolean
          created_at?: string
          created_by?: string | null
          data_user_id?: string | null
          id?: string
          invite_email?: string | null
          managed_account_id?: string | null
          nombre?: string
          parent_org_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_managed_account_id_fkey"
            columns: ["managed_account_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_parent_org_id_fkey"
            columns: ["parent_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      paddle_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          payload: NonNullable<Json>
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          payload: NonNullable<Json>
          processed_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          payload?: NonNullable<Json>
          processed_at?: string
        }
        Relationships: []
      }
      payment_gateways: {
        Row: {
          activo: boolean
          aplica_cambio_moneda: boolean
          comision_fija: number
          comision_porcentaje: number
          comision_retiro: number
          created_at: string
          id: string
          moneda: string
          nombre: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          aplica_cambio_moneda?: boolean
          comision_fija?: number
          comision_porcentaje?: number
          comision_retiro?: number
          created_at?: string
          id?: string
          moneda?: string
          nombre: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activo?: boolean
          aplica_cambio_moneda?: boolean
          comision_fija?: number
          comision_porcentaje?: number
          comision_retiro?: number
          created_at?: string
          id?: string
          moneda?: string
          nombre?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_gateways_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      paypal_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          payload: NonNullable<Json>
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          payload: NonNullable<Json>
          processed_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          payload?: NonNullable<Json>
          processed_at?: string
        }
        Relationships: []
      }
      planner_behavior: {
        Row: {
          id: string
          metric_key: string
          metric_value: NonNullable<Json>
          sample_count: number
          updated_at: string
          user_id: string
          window_days: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          metric_key: string
          metric_value: NonNullable<Json>
          sample_count?: number
          updated_at?: string
          user_id: string
          window_days?: number
        }
        Update: {
          id?: string
          metric_key?: string
          metric_value?: NonNullable<Json>
          sample_count?: number
          updated_at?: string
          user_id?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "planner_behavior_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_blocks: {
        Row: {
          category: Database["public"]["Enums"]["planner_category"]
          created_at: string
          ends_at: string
          external_id: string | null
          id: string
          notes: string | null
          protected: boolean
          recurrence_days: number[]
          recurrence_until: string | null
          source: string
          starts_at: string
          task_ids: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["planner_category"]
          created_at?: string
          ends_at: string
          external_id?: string | null
          id?: string
          notes?: string | null
          protected?: boolean
          recurrence_days?: number[]
          recurrence_until?: string | null
          source?: string
          starts_at: string
          task_ids?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["planner_category"]
          created_at?: string
          ends_at?: string
          external_id?: string | null
          id?: string
          notes?: string | null
          protected?: boolean
          recurrence_days?: number[]
          recurrence_until?: string | null
          source?: string
          starts_at?: string
          task_ids?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_blocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_briefings: {
        Row: {
          briefing_date: string
          created_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          briefing_date: string
          created_at?: string
          id?: string
          kind: string
          payload: NonNullable<Json>
          user_id: string
        }
        Update: {
          briefing_date?: string
          created_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_briefings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_goals: {
        Row: {
          created_at: string
          deadline: string | null
          horizon: Database["public"]["Enums"]["planner_goal_horizon"]
          id: string
          metric: string | null
          parent_goal_id: string | null
          progress: number
          status: string
          target: number | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline?: string | null
          horizon: Database["public"]["Enums"]["planner_goal_horizon"]
          id?: string
          metric?: string | null
          parent_goal_id?: string | null
          progress?: number
          status?: string
          target?: number | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deadline?: string | null
          horizon?: Database["public"]["Enums"]["planner_goal_horizon"]
          id?: string
          metric?: string | null
          parent_goal_id?: string | null
          progress?: number
          status?: string
          target?: number | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_goals_parent_goal_id_fkey"
            columns: ["parent_goal_id"]
            isOneToOne: false
            referencedRelation: "planner_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_inbox: {
        Row: {
          ai_confidence: number | null
          ai_reasoning: string | null
          created_at: string
          detected_category:
            | Database["public"]["Enums"]["planner_category"]
            | null
          detected_client: string | null
          detected_deadline: string | null
          detected_duration_min: number | null
          detected_energy: Database["public"]["Enums"]["planner_energy"] | null
          detected_priority:
            | Database["public"]["Enums"]["planner_priority"]
            | null
          detected_project: string | null
          detected_type: Database["public"]["Enums"]["planner_item_type"] | null
          id: string
          processed: boolean
          raw_text: string
          task_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number | null
          ai_reasoning?: string | null
          created_at?: string
          detected_category?:
            | Database["public"]["Enums"]["planner_category"]
            | null
          detected_client?: string | null
          detected_deadline?: string | null
          detected_duration_min?: number | null
          detected_energy?: Database["public"]["Enums"]["planner_energy"] | null
          detected_priority?:
            | Database["public"]["Enums"]["planner_priority"]
            | null
          detected_project?: string | null
          detected_type?:
            | Database["public"]["Enums"]["planner_item_type"]
            | null
          id?: string
          processed?: boolean
          raw_text: string
          task_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_confidence?: number | null
          ai_reasoning?: string | null
          created_at?: string
          detected_category?:
            | Database["public"]["Enums"]["planner_category"]
            | null
          detected_client?: string | null
          detected_deadline?: string | null
          detected_duration_min?: number | null
          detected_energy?: Database["public"]["Enums"]["planner_energy"] | null
          detected_priority?:
            | Database["public"]["Enums"]["planner_priority"]
            | null
          detected_project?: string | null
          detected_type?:
            | Database["public"]["Enums"]["planner_item_type"]
            | null
          id?: string
          processed?: boolean
          raw_text?: string
          task_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_inbox_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_insights: {
        Row: {
          action_hint: string | null
          action_route: string | null
          body: string
          created_at: string
          data: Json | null
          dismissed: boolean
          id: string
          kind: string
          severity: Database["public"]["Enums"]["planner_insight_severity"]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_hint?: string | null
          action_route?: string | null
          body: string
          created_at?: string
          data?: Json | null
          dismissed?: boolean
          id?: string
          kind: string
          severity?: Database["public"]["Enums"]["planner_insight_severity"]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_hint?: string | null
          action_route?: string | null
          body?: string
          created_at?: string
          data?: Json | null
          dismissed?: boolean
          id?: string
          kind?: string
          severity?: Database["public"]["Enums"]["planner_insight_severity"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_insights_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_routines: {
        Row: {
          active: boolean
          cadence: string
          category: Database["public"]["Enums"]["planner_category"]
          created_at: string
          duration_min: number
          energy_required: Database["public"]["Enums"]["planner_energy"]
          hour: number | null
          id: string
          last_run_at: string | null
          name: string
          updated_at: string
          user_id: string
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cadence?: string
          category?: Database["public"]["Enums"]["planner_category"]
          created_at?: string
          duration_min?: number
          energy_required?: Database["public"]["Enums"]["planner_energy"]
          hour?: number | null
          id?: string
          last_run_at?: string | null
          name: string
          updated_at?: string
          user_id: string
          weekday?: number | null
        }
        Update: {
          active?: boolean
          cadence?: string
          category?: Database["public"]["Enums"]["planner_category"]
          created_at?: string
          duration_min?: number
          energy_required?: Database["public"]["Enums"]["planner_energy"]
          hour?: number | null
          id?: string
          last_run_at?: string | null
          name?: string
          updated_at?: string
          user_id?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planner_routines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_tasks: {
        Row: {
          actual_minutes: number | null
          ai_notes: string | null
          category: Database["public"]["Enums"]["planner_category"]
          client_impact: number
          client_ref: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          deadline: string | null
          dependency_task_ids: string[]
          description: string | null
          energy_required: Database["public"]["Enums"]["planner_energy"]
          estimated_minutes: number
          execution_ease: number
          financial_impact: number
          goal_id: string | null
          google_calendar_event_id: string | null
          id: string
          postponed_count: number
          priority: Database["public"]["Enums"]["planner_priority"]
          project_ref: string | null
          recurrence_days: number[]
          recurrence_until: string | null
          responsable_user_id: string | null
          risk_score: number
          scheduled_for: string | null
          service_ref: string | null
          source_inbox_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["planner_task_status"]
          sync_to_google_calendar: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          ai_notes?: string | null
          category?: Database["public"]["Enums"]["planner_category"]
          client_impact?: number
          client_ref?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          dependency_task_ids?: string[]
          description?: string | null
          energy_required?: Database["public"]["Enums"]["planner_energy"]
          estimated_minutes?: number
          execution_ease?: number
          financial_impact?: number
          goal_id?: string | null
          google_calendar_event_id?: string | null
          id?: string
          postponed_count?: number
          priority?: Database["public"]["Enums"]["planner_priority"]
          project_ref?: string | null
          recurrence_days?: number[]
          recurrence_until?: string | null
          responsable_user_id?: string | null
          risk_score?: number
          scheduled_for?: string | null
          service_ref?: string | null
          source_inbox_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["planner_task_status"]
          sync_to_google_calendar?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_minutes?: number | null
          ai_notes?: string | null
          category?: Database["public"]["Enums"]["planner_category"]
          client_impact?: number
          client_ref?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          dependency_task_ids?: string[]
          description?: string | null
          energy_required?: Database["public"]["Enums"]["planner_energy"]
          estimated_minutes?: number
          execution_ease?: number
          financial_impact?: number
          goal_id?: string | null
          google_calendar_event_id?: string | null
          id?: string
          postponed_count?: number
          priority?: Database["public"]["Enums"]["planner_priority"]
          project_ref?: string | null
          recurrence_days?: number[]
          recurrence_until?: string | null
          responsable_user_id?: string | null
          risk_score?: number
          scheduled_for?: string | null
          service_ref?: string | null
          source_inbox_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["planner_task_status"]
          sync_to_google_calendar?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_tasks_source_inbox_id_fkey"
            columns: ["source_inbox_id"]
            isOneToOne: false
            referencedRelation: "planner_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      product_feedback: {
        Row: {
          admin_response: string | null
          created_at: string
          email: string | null
          estado: string
          id: string
          mensaje: string
          metadata: NonNullable<Json>
          resolved_at: string | null
          resolved_by: string | null
          tipo: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_response?: string | null
          created_at?: string
          email?: string | null
          estado?: string
          id?: string
          mensaje: string
          metadata?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          tipo: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_response?: string | null
          created_at?: string
          email?: string | null
          estado?: string
          id?: string
          mensaje?: string
          metadata?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          tipo?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      project_kpi_entries: {
        Row: {
          created_at: string
          fecha: string
          id: string
          kpi_id: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          id?: string
          kpi_id: string
          user_id?: string
          valor?: number
        }
        Update: {
          created_at?: string
          fecha?: string
          id?: string
          kpi_id?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_kpi_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      project_kpis: {
        Row: {
          activo: boolean
          cliente_id: string
          created_at: string
          frecuencia: string
          id: string
          meta: number
          nombre: string
          unidad: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          cliente_id: string
          created_at?: string
          frecuencia?: string
          id?: string
          meta?: number
          nombre: string
          unidad?: string | null
          user_id?: string
        }
        Update: {
          activo?: boolean
          cliente_id?: string
          created_at?: string
          frecuencia?: string
          id?: string
          meta?: number
          nombre?: string
          unidad?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_kpis_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_plans: {
        Row: {
          activo: boolean
          code: string | null
          created_at: string
          currency: string
          descripcion: string | null
          id: string
          modulos: NonNullable<Json>
          nombre: string
          orden: number
          precio_usd: number
          price_cop_monthly: number | null
          price_cop_yearly: number | null
          provisional: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          code?: string | null
          created_at?: string
          currency?: string
          descripcion?: string | null
          id: string
          modulos?: NonNullable<Json>
          nombre: string
          orden?: number
          precio_usd?: number
          price_cop_monthly?: number | null
          price_cop_yearly?: number | null
          provisional?: boolean
          updated_at?: string
        }
        Update: {
          activo?: boolean
          code?: string | null
          created_at?: string
          currency?: string
          descripcion?: string | null
          id?: string
          modulos?: NonNullable<Json>
          nombre?: string
          orden?: number
          precio_usd?: number
          price_cop_monthly?: number | null
          price_cop_yearly?: number | null
          provisional?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      saas_user_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          module: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          module?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          module?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tax_rules: {
        Row: {
          base: string | null
          country: string
          created_at: string
          effective_year: number
          id: string
          jurisdiction: string | null
          rate: number | null
          source: string | null
          tax_type: string
          taxpayer_type: string
          threshold: number | null
          valid_from: string
          valid_to: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          base?: string | null
          country: string
          created_at?: string
          effective_year: number
          id?: string
          jurisdiction?: string | null
          rate?: number | null
          source?: string | null
          tax_type: string
          taxpayer_type: string
          threshold?: number | null
          valid_from: string
          valid_to?: string | null
          version?: number
        }
        Update: {
          base?: string | null
          country?: string
          created_at?: string
          effective_year?: number
          id?: string
          jurisdiction?: string | null
          rate?: number | null
          source?: string | null
          tax_type?: string
          taxpayer_type?: string
          threshold?: number | null
          valid_from?: string
          valid_to?: string | null
          version?: number
        }
        Relationships: []
      }
      trabajo_busquedas: {
        Row: {
          buscador_id: string
          created_at: string
          id: string
          resultados: number
          termino: string
        }
        ComputedFields: never
        Insert: {
          buscador_id: string
          created_at?: string
          id?: string
          resultados?: number
          termino: string
        }
        Update: {
          buscador_id?: string
          created_at?: string
          id?: string
          resultados?: number
          termino?: string
        }
        Relationships: []
      }
      trabajo_perfiles: {
        Row: {
          c_buscadores: boolean
          c_contacto: boolean
          c_historial: boolean
          c_ia: boolean
          c_publicar: boolean
          ciudad: string | null
          consentimiento_at: string | null
          consentimiento_version: string
          created_at: string
          experiencia: string
          habilidades: string[]
          mayor_de_edad: boolean
          nombre: string
          origen: string
          plan_perfil: string
          portafolio: NonNullable<Json>
          portafolio_url: string | null
          servicios: NonNullable<Json>
          sitio_url: string | null
          slug: string
          tarifa_referencia: string | null
          testimonios: NonNullable<Json>
          titular: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          c_buscadores?: boolean
          c_contacto?: boolean
          c_historial?: boolean
          c_ia?: boolean
          c_publicar?: boolean
          ciudad?: string | null
          consentimiento_at?: string | null
          consentimiento_version?: string
          created_at?: string
          experiencia?: string
          habilidades?: string[]
          mayor_de_edad?: boolean
          nombre: string
          origen?: string
          plan_perfil?: string
          portafolio?: NonNullable<Json>
          portafolio_url?: string | null
          servicios?: NonNullable<Json>
          sitio_url?: string | null
          slug: string
          tarifa_referencia?: string | null
          testimonios?: NonNullable<Json>
          titular?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          c_buscadores?: boolean
          c_contacto?: boolean
          c_historial?: boolean
          c_ia?: boolean
          c_publicar?: boolean
          ciudad?: string | null
          consentimiento_at?: string | null
          consentimiento_version?: string
          created_at?: string
          experiencia?: string
          habilidades?: string[]
          mayor_de_edad?: boolean
          nombre?: string
          origen?: string
          plan_perfil?: string
          portafolio?: NonNullable<Json>
          portafolio_url?: string | null
          servicios?: NonNullable<Json>
          sitio_url?: string | null
          slug?: string
          tarifa_referencia?: string | null
          testimonios?: NonNullable<Json>
          titular?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trabajo_puestos: {
        Row: {
          acepta_terminos: boolean
          ciudad: string | null
          created_at: string
          descripcion: string
          estado: string
          habilidades: string[]
          id: string
          modalidad: string
          publicador_id: string
          remuneracion: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acepta_terminos?: boolean
          ciudad?: string | null
          created_at?: string
          descripcion: string
          estado?: string
          habilidades?: string[]
          id?: string
          modalidad?: string
          publicador_id: string
          remuneracion: string
          titulo: string
          updated_at?: string
        }
        Update: {
          acepta_terminos?: boolean
          ciudad?: string | null
          created_at?: string
          descripcion?: string
          estado?: string
          habilidades?: string[]
          id?: string
          modalidad?: string
          publicador_id?: string
          remuneracion?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      trabajo_selecciones: {
        Row: {
          buscador_id: string
          busqueda_id: string | null
          created_at: string
          id: string
          perfil_user_id: string
        }
        ComputedFields: never
        Insert: {
          buscador_id: string
          busqueda_id?: string | null
          created_at?: string
          id?: string
          perfil_user_id: string
        }
        Update: {
          buscador_id?: string
          busqueda_id?: string | null
          created_at?: string
          id?: string
          perfil_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trabajo_selecciones_busqueda_id_fkey"
            columns: ["busqueda_id"]
            isOneToOne: false
            referencedRelation: "trabajo_busquedas"
            referencedColumns: ["id"]
          },
        ]
      }
      trabajo_solicitudes: {
        Row: {
          created_at: string
          estado: string
          freelancer_id: string
          id: string
          mensaje: string
          publicador_id: string
          puesto_id: string | null
          respondida_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          freelancer_id: string
          id?: string
          mensaje: string
          publicador_id: string
          puesto_id?: string | null
          respondida_at?: string | null
        }
        Update: {
          created_at?: string
          estado?: string
          freelancer_id?: string
          id?: string
          mensaje?: string
          publicador_id?: string
          puesto_id?: string | null
          respondida_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trabajo_solicitudes_puesto_id_fkey"
            columns: ["puesto_id"]
            isOneToOne: false
            referencedRelation: "trabajo_puestos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_active_org: {
        Row: {
          account_user_id: string | null
          org_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_user_id?: string | null
          org_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_user_id?: string | null
          org_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_active_org_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_fiscal_profile: {
        Row: {
          country: string
          created_at: string
          currency_base: string
          id: string
          person_type: string
          regime: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          created_at?: string
          currency_base?: string
          id?: string
          person_type?: string
          regime?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country?: string
          created_at?: string
          currency_base?: string
          id?: string
          person_type?: string
          regime?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_fiscal_profile_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          action_tab: string | null
          created_at: string
          id: string
          message: string
          read_at: string | null
          sender_name: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_tab?: string | null
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          sender_name?: string
          title: string
          user_id: string
        }
        Update: {
          action_tab?: string | null
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          sender_name?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          amount_usd: number | null
          created_at: string
          expires_at: string | null
          id: string
          periodo: string | null
          plan: string
          provider: string
          provider_customer_id: string | null
          provider_order_id: string | null
          status: string
          trial_ends_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          periodo?: string | null
          plan?: string
          provider?: string
          provider_customer_id?: string | null
          provider_order_id?: string | null
          status: string
          trial_ends_at?: string | null
          user_id: string
        }
        Update: {
          amount_usd?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          periodo?: string | null
          plan?: string
          provider?: string
          provider_customer_id?: string | null
          provider_order_id?: string | null
          status?: string
          trial_ends_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      workspace_accounts: {
        Row: {
          created_at: string
          id: string
          owner_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          owner_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      business_overview: {
        Row: {
          clientes_activos: number | null
          egresos_pagados: number | null
          gastos_operativos: number | null
          margen_directo_total: number | null
          meta_ventas_mensual: number | null
          oportunidades_total: number | null
          pipeline_estimado: number | null
          resenas_sin_responder: number | null
          trm: number | null
          user_id: string | null
          ventas_totales: number | null
        }
        ComputedFields: never
        Insert: {
          clientes_activos?: never
          egresos_pagados?: never
          gastos_operativos?: never
          margen_directo_total?: never
          meta_ventas_mensual?: number | null
          oportunidades_total?: never
          pipeline_estimado?: never
          resenas_sin_responder?: never
          trm?: number | null
          user_id?: string | null
          ventas_totales?: never
        }
        Update: {
          clientes_activos?: never
          egresos_pagados?: never
          gastos_operativos?: never
          margen_directo_total?: never
          meta_ventas_mensual?: number | null
          oportunidades_total?: never
          pipeline_estimado?: never
          resenas_sin_responder?: never
          trm?: number | null
          user_id?: string | null
          ventas_totales?: never
        }
        Relationships: [
          {
            foreignKeyName: "finance_config_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_growth_overview: {
        Row: {
          citas_activas: number | null
          contenidos_analizados: number | null
          oportunidades_abiertas: number | null
          oportunidades_ganadas: number | null
          oportunidades_total: number | null
          pipeline_estimado: number | null
          resenas_sin_responder: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      finance_service_profitability: {
        Row: {
          costos_directos: number | null
          horas_registradas: number | null
          ingresos_brutos: number | null
          margen_bruto: number | null
          servicio_id: string | null
          servicio_nombre: string | null
          user_id: string | null
          ventas_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "finance_ventas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspace_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      active_context_for_user: {
        Args: { p_user: string }
        Returns: {
          account_id: string
          org_id: string
        }[]
      }
      admin_ai_usage_overview: { Args: { p_days?: number }; Returns: Json }
      admin_subscriptions_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      billing_user_id_by_email: { Args: { p_email: string }; Returns: string }
      can_access_account: { Args: { owner: string }; Returns: boolean }
      can_admin_org: { Args: { target: string }; Returns: boolean }
      complete_past_crm_citas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_organization: {
        Args: {
          p_comparte_por_defecto?: boolean
          p_invite_email?: string
          p_nombre: string
          p_parent_org_id?: string
          p_vincular_mi_cuenta?: boolean
        }
        Returns: string
      }
      current_account_id: { Args: Record<PropertyKey, never>; Returns: string }
      feature_enabled_for: {
        Args: { p_key: string; p_user: string }
        Returns: boolean
      }
      founder_slots_taken: { Args: Record<PropertyKey, never>; Returns: number }
      is_collaborator_of: { Args: { owner: string }; Returns: boolean }
      is_team_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_account_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          rol: string
          user_id: string
        }[]
      }
      list_organization_members: {
        Args: { p_org_id: string }
        Returns: {
          email: string
          estado: string
          permisos: Json
          rol: string
          user_id: string
        }[]
      }
      match_ferova_knowledge: {
        Args: {
          match_count?: number
          match_org?: string
          match_user?: string
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          content: string
          knowledge_id: string
          owner_user_id: string
          similarity: number
          source: string
          title: string
        }[]
      }
      my_accessible_account_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_id: string
        }[]
      }
      my_accessible_org_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
        }[]
      }
      my_features: {
        Args: Record<PropertyKey, never>
        Returns: {
          estado: string
          key: string
          plan_minimo: string
        }[]
      }
      org_descendants: {
        Args: { root: string }
        Returns: {
          id: string
        }[]
      }
      planner_tasks_todas_las_empresas: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_id: string
          category: string
          deadline: string
          empresa: string
          estimated_minutes: number
          id: string
          priority: string
          responsable_email: string
          responsable_user_id: string
          scheduled_for: string
          status: string
          title: string
        }[]
      }
      revoke_organization_member: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: undefined
      }
      roll_forward_missed_planner_tasks: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      share_organization: {
        Args: {
          p_email: string
          p_org_id: string
          p_permisos?: Json
          p_rol?: string
        }
        Returns: string
      }
      trabajo_buscar: {
        Args: { p_habilidad: string; p_limite?: number }
        Returns: {
          busqueda_id: string
          ciudad: string
          destacado: boolean
          experiencia: string
          habilidades: string[]
          nombre: string
          slug: string
          tarifa_referencia: string
          titular: string
          user_id: string
        }[]
      }
      trabajo_buscar_publico: {
        Args: { p_texto: string }
        Returns: {
          ciudad: string
          coincidencias: string[]
          destacado: boolean
          experiencia: string
          habilidades: string[]
          nombre: string
          slug: string
          titular: string
        }[]
      }
      trabajo_buscar_texto: {
        Args: { p_limite?: number; p_texto: string }
        Returns: {
          busqueda_id: string
          ciudad: string
          coincidencias: string[]
          destacado: boolean
          experiencia: string
          habilidades: string[]
          nombre: string
          portafolio_url: string
          slug: string
          tarifa_referencia: string
          titular: string
          user_id: string
        }[]
      }
      trabajo_contacto: {
        Args: { p_solicitud: string }
        Returns: {
          email: string
        }[]
      }
      trabajo_directorio_publico: {
        Args: { p_limite?: number }
        Returns: {
          ciudad: string
          destacado: boolean
          habilidades: string[]
          nombre: string
          slug: string
          titular: string
        }[]
      }
      trabajo_mi_plan: { Args: Record<PropertyKey, never>; Returns: string }
      trabajo_normalizar: { Args: { t: string }; Returns: string }
      trabajo_palabras_clave: { Args: { p_texto: string }; Returns: string[] }
      trabajo_perfil_publico: {
        Args: { p_slug: string }
        Returns: {
          ciudad: string
          experiencia: string
          habilidades: string[]
          indexable: boolean
          nombre: string
          plan: string
          portafolio: Json
          portafolio_url: string
          servicios: Json
          sitio_url: string
          slug: string
          tarifa_referencia: string
          testimonios: Json
          titular: string
        }[]
      }
      trabajo_plan_de: { Args: { p_uid: string }; Returns: string }
      trabajo_registrar_seleccion: {
        Args: { p_busqueda: string; p_slug: string }
        Returns: undefined
      }
      trabajo_slugs_publicos: {
        Args: Record<PropertyKey, never>
        Returns: {
          slug: string
          updated_at: string
        }[]
      }
    }
    Enums: {
      blindspot_category:
        | "client_at_risk"
        | "revenue_concentration"
        | "cash_risk"
        | "late_invoice"
        | "project_hours_overrun"
        | "low_margin_project"
        | "employee_overload"
        | "unused_capacity"
        | "no_followup"
        | "postponed_task"
        | "marketing_inactive"
        | "low_sales_activity"
        | "bottleneck"
        | "opportunity"
      blindspot_urgency: "critical" | "high" | "medium" | "low"
      ceo_report_period: "daily" | "weekly" | "monthly"
      planner_category:
        | "deep_work"
        | "meetings"
        | "admin"
        | "creative"
        | "calls"
        | "learning"
        | "personal"
        | "breaks"
      planner_energy: "low" | "medium" | "high"
      planner_goal_horizon:
        | "annual"
        | "quarterly"
        | "monthly"
        | "weekly"
        | "daily"
      planner_insight_severity: "info" | "warn" | "risk" | "opportunity"
      planner_item_type:
        | "task"
        | "reminder"
        | "project"
        | "idea"
        | "note"
        | "purchase"
        | "event"
        | "client"
        | "finance"
        | "unknown"
      planner_priority: "low" | "medium" | "high" | "urgent"
      planner_task_status:
        | "backlog"
        | "scheduled"
        | "in_progress"
        | "done"
        | "postponed"
        | "cancelled"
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
      blindspot_category: [
        "client_at_risk",
        "revenue_concentration",
        "cash_risk",
        "late_invoice",
        "project_hours_overrun",
        "low_margin_project",
        "employee_overload",
        "unused_capacity",
        "no_followup",
        "postponed_task",
        "marketing_inactive",
        "low_sales_activity",
        "bottleneck",
        "opportunity",
      ],
      blindspot_urgency: ["critical", "high", "medium", "low"],
      ceo_report_period: ["daily", "weekly", "monthly"],
      planner_category: [
        "deep_work",
        "meetings",
        "admin",
        "creative",
        "calls",
        "learning",
        "personal",
        "breaks",
      ],
      planner_energy: ["low", "medium", "high"],
      planner_goal_horizon: [
        "annual",
        "quarterly",
        "monthly",
        "weekly",
        "daily",
      ],
      planner_insight_severity: ["info", "warn", "risk", "opportunity"],
      planner_item_type: [
        "task",
        "reminder",
        "project",
        "idea",
        "note",
        "purchase",
        "event",
        "client",
        "finance",
        "unknown",
      ],
      planner_priority: ["low", "medium", "high", "urgent"],
      planner_task_status: [
        "backlog",
        "scheduled",
        "in_progress",
        "done",
        "postponed",
        "cancelled",
      ],
    },
  },
} as const
