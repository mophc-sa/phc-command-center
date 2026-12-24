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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_interactions: {
        Row: {
          company_id: string
          contact_id: string | null
          created_at: string
          created_by: string | null
          feedback: string | null
          id: string
          interaction_date: string
          interaction_type: string
          next_action: string | null
          next_action_due: string | null
          outcome: string | null
          priority: string | null
          source_batch_id: string | null
          source_row_id: string | null
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          interaction_date: string
          interaction_type: string
          next_action?: string | null
          next_action_due?: string | null
          outcome?: string | null
          priority?: string | null
          source_batch_id?: string | null
          source_row_id?: string | null
          summary: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          interaction_date?: string
          interaction_type?: string
          next_action?: string | null
          next_action_due?: string | null
          outcome?: string | null
          priority?: string | null
          source_batch_id?: string | null
          source_row_id?: string | null
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_interactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_interactions_source_batch_id_fkey"
            columns: ["source_batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_interactions_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      activities: {
        Row: {
          activity_type: Database["public"]["Enums"]["activity_type"]
          company_id: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          draft_content: string | null
          email_cc: string | null
          email_conversation_id: string | null
          email_from: string | null
          email_to: string | null
          id: string
          occurred_at: string
          owner_id: string | null
          provider_message_id: string | null
          related_opportunity_id: string | null
          related_rfq_id: string | null
          related_tender_id: string | null
          sent_at: string | null
          sent_by: string | null
          status: Database["public"]["Enums"]["activity_status"]
          summary: string | null
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: Database["public"]["Enums"]["activity_type"]
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          draft_content?: string | null
          email_cc?: string | null
          email_conversation_id?: string | null
          email_from?: string | null
          email_to?: string | null
          id?: string
          occurred_at?: string
          owner_id?: string | null
          provider_message_id?: string | null
          related_opportunity_id?: string | null
          related_rfq_id?: string | null
          related_tender_id?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["activity_status"]
          summary?: string | null
          template_id?: string | null
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["activity_type"]
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          draft_content?: string | null
          email_cc?: string | null
          email_conversation_id?: string | null
          email_from?: string | null
          email_to?: string | null
          id?: string
          occurred_at?: string
          owner_id?: string | null
          provider_message_id?: string | null
          related_opportunity_id?: string | null
          related_rfq_id?: string | null
          related_tender_id?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["activity_status"]
          summary?: string | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_related_rfq_id_fkey"
            columns: ["related_rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_related_tender_id_fkey"
            columns: ["related_tender_id"]
            isOneToOne: false
            referencedRelation: "tenders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_name: string
          completed_at: string | null
          errors: Json | null
          id: string
          loop_name: string | null
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          snapshot_version: string | null
          started_at: string
          status: Database["public"]["Enums"]["agent_run_status"]
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          agent_name: string
          completed_at?: string | null
          errors?: Json | null
          id?: string
          loop_name?: string | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          snapshot_version?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["agent_run_status"]
          summary?: string | null
        }
        Update: {
          agent_name?: string
          completed_at?: string | null
          errors?: Json | null
          id?: string
          loop_name?: string | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          snapshot_version?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["agent_run_status"]
          summary?: string | null
        }
        Relationships: []
      }
      ai_agent_feedback: {
        Row: {
          action: string
          created_at: string
          id: string
          note: string | null
          recommendation_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          note?: string | null
          recommendation_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          note?: string | null
          recommendation_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_feedback_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "ai_advice_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_agent_feedback_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "ai_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agent_outputs: {
        Row: {
          agent_key: string
          client_request_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          model: string | null
          output_type: string
          prompt_version: string | null
          provider: string | null
          requested_by: string | null
          review_decision: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_refs: Json | null
          status: string
          structured_output: NonNullable<Json>
          summary: string | null
          trace_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          client_request_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          model?: string | null
          output_type: string
          prompt_version?: string | null
          provider?: string | null
          requested_by?: string | null
          review_decision?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_refs?: Json | null
          status?: string
          structured_output: NonNullable<Json>
          summary?: string | null
          trace_id: string
          updated_at?: string
        }
        Update: {
          agent_key?: string
          client_request_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          model?: string | null
          output_type?: string
          prompt_version?: string | null
          provider?: string | null
          requested_by?: string | null
          review_decision?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_refs?: Json | null
          status?: string
          structured_output?: NonNullable<Json>
          summary?: string | null
          trace_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_agent_requests: {
        Row: {
          agent_key: string
          client_request_id: string
          created_at: string
          entity_id: string
          entity_type: string
          error_code: string | null
          id: string
          output_id: string | null
          request_fingerprint: string | null
          requested_by: string | null
          status: string
          trace_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          client_request_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          error_code?: string | null
          id?: string
          output_id?: string | null
          request_fingerprint?: string | null
          requested_by?: string | null
          status?: string
          trace_id?: string | null
          updated_at?: string
        }
        Update: {
          agent_key?: string
          client_request_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          error_code?: string | null
          id?: string
          output_id?: string | null
          request_fingerprint?: string | null
          requested_by?: string | null
          status?: string
          trace_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_requests_output_id_fkey"
            columns: ["output_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_outputs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agent_runs: {
        Row: {
          agent_key: string
          completed_at: string | null
          created_by: string | null
          error: string | null
          id: string
          recommendations_created: number
          records_scanned: number
          started_at: string
          status: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          completed_at?: string | null
          created_by?: string | null
          error?: string | null
          id?: string
          recommendations_created?: number
          records_scanned?: number
          started_at?: string
          status?: string
          summary?: string | null
        }
        Update: {
          agent_key?: string
          completed_at?: string | null
          created_by?: string | null
          error?: string | null
          id?: string
          recommendations_created?: number
          records_scanned?: number
          started_at?: string
          status?: string
          summary?: string | null
        }
        Relationships: []
      }
      ai_agent_trace_events: {
        Row: {
          agent_key: string
          context_manifest: NonNullable<Json>
          created_at: string
          duration_ms: number | null
          entity_id: string | null
          entity_type: string | null
          error_code: string | null
          error_message: string | null
          id: string
          input_character_count: number | null
          input_token_count: number | null
          metadata: NonNullable<Json>
          model: string | null
          output_character_count: number | null
          output_token_count: number | null
          provider: string | null
          requested_by: string | null
          status: string
          trace_id: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          context_manifest?: NonNullable<Json>
          created_at?: string
          duration_ms?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_character_count?: number | null
          input_token_count?: number | null
          metadata?: NonNullable<Json>
          model?: string | null
          output_character_count?: number | null
          output_token_count?: number | null
          provider?: string | null
          requested_by?: string | null
          status: string
          trace_id: string
        }
        Update: {
          agent_key?: string
          context_manifest?: NonNullable<Json>
          created_at?: string
          duration_ms?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_character_count?: number | null
          input_token_count?: number | null
          metadata?: NonNullable<Json>
          model?: string | null
          output_character_count?: number | null
          output_token_count?: number | null
          provider?: string | null
          requested_by?: string | null
          status?: string
          trace_id?: string
        }
        Relationships: []
      }
      ai_evidence_items: {
        Row: {
          created_at: string
          field: string | null
          id: string
          label: string
          recommendation_id: string
          source_ref: string | null
          source_type: string | null
          source_url: string | null
          value: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field?: string | null
          id?: string
          label: string
          recommendation_id: string
          source_ref?: string | null
          source_type?: string | null
          source_url?: string | null
          value?: string | null
          weight?: number | null
        }
        Update: {
          created_at?: string
          field?: string | null
          id?: string
          label?: string
          recommendation_id?: string
          source_ref?: string | null
          source_type?: string | null
          source_url?: string | null
          value?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_evidence_items_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "ai_advice_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_evidence_items_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "ai_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_knowledge_sources: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_hash: string | null
          chunk_count: number
          content: string
          content_hash: string
          created_at: string
          id: string
          indexed_at: string | null
          source_id: string
          source_type: string
          source_updated_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_hash?: string | null
          chunk_count?: number
          content: string
          content_hash: string
          created_at?: string
          id?: string
          indexed_at?: string | null
          source_id: string
          source_type: string
          source_updated_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_hash?: string | null
          chunk_count?: number
          content?: string
          content_hash?: string
          created_at?: string
          id?: string
          indexed_at?: string | null
          source_id?: string
          source_type?: string
          source_updated_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_quality_runs: {
        Row: {
          case_key: string
          checks: Json | null
          cost_basis: string | null
          created_at: string
          duration_ms: number | null
          error_code: string | null
          estimated_cost_usd: number | null
          expected: NonNullable<Json>
          id: string
          input_snapshot: NonNullable<Json>
          input_tokens: number | null
          language: string
          model: string
          output: Json | null
          output_tokens: number | null
          prompt_version: string
          provider: string
          request_id: string
          requested_by: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          usefulness: number | null
        }
        ComputedFields: never
        Insert: {
          case_key: string
          checks?: Json | null
          cost_basis?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          estimated_cost_usd?: number | null
          expected: NonNullable<Json>
          id?: string
          input_snapshot: NonNullable<Json>
          input_tokens?: number | null
          language: string
          model: string
          output?: Json | null
          output_tokens?: number | null
          prompt_version: string
          provider: string
          request_id: string
          requested_by: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status: string
          usefulness?: number | null
        }
        Update: {
          case_key?: string
          checks?: Json | null
          cost_basis?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          estimated_cost_usd?: number | null
          expected?: NonNullable<Json>
          id?: string
          input_snapshot?: NonNullable<Json>
          input_tokens?: number | null
          language?: string
          model?: string
          output?: Json | null
          output_tokens?: number | null
          prompt_version?: string
          provider?: string
          request_id?: string
          requested_by?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          usefulness?: number | null
        }
        Relationships: []
      }
      ai_recommendations: {
        Row: {
          agent_key: string
          approval_id: string | null
          confidence: number | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          entity_id: string | null
          entity_type: string | null
          generated_by: string
          id: string
          missing_data: string[] | null
          rationale: string | null
          recommendation: string
          required_approval_type: string | null
          run_id: string | null
          severity: string | null
          status: string
          suggested_action: string | null
          task_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          approval_id?: string | null
          confidence?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id?: string | null
          entity_type?: string | null
          generated_by?: string
          id?: string
          missing_data?: string[] | null
          rationale?: string | null
          recommendation: string
          required_approval_type?: string | null
          run_id?: string | null
          severity?: string | null
          status?: string
          suggested_action?: string | null
          task_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          agent_key?: string
          approval_id?: string | null
          confidence?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id?: string | null
          entity_type?: string | null
          generated_by?: string
          id?: string
          missing_data?: string[] | null
          rationale?: string | null
          recommendation?: string
          required_approval_type?: string | null
          run_id?: string | null
          severity?: string | null
          status?: string
          suggested_action?: string | null
          task_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_recommendations_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_daily: {
        Row: {
          calls: number
          day: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calls?: number
          day: string
          kind: string
          user_id: string
        }
        Update: {
          calls?: number
          day?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_daily_kind_fkey"
            columns: ["kind"]
            isOneToOne: false
            referencedRelation: "ai_usage_limits"
            referencedColumns: ["kind"]
          },
        ]
      }
      ai_usage_limits: {
        Row: {
          daily_global: number
          daily_per_user: number
          kind: string
        }
        ComputedFields: never
        Insert: {
          daily_global: number
          daily_per_user: number
          kind: string
        }
        Update: {
          daily_global?: number
          daily_per_user?: number
          kind?: string
        }
        Relationships: []
      }
      ai_user_preferences: {
        Row: {
          created_at: string
          id: string
          note: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          user_id?: string
        }
        Relationships: []
      }
      approvals: {
        Row: {
          approval_type: string
          assigned_approver: string | null
          created_at: string
          decided_at: string | null
          decision:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          decision_notes: string | null
          executed_at: string | null
          executed_by: string | null
          execution_error: string | null
          execution_status: string
          id: string
          linked_record_id: string | null
          linked_record_type: string | null
          recommendation:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          related_opportunity_id: string | null
          requested_action: string | null
          requested_by: string | null
          requested_payload: Json | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_type: string
          assigned_approver?: string | null
          created_at?: string
          decided_at?: string | null
          decision?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          decision_notes?: string | null
          executed_at?: string | null
          executed_by?: string | null
          execution_error?: string | null
          execution_status?: string
          id?: string
          linked_record_id?: string | null
          linked_record_type?: string | null
          recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          related_opportunity_id?: string | null
          requested_action?: string | null
          requested_by?: string | null
          requested_payload?: Json | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          approval_type?: string
          assigned_approver?: string | null
          created_at?: string
          decided_at?: string | null
          decision?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          decision_notes?: string | null
          executed_at?: string | null
          executed_by?: string | null
          execution_error?: string | null
          execution_status?: string
          id?: string
          linked_record_id?: string | null
          linked_record_type?: string | null
          recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          related_opportunity_id?: string | null
          requested_action?: string | null
          requested_by?: string | null
          requested_payload?: Json | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      artifacts: {
        Row: {
          approved_at: string | null
          artifact_type: Database["public"]["Enums"]["artifact_type"]
          content: NonNullable<Json>
          created_at: string
          created_by_agent: string | null
          id: string
          related_opportunity_id: string
          reviewed_by: string | null
          status: Database["public"]["Enums"]["artifact_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          artifact_type: Database["public"]["Enums"]["artifact_type"]
          content?: NonNullable<Json>
          created_at?: string
          created_by_agent?: string | null
          id?: string
          related_opportunity_id: string
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["artifact_status"]
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          artifact_type?: Database["public"]["Enums"]["artifact_type"]
          content?: NonNullable<Json>
          created_at?: string
          created_by_agent?: string | null
          id?: string
          related_opportunity_id?: string
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["artifact_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "artifacts_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artifacts_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_role_snapshot: string[] | null
          actor_type: string
          after_value: Json | null
          before_value: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          language: string | null
          reason: string | null
          request_id: string | null
          route: string | null
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role_snapshot?: string[] | null
          actor_type?: string
          after_value?: Json | null
          before_value?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          language?: string | null
          reason?: string | null
          request_id?: string | null
          route?: string | null
          timestamp?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role_snapshot?: string[] | null
          actor_type?: string
          after_value?: Json | null
          before_value?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          language?: string | null
          reason?: string | null
          request_id?: string | null
          route?: string | null
          timestamp?: string
        }
        Relationships: []
      }
      automation_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          notified: number | null
          raised: number | null
          started_at: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          notified?: number | null
          raised?: number | null
          started_at?: string
          trigger?: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          notified?: number | null
          raised?: number | null
          started_at?: string
          trigger?: string
        }
        Relationships: []
      }
      award_evidence: {
        Row: {
          confidence_score: number | null
          created_at: string
          date_received: string | null
          document_url: string | null
          evidence_type: string | null
          id: string
          linked_record_id: string
          linked_record_type: string
          note: string | null
          source: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          confidence_score?: number | null
          created_at?: string
          date_received?: string | null
          document_url?: string | null
          evidence_type?: string | null
          id?: string
          linked_record_id: string
          linked_record_type: string
          note?: string | null
          source?: string | null
          uploaded_by?: string | null
        }
        Update: {
          confidence_score?: number | null
          created_at?: string
          date_received?: string | null
          document_url?: string | null
          evidence_type?: string | null
          id?: string
          linked_record_id?: string
          linked_record_type?: string
          note?: string | null
          source?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      bafo_requests: {
        Row: {
          commercial_review_at: string | null
          commercial_review_by: string | null
          commercial_review_notes: string | null
          commercial_review_status: string
          cost_approval_at: string | null
          cost_approval_by: string | null
          cost_approval_notes: string | null
          cost_approval_status: string
          created_at: string
          final_approval_at: string | null
          final_approval_by: string | null
          final_approval_notes: string | null
          final_approval_status: string
          finance_review_at: string | null
          finance_review_by: string | null
          finance_review_notes: string | null
          finance_review_status: string
          id: string
          justification: string
          opportunity_id: string
          proposed_discount_pct: number | null
          proposed_payment_terms: string | null
          proposed_value: number | null
          quotation_id: string | null
          requested_by: string
          sent_to_client_at: string | null
          sent_to_client_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commercial_review_at?: string | null
          commercial_review_by?: string | null
          commercial_review_notes?: string | null
          commercial_review_status?: string
          cost_approval_at?: string | null
          cost_approval_by?: string | null
          cost_approval_notes?: string | null
          cost_approval_status?: string
          created_at?: string
          final_approval_at?: string | null
          final_approval_by?: string | null
          final_approval_notes?: string | null
          final_approval_status?: string
          finance_review_at?: string | null
          finance_review_by?: string | null
          finance_review_notes?: string | null
          finance_review_status?: string
          id?: string
          justification: string
          opportunity_id: string
          proposed_discount_pct?: number | null
          proposed_payment_terms?: string | null
          proposed_value?: number | null
          quotation_id?: string | null
          requested_by: string
          sent_to_client_at?: string | null
          sent_to_client_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          commercial_review_at?: string | null
          commercial_review_by?: string | null
          commercial_review_notes?: string | null
          commercial_review_status?: string
          cost_approval_at?: string | null
          cost_approval_by?: string | null
          cost_approval_notes?: string | null
          cost_approval_status?: string
          created_at?: string
          final_approval_at?: string | null
          final_approval_by?: string | null
          final_approval_notes?: string | null
          final_approval_status?: string
          finance_review_at?: string | null
          finance_review_by?: string | null
          finance_review_notes?: string | null
          finance_review_status?: string
          id?: string
          justification?: string
          opportunity_id?: string
          proposed_discount_pct?: number | null
          proposed_payment_terms?: string | null
          proposed_value?: number | null
          quotation_id?: string | null
          requested_by?: string
          sent_to_client_at?: string | null
          sent_to_client_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bafo_requests_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bafo_requests_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bafo_requests_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bafo_requests_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_extractions: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          related_opportunity_id: string | null
          source_file_url: string | null
          source_type: string | null
          status: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          related_opportunity_id?: string | null
          source_file_url?: string | null
          source_type?: string | null
          status?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          related_opportunity_id?: string | null
          source_file_url?: string | null
          source_type?: string | null
          status?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_extractions_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_extractions_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_items: {
        Row: {
          boq_id: string
          confidence: Database["public"]["Enums"]["confidence_level"]
          cost_estimate: number | null
          created_at: string
          finish: string | null
          id: string
          illumination: string | null
          item_source: string | null
          location: string | null
          material: string | null
          mounting: string | null
          quantity: number | null
          selling_price: number | null
          sign_type: string
          size: string | null
          sort_order: number | null
          unit_rate: number | null
        }
        ComputedFields: never
        Insert: {
          boq_id: string
          confidence?: Database["public"]["Enums"]["confidence_level"]
          cost_estimate?: number | null
          created_at?: string
          finish?: string | null
          id?: string
          illumination?: string | null
          item_source?: string | null
          location?: string | null
          material?: string | null
          mounting?: string | null
          quantity?: number | null
          selling_price?: number | null
          sign_type: string
          size?: string | null
          sort_order?: number | null
          unit_rate?: number | null
        }
        Update: {
          boq_id?: string
          confidence?: Database["public"]["Enums"]["confidence_level"]
          cost_estimate?: number | null
          created_at?: string
          finish?: string | null
          id?: string
          illumination?: string | null
          item_source?: string | null
          location?: string | null
          material?: string | null
          mounting?: string | null
          quantity?: number | null
          selling_price?: number | null
          sign_type?: string
          size?: string | null
          sort_order?: number | null
          unit_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_cost_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_sales_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boqs"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_line_proposals: {
        Row: {
          applied_values: Json | null
          chunk_id: string
          confidence: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          dedupe_key: string
          drawing_document_id: string | null
          drawing_status: string
          evidence: NonNullable<Json>
          fields: NonNullable<Json>
          flags: string[]
          id: string
          kind: string
          origin: string
          pricing_file_id: string
          run_id: string
          status: string
          target_line_id: string | null
        }
        ComputedFields: never
        Insert: {
          applied_values?: Json | null
          chunk_id: string
          confidence: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dedupe_key: string
          drawing_document_id?: string | null
          drawing_status?: string
          evidence?: NonNullable<Json>
          fields: NonNullable<Json>
          flags?: string[]
          id?: string
          kind?: string
          origin: string
          pricing_file_id: string
          run_id: string
          status?: string
          target_line_id?: string | null
        }
        Update: {
          applied_values?: Json | null
          chunk_id?: string
          confidence?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dedupe_key?: string
          drawing_document_id?: string | null
          drawing_status?: string
          evidence?: NonNullable<Json>
          fields?: NonNullable<Json>
          flags?: string[]
          id?: string
          kind?: string
          origin?: string
          pricing_file_id?: string
          run_id?: string
          status?: string
          target_line_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_line_proposals_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "tender_read_chunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_drawing_document_id_fkey"
            columns: ["drawing_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "boq_line_proposals_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "boq_line_proposals_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "boq_line_proposals_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "tender_read_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_target_line_id_fkey"
            columns: ["target_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_target_line_id_fkey"
            columns: ["target_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_line_proposals_target_line_id_fkey"
            columns: ["target_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
        ]
      }
      boq_lines: {
        Row: {
          comply: boolean | null
          comply_note: string | null
          created_at: string
          description: string | null
          dimensions: string | null
          drawing_missing: boolean
          drawing_ref: string | null
          extra: NonNullable<Json>
          finish: string | null
          has_screen: boolean
          height_mm: number | null
          id: string
          illumination: string | null
          install_type: Database["public"]["Enums"]["install_type"] | null
          item_source: string | null
          line_number: number | null
          line_total: number | null
          location: string | null
          material: string | null
          mount_height_m: number | null
          mounting: string | null
          needs_floor_cut: boolean
          quantity: number
          revision_id: string
          selling_price: number | null
          sign_type: string
          sort_order: number | null
          unit: string | null
          unit_price: number | null
          weight_kg: number | null
          width_mm: number | null
        }
        ComputedFields: never
        Insert: {
          comply?: boolean | null
          comply_note?: string | null
          created_at?: string
          description?: string | null
          dimensions?: string | null
          drawing_missing?: boolean
          drawing_ref?: string | null
          extra?: NonNullable<Json>
          finish?: string | null
          has_screen?: boolean
          height_mm?: number | null
          id?: string
          illumination?: string | null
          install_type?: Database["public"]["Enums"]["install_type"] | null
          item_source?: string | null
          line_number?: number | null
          line_total?: number | null
          location?: string | null
          material?: string | null
          mount_height_m?: number | null
          mounting?: string | null
          needs_floor_cut?: boolean
          quantity?: number
          revision_id: string
          selling_price?: number | null
          sign_type: string
          sort_order?: number | null
          unit?: string | null
          unit_price?: number | null
          weight_kg?: number | null
          width_mm?: number | null
        }
        Update: {
          comply?: boolean | null
          comply_note?: string | null
          created_at?: string
          description?: string | null
          dimensions?: string | null
          drawing_missing?: boolean
          drawing_ref?: string | null
          extra?: NonNullable<Json>
          finish?: string | null
          has_screen?: boolean
          height_mm?: number | null
          id?: string
          illumination?: string | null
          install_type?: Database["public"]["Enums"]["install_type"] | null
          item_source?: string | null
          line_number?: number | null
          line_total?: number | null
          location?: string | null
          material?: string | null
          mount_height_m?: number | null
          mounting?: string | null
          needs_floor_cut?: boolean
          quantity?: number
          revision_id?: string
          selling_price?: number | null
          sign_type?: string
          sort_order?: number | null
          unit?: string | null
          unit_price?: number | null
          weight_kg?: number | null
          width_mm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_revisions: {
        Row: {
          boq_id: string
          created_at: string
          created_by: string | null
          frozen_at: string | null
          frozen_by: string | null
          id: string
          is_current: boolean
          notes: string | null
          revision_number: number
          source_ref: string | null
          source_type: Database["public"]["Enums"]["boq_source_type"]
          status: Database["public"]["Enums"]["boq_revision_status"]
          superseded_at: string | null
          superseded_by: string | null
        }
        ComputedFields: never
        Insert: {
          boq_id: string
          created_at?: string
          created_by?: string | null
          frozen_at?: string | null
          frozen_by?: string | null
          id?: string
          is_current?: boolean
          notes?: string | null
          revision_number: number
          source_ref?: string | null
          source_type?: Database["public"]["Enums"]["boq_source_type"]
          status?: Database["public"]["Enums"]["boq_revision_status"]
          superseded_at?: string | null
          superseded_by?: string | null
        }
        Update: {
          boq_id?: string
          created_at?: string
          created_by?: string | null
          frozen_at?: string | null
          frozen_by?: string | null
          id?: string
          is_current?: boolean
          notes?: string | null
          revision_number?: number
          source_ref?: string | null
          source_type?: Database["public"]["Enums"]["boq_source_type"]
          status?: Database["public"]["Enums"]["boq_revision_status"]
          superseded_at?: string | null
          superseded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_cost_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_sales_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boq_revisions_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "boq_revisions_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      boqs: {
        Row: {
          assumptions: string | null
          created_at: string
          created_by: string | null
          currency: string
          estimated_value: number | null
          extra_columns: NonNullable<Json>
          extra_data: Json | null
          file_url: string | null
          id: string
          missing_items: string | null
          notes: string | null
          related_opportunity_id: string
          source: string | null
          source_confidence: Database["public"]["Enums"]["confidence_level"]
          status: Database["public"]["Enums"]["boq_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assumptions?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          estimated_value?: number | null
          extra_columns?: NonNullable<Json>
          extra_data?: Json | null
          file_url?: string | null
          id?: string
          missing_items?: string | null
          notes?: string | null
          related_opportunity_id: string
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          status?: Database["public"]["Enums"]["boq_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assumptions?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          estimated_value?: number | null
          extra_columns?: NonNullable<Json>
          extra_data?: Json | null
          file_url?: string | null
          id?: string
          missing_items?: string | null
          notes?: string | null
          related_opportunity_id?: string
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          status?: Database["public"]["Enums"]["boq_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_lines: {
        Row: {
          amount: number
          category: string
          id: string
          line_item: string
          month: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          id?: string
          line_item: string
          month: string
          version_id: string
        }
        Update: {
          amount?: number
          category?: string
          id?: string
          line_item?: string
          month?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_lines_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "budget_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          fiscal_year: number
          id: string
          kind: string
          note: string | null
          prepared_by: string
          return_reason: string | null
          revision_reason: string | null
          status: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          fiscal_year: number
          id?: string
          kind: string
          note?: string | null
          prepared_by: string
          return_reason?: string | null
          revision_reason?: string | null
          status?: string
          submitted_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          fiscal_year?: number
          id?: string
          kind?: string
          note?: string | null
          prepared_by?: string
          return_reason?: string | null
          revision_reason?: string | null
          status?: string
          submitted_at?: string | null
        }
        Relationships: []
      }
      calendar_feed_tokens: {
        Row: {
          created_at: string
          last_fetched_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_fetched_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_fetched_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      client_errors: {
        Row: {
          browser: Json | null
          category: string | null
          env: string | null
          error_msg: string | null
          error_name: string | null
          error_stack: string | null
          extra: Json | null
          id: string
          language: string | null
          received_at: string
          release: string | null
          request_id: string | null
          role: string | null
          route: string | null
          severity: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: Json | null
          category?: string | null
          env?: string | null
          error_msg?: string | null
          error_name?: string | null
          error_stack?: string | null
          extra?: Json | null
          id?: string
          language?: string | null
          received_at?: string
          release?: string | null
          request_id?: string | null
          role?: string | null
          route?: string | null
          severity?: string | null
        }
        Update: {
          browser?: Json | null
          category?: string | null
          env?: string | null
          error_msg?: string | null
          error_name?: string | null
          error_stack?: string | null
          extra?: Json | null
          id?: string
          language?: string | null
          received_at?: string
          release?: string | null
          request_id?: string | null
          role?: string | null
          route?: string | null
          severity?: string | null
        }
        Relationships: []
      }
      commitments: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          description: string
          direction: Database["public"]["Enums"]["commitment_direction"]
          due_date: string
          id: string
          opportunity_id: string
          outcome_note: string | null
          owner_id: string | null
          source_activity_id: string | null
          status: Database["public"]["Enums"]["commitment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          description: string
          direction: Database["public"]["Enums"]["commitment_direction"]
          due_date: string
          id?: string
          opportunity_id: string
          outcome_note?: string | null
          owner_id?: string | null
          source_activity_id?: string | null
          status?: Database["public"]["Enums"]["commitment_status"]
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          direction?: Database["public"]["Enums"]["commitment_direction"]
          due_date?: string
          id?: string
          opportunity_id?: string
          outcome_note?: string | null
          owner_id?: string | null
          source_activity_id?: string | null
          status?: Database["public"]["Enums"]["commitment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commitments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_source_activity_id_fkey"
            columns: ["source_activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_templates: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["activity_type"]
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: Database["public"]["Enums"]["activity_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["activity_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          account_owner_id: string | null
          account_status: Database["public"]["Enums"]["account_status"]
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          company_type: Database["public"]["Enums"]["company_type"]
          cr_number: string | null
          created_at: string
          created_by: string | null
          extra_data: Json | null
          id: string
          internal_notes: string | null
          last_contact_at: string | null
          last_verified_at: string | null
          name: string
          next_action: string | null
          next_action_due: string | null
          phone: string | null
          prequalification_note: string | null
          prequalification_status: string
          prequalification_updated_at: string | null
          regions: string | null
          relationship_level: string | null
          source: string | null
          source_date: string | null
          updated_at: string
          upsell_notes: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_by: string | null
          website: string | null
          website_domain: string | null
        }
        ComputedFields: never
        Insert: {
          account_owner_id?: string | null
          account_status?: Database["public"]["Enums"]["account_status"]
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_type?: Database["public"]["Enums"]["company_type"]
          cr_number?: string | null
          created_at?: string
          created_by?: string | null
          extra_data?: Json | null
          id?: string
          internal_notes?: string | null
          last_contact_at?: string | null
          last_verified_at?: string | null
          name: string
          next_action?: string | null
          next_action_due?: string | null
          phone?: string | null
          prequalification_note?: string | null
          prequalification_status?: string
          prequalification_updated_at?: string | null
          regions?: string | null
          relationship_level?: string | null
          source?: string | null
          source_date?: string | null
          updated_at?: string
          upsell_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_by?: string | null
          website?: string | null
          website_domain?: string | null
        }
        Update: {
          account_owner_id?: string | null
          account_status?: Database["public"]["Enums"]["account_status"]
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_type?: Database["public"]["Enums"]["company_type"]
          cr_number?: string | null
          created_at?: string
          created_by?: string | null
          extra_data?: Json | null
          id?: string
          internal_notes?: string | null
          last_contact_at?: string | null
          last_verified_at?: string | null
          name?: string
          next_action?: string | null
          next_action_due?: string | null
          phone?: string | null
          prequalification_note?: string | null
          prequalification_status?: string
          prequalification_updated_at?: string | null
          regions?: string | null
          relationship_level?: string | null
          source?: string | null
          source_date?: string | null
          updated_at?: string
          upsell_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_by?: string | null
          website?: string | null
          website_domain?: string | null
        }
        Relationships: []
      }
      contacts: {
        Row: {
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          authority: Database["public"]["Enums"]["contact_authority"]
          company_id: string | null
          confidence_level:
            | Database["public"]["Enums"]["contact_confidence_level"]
            | null
          confidence_score: number | null
          created_at: string
          created_by: string | null
          email: string | null
          extra_data: Json | null
          id: string
          last_verified_at: string | null
          linkedin: string | null
          location: Database["public"]["Enums"]["contact_location"]
          name: string
          notes: string | null
          owner_id: string | null
          phone: string | null
          source: string | null
          title: string | null
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        ComputedFields: never
        Insert: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          authority?: Database["public"]["Enums"]["contact_authority"]
          company_id?: string | null
          confidence_level?:
            | Database["public"]["Enums"]["contact_confidence_level"]
            | null
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          extra_data?: Json | null
          id?: string
          last_verified_at?: string | null
          linkedin?: string | null
          location?: Database["public"]["Enums"]["contact_location"]
          name: string
          notes?: string | null
          owner_id?: string | null
          phone?: string | null
          source?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          authority?: Database["public"]["Enums"]["contact_authority"]
          company_id?: string | null
          confidence_level?:
            | Database["public"]["Enums"]["contact_confidence_level"]
            | null
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          extra_data?: Json | null
          id?: string
          last_verified_at?: string | null
          linkedin?: string | null
          location?: Database["public"]["Enums"]["contact_location"]
          name?: string
          notes?: string | null
          owner_id?: string | null
          phone?: string | null
          source?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_approvals: {
        Row: {
          approved_on: string
          contract_id: string
          created_at: string
          document_path: string | null
          id: string
          note: string | null
          payment_id: string
          recorded_by: string | null
          reference: string | null
          share_pct: number
          submitted_on: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_on: string
          contract_id: string
          created_at?: string
          document_path?: string | null
          id?: string
          note?: string | null
          payment_id: string
          recorded_by?: string | null
          reference?: string | null
          share_pct: number
          submitted_on?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          approved_on?: string
          contract_id?: string
          created_at?: string
          document_path?: string | null
          id?: string
          note?: string | null
          payment_id?: string
          recorded_by?: string | null
          reference?: string | null
          share_pct?: number
          submitted_on?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_approvals_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_approvals_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_approvals_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_approvals_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_approvals_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "contract_payment_schedule"
            referencedColumns: ["payment_id"]
          },
          {
            foreignKeyName: "contract_approvals_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "contract_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_claims: {
        Row: {
          channel: string
          claimed_on: string
          contract_id: string
          created_at: string
          follow_up_on: string | null
          id: string
          invoice_id: string | null
          note: string
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          claimed_on: string
          contract_id: string
          created_at?: string
          follow_up_on?: string | null
          id?: string
          invoice_id?: string | null
          note: string
          recorded_by?: string | null
        }
        Update: {
          channel?: string
          claimed_on?: string
          contract_id?: string
          created_at?: string
          follow_up_on?: string | null
          id?: string
          invoice_id?: string | null
          note?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_claims_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_claims_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_claims_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_claims_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_claims_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_claims_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_receivables"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
      contract_cost_entries: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          entry_on: string
          id: string
          item_id: string
          kind: string
          note: string | null
          recorded_by: string | null
          reference: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          contract_id: string
          created_at?: string
          entry_on: string
          id?: string
          item_id: string
          kind: string
          note?: string | null
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          entry_on?: string
          id?: string
          item_id?: string
          kind?: string
          note?: string | null
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_cost_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_cost_entries_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "contract_cost_items"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_cost_items: {
        Row: {
          category: string
          contract_id: string
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          planned_amount: number
          source: string
          source_file_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          contract_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          planned_amount: number
          source: string
          source_file_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          contract_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          planned_amount?: number
          source?: string
          source_file_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_cost_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_cost_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_cost_items_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_cost_items_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_cost_items_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_cost_items_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      contract_dues: {
        Row: {
          amount: number
          approval_id: string | null
          contract_id: string
          created_at: string
          due_on: string
          event_on: string
          id: string
          payment_id: string
          share_pct: number
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approval_id?: string | null
          contract_id: string
          created_at?: string
          due_on: string
          event_on: string
          id?: string
          payment_id: string
          share_pct: number
          status?: string
        }
        Update: {
          amount?: number
          approval_id?: string | null
          contract_id?: string
          created_at?: string
          due_on?: string
          event_on?: string
          id?: string
          payment_id?: string
          share_pct?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_dues_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: true
            referencedRelation: "contract_approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_dues_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_dues_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_dues_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_dues_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_dues_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "contract_payment_schedule"
            referencedColumns: ["payment_id"]
          },
          {
            foreignKeyName: "contract_dues_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "contract_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_escalations: {
        Row: {
          sent_on: string
          subject_id: string
          tier: number
        }
        ComputedFields: never
        Insert: {
          sent_on: string
          subject_id: string
          tier: number
        }
        Update: {
          sent_on?: string
          subject_id?: string
          tier?: number
        }
        Relationships: []
      }
      contract_invoice_dues: {
        Row: {
          due_id: string
          invoice_id: string
          live: boolean
        }
        ComputedFields: never
        Insert: {
          due_id: string
          invoice_id: string
          live?: boolean
        }
        Update: {
          due_id?: string
          invoice_id?: string
          live?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "contract_invoice_dues_due_id_fkey"
            columns: ["due_id"]
            isOneToOne: false
            referencedRelation: "contract_dues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_invoice_dues_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_invoice_dues_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_receivables"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
      contract_invoices: {
        Row: {
          amount_excl_vat: number
          certified_amount: number | null
          certified_by: string | null
          certified_note: string | null
          certified_on: string | null
          contract_id: string
          created_at: string
          due_on: string
          id: string
          invoice_date: string
          invoice_number: string
          note: string | null
          recorded_by: string | null
          total_incl_vat: number | null
          vat_amount: number | null
          vat_rate: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_excl_vat: number
          certified_amount?: number | null
          certified_by?: string | null
          certified_note?: string | null
          certified_on?: string | null
          contract_id: string
          created_at?: string
          due_on: string
          id?: string
          invoice_date: string
          invoice_number: string
          note?: string | null
          recorded_by?: string | null
          total_incl_vat?: never
          vat_amount?: never
          vat_rate?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount_excl_vat?: number
          certified_amount?: number | null
          certified_by?: string | null
          certified_note?: string | null
          certified_on?: string | null
          contract_id?: string
          created_at?: string
          due_on?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          note?: string | null
          recorded_by?: string | null
          total_incl_vat?: never
          vat_amount?: never
          vat_rate?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_lines: {
        Row: {
          contract_id: string
          created_at: string
          description: string
          executed_quantity: number | null
          id: string
          line_number: number
          line_total: number
          quantity: number
          unit: string | null
          variation_file_id: string | null
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          description: string
          executed_quantity?: number | null
          id?: string
          line_number: number
          line_total: number
          quantity: number
          unit?: string | null
          variation_file_id?: string | null
        }
        Update: {
          contract_id?: string
          created_at?: string
          description?: string
          executed_quantity?: number | null
          id?: string
          line_number?: number
          line_total?: number
          quantity?: number
          unit?: string | null
          variation_file_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_lines_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_lines_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_lines_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_lines_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_lines_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_lines_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_lines_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_lines_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      contract_payments: {
        Row: {
          amount: number
          amount_before_executed: number | null
          contract_id: string
          created_at: string
          due_on: string | null
          event_on: string | null
          expected_on: string | null
          id: string
          kind: string
          label: string | null
          pct: number
          position: number
          variation_file_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_before_executed?: number | null
          contract_id: string
          created_at?: string
          due_on?: string | null
          event_on?: string | null
          expected_on?: string | null
          id?: string
          kind: string
          label?: string | null
          pct: number
          position: number
          variation_file_id?: string | null
        }
        Update: {
          amount?: number
          amount_before_executed?: number | null
          contract_id?: string
          created_at?: string
          due_on?: string | null
          event_on?: string | null
          expected_on?: string | null
          id?: string
          kind?: string
          label?: string | null
          pct?: number
          position?: number
          variation_file_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_payments_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_payments_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_payments_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "contract_payments_variation_file_id_fkey"
            columns: ["variation_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      contract_receipts: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          id: string
          invoice_id: string
          note: string | null
          received_on: string
          recorded_by: string | null
          reference: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          contract_id: string
          created_at?: string
          id?: string
          invoice_id: string
          note?: string | null
          received_on: string
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          id?: string
          invoice_id?: string
          note?: string | null
          received_on?: string
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_receipts_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_receipts_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_receipts_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_receipts_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_receipts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_receipts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "contract_receivables"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
      contracts: {
        Row: {
          client: string | null
          consultant_delay_days: number
          contract_name: string | null
          contract_reference_number: string | null
          contract_value: number | null
          created_at: string
          created_by: string | null
          credit_days: number | null
          currency: string
          document_id: string | null
          document_url: string | null
          drawings_days: number | null
          end_date: string | null
          handover_days: number | null
          id: string
          notes: string | null
          opportunity_id: string
          origin: string
          quotation_revision_id: string | null
          responsible_user_id: string | null
          return_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          signed_on: string | null
          stage: string
          start_date: string | null
          submitted_at: string | null
          submitted_by: string | null
          supply_install_days: number | null
          terms_saved_by: string | null
          terms_status: string | null
          updated_at: string
          value_difference_reason: string | null
        }
        ComputedFields: never
        Insert: {
          client?: string | null
          consultant_delay_days?: number
          contract_name?: string | null
          contract_reference_number?: string | null
          contract_value?: number | null
          created_at?: string
          created_by?: string | null
          credit_days?: number | null
          currency?: string
          document_id?: string | null
          document_url?: string | null
          drawings_days?: number | null
          end_date?: string | null
          handover_days?: number | null
          id?: string
          notes?: string | null
          opportunity_id: string
          origin?: string
          quotation_revision_id?: string | null
          responsible_user_id?: string | null
          return_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signed_on?: string | null
          stage?: string
          start_date?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          supply_install_days?: number | null
          terms_saved_by?: string | null
          terms_status?: string | null
          updated_at?: string
          value_difference_reason?: string | null
        }
        Update: {
          client?: string | null
          consultant_delay_days?: number
          contract_name?: string | null
          contract_reference_number?: string | null
          contract_value?: number | null
          created_at?: string
          created_by?: string | null
          credit_days?: number | null
          currency?: string
          document_id?: string | null
          document_url?: string | null
          drawings_days?: number | null
          end_date?: string | null
          handover_days?: number | null
          id?: string
          notes?: string | null
          opportunity_id?: string
          origin?: string
          quotation_revision_id?: string | null
          responsible_user_id?: string | null
          return_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signed_on?: string | null
          stage?: string
          start_date?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          supply_install_days?: number | null
          terms_saved_by?: string | null
          terms_status?: string | null
          updated_at?: string
          value_difference_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_quotation_revision_id_fkey"
            columns: ["quotation_revision_id"]
            isOneToOne: false
            referencedRelation: "quotation_current_revision"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "contracts_quotation_revision_id_fkey"
            columns: ["quotation_revision_id"]
            isOneToOne: false
            referencedRelation: "quotation_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sync_changes: {
        Row: {
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string
          id: number
          kind: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id: string
          id?: number
          kind: string
          run_id: string
        }
        Update: {
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string
          id?: number
          kind?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_sync_changes_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "data_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sync_rows: {
        Row: {
          action: string | null
          code_norm: string | null
          detail: NonNullable<Json>
          id: number
          opportunity_id: string | null
          payload: NonNullable<Json>
          reason: string | null
          row_no: number | null
          run_id: string
          sheet: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          code_norm?: string | null
          detail?: NonNullable<Json>
          id?: number
          opportunity_id?: string | null
          payload: NonNullable<Json>
          reason?: string | null
          row_no?: number | null
          run_id: string
          sheet: string
        }
        Update: {
          action?: string | null
          code_norm?: string | null
          detail?: NonNullable<Json>
          id?: number
          opportunity_id?: string | null
          payload?: NonNullable<Json>
          reason?: string | null
          row_no?: number | null
          run_id?: string
          sheet?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_sync_rows_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_sync_rows_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_sync_rows_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "data_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sync_runs: {
        Row: {
          actor_id: string | null
          actor_label: string | null
          applied_at: string | null
          as_of: string
          created_at: string
          file_name: string | null
          id: string
          planned_at: string | null
          source: string
          status: string
          summary: NonNullable<Json>
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_label?: string | null
          applied_at?: string | null
          as_of: string
          created_at?: string
          file_name?: string | null
          id?: string
          planned_at?: string | null
          source: string
          status?: string
          summary?: NonNullable<Json>
          undone_at?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_label?: string | null
          applied_at?: string | null
          as_of?: string
          created_at?: string
          file_name?: string | null
          id?: string
          planned_at?: string | null
          source?: string
          status?: string
          summary?: NonNullable<Json>
          undone_at?: string | null
        }
        Relationships: []
      }
      deal_submittal_steps: {
        Row: {
          actor_id: string | null
          actor_name: string | null
          document_id: string | null
          id: string
          notes: string | null
          occurred_at: string
          recorded_at: string
          recorded_by: string | null
          response: string | null
          revision: number
          step: string
          submittal_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name?: string | null
          document_id?: string | null
          id?: string
          notes?: string | null
          occurred_at?: string
          recorded_at?: string
          recorded_by?: string | null
          response?: string | null
          revision?: number
          step: string
          submittal_id: string
        }
        Update: {
          actor_id?: string | null
          actor_name?: string | null
          document_id?: string | null
          id?: string
          notes?: string | null
          occurred_at?: string
          recorded_at?: string
          recorded_by?: string | null
          response?: string | null
          revision?: number
          step?: string
          submittal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_submittal_steps_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_submittal_steps_submittal_id_fkey"
            columns: ["submittal_id"]
            isOneToOne: false
            referencedRelation: "deal_submittals"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_submittals: {
        Row: {
          client_response: string | null
          created_at: string
          created_by: string | null
          current_step: string | null
          id: string
          kind: string
          last_step_at: string | null
          notes: string | null
          opportunity_id: string
          revision: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_response?: string | null
          created_at?: string
          created_by?: string | null
          current_step?: string | null
          id?: string
          kind: string
          last_step_at?: string | null
          notes?: string | null
          opportunity_id: string
          revision?: number
          title: string
          updated_at?: string
        }
        Update: {
          client_response?: string | null
          created_at?: string
          created_by?: string | null
          current_step?: string | null
          id?: string
          kind?: string
          last_step_at?: string | null
          notes?: string | null
          opportunity_id?: string
          revision?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_submittals_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_submittals_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      document_backfill_report: {
        Row: {
          derived_path: string | null
          id: string
          outcome: string
          raw_value: string | null
          reason: string
          record_id: string
          reported_at: string
          source_column: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          derived_path?: string | null
          id?: string
          outcome: string
          raw_value?: string | null
          reason: string
          record_id: string
          reported_at?: string
          source_column: string
          source_table: string
        }
        Update: {
          derived_path?: string | null
          id?: string
          outcome?: string
          raw_value?: string | null
          reason?: string
          record_id?: string
          reported_at?: string
          source_column?: string
          source_table?: string
        }
        Relationships: []
      }
      document_links: {
        Row: {
          document_id: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["document_entity_type"]
          id: string
          link_role: string | null
          linked_at: string
          linked_by: string | null
          unlinked_at: string | null
          unlinked_by: string | null
        }
        ComputedFields: never
        Insert: {
          document_id: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["document_entity_type"]
          id?: string
          link_role?: string | null
          linked_at?: string
          linked_by?: string | null
          unlinked_at?: string | null
          unlinked_by?: string | null
        }
        Update: {
          document_id?: string
          entity_id?: string
          entity_type?: Database["public"]["Enums"]["document_entity_type"]
          id?: string
          link_role?: string | null
          linked_at?: string
          linked_by?: string | null
          unlinked_at?: string | null
          unlinked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_links_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          captured_lat: number | null
          captured_lon: number | null
          checksum: string | null
          created_at: string
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          doc_type: Database["public"]["Enums"]["document_type"]
          id: string
          is_legacy: boolean
          mime_type: string | null
          notes: string | null
          original_filename: string
          size_bytes: number | null
          storage_bucket: string
          storage_path: string
          superseded_at: string | null
          superseded_by: string | null
          title: string | null
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          captured_lat?: number | null
          captured_lon?: number | null
          checksum?: string | null
          created_at?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          doc_type?: Database["public"]["Enums"]["document_type"]
          id?: string
          is_legacy?: boolean
          mime_type?: string | null
          notes?: string | null
          original_filename: string
          size_bytes?: number | null
          storage_bucket?: string
          storage_path: string
          superseded_at?: string | null
          superseded_by?: string | null
          title?: string | null
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          captured_lat?: number | null
          captured_lon?: number | null
          checksum?: string | null
          created_at?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          doc_type?: Database["public"]["Enums"]["document_type"]
          id?: string
          is_legacy?: boolean
          mime_type?: string | null
          notes?: string | null
          original_filename?: string
          size_bytes?: number | null
          storage_bucket?: string
          storage_path?: string
          superseded_at?: string | null
          superseded_by?: string | null
          title?: string | null
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      duplicate_group_members: {
        Row: {
          created_at: string
          display_label: string | null
          entity_id: string
          entity_type: string
          group_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_label?: string | null
          entity_id: string
          entity_type: string
          group_id: string
          id?: string
        }
        Update: {
          created_at?: string
          display_label?: string | null
          entity_id?: string
          entity_type?: string
          group_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "duplicate_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      duplicate_groups: {
        Row: {
          confidence: number | null
          created_at: string
          entity_type: string
          id: string
          match_reason: string | null
          matched_fields: string[] | null
          run_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          entity_type: string
          id?: string
          match_reason?: string | null
          matched_fields?: string[] | null
          run_id?: string | null
          status?: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          entity_type?: string
          id?: string
          match_reason?: string | null
          matched_fields?: string[] | null
          run_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_groups_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      email_threads: {
        Row: {
          activity_id: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          graph_conversation_id: string | null
          id: string
          opportunity_id: string | null
          owner_id: string | null
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          graph_conversation_id?: string | null
          id?: string
          opportunity_id?: string | null
          owner_id?: string | null
          token_hash?: string | null
        }
        Update: {
          activity_id?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          graph_conversation_id?: string | null
          id?: string
          opportunity_id?: string | null
          owner_id?: string | null
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_threads_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      estimations: {
        Row: {
          boq_revision_id: string
          cost_total: number | null
          created_at: string
          created_by: string | null
          id: string
          installation_cost: number | null
          notes: string | null
          overhead_pct: number | null
          submitted_at: string | null
          submitted_by: string | null
          wastage_pct: number | null
        }
        ComputedFields: never
        Insert: {
          boq_revision_id: string
          cost_total?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          installation_cost?: number | null
          notes?: string | null
          overhead_pct?: number | null
          submitted_at?: string | null
          submitted_by?: string | null
          wastage_pct?: number | null
        }
        Update: {
          boq_revision_id?: string
          cost_total?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          installation_cost?: number | null
          notes?: string | null
          overhead_pct?: number | null
          submitted_at?: string | null
          submitted_by?: string | null
          wastage_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      evidence_sources: {
        Row: {
          confidence_level: Database["public"]["Enums"]["confidence_level"]
          created_at: string
          extracted_summary: string | null
          file_size: number | null
          file_type: string | null
          id: string
          related_opportunity_id: string
          source_date: string | null
          source_title: string
          source_type: string
          source_url: string | null
          uploaded_by: string | null
          vault_path: string | null
        }
        ComputedFields: never
        Insert: {
          confidence_level?: Database["public"]["Enums"]["confidence_level"]
          created_at?: string
          extracted_summary?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          related_opportunity_id: string
          source_date?: string | null
          source_title: string
          source_type: string
          source_url?: string | null
          uploaded_by?: string | null
          vault_path?: string | null
        }
        Update: {
          confidence_level?: Database["public"]["Enums"]["confidence_level"]
          created_at?: string
          extracted_summary?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          related_opportunity_id?: string
          source_date?: string | null
          source_title?: string
          source_type?: string
          source_url?: string | null
          uploaded_by?: string | null
          vault_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evidence_sources_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_sources_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      extracted_boq_items: {
        Row: {
          created_at: string
          extraction_id: string
          id: string
          item_description: string | null
          quantity: number | null
          sign_type: string | null
          source_ref: string | null
          uncertain: boolean
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          extraction_id: string
          id?: string
          item_description?: string | null
          quantity?: number | null
          sign_type?: string | null
          source_ref?: string | null
          uncertain?: boolean
          unit?: string | null
        }
        Update: {
          created_at?: string
          extraction_id?: string
          id?: string
          item_description?: string | null
          quantity?: number | null
          sign_type?: string | null
          source_ref?: string | null
          uncertain?: boolean
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "extracted_boq_items_extraction_id_fkey"
            columns: ["extraction_id"]
            isOneToOne: false
            referencedRelation: "boq_extractions"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: number
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: number
        }
        Relationships: []
      }
      fireflies_connections: {
        Row: {
          api_key_secret_id: string
          connected_at: string
          fireflies_email: string
          last_error: string | null
          last_synced_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_secret_id: string
          connected_at?: string
          fireflies_email: string
          last_error?: string | null
          last_synced_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          api_key_secret_id?: string
          connected_at?: string
          fireflies_email?: string
          last_error?: string | null
          last_synced_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      follow_ups: {
        Row: {
          cadence_tier: Database["public"]["Enums"]["priority_tier"]
          channel: string | null
          company_id: string | null
          completed_at: string | null
          created_at: string
          due_date: string
          extra_data: Json | null
          id: string
          last_contact_at: string | null
          notes: string | null
          opportunity_id: string | null
          owner_id: string | null
          recurrence: string
          recurrence_anchor: string | null
          recurs_from: string | null
          status: Database["public"]["Enums"]["follow_up_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cadence_tier?: Database["public"]["Enums"]["priority_tier"]
          channel?: string | null
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date: string
          extra_data?: Json | null
          id?: string
          last_contact_at?: string | null
          notes?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          recurrence?: string
          recurrence_anchor?: string | null
          recurs_from?: string | null
          status?: Database["public"]["Enums"]["follow_up_status"]
          updated_at?: string
        }
        Update: {
          cadence_tier?: Database["public"]["Enums"]["priority_tier"]
          channel?: string | null
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date?: string
          extra_data?: Json | null
          id?: string
          last_contact_at?: string | null
          notes?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          recurrence?: string
          recurrence_anchor?: string | null
          recurs_from?: string | null
          status?: Database["public"]["Enums"]["follow_up_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_recurs_from_fkey"
            columns: ["recurs_from"]
            isOneToOne: false
            referencedRelation: "follow_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_legacy_reconciliations: {
        Row: {
          before_legacy: NonNullable<Json>
          canonical_id: string
          flags_before: NonNullable<Json>
          legacy_id: string
          reconciled_at: string
          reconciled_by: string
          row_id: string
        }
        ComputedFields: never
        Insert: {
          before_legacy: NonNullable<Json>
          canonical_id: string
          flags_before?: NonNullable<Json>
          legacy_id: string
          reconciled_at?: string
          reconciled_by: string
          row_id: string
        }
        Update: {
          before_legacy?: NonNullable<Json>
          canonical_id?: string
          flags_before?: NonNullable<Json>
          legacy_id?: string
          reconciled_at?: string
          reconciled_by?: string
          row_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "historical_legacy_reconciliations_canonical_id_fkey"
            columns: ["canonical_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_legacy_reconciliations_canonical_id_fkey"
            columns: ["canonical_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_legacy_reconciliations_legacy_id_fkey"
            columns: ["legacy_id"]
            isOneToOne: true
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_legacy_reconciliations_legacy_id_fkey"
            columns: ["legacy_id"]
            isOneToOne: true
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_legacy_reconciliations_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_promotion_requests: {
        Row: {
          amount_absent_reason: string | null
          amount_excl_vat: number | null
          company_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          decision_notes: string | null
          duplicate_reviewed: boolean
          id: string
          mapping_notes: string | null
          owner_user_id: string | null
          project_name: string | null
          promoted_at: string | null
          promoted_by: string | null
          promoted_opportunity_id: string | null
          promoted_quotation_id: string | null
          rejection_reason: string | null
          requested_at: string | null
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          row_id: string
          status: Database["public"]["Enums"]["historical_promotion_status"]
          status_canonical: string | null
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_absent_reason?: string | null
          amount_excl_vat?: number | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          decision_notes?: string | null
          duplicate_reviewed?: boolean
          id?: string
          mapping_notes?: string | null
          owner_user_id?: string | null
          project_name?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          promoted_opportunity_id?: string | null
          promoted_quotation_id?: string | null
          rejection_reason?: string | null
          requested_at?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          row_id: string
          status?: Database["public"]["Enums"]["historical_promotion_status"]
          status_canonical?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount_absent_reason?: string | null
          amount_excl_vat?: number | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          decision_notes?: string | null
          duplicate_reviewed?: boolean
          id?: string
          mapping_notes?: string | null
          owner_user_id?: string | null
          project_name?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          promoted_opportunity_id?: string | null
          promoted_quotation_id?: string | null
          rejection_reason?: string | null
          requested_at?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          row_id?: string
          status?: Database["public"]["Enums"]["historical_promotion_status"]
          status_canonical?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_promotion_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_batches: {
        Row: {
          header_rows: number
          id: string
          loaded_at: string
          loaded_by: string | null
          notes: string | null
          source_file: string
          source_rows: number | null
          source_sha256: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          header_rows?: number
          id?: string
          loaded_at?: string
          loaded_by?: string | null
          notes?: string | null
          source_file: string
          source_rows?: number | null
          source_sha256?: string | null
          status?: string
        }
        Update: {
          header_rows?: number
          id?: string
          loaded_at?: string
          loaded_by?: string | null
          notes?: string | null
          source_file?: string
          source_rows?: number | null
          source_sha256?: string | null
          status?: string
        }
        Relationships: []
      }
      historical_sales_company_candidates: {
        Row: {
          batch_id: string
          id: string
          occurrences: number
          raw_name: string
          resolved: boolean
          suggested_company_id: string | null
          suggestion_basis: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id?: string
          occurrences?: number
          raw_name: string
          resolved?: boolean
          suggested_company_id?: string | null
          suggestion_basis?: string | null
        }
        Update: {
          batch_id?: string
          id?: string
          occurrences?: number
          raw_name?: string
          resolved?: boolean
          suggested_company_id?: string | null
          suggestion_basis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_sales_company_candidates_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_company_candidates_suggested_company_id_fkey"
            columns: ["suggested_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_mapped: {
        Row: {
          amount_excl_vat: number | null
          amount_raw: string | null
          amount_unparsed: boolean
          base_code: string | null
          batch_id: string
          client_name_raw: string | null
          code_placeholder: boolean
          code_unparsed: boolean
          company_id: string | null
          company_matched: boolean
          contact_email: string | null
          contact_mobile: string | null
          contact_name: string | null
          currency: string
          date_received: string | null
          date_submitted: string | null
          follow_up_raw: string | null
          mapped_at: string
          owner_label: string | null
          owner_prefix: string | null
          owner_user_id: string | null
          project_location: string | null
          project_name_raw: string | null
          revision_no: number | null
          route: string | null
          row_id: string
          sales_code_raw: string | null
          status_canonical: string | null
          status_needs_decision: boolean
          status_raw: string | null
          variant: string | null
        }
        ComputedFields: never
        Insert: {
          amount_excl_vat?: number | null
          amount_raw?: string | null
          amount_unparsed?: boolean
          base_code?: string | null
          batch_id: string
          client_name_raw?: string | null
          code_placeholder?: boolean
          code_unparsed?: boolean
          company_id?: string | null
          company_matched?: boolean
          contact_email?: string | null
          contact_mobile?: string | null
          contact_name?: string | null
          currency?: string
          date_received?: string | null
          date_submitted?: string | null
          follow_up_raw?: string | null
          mapped_at?: string
          owner_label?: string | null
          owner_prefix?: string | null
          owner_user_id?: string | null
          project_location?: string | null
          project_name_raw?: string | null
          revision_no?: number | null
          route?: string | null
          row_id: string
          sales_code_raw?: string | null
          status_canonical?: string | null
          status_needs_decision?: boolean
          status_raw?: string | null
          variant?: string | null
        }
        Update: {
          amount_excl_vat?: number | null
          amount_raw?: string | null
          amount_unparsed?: boolean
          base_code?: string | null
          batch_id?: string
          client_name_raw?: string | null
          code_placeholder?: boolean
          code_unparsed?: boolean
          company_id?: string | null
          company_matched?: boolean
          contact_email?: string | null
          contact_mobile?: string | null
          contact_name?: string | null
          currency?: string
          date_received?: string | null
          date_submitted?: string | null
          follow_up_raw?: string | null
          mapped_at?: string
          owner_label?: string | null
          owner_prefix?: string | null
          owner_user_id?: string | null
          project_location?: string | null
          project_name_raw?: string | null
          revision_no?: number | null
          route?: string | null
          row_id?: string
          sales_code_raw?: string | null
          status_canonical?: string | null
          status_needs_decision?: boolean
          status_raw?: string | null
          variant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_sales_mapped_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: true
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_owner_map: {
        Row: {
          legacy_label: string
          note: string | null
          prefix: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          legacy_label: string
          note?: string | null
          prefix: string
          user_id?: string | null
        }
        Update: {
          legacy_label?: string
          note?: string | null
          prefix?: string
          user_id?: string | null
        }
        Relationships: []
      }
      historical_sales_rows: {
        Row: {
          batch_id: string
          id: string
          loaded_at: string
          raw: NonNullable<Json>
          row_number: number
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id?: string
          loaded_at?: string
          raw: NonNullable<Json>
          row_number: number
        }
        Update: {
          batch_id?: string
          id?: string
          loaded_at?: string
          raw?: NonNullable<Json>
          row_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "historical_sales_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_status_map: {
        Row: {
          canonical_handoff_status: string | null
          canonical_sales_stage: string | null
          canonical_status: string | null
          is_terminal: boolean
          needs_decision: boolean
          note: string
          promotable_active: boolean
          source_status: string
        }
        ComputedFields: never
        Insert: {
          canonical_handoff_status?: string | null
          canonical_sales_stage?: string | null
          canonical_status?: string | null
          is_terminal?: boolean
          needs_decision?: boolean
          note: string
          promotable_active?: boolean
          source_status: string
        }
        Update: {
          canonical_handoff_status?: string | null
          canonical_sales_stage?: string | null
          canonical_status?: string | null
          is_terminal?: boolean
          needs_decision?: boolean
          note?: string
          promotable_active?: boolean
          source_status?: string
        }
        Relationships: []
      }
      import_approval_queue: {
        Row: {
          action: string
          batch_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision: string | null
          id: string
          reason: string | null
          requested_at: string
          requested_by: string
        }
        ComputedFields: never
        Insert: {
          action: string
          batch_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          reason?: string | null
          requested_at?: string
          requested_by: string
        }
        Update: {
          action?: string
          batch_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          reason?: string | null
          requested_at?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_approval_queue_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          ai_suggestions_enabled: boolean
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          commit_summary: Json | null
          committed_at: string | null
          created_at: string
          created_by: string
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          detected_header_row_index: number | null
          dry_run: boolean
          duplicate_rows: number
          error_rows: number
          file_fingerprint: string | null
          file_name: string | null
          id: string
          notes: string | null
          parser_version: string | null
          readiness_checklist: NonNullable<Json>
          rolled_back_at: string | null
          rolled_back_by: string | null
          schema_signature: string | null
          source_profile_id: string | null
          source_type: string
          status: string
          structure_analysis: NonNullable<Json>
          structure_confidence: number | null
          target_entity: string
          total_rows: number
          updated_at: string
          valid_rows: number
        }
        ComputedFields: never
        Insert: {
          ai_suggestions_enabled?: boolean
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          commit_summary?: Json | null
          committed_at?: string | null
          created_at?: string
          created_by: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          detected_header_row_index?: number | null
          dry_run?: boolean
          duplicate_rows?: number
          error_rows?: number
          file_fingerprint?: string | null
          file_name?: string | null
          id?: string
          notes?: string | null
          parser_version?: string | null
          readiness_checklist?: NonNullable<Json>
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          schema_signature?: string | null
          source_profile_id?: string | null
          source_type?: string
          status?: string
          structure_analysis?: NonNullable<Json>
          structure_confidence?: number | null
          target_entity?: string
          total_rows?: number
          updated_at?: string
          valid_rows?: number
        }
        Update: {
          ai_suggestions_enabled?: boolean
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          commit_summary?: Json | null
          committed_at?: string | null
          created_at?: string
          created_by?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          detected_header_row_index?: number | null
          dry_run?: boolean
          duplicate_rows?: number
          error_rows?: number
          file_fingerprint?: string | null
          file_name?: string | null
          id?: string
          notes?: string | null
          parser_version?: string | null
          readiness_checklist?: NonNullable<Json>
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          schema_signature?: string | null
          source_profile_id?: string | null
          source_type?: string
          status?: string
          structure_analysis?: NonNullable<Json>
          structure_confidence?: number | null
          target_entity?: string
          total_rows?: number
          updated_at?: string
          valid_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_source_profile_id_fkey"
            columns: ["source_profile_id"]
            isOneToOne: false
            referencedRelation: "import_source_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_candidate_links: {
        Row: {
          batch_id: string
          confidence: number | null
          created_at: string
          existing_relationship_id: string | null
          id: string
          reason: string | null
          relationship_type: string
          source_candidate_id: string
          target_candidate_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          confidence?: number | null
          created_at?: string
          existing_relationship_id?: string | null
          id?: string
          reason?: string | null
          relationship_type: string
          source_candidate_id: string
          target_candidate_id: string
        }
        Update: {
          batch_id?: string
          confidence?: number | null
          created_at?: string
          existing_relationship_id?: string | null
          id?: string
          reason?: string | null
          relationship_type?: string
          source_candidate_id?: string
          target_candidate_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_candidate_links_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_candidate_links_source_candidate_id_fkey"
            columns: ["source_candidate_id"]
            isOneToOne: false
            referencedRelation: "import_record_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_candidate_links_target_candidate_id_fkey"
            columns: ["target_candidate_id"]
            isOneToOne: false
            referencedRelation: "import_record_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      import_duplicate_candidates: {
        Row: {
          batch_id: string
          confidence: number
          created_at: string
          existing_record_id: string
          existing_table: string
          id: string
          match_scope: string
          match_type: string
          matched_fields: string[] | null
          reason_code: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          row_id: string
          suggested_action: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          confidence?: number
          created_at?: string
          existing_record_id: string
          existing_table: string
          id?: string
          match_scope?: string
          match_type: string
          matched_fields?: string[] | null
          reason_code?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          row_id: string
          suggested_action?: string | null
        }
        Update: {
          batch_id?: string
          confidence?: number
          created_at?: string
          existing_record_id?: string
          existing_table?: string
          id?: string
          match_scope?: string
          match_type?: string
          matched_fields?: string[] | null
          reason_code?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          row_id?: string
          suggested_action?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_duplicate_candidates_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_duplicate_candidates_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      import_errors: {
        Row: {
          batch_id: string
          column_name: string | null
          created_at: string
          error_type: string
          id: string
          message: string
          row_id: string | null
          row_number: number | null
          severity: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          column_name?: string | null
          created_at?: string
          error_type: string
          id?: string
          message: string
          row_id?: string | null
          row_number?: number | null
          severity?: string
        }
        Update: {
          batch_id?: string
          column_name?: string | null
          created_at?: string
          error_type?: string
          id?: string
          message?: string
          row_id?: string | null
          row_number?: number | null
          severity?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_errors_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_errors_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      import_field_provenance: {
        Row: {
          batch_id: string
          candidate_id: string
          confidence: number | null
          created_at: string
          id: string
          normalised_value: string | null
          source_column: string
          source_row_id: string | null
          source_value: string | null
          transform_applied: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          candidate_id: string
          confidence?: number | null
          created_at?: string
          id?: string
          normalised_value?: string | null
          source_column: string
          source_row_id?: string | null
          source_value?: string | null
          transform_applied?: string | null
        }
        Update: {
          batch_id?: string
          candidate_id?: string
          confidence?: number | null
          created_at?: string
          id?: string
          normalised_value?: string | null
          source_column?: string
          source_row_id?: string | null
          source_value?: string | null
          transform_applied?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_field_provenance_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_field_provenance_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "import_record_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_field_provenance_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      import_files: {
        Row: {
          batch_id: string
          column_names: string[] | null
          created_at: string
          file_name: string
          file_size_bytes: number
          file_type: string
          header_row: number
          id: string
          row_count: number | null
          sheet_count: number
          sheet_name: string | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          column_names?: string[] | null
          created_at?: string
          file_name: string
          file_size_bytes: number
          file_type: string
          header_row?: number
          id?: string
          row_count?: number | null
          sheet_count?: number
          sheet_name?: string | null
          storage_path: string
        }
        Update: {
          batch_id?: string
          column_names?: string[] | null
          created_at?: string
          file_name?: string
          file_size_bytes?: number
          file_type?: string
          header_row?: number
          id?: string
          row_count?: number | null
          sheet_count?: number
          sheet_name?: string | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_files_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      import_mappings: {
        Row: {
          batch_id: string
          confidence_score: number | null
          created_at: string
          id: string
          is_key: boolean
          mapping_source: string
          source_column: string
          target_column: string
          target_table: string
          transform: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          confidence_score?: number | null
          created_at?: string
          id?: string
          is_key?: boolean
          mapping_source?: string
          source_column: string
          target_column: string
          target_table: string
          transform?: string | null
        }
        Update: {
          batch_id?: string
          confidence_score?: number | null
          created_at?: string
          id?: string
          is_key?: boolean
          mapping_source?: string
          source_column?: string
          target_column?: string
          target_table?: string
          transform?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_mappings_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      import_record_candidates: {
        Row: {
          batch_id: string
          changed_fields: string[]
          confidence: number | null
          created_at: string
          entity_type: string
          existing_record_id: string | null
          existing_table: string | null
          file_id: string | null
          id: string
          identity_key: string | null
          proposed_action: string
          proposed_payload: NonNullable<Json>
          reason: string | null
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          sheet_id: string | null
          source_row_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          changed_fields?: string[]
          confidence?: number | null
          created_at?: string
          entity_type: string
          existing_record_id?: string | null
          existing_table?: string | null
          file_id?: string | null
          id?: string
          identity_key?: string | null
          proposed_action?: string
          proposed_payload?: NonNullable<Json>
          reason?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sheet_id?: string | null
          source_row_id?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string
          changed_fields?: string[]
          confidence?: number | null
          created_at?: string
          entity_type?: string
          existing_record_id?: string | null
          existing_table?: string | null
          file_id?: string | null
          id?: string
          identity_key?: string | null
          proposed_action?: string
          proposed_payload?: NonNullable<Json>
          reason?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sheet_id?: string | null
          source_row_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_record_candidates_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_record_candidates_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "import_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_record_candidates_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "import_sheets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_record_candidates_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      import_record_links: {
        Row: {
          action: string
          after_value: Json | null
          batch_id: string
          before_value: Json | null
          candidate_id: string | null
          created_at: string
          id: string
          reversed_at: string | null
          row_id: string
          target_id: string
          target_table: string
        }
        ComputedFields: never
        Insert: {
          action: string
          after_value?: Json | null
          batch_id: string
          before_value?: Json | null
          candidate_id?: string | null
          created_at?: string
          id?: string
          reversed_at?: string | null
          row_id: string
          target_id: string
          target_table: string
        }
        Update: {
          action?: string
          after_value?: Json | null
          batch_id?: string
          before_value?: Json | null
          candidate_id?: string | null
          created_at?: string
          id?: string
          reversed_at?: string | null
          row_id?: string
          target_id?: string
          target_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_record_links_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_record_links_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "import_record_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_record_links_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      import_rows: {
        Row: {
          batch_id: string
          confidence_reasons: Json | null
          confidence_score: number | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edit_reason: string | null
          edited_at: string | null
          edited_by: string | null
          excluded_at: string | null
          excluded_by: string | null
          file_id: string
          id: string
          is_excluded: boolean
          mapped_data: Json | null
          needs_review: boolean
          normalized_data: Json | null
          original_row_number: number | null
          raw_data: NonNullable<Json>
          review_status: string
          row_number: number
          row_status: string
          sheet_id: string | null
          status: string
          target_entity: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          confidence_reasons?: Json | null
          confidence_score?: number | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edit_reason?: string | null
          edited_at?: string | null
          edited_by?: string | null
          excluded_at?: string | null
          excluded_by?: string | null
          file_id: string
          id?: string
          is_excluded?: boolean
          mapped_data?: Json | null
          needs_review?: boolean
          normalized_data?: Json | null
          original_row_number?: number | null
          raw_data: NonNullable<Json>
          review_status?: string
          row_number: number
          row_status?: string
          sheet_id?: string | null
          status?: string
          target_entity?: string | null
        }
        Update: {
          batch_id?: string
          confidence_reasons?: Json | null
          confidence_score?: number | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edit_reason?: string | null
          edited_at?: string | null
          edited_by?: string | null
          excluded_at?: string | null
          excluded_by?: string | null
          file_id?: string
          id?: string
          is_excluded?: boolean
          mapped_data?: Json | null
          needs_review?: boolean
          normalized_data?: Json | null
          original_row_number?: number | null
          raw_data?: NonNullable<Json>
          review_status?: string
          row_number?: number
          row_status?: string
          sheet_id?: string | null
          status?: string
          target_entity?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "import_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "import_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      import_sheets: {
        Row: {
          ai_confidence: number | null
          batch_id: string
          column_manifest: NonNullable<Json>
          created_at: string
          data_start_row: number
          detected_dataset_type: string | null
          file_id: string
          header_row_index: number
          id: string
          row_count: number
          sheet_index: number
          sheet_name: string
          status: string
          title_rows: number
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number | null
          batch_id: string
          column_manifest?: NonNullable<Json>
          created_at?: string
          data_start_row?: number
          detected_dataset_type?: string | null
          file_id: string
          header_row_index?: number
          id?: string
          row_count?: number
          sheet_index: number
          sheet_name: string
          status?: string
          title_rows?: number
        }
        Update: {
          ai_confidence?: number | null
          batch_id?: string
          column_manifest?: NonNullable<Json>
          created_at?: string
          data_start_row?: number
          detected_dataset_type?: string | null
          file_id?: string
          header_row_index?: number
          id?: string
          row_count?: number
          sheet_index?: number
          sheet_name?: string
          status?: string
          title_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "import_sheets_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_sheets_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "import_files"
            referencedColumns: ["id"]
          },
        ]
      }
      import_source_profiles: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          expected_dataset_types: string[]
          id: string
          identity_rules: NonNullable<Json>
          is_recurring: boolean
          known_column_aliases: NonNullable<Json>
          last_imported_at: string | null
          last_successful_batch_id: string | null
          name: string
          owner_id: string | null
          routing_rules: NonNullable<Json>
          schema_signature: string | null
          source_kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          expected_dataset_types?: string[]
          id?: string
          identity_rules?: NonNullable<Json>
          is_recurring?: boolean
          known_column_aliases?: NonNullable<Json>
          last_imported_at?: string | null
          last_successful_batch_id?: string | null
          name: string
          owner_id?: string | null
          routing_rules?: NonNullable<Json>
          schema_signature?: string | null
          source_kind: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          expected_dataset_types?: string[]
          id?: string
          identity_rules?: NonNullable<Json>
          is_recurring?: boolean
          known_column_aliases?: NonNullable<Json>
          last_imported_at?: string | null
          last_successful_batch_id?: string | null
          name?: string
          owner_id?: string | null
          routing_rules?: NonNullable<Json>
          schema_signature?: string | null
          source_kind?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_source_profiles_last_successful_batch_id_fkey"
            columns: ["last_successful_batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      import_split_proposals: {
        Row: {
          ai_output_id: string | null
          batch_id: string
          created_at: string
          entity_type: string
          id: string
          proposed_payload: NonNullable<Json>
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          role: string | null
          source_row_id: string
        }
        ComputedFields: never
        Insert: {
          ai_output_id?: string | null
          batch_id: string
          created_at?: string
          entity_type: string
          id?: string
          proposed_payload?: NonNullable<Json>
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          source_row_id: string
        }
        Update: {
          ai_output_id?: string | null
          batch_id?: string
          created_at?: string
          entity_type?: string
          id?: string
          proposed_payload?: NonNullable<Json>
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          source_row_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_split_proposals_ai_output_id_fkey"
            columns: ["ai_output_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_outputs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_split_proposals_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_split_proposals_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_items: {
        Row: {
          ai_extracted_fields: string[]
          archive_reason: string | null
          assigned_owner_id: string | null
          classification: Database["public"]["Enums"]["inbox_classification"]
          client_owner: string | null
          client_rfq_reference: string | null
          client_type: Database["public"]["Enums"]["inbox_client_type"] | null
          client_type_other: string | null
          company_name: string | null
          completion_pct: number | null
          consultant: string | null
          contact_name: string | null
          contact_title: string | null
          converted_record_id: string | null
          converted_record_type: string | null
          created_at: string
          created_by: string | null
          date_received: string
          deadline: string | null
          duplicate_of_id: string | null
          duplicate_of_type: string | null
          email: string | null
          estimated_value: number | null
          evidence_storage_path: string | null
          evidence_url: string | null
          follow_up_date: string | null
          has_boq: boolean | null
          has_drawings: boolean | null
          has_specs: boolean | null
          id: string
          info_causes: string[]
          info_comment: string | null
          info_due_date: string | null
          info_requested_at: string | null
          info_required_items: string[] | null
          info_responsible_id: string | null
          internal_rfq_reference: string | null
          location: string | null
          location_city: Database["public"]["Enums"]["inbox_location"] | null
          location_other: string | null
          main_contractor: string | null
          missing_data_reason: string | null
          next_action: string | null
          notes: string | null
          owner_entity: string | null
          phone: string | null
          pricing_assumption: string | null
          project_name: string | null
          project_number: string | null
          project_stage: Database["public"]["Enums"]["project_stage"] | null
          project_type: Database["public"]["Enums"]["inbox_project_type"] | null
          reject_reason: string | null
          request_type: string | null
          resubmit_count: number
          resubmitted_at: string | null
          review_notes: string | null
          review_state: string
          reviewed_at: string | null
          reviewed_by: string | null
          rfq_from: Database["public"]["Enums"]["inbox_rfq_from"] | null
          rfq_from_other: string | null
          saab_portal: boolean
          scope: string | null
          scope_type: Database["public"]["Enums"]["inbox_scope"] | null
          scope_type_other: string | null
          source_name: string | null
          source_type: Database["public"]["Enums"]["inbox_source_type"]
          status: Database["public"]["Enums"]["inbox_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_extracted_fields?: string[]
          archive_reason?: string | null
          assigned_owner_id?: string | null
          classification?: Database["public"]["Enums"]["inbox_classification"]
          client_owner?: string | null
          client_rfq_reference?: string | null
          client_type?: Database["public"]["Enums"]["inbox_client_type"] | null
          client_type_other?: string | null
          company_name?: string | null
          completion_pct?: number | null
          consultant?: string | null
          contact_name?: string | null
          contact_title?: string | null
          converted_record_id?: string | null
          converted_record_type?: string | null
          created_at?: string
          created_by?: string | null
          date_received?: string
          deadline?: string | null
          duplicate_of_id?: string | null
          duplicate_of_type?: string | null
          email?: string | null
          estimated_value?: number | null
          evidence_storage_path?: string | null
          evidence_url?: string | null
          follow_up_date?: string | null
          has_boq?: boolean | null
          has_drawings?: boolean | null
          has_specs?: boolean | null
          id?: string
          info_causes?: string[]
          info_comment?: string | null
          info_due_date?: string | null
          info_requested_at?: string | null
          info_required_items?: string[] | null
          info_responsible_id?: string | null
          internal_rfq_reference?: string | null
          location?: string | null
          location_city?: Database["public"]["Enums"]["inbox_location"] | null
          location_other?: string | null
          main_contractor?: string | null
          missing_data_reason?: string | null
          next_action?: string | null
          notes?: string | null
          owner_entity?: string | null
          phone?: string | null
          pricing_assumption?: string | null
          project_name?: string | null
          project_number?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
          project_type?:
            | Database["public"]["Enums"]["inbox_project_type"]
            | null
          reject_reason?: string | null
          request_type?: string | null
          resubmit_count?: number
          resubmitted_at?: string | null
          review_notes?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rfq_from?: Database["public"]["Enums"]["inbox_rfq_from"] | null
          rfq_from_other?: string | null
          saab_portal?: boolean
          scope?: string | null
          scope_type?: Database["public"]["Enums"]["inbox_scope"] | null
          scope_type_other?: string | null
          source_name?: string | null
          source_type: Database["public"]["Enums"]["inbox_source_type"]
          status?: Database["public"]["Enums"]["inbox_status"]
          updated_at?: string
        }
        Update: {
          ai_extracted_fields?: string[]
          archive_reason?: string | null
          assigned_owner_id?: string | null
          classification?: Database["public"]["Enums"]["inbox_classification"]
          client_owner?: string | null
          client_rfq_reference?: string | null
          client_type?: Database["public"]["Enums"]["inbox_client_type"] | null
          client_type_other?: string | null
          company_name?: string | null
          completion_pct?: number | null
          consultant?: string | null
          contact_name?: string | null
          contact_title?: string | null
          converted_record_id?: string | null
          converted_record_type?: string | null
          created_at?: string
          created_by?: string | null
          date_received?: string
          deadline?: string | null
          duplicate_of_id?: string | null
          duplicate_of_type?: string | null
          email?: string | null
          estimated_value?: number | null
          evidence_storage_path?: string | null
          evidence_url?: string | null
          follow_up_date?: string | null
          has_boq?: boolean | null
          has_drawings?: boolean | null
          has_specs?: boolean | null
          id?: string
          info_causes?: string[]
          info_comment?: string | null
          info_due_date?: string | null
          info_requested_at?: string | null
          info_required_items?: string[] | null
          info_responsible_id?: string | null
          internal_rfq_reference?: string | null
          location?: string | null
          location_city?: Database["public"]["Enums"]["inbox_location"] | null
          location_other?: string | null
          main_contractor?: string | null
          missing_data_reason?: string | null
          next_action?: string | null
          notes?: string | null
          owner_entity?: string | null
          phone?: string | null
          pricing_assumption?: string | null
          project_name?: string | null
          project_number?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
          project_type?:
            | Database["public"]["Enums"]["inbox_project_type"]
            | null
          reject_reason?: string | null
          request_type?: string | null
          resubmit_count?: number
          resubmitted_at?: string | null
          review_notes?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rfq_from?: Database["public"]["Enums"]["inbox_rfq_from"] | null
          rfq_from_other?: string | null
          saab_portal?: boolean
          scope?: string | null
          scope_type?: Database["public"]["Enums"]["inbox_scope"] | null
          scope_type_other?: string | null
          source_name?: string | null
          source_type?: Database["public"]["Enums"]["inbox_source_type"]
          status?: Database["public"]["Enums"]["inbox_status"]
          updated_at?: string
        }
        Relationships: []
      }
      info_mail: {
        Row: {
          ai_fields: Json | null
          attachment_names: string[]
          body_text: string | null
          category: string
          confidence: number | null
          conversation_id: string | null
          created_at: string
          forwarded_to: string | null
          from_email: string | null
          from_name: string | null
          graph_message_id: string
          handled_at: string | null
          handled_by: string | null
          id: string
          inbox_item_id: string | null
          internet_message_id: string | null
          mailbox_owner: string | null
          opportunity_id: string | null
          received_at: string
          status: string
          subject: string | null
          summary: string | null
          triage_attempts: number
          via: string
          web_link: string | null
        }
        ComputedFields: never
        Insert: {
          ai_fields?: Json | null
          attachment_names?: string[]
          body_text?: string | null
          category?: string
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          forwarded_to?: string | null
          from_email?: string | null
          from_name?: string | null
          graph_message_id: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          inbox_item_id?: string | null
          internet_message_id?: string | null
          mailbox_owner?: string | null
          opportunity_id?: string | null
          received_at: string
          status?: string
          subject?: string | null
          summary?: string | null
          triage_attempts?: number
          via?: string
          web_link?: string | null
        }
        Update: {
          ai_fields?: Json | null
          attachment_names?: string[]
          body_text?: string | null
          category?: string
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          forwarded_to?: string | null
          from_email?: string | null
          from_name?: string | null
          graph_message_id?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          inbox_item_id?: string | null
          internet_message_id?: string | null
          mailbox_owner?: string | null
          opportunity_id?: string | null
          received_at?: string
          status?: string
          subject?: string | null
          summary?: string | null
          triage_attempts?: number
          via?: string
          web_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "info_mail_inbox_item_id_fkey"
            columns: ["inbox_item_id"]
            isOneToOne: false
            referencedRelation: "inbox_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "info_mail_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "info_mail_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      info_mailbox_state: {
        Row: {
          delta_link: string | null
          id: boolean
          last_error: string | null
          last_run_at: string | null
          started_at: string | null
          triage_backoff_minutes: number
          triage_retry_at: string | null
        }
        ComputedFields: never
        Insert: {
          delta_link?: string | null
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          started_at?: string | null
          triage_backoff_minutes?: number
          triage_retry_at?: string | null
        }
        Update: {
          delta_link?: string | null
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          started_at?: string | null
          triage_backoff_minutes?: number
          triage_retry_at?: string | null
        }
        Relationships: []
      }
      installation_rates: {
        Row: {
          base_rate: number
          crane_add: number
          created_at: string
          created_by: string | null
          currency: string
          effective_from: string
          effective_to: string | null
          floor_cut_add: number
          height_threshold_m: number | null
          id: string
          install_type: Database["public"]["Enums"]["install_type"]
          per_kg_over: number
          per_m_over: number
          scaffold_add: number
          weight_threshold_kg: number | null
        }
        ComputedFields: never
        Insert: {
          base_rate: number
          crane_add?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from?: string
          effective_to?: string | null
          floor_cut_add?: number
          height_threshold_m?: number | null
          id?: string
          install_type: Database["public"]["Enums"]["install_type"]
          per_kg_over?: number
          per_m_over?: number
          scaffold_add?: number
          weight_threshold_kg?: number | null
        }
        Update: {
          base_rate?: number
          crane_add?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from?: string
          effective_to?: string | null
          floor_cut_add?: number
          height_threshold_m?: number | null
          id?: string
          install_type?: Database["public"]["Enums"]["install_type"]
          per_kg_over?: number
          per_m_over?: number
          scaffold_add?: number
          weight_threshold_kg?: number | null
        }
        Relationships: []
      }
      internal_prices: {
        Row: {
          below_floor_justification: string | null
          commercial_reviewed_at: string | null
          commercial_reviewed_by: string | null
          created_at: string
          estimation_id: string
          figure_set_agent: string | null
          figure_set_by: string | null
          finance_reviewed_at: string | null
          finance_reviewed_by: string | null
          gm_decided_at: string | null
          gm_decided_by: string | null
          id: string
          margin_percentage: number | null
          margin_value: number | null
          proposed_at: string | null
          proposed_by: string | null
          proposed_price: number | null
          return_reason: string | null
          status: Database["public"]["Enums"]["internal_price_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          below_floor_justification?: string | null
          commercial_reviewed_at?: string | null
          commercial_reviewed_by?: string | null
          created_at?: string
          estimation_id: string
          figure_set_agent?: string | null
          figure_set_by?: string | null
          finance_reviewed_at?: string | null
          finance_reviewed_by?: string | null
          gm_decided_at?: string | null
          gm_decided_by?: string | null
          id?: string
          margin_percentage?: number | null
          margin_value?: number | null
          proposed_at?: string | null
          proposed_by?: string | null
          proposed_price?: number | null
          return_reason?: string | null
          status?: Database["public"]["Enums"]["internal_price_status"]
          updated_at?: string
        }
        Update: {
          below_floor_justification?: string | null
          commercial_reviewed_at?: string | null
          commercial_reviewed_by?: string | null
          created_at?: string
          estimation_id?: string
          figure_set_agent?: string | null
          figure_set_by?: string | null
          finance_reviewed_at?: string | null
          finance_reviewed_by?: string | null
          gm_decided_at?: string | null
          gm_decided_by?: string | null
          id?: string
          margin_percentage?: number | null
          margin_value?: number | null
          proposed_at?: string | null
          proposed_by?: string | null
          proposed_price?: number | null
          return_reason?: string | null
          status?: Database["public"]["Enums"]["internal_price_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimation_cost_reconciliation"
            referencedColumns: ["estimation_id"]
          },
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_chunks: {
        Row: {
          chunk_index: number | null
          content: string
          content_hash: string | null
          created_at: string
          embedding: string | null
          id: string
          knowledge_source_id: string | null
          metadata: Json | null
          source_id: string | null
          source_type: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          chunk_index?: number | null
          content: string
          content_hash?: string | null
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_source_id?: string | null
          metadata?: Json | null
          source_id?: string | null
          source_type: string
          title?: string | null
        }
        Update: {
          chunk_index?: number | null
          content?: string
          content_hash?: string | null
          created_at?: string
          embedding?: string | null
          id?: string
          knowledge_source_id?: string | null
          metadata?: Json | null
          source_id?: string | null
          source_type?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_chunks_knowledge_source_id_fkey"
            columns: ["knowledge_source_id"]
            isOneToOne: false
            referencedRelation: "ai_knowledge_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunks_knowledge_source_id_fkey"
            columns: ["knowledge_source_id"]
            isOneToOne: false
            referencedRelation: "ai_knowledge_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_scores: {
        Row: {
          band: string
          created_at: string
          evidence: Json | null
          id: string
          lead_id: string
          missing_information: string[] | null
          next_best_action: string | null
          reason_codes: string[] | null
          run_id: string | null
          score: number
        }
        ComputedFields: never
        Insert: {
          band: string
          created_at?: string
          evidence?: Json | null
          id?: string
          lead_id: string
          missing_information?: string[] | null
          next_best_action?: string | null
          reason_codes?: string[] | null
          run_id?: string | null
          score: number
        }
        Update: {
          band?: string
          created_at?: string
          evidence?: Json | null
          id?: string
          lead_id?: string
          missing_information?: string[] | null
          next_best_action?: string | null
          reason_codes?: string[] | null
          run_id?: string | null
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_review_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_scores_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          company_id: string | null
          contact_id: string | null
          converted_opportunity_id: string | null
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          duplicate_of: string | null
          duplicate_of_lead_id: string | null
          estimated_value: number | null
          extra_data: Json | null
          id: string
          lead_score: number | null
          lead_stage: Database["public"]["Enums"]["lead_stage"]
          location: string | null
          main_contractor_guess: string | null
          next_touch_on: string | null
          owner_id: string | null
          project_name: string
          project_stage_estimate:
            | Database["public"]["Enums"]["project_stage"]
            | null
          rejection_reason: string | null
          research_notes: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          signage_potential:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source: string
          source_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_id?: string | null
          contact_id?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          dedupe_key?: never
          duplicate_of?: string | null
          duplicate_of_lead_id?: string | null
          estimated_value?: number | null
          extra_data?: Json | null
          id?: string
          lead_score?: number | null
          lead_stage?: Database["public"]["Enums"]["lead_stage"]
          location?: string | null
          main_contractor_guess?: string | null
          next_touch_on?: string | null
          owner_id?: string | null
          project_name: string
          project_stage_estimate?:
            | Database["public"]["Enums"]["project_stage"]
            | null
          rejection_reason?: string | null
          research_notes?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string
          source_url?: string | null
          updated_at?: string
        }
        Update: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_id?: string | null
          contact_id?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          dedupe_key?: never
          duplicate_of?: string | null
          duplicate_of_lead_id?: string | null
          estimated_value?: number | null
          extra_data?: Json | null
          id?: string
          lead_score?: number | null
          lead_stage?: Database["public"]["Enums"]["lead_stage"]
          location?: string | null
          main_contractor_guess?: string | null
          next_touch_on?: string | null
          owner_id?: string | null
          project_name?: string
          project_stage_estimate?:
            | Database["public"]["Enums"]["project_stage"]
            | null
          rejection_reason?: string | null
          research_notes?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string
          source_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_opportunity_id_fkey"
            columns: ["converted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_opportunity_id_fkey"
            columns: ["converted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_duplicate_of_lead_id_fkey"
            columns: ["duplicate_of_lead_id"]
            isOneToOne: false
            referencedRelation: "lead_review_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_duplicate_of_lead_id_fkey"
            columns: ["duplicate_of_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_accounts: {
        Row: {
          code: string
          name: string
          parent_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
          parent_code?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          name?: string
          parent_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_accounts_parent_code_fkey"
            columns: ["parent_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
        ]
      }
      ledger_alloc_rules: {
        Row: {
          active: boolean
          cost_center: string
          created_at: string
          created_by: string | null
          id: string
          match_text: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cost_center: string
          created_at?: string
          created_by?: string | null
          id?: string
          match_text: string
        }
        Update: {
          active?: boolean
          cost_center?: string
          created_at?: string
          created_by?: string | null
          id?: string
          match_text?: string
        }
        Relationships: []
      }
      ledger_cost_center_links: {
        Row: {
          contract_id: string
          cost_center: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          cost_center: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          contract_id?: string
          cost_center?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_cost_center_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "ledger_cost_center_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "ledger_cost_center_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "ledger_cost_center_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_journal_lines: {
        Row: {
          account_code: string
          credit: number
          debit: number
          doc: string
          entry_date: string | null
          entry_no: number | null
          id: string
          is_opening: boolean
          line_key: string
          memo: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          account_code: string
          credit: number
          debit: number
          doc?: string
          entry_date?: string | null
          entry_no?: number | null
          id?: string
          is_opening?: boolean
          line_key: string
          memo?: string
          run_id: string
        }
        Update: {
          account_code?: string
          credit?: number
          debit?: number
          doc?: string
          entry_date?: string | null
          entry_no?: number | null
          id?: string
          is_opening?: boolean
          line_key?: string
          memo?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_journal_lines_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "ledger_journal_lines_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ledger_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_line_dims: {
        Row: {
          account_code: string
          cost_center: string | null
          doc: string
          entry_no: number | null
          line_key: string
          needs_review: boolean
          party: string | null
          project_code: string | null
          rule_id: string | null
          set_at: string
          set_by: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          account_code: string
          cost_center?: string | null
          doc?: string
          entry_no?: number | null
          line_key: string
          needs_review?: boolean
          party?: string | null
          project_code?: string | null
          rule_id?: string | null
          set_at?: string
          set_by?: string | null
          source?: string
        }
        Update: {
          account_code?: string
          cost_center?: string | null
          doc?: string
          entry_no?: number | null
          line_key?: string
          needs_review?: boolean
          party?: string | null
          project_code?: string | null
          rule_id?: string | null
          set_at?: string
          set_by?: string | null
          source?: string
        }
        Relationships: []
      }
      ledger_period_locks: {
        Row: {
          locked: boolean
          locked_at: string
          locked_by: string | null
          month: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
        }
        ComputedFields: never
        Insert: {
          locked?: boolean
          locked_at?: string
          locked_by?: string | null
          month: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
        }
        Update: {
          locked?: boolean
          locked_at?: string
          locked_by?: string | null
          month?: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
        }
        Relationships: []
      }
      ledger_sync_runs: {
        Row: {
          created_at: string
          created_by: string
          diff_changed: number
          diff_new: number
          diff_removed: number
          file_name: string
          id: string
          line_count: number
          opening_credit: number
          opening_debit: number
          period_credit: number
          period_debit: number
          period_from: string
          period_to: string
          reject_reasons: Json | null
          status: string
          tb_checked: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          diff_changed?: number
          diff_new?: number
          diff_removed?: number
          file_name: string
          id?: string
          line_count?: number
          opening_credit?: number
          opening_debit?: number
          period_credit?: number
          period_debit?: number
          period_from: string
          period_to: string
          reject_reasons?: Json | null
          status: string
          tb_checked?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          diff_changed?: number
          diff_new?: number
          diff_removed?: number
          file_name?: string
          id?: string
          line_count?: number
          opening_credit?: number
          opening_debit?: number
          period_credit?: number
          period_debit?: number
          period_from?: string
          period_to?: string
          reject_reasons?: Json | null
          status?: string
          tb_checked?: boolean
        }
        Relationships: []
      }
      ledger_tb_balances: {
        Row: {
          account_code: string
          credit: number
          debit: number
          period_end: string
        }
        ComputedFields: never
        Insert: {
          account_code: string
          credit: number
          debit: number
          period_end: string
        }
        Update: {
          account_code?: string
          credit?: number
          debit?: number
          period_end?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_tb_balances_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
        ]
      }
      logistics_rates: {
        Row: {
          currency: string
          effective_from: string
          key: string
          note: string | null
          updated_at: string
          updated_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          currency?: string
          effective_from?: string
          key: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
          value: number
        }
        Update: {
          currency?: string
          effective_from?: string
          key?: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: number
        }
        Relationships: []
      }
      mail_connections: {
        Row: {
          connected_at: string
          email: string
          inbox_suggestions: boolean
          last_error: string | null
          last_used_at: string | null
          ms_user_id: string
          refresh_token_secret_id: string
          scopes: string[]
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string
          email: string
          inbox_suggestions?: boolean
          last_error?: string | null
          last_used_at?: string | null
          ms_user_id: string
          refresh_token_secret_id: string
          scopes?: string[]
          status?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          email?: string
          inbox_suggestions?: boolean
          last_error?: string | null
          last_used_at?: string | null
          ms_user_id?: string
          refresh_token_secret_id?: string
          scopes?: string[]
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      mail_oauth_pending: {
        Row: {
          code_verifier: string
          created_at: string
          expires_at: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier: string
          created_at?: string
          expires_at: string
          state_hash: string
          user_id: string
        }
        Update: {
          code_verifier?: string
          created_at?: string
          expires_at?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      mail_sync_state: {
        Row: {
          delta_link: string | null
          folder: string
          last_error: string | null
          last_run_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          delta_link?: string | null
          folder: string
          last_error?: string | null
          last_run_at?: string | null
          user_id: string
        }
        Update: {
          delta_link?: string | null
          folder?: string
          last_error?: string | null
          last_run_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      margin_policies: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          effective_to: string | null
          id: string
          min_margin_pct: number
          rationale: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          min_margin_pct: number
          rationale?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          min_margin_pct?: number
          rationale?: string | null
        }
        Relationships: []
      }
      meeting_action_items: {
        Row: {
          at_seconds: number | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          due_date: string | null
          expires_at: string
          id: string
          meeting_id: string
          owner_id: string | null
          position: number
          related_opportunity_id: string | null
          speaker_label: string | null
          status: string
          suggested_owner_id: string | null
          task_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          at_seconds?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          due_date?: string | null
          expires_at?: string
          id?: string
          meeting_id: string
          owner_id?: string | null
          position: number
          related_opportunity_id?: string | null
          speaker_label?: string | null
          status?: string
          suggested_owner_id?: string | null
          task_id?: string | null
          title: string
        }
        Update: {
          at_seconds?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          due_date?: string | null
          expires_at?: string
          id?: string
          meeting_id?: string
          owner_id?: string | null
          position?: number
          related_opportunity_id?: string | null
          speaker_label?: string | null
          status?: string
          suggested_owner_id?: string | null
          task_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_action_items_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_action_items_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_action_items_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_action_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          action_items_raw: string | null
          connected_user_id: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          keywords: string[]
          occurred_at: string | null
          organizer_email: string | null
          participants: string[]
          provider: string
          provider_meeting_id: string
          related_opportunity_id: string | null
          status: string
          suggested_opportunity_id: string | null
          summary_overview: string | null
          summary_short: string | null
          title: string
          transcript_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_items_raw?: string | null
          connected_user_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          keywords?: string[]
          occurred_at?: string | null
          organizer_email?: string | null
          participants?: string[]
          provider?: string
          provider_meeting_id: string
          related_opportunity_id?: string | null
          status?: string
          suggested_opportunity_id?: string | null
          summary_overview?: string | null
          summary_short?: string | null
          title: string
          transcript_url?: string | null
          updated_at?: string
        }
        Update: {
          action_items_raw?: string | null
          connected_user_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          keywords?: string[]
          occurred_at?: string | null
          organizer_email?: string | null
          participants?: string[]
          provider?: string
          provider_meeting_id?: string
          related_opportunity_id?: string | null
          status?: string
          suggested_opportunity_id?: string | null
          summary_overview?: string | null
          summary_short?: string | null
          title?: string
          transcript_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_suggested_opportunity_id_fkey"
            columns: ["suggested_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_suggested_opportunity_id_fkey"
            columns: ["suggested_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      mgmt_account_map: {
        Row: {
          account_code: string
          line_item: string | null
          mgmt_class: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_code: string
          line_item?: string | null
          mgmt_class: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          account_code?: string
          line_item?: string | null
          mgmt_class?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mgmt_account_map_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: true
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string
          dismissed_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          notification_type: string
          read_at: string | null
          recipient_user_id: string
          severity: string
          source_event: string
          source_event_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key: string
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          notification_type: string
          read_at?: string | null
          recipient_user_id: string
          severity?: string
          source_event: string
          source_event_id?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string
          dismissed_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          notification_type?: string
          read_at?: string | null
          recipient_user_id?: string
          severity?: string
          source_event?: string
          source_event_id?: string | null
          title?: string
        }
        Relationships: []
      }
      operations_handovers: {
        Row: {
          approved_value: number | null
          commercial_owner_id: string | null
          contract_document_url: string | null
          created_at: string
          created_by: string | null
          handover_checklist_status: string
          handover_date: string | null
          id: string
          operations_owner_id: string | null
          opportunity_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_value?: number | null
          commercial_owner_id?: string | null
          contract_document_url?: string | null
          created_at?: string
          created_by?: string | null
          handover_checklist_status?: string
          handover_date?: string | null
          id?: string
          operations_owner_id?: string | null
          opportunity_id: string
          updated_at?: string
        }
        Update: {
          approved_value?: number | null
          commercial_owner_id?: string | null
          contract_document_url?: string | null
          created_at?: string
          created_by?: string | null
          handover_checklist_status?: string
          handover_date?: string | null
          id?: string
          operations_owner_id?: string | null
          opportunity_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_handovers_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_handovers_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          action_priority: Database["public"]["Enums"]["priority_tier"] | null
          action_required: boolean
          agent_reasoning: string | null
          agent_recommendation:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          buyer_type: string | null
          client: string | null
          client_target_price: number | null
          commercial_handoff_at: string | null
          commercial_handoff_by: string | null
          commercial_handoff_note: string | null
          commercial_handoff_status: string
          company_id: string | null
          completion_pct: number | null
          contract_note: string | null
          contract_received_date: string | null
          contract_reference_number: string | null
          contract_signed_date: string | null
          contract_status: string | null
          contract_value: number | null
          contract_year_awarded: number | null
          contractor_decision_maker: string | null
          created_at: string
          created_by: string | null
          currency: string
          estimated_value_max: number | null
          estimated_value_min: number | null
          evidence_count: number
          exclusion_reason:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date: string | null
          extra_data: Json | null
          file_location: string | null
          flow_type: Database["public"]["Enums"]["flow_type"]
          handover_status: Database["public"]["Enums"]["handover_status"] | null
          hold_from_stage: Database["public"]["Enums"]["sales_stage"] | null
          hold_reason: string | null
          hold_review_date: string | null
          human_probability_at: string | null
          human_probability_by: string | null
          human_probability_reason: string | null
          human_win_probability: number | null
          id: string
          last_activity_at: string | null
          last_verified_at: string | null
          location: string | null
          loss_notes: string | null
          loss_reason: string | null
          lost_at: string | null
          lost_at_stage: string | null
          lost_to_competitor: string | null
          main_contractor: string | null
          main_contractor_confirmed: boolean
          main_contractor_id: string | null
          management_review_reason: string | null
          next_action: string | null
          next_action_due: string | null
          owner_id: string | null
          package_budget_confirmed: boolean
          people_in_charge: string[]
          person_in_charge_id: string | null
          person_in_charge_note: string | null
          pipeline_step: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status: string | null
          project_code: string | null
          project_id: string | null
          project_name: string
          project_stage: Database["public"]["Enums"]["project_stage"]
          quotation_value: number | null
          saab_portal: boolean
          sales_stage: Database["public"]["Enums"]["sales_stage"] | null
          score: number | null
          score_confidence:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override: boolean
          score_missing_data: string[] | null
          score_override_reason: string | null
          score_reasons: string[] | null
          score_recommended_action: string | null
          score_risk_flags: string[] | null
          score_tier:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at: string | null
          scored_by: string | null
          sector: string | null
          signage_package_confidence: Database["public"]["Enums"]["confidence_level"]
          signage_package_status: Database["public"]["Enums"]["signage_package_status"]
          source: string | null
          source_confidence: Database["public"]["Enums"]["confidence_level"]
          source_date: string | null
          source_tender_id: string | null
          stage: Database["public"]["Enums"]["opportunity_stage"]
          strategic_value: string | null
          technical_notes: string | null
          tier: Database["public"]["Enums"]["priority_tier"]
          updated_at: string
          verbal_award_contact_name: string | null
          verbal_award_contact_title: string | null
          verbal_award_date: string | null
          verbal_award_evidence: string | null
          verbal_award_method: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_by: string | null
          win_confidence: Database["public"]["Enums"]["win_confidence"] | null
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_priority?: Database["public"]["Enums"]["priority_tier"] | null
          action_required?: boolean
          agent_reasoning?: string | null
          agent_recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          buyer_type?: string | null
          client?: string | null
          client_target_price?: number | null
          commercial_handoff_at?: string | null
          commercial_handoff_by?: string | null
          commercial_handoff_note?: string | null
          commercial_handoff_status?: string
          company_id?: string | null
          completion_pct?: number | null
          contract_note?: string | null
          contract_received_date?: string | null
          contract_reference_number?: string | null
          contract_signed_date?: string | null
          contract_status?: string | null
          contract_value?: number | null
          contract_year_awarded?: number | null
          contractor_decision_maker?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          estimated_value_max?: number | null
          estimated_value_min?: number | null
          evidence_count?: number
          exclusion_reason?:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date?: string | null
          extra_data?: Json | null
          file_location?: string | null
          flow_type?: Database["public"]["Enums"]["flow_type"]
          handover_status?:
            | Database["public"]["Enums"]["handover_status"]
            | null
          hold_from_stage?: Database["public"]["Enums"]["sales_stage"] | null
          hold_reason?: string | null
          hold_review_date?: string | null
          human_probability_at?: string | null
          human_probability_by?: string | null
          human_probability_reason?: string | null
          human_win_probability?: number | null
          id?: string
          last_activity_at?: string | null
          last_verified_at?: string | null
          location?: string | null
          loss_notes?: string | null
          loss_reason?: string | null
          lost_at?: string | null
          lost_at_stage?: string | null
          lost_to_competitor?: string | null
          main_contractor?: string | null
          main_contractor_confirmed?: boolean
          main_contractor_id?: string | null
          management_review_reason?: string | null
          next_action?: string | null
          next_action_due?: string | null
          owner_id?: string | null
          package_budget_confirmed?: boolean
          people_in_charge?: string[]
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          pipeline_step?: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status?: string | null
          project_code?: string | null
          project_id?: string | null
          project_name: string
          project_stage?: Database["public"]["Enums"]["project_stage"]
          quotation_value?: number | null
          saab_portal?: boolean
          sales_stage?: Database["public"]["Enums"]["sales_stage"] | null
          score?: number | null
          score_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override?: boolean
          score_missing_data?: string[] | null
          score_override_reason?: string | null
          score_reasons?: string[] | null
          score_recommended_action?: string | null
          score_risk_flags?: string[] | null
          score_tier?:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at?: string | null
          scored_by?: string | null
          sector?: string | null
          signage_package_confidence?: Database["public"]["Enums"]["confidence_level"]
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          source_date?: string | null
          source_tender_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"]
          strategic_value?: string | null
          technical_notes?: string | null
          tier?: Database["public"]["Enums"]["priority_tier"]
          updated_at?: string
          verbal_award_contact_name?: string | null
          verbal_award_contact_title?: string | null
          verbal_award_date?: string | null
          verbal_award_evidence?: string | null
          verbal_award_method?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_by?: string | null
          win_confidence?: Database["public"]["Enums"]["win_confidence"] | null
          won_at?: string | null
        }
        Update: {
          action_priority?: Database["public"]["Enums"]["priority_tier"] | null
          action_required?: boolean
          agent_reasoning?: string | null
          agent_recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          buyer_type?: string | null
          client?: string | null
          client_target_price?: number | null
          commercial_handoff_at?: string | null
          commercial_handoff_by?: string | null
          commercial_handoff_note?: string | null
          commercial_handoff_status?: string
          company_id?: string | null
          completion_pct?: number | null
          contract_note?: string | null
          contract_received_date?: string | null
          contract_reference_number?: string | null
          contract_signed_date?: string | null
          contract_status?: string | null
          contract_value?: number | null
          contract_year_awarded?: number | null
          contractor_decision_maker?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          estimated_value_max?: number | null
          estimated_value_min?: number | null
          evidence_count?: number
          exclusion_reason?:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date?: string | null
          extra_data?: Json | null
          file_location?: string | null
          flow_type?: Database["public"]["Enums"]["flow_type"]
          handover_status?:
            | Database["public"]["Enums"]["handover_status"]
            | null
          hold_from_stage?: Database["public"]["Enums"]["sales_stage"] | null
          hold_reason?: string | null
          hold_review_date?: string | null
          human_probability_at?: string | null
          human_probability_by?: string | null
          human_probability_reason?: string | null
          human_win_probability?: number | null
          id?: string
          last_activity_at?: string | null
          last_verified_at?: string | null
          location?: string | null
          loss_notes?: string | null
          loss_reason?: string | null
          lost_at?: string | null
          lost_at_stage?: string | null
          lost_to_competitor?: string | null
          main_contractor?: string | null
          main_contractor_confirmed?: boolean
          main_contractor_id?: string | null
          management_review_reason?: string | null
          next_action?: string | null
          next_action_due?: string | null
          owner_id?: string | null
          package_budget_confirmed?: boolean
          people_in_charge?: string[]
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          pipeline_step?: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status?: string | null
          project_code?: string | null
          project_id?: string | null
          project_name?: string
          project_stage?: Database["public"]["Enums"]["project_stage"]
          quotation_value?: number | null
          saab_portal?: boolean
          sales_stage?: Database["public"]["Enums"]["sales_stage"] | null
          score?: number | null
          score_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override?: boolean
          score_missing_data?: string[] | null
          score_override_reason?: string | null
          score_reasons?: string[] | null
          score_recommended_action?: string | null
          score_risk_flags?: string[] | null
          score_tier?:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at?: string | null
          scored_by?: string | null
          sector?: string | null
          signage_package_confidence?: Database["public"]["Enums"]["confidence_level"]
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          source_date?: string | null
          source_tender_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"]
          strategic_value?: string | null
          technical_notes?: string | null
          tier?: Database["public"]["Enums"]["priority_tier"]
          updated_at?: string
          verbal_award_contact_name?: string | null
          verbal_award_contact_title?: string | null
          verbal_award_date?: string | null
          verbal_award_evidence?: string | null
          verbal_award_method?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_by?: string | null
          win_confidence?: Database["public"]["Enums"]["win_confidence"] | null
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_main_contractor_id_fkey"
            columns: ["main_contractor_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_source_tender_id_fkey"
            columns: ["source_tender_id"]
            isOneToOne: false
            referencedRelation: "tenders"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_checklist: {
        Row: {
          done: boolean
          done_at: string | null
          done_by: string | null
          item_key: string
          note: string | null
          opportunity_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          item_key: string
          note?: string | null
          opportunity_id: string
          updated_at?: string
        }
        Update: {
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          item_key?: string
          note?: string | null
          opportunity_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_checklist_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_checklist_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_discussions: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          mention_purpose: string | null
          mentioned_user_id: string | null
          opportunity_id: string
          person_in_charge_id: string | null
          person_in_charge_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          mention_purpose?: string | null
          mentioned_user_id?: string | null
          opportunity_id: string
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          mention_purpose?: string | null
          mentioned_user_id?: string | null
          opportunity_id?: string
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_discussions_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_discussions_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_flags: {
        Row: {
          action_owner_id: string | null
          action_type: Database["public"]["Enums"]["action_type"] | null
          ai_generated: boolean
          completed_at: string | null
          completed_by: string | null
          condition_key: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          flag_kind: Database["public"]["Enums"]["flag_kind"]
          id: string
          linked_record_id: string
          linked_record_type: string
          priority: Database["public"]["Enums"]["priority_tier"] | null
          queue_action_type:
            | Database["public"]["Enums"]["queue_action_type"]
            | null
          reason: string | null
          recommended_action: string | null
          risk_flag: Database["public"]["Enums"]["risk_flag"] | null
          status: Database["public"]["Enums"]["flag_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_owner_id?: string | null
          action_type?: Database["public"]["Enums"]["action_type"] | null
          ai_generated?: boolean
          completed_at?: string | null
          completed_by?: string | null
          condition_key?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          flag_kind: Database["public"]["Enums"]["flag_kind"]
          id?: string
          linked_record_id: string
          linked_record_type: string
          priority?: Database["public"]["Enums"]["priority_tier"] | null
          queue_action_type?:
            | Database["public"]["Enums"]["queue_action_type"]
            | null
          reason?: string | null
          recommended_action?: string | null
          risk_flag?: Database["public"]["Enums"]["risk_flag"] | null
          status?: Database["public"]["Enums"]["flag_status"]
          updated_at?: string
        }
        Update: {
          action_owner_id?: string | null
          action_type?: Database["public"]["Enums"]["action_type"] | null
          ai_generated?: boolean
          completed_at?: string | null
          completed_by?: string | null
          condition_key?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          flag_kind?: Database["public"]["Enums"]["flag_kind"]
          id?: string
          linked_record_id?: string
          linked_record_type?: string
          priority?: Database["public"]["Enums"]["priority_tier"] | null
          queue_action_type?:
            | Database["public"]["Enums"]["queue_action_type"]
            | null
          reason?: string | null
          recommended_action?: string | null
          risk_flag?: Database["public"]["Enums"]["risk_flag"] | null
          status?: Database["public"]["Enums"]["flag_status"]
          updated_at?: string
        }
        Relationships: []
      }
      opportunity_milestones: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          id: string
          milestone: Database["public"]["Enums"]["opportunity_milestone"]
          opportunity_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          milestone: Database["public"]["Enums"]["opportunity_milestone"]
          opportunity_id: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          milestone?: Database["public"]["Enums"]["opportunity_milestone"]
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_milestones_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_milestones_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_updates: {
        Row: {
          completion_pct: number | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          meeting_id: string | null
          note: string | null
          opportunity_id: string
          project_stage: Database["public"]["Enums"]["project_stage"] | null
        }
        ComputedFields: never
        Insert: {
          completion_pct?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          meeting_id?: string | null
          note?: string | null
          opportunity_id: string
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
        }
        Update: {
          completion_pct?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          meeting_id?: string | null
          note?: string | null
          opportunity_id?: string
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_updates_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_updates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_updates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      price_authority_delegations: {
        Row: {
          created_at: string
          expires_at: string
          grantee_id: string
          grantor_id: string
          id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          grantee_id: string
          grantor_id: string
          id?: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          grantee_id?: string
          grantor_id?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
        }
        Relationships: []
      }
      price_book_decisions: {
        Row: {
          boq_line_id: string
          cost_high_sar: number | null
          cost_low_sar: number | null
          cost_mid_sar: number | null
          decided_at: string
          family: string | null
          file_id: string
          id: string
          internal_price_id: string
          quantity: number | null
          selling_high_sar: number | null
          selling_low_sar: number | null
          selling_mid_sar: number | null
          selling_unit_sar: number | null
          sign_type: string | null
          supplier_unit_sar: number | null
          tenders: number
        }
        ComputedFields: never
        Insert: {
          boq_line_id: string
          cost_high_sar?: number | null
          cost_low_sar?: number | null
          cost_mid_sar?: number | null
          decided_at?: string
          family?: string | null
          file_id: string
          id?: string
          internal_price_id: string
          quantity?: number | null
          selling_high_sar?: number | null
          selling_low_sar?: number | null
          selling_mid_sar?: number | null
          selling_unit_sar?: number | null
          sign_type?: string | null
          supplier_unit_sar?: number | null
          tenders?: number
        }
        Update: {
          boq_line_id?: string
          cost_high_sar?: number | null
          cost_low_sar?: number | null
          cost_mid_sar?: number | null
          decided_at?: string
          family?: string | null
          file_id?: string
          id?: string
          internal_price_id?: string
          quantity?: number | null
          selling_high_sar?: number | null
          selling_low_sar?: number | null
          selling_mid_sar?: number | null
          selling_unit_sar?: number | null
          sign_type?: string | null
          supplier_unit_sar?: number | null
          tenders?: number
        }
        Relationships: [
          {
            foreignKeyName: "price_book_decisions_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_book_decisions_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_book_decisions_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "price_book_decisions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_book_decisions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "price_book_decisions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "price_book_decisions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "price_book_decisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "commercial_review_queue"
            referencedColumns: ["internal_price_id"]
          },
          {
            foreignKeyName: "price_book_decisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_price_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_book_decisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_prices"
            referencedColumns: ["id"]
          },
        ]
      }
      price_book_excluded: {
        Row: {
          code: string | null
          excluded_on: string
          label: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          excluded_on?: string
          label: string
          note?: string | null
        }
        Update: {
          code?: string | null
          excluded_on?: string
          label?: string
          note?: string | null
        }
        Relationships: []
      }
      price_book_fx_rates: {
        Row: {
          decided_on: string
          effective_from: string
          from_currency: string
          note: string
          rate: number
          to_currency: string
        }
        ComputedFields: never
        Insert: {
          decided_on: string
          effective_from: string
          from_currency: string
          note: string
          rate: number
          to_currency: string
        }
        Update: {
          decided_on?: string
          effective_from?: string
          from_currency?: string
          note?: string
          rate?: number
          to_currency?: string
        }
        Relationships: []
      }
      price_book_line_prices: {
        Row: {
          contractor: string | null
          created_at: string
          id: string
          line_id: string
          qty: number | null
          rate_sar: number | null
          rate_usd: number
          revision: string | null
          source_path: string
          source_row: string | null
          source_sheet: string | null
        }
        ComputedFields: never
        Insert: {
          contractor?: string | null
          created_at?: string
          id?: string
          line_id: string
          qty?: number | null
          rate_sar?: number | null
          rate_usd: number
          revision?: string | null
          source_path: string
          source_row?: string | null
          source_sheet?: string | null
        }
        Update: {
          contractor?: string | null
          created_at?: string
          id?: string
          line_id?: string
          qty?: number | null
          rate_sar?: number | null
          rate_usd?: number
          revision?: string | null
          source_path?: string
          source_row?: string | null
          source_sheet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_book_line_prices_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "price_book_lines"
            referencedColumns: ["id"]
          },
        ]
      }
      price_book_lines: {
        Row: {
          created_at: string
          description: string
          dimensions_text: string | null
          face_area_m2: number | null
          family: string
          id: string
          illuminated: boolean
          item_key: string
          material: string | null
          mount: string
          origin: string
          quote_date: string | null
          quote_year: number | null
          size_a_m: number | null
          size_b_m: number | null
          size_c_m: number | null
          supplier: string
          tender_code: string
          uom: string | null
          uom_class: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          dimensions_text?: string | null
          face_area_m2?: never
          family: string
          id?: string
          illuminated: boolean
          item_key: string
          material?: string | null
          mount: string
          origin: string
          quote_date?: string | null
          quote_year?: number | null
          size_a_m?: number | null
          size_b_m?: number | null
          size_c_m?: number | null
          supplier: string
          tender_code: string
          uom?: string | null
          uom_class: string
        }
        Update: {
          created_at?: string
          description?: string
          dimensions_text?: string | null
          face_area_m2?: never
          family?: string
          id?: string
          illuminated?: boolean
          item_key?: string
          material?: string | null
          mount?: string
          origin?: string
          quote_date?: string | null
          quote_year?: number | null
          size_a_m?: number | null
          size_b_m?: number | null
          size_c_m?: number | null
          supplier?: string
          tender_code?: string
          uom?: string | null
          uom_class?: string
        }
        Relationships: []
      }
      price_book_submissions: {
        Row: {
          back_to_marie: string | null
          contractor: string | null
          created_at: string
          from_kallas: string | null
          from_marie: string | null
          from_robbie: string | null
          id: string
          tender_code: string
          to_kallas: string | null
          to_robbie: string | null
          variant_index: number
        }
        ComputedFields: never
        Insert: {
          back_to_marie?: string | null
          contractor?: string | null
          created_at?: string
          from_kallas?: string | null
          from_marie?: string | null
          from_robbie?: string | null
          id?: string
          tender_code: string
          to_kallas?: string | null
          to_robbie?: string | null
          variant_index: number
        }
        Update: {
          back_to_marie?: string | null
          contractor?: string | null
          created_at?: string
          from_kallas?: string | null
          from_marie?: string | null
          from_robbie?: string | null
          id?: string
          tender_code?: string
          to_kallas?: string | null
          to_robbie?: string | null
          variant_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "price_book_submissions_tender_code_fkey"
            columns: ["tender_code"]
            isOneToOne: false
            referencedRelation: "price_book_tenders"
            referencedColumns: ["code"]
          },
        ]
      }
      price_book_tenders: {
        Row: {
          code: string
          created_at: string
          owner_prefix: string
          project_name: string | null
          register_person: string | null
          register_remark: string | null
          register_row: number | null
          serial: number
          source_register: string
          track: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          owner_prefix: string
          project_name?: string | null
          register_person?: string | null
          register_remark?: string | null
          register_row?: number | null
          serial: number
          source_register?: string
          track?: string | null
          year: number
        }
        Update: {
          code?: string
          created_at?: string
          owner_prefix?: string
          project_name?: string | null
          register_person?: string | null
          register_remark?: string | null
          register_row?: number | null
          serial?: number
          source_register?: string
          track?: string | null
          year?: number
        }
        Relationships: []
      }
      pricing_express_lines: {
        Row: {
          boq_line_id: string
          built_at: string
          cost_high_sar: number | null
          cost_low_sar: number | null
          cost_mid_sar: number | null
          family: string | null
          file_id: string
          newest_year: number | null
          price_source: string | null
          selling_from_book: boolean
          selling_mid_sar: number | null
          selling_tenders: number
          tenders: number
          typed_at: string | null
          typed_by: string | null
          unit_cost_sar: number | null
        }
        ComputedFields: never
        Insert: {
          boq_line_id: string
          built_at?: string
          cost_high_sar?: number | null
          cost_low_sar?: number | null
          cost_mid_sar?: number | null
          family?: string | null
          file_id: string
          newest_year?: number | null
          price_source?: string | null
          selling_from_book?: boolean
          selling_mid_sar?: number | null
          selling_tenders?: number
          tenders?: number
          typed_at?: string | null
          typed_by?: string | null
          unit_cost_sar?: number | null
        }
        Update: {
          boq_line_id?: string
          built_at?: string
          cost_high_sar?: number | null
          cost_low_sar?: number | null
          cost_mid_sar?: number | null
          family?: string | null
          file_id?: string
          newest_year?: number | null
          price_source?: string | null
          selling_from_book?: boolean
          selling_mid_sar?: number | null
          selling_tenders?: number
          tenders?: number
          typed_at?: string | null
          typed_by?: string | null
          unit_cost_sar?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_express_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_express_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_express_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "pricing_express_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_express_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_express_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_express_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      pricing_extras_catalog: {
        Row: {
          active: boolean
          code: string
          created_at: string
          default_rate: number
          effective_from: string
          id: string
          name_ar: string
          name_en: string
          suggest_for: Database["public"]["Enums"]["install_type"][]
          suggest_if_cinema: boolean
          suggest_min_height_m: number | null
          unit: Database["public"]["Enums"]["pricing_extra_unit"]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          default_rate?: number
          effective_from?: string
          id?: string
          name_ar: string
          name_en: string
          suggest_for?: Database["public"]["Enums"]["install_type"][]
          suggest_if_cinema?: boolean
          suggest_min_height_m?: number | null
          unit: Database["public"]["Enums"]["pricing_extra_unit"]
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          default_rate?: number
          effective_from?: string
          id?: string
          name_ar?: string
          name_en?: string
          suggest_for?: Database["public"]["Enums"]["install_type"][]
          suggest_if_cinema?: boolean
          suggest_min_height_m?: number | null
          unit?: Database["public"]["Enums"]["pricing_extra_unit"]
        }
        Relationships: []
      }
      pricing_file_events: {
        Row: {
          actor_id: string | null
          cost_note: string | null
          created_at: string
          file_id: string
          from_state: Database["public"]["Enums"]["pricing_file_state"] | null
          id: string
          note: string | null
          to_state: Database["public"]["Enums"]["pricing_file_state"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          cost_note?: string | null
          created_at?: string
          file_id: string
          from_state?: Database["public"]["Enums"]["pricing_file_state"] | null
          id?: string
          note?: string | null
          to_state: Database["public"]["Enums"]["pricing_file_state"]
        }
        Update: {
          actor_id?: string | null
          cost_note?: string | null
          created_at?: string
          file_id?: string
          from_state?: Database["public"]["Enums"]["pricing_file_state"] | null
          id?: string
          note?: string | null
          to_state?: Database["public"]["Enums"]["pricing_file_state"]
        }
        Relationships: [
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      pricing_file_extras: {
        Row: {
          boq_revision_id: string
          catalog_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          dismiss_reason: string | null
          file_id: string
          id: string
          quantity: number
          rate: number
          source_line_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          boq_revision_id: string
          catalog_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dismiss_reason?: string | null
          file_id: string
          id?: string
          quantity?: number
          rate: number
          source_line_id?: string | null
          status?: string
        }
        Update: {
          boq_revision_id?: string
          catalog_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dismiss_reason?: string | null
          file_id?: string
          id?: string
          quantity?: number
          rate?: number
          source_line_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_file_extras_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "pricing_file_extras_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_extras_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "pricing_extras_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_extras_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_extras_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_extras_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_extras_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_extras_source_line_id_fkey"
            columns: ["source_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_extras_source_line_id_fkey"
            columns: ["source_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_extras_source_line_id_fkey"
            columns: ["source_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
        ]
      }
      pricing_file_inputs: {
        Row: {
          clearing: boolean
          containers: number
          default_margin_pct: number | null
          delivery: string
          file_id: string
          is_cinema: boolean
          overhead_pct: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          clearing?: boolean
          containers?: number
          default_margin_pct?: number | null
          delivery?: string
          file_id: string
          is_cinema?: boolean
          overhead_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          clearing?: boolean
          containers?: number
          default_margin_pct?: number | null
          delivery?: string
          file_id?: string
          is_cinema?: boolean
          overhead_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_file_inputs_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: true
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_inputs_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: true
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_inputs_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: true
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_inputs_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: true
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      pricing_file_lines: {
        Row: {
          boq_line_id: string
          built_at: string | null
          built_cost: number | null
          built_selling_price: number | null
          file_id: string
          install_type: Database["public"]["Enums"]["install_type"] | null
          margin_pct: number | null
          selling_price: number | null
          updated_at: string
          updated_by: string | null
          use_screen_price: boolean | null
        }
        ComputedFields: never
        Insert: {
          boq_line_id: string
          built_at?: string | null
          built_cost?: number | null
          built_selling_price?: number | null
          file_id: string
          install_type?: Database["public"]["Enums"]["install_type"] | null
          margin_pct?: number | null
          selling_price?: number | null
          updated_at?: string
          updated_by?: string | null
          use_screen_price?: boolean | null
        }
        Update: {
          boq_line_id?: string
          built_at?: string | null
          built_cost?: number | null
          built_selling_price?: number | null
          file_id?: string
          install_type?: Database["public"]["Enums"]["install_type"] | null
          margin_pct?: number | null
          selling_price?: number | null
          updated_at?: string
          updated_by?: string | null
          use_screen_price?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_file_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "pricing_file_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_lines_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      pricing_files: {
        Row: {
          boq_revision_id: string | null
          closed_reason: string | null
          created_at: string
          due_at: string | null
          estimation_id: string | null
          express_started_at: string | null
          express_started_by: string | null
          id: string
          internal_price_id: string | null
          lane: string
          needs_info_due: string | null
          needs_info_items: string[]
          opened_by: string | null
          opportunity_id: string
          rfq_id: string | null
          state: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at: string
          state_changed_by: string | null
          updated_at: string
          variation_accepted_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        ComputedFields: never
        Insert: {
          boq_revision_id?: string | null
          closed_reason?: string | null
          created_at?: string
          due_at?: string | null
          estimation_id?: string | null
          express_started_at?: string | null
          express_started_by?: string | null
          id?: string
          internal_price_id?: string | null
          lane?: string
          needs_info_due?: string | null
          needs_info_items?: string[]
          opened_by?: string | null
          opportunity_id: string
          rfq_id?: string | null
          state?: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at?: string
          state_changed_by?: string | null
          updated_at?: string
          variation_accepted_at?: string | null
          variation_contract_id?: string | null
          variation_number?: number | null
        }
        Update: {
          boq_revision_id?: string | null
          closed_reason?: string | null
          created_at?: string
          due_at?: string | null
          estimation_id?: string | null
          express_started_at?: string | null
          express_started_by?: string | null
          id?: string
          internal_price_id?: string | null
          lane?: string
          needs_info_due?: string | null
          needs_info_items?: string[]
          opened_by?: string | null
          opportunity_id?: string
          rfq_id?: string | null
          state?: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at?: string
          state_changed_by?: string | null
          updated_at?: string
          variation_accepted_at?: string | null
          variation_contract_id?: string | null
          variation_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_files_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "pricing_files_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimation_cost_reconciliation"
            referencedColumns: ["estimation_id"]
          },
          {
            foreignKeyName: "pricing_files_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "commercial_review_queue"
            referencedColumns: ["internal_price_id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_price_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_display_account: boolean
          language: string
          sales_code: string | null
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_display_account?: boolean
          language?: string
          sales_code?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          vendor_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_display_account?: boolean
          language?: string
          sales_code?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
      project_budget_items: {
        Row: {
          actual_amount: number | null
          category: string
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          id: string
          notes: string | null
          planned_amount: number | null
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_amount?: number | null
          category: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          notes?: string | null
          planned_amount?: number | null
          project_id: string
          updated_at?: string
        }
        Update: {
          actual_amount?: number | null
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          notes?: string | null
          planned_amount?: number | null
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_budget_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_job_stages: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          position: number
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          position?: number
          project_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          position?: number
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_job_stages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_jobs: {
        Row: {
          ai_notes: string | null
          assignee_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          position: number
          project_id: string
          stage_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_notes?: string | null
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          project_id: string
          stage_id: string
          title: string
          updated_at?: string
        }
        Update: {
          ai_notes?: string | null
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          project_id?: string
          stage_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_jobs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_jobs_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "project_job_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          completion_pct: number | null
          consultant_id: string | null
          cover_image_path: string | null
          created_at: string
          created_by: string | null
          currency: string
          expected_boq_date: string | null
          expected_signage_date: string | null
          extra_data: Json | null
          id: string
          location: string | null
          main_contractor_id: string | null
          name: string
          notes: string | null
          owner_company_id: string | null
          owner_id: string | null
          project_number: string | null
          project_stage: Database["public"]["Enums"]["project_stage"]
          sector: string | null
          signage_package_status: Database["public"]["Enums"]["signage_package_status"]
          site_address: string | null
          site_latitude: number | null
          site_longitude: number | null
          source: string | null
          source_confidence: Database["public"]["Enums"]["confidence_level"]
          total_value: number | null
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        ComputedFields: never
        Insert: {
          completion_pct?: number | null
          consultant_id?: string | null
          cover_image_path?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          expected_boq_date?: string | null
          expected_signage_date?: string | null
          extra_data?: Json | null
          id?: string
          location?: string | null
          main_contractor_id?: string | null
          name: string
          notes?: string | null
          owner_company_id?: string | null
          owner_id?: string | null
          project_number?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"]
          sector?: string | null
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          site_address?: string | null
          site_latitude?: number | null
          site_longitude?: number | null
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          total_value?: number | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          completion_pct?: number | null
          consultant_id?: string | null
          cover_image_path?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          expected_boq_date?: string | null
          expected_signage_date?: string | null
          extra_data?: Json | null
          id?: string
          location?: string | null
          main_contractor_id?: string | null
          name?: string
          notes?: string | null
          owner_company_id?: string | null
          owner_id?: string | null
          project_number?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"]
          sector?: string | null
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          site_address?: string | null
          site_latitude?: number | null
          site_longitude?: number | null
          source?: string | null
          source_confidence?: Database["public"]["Enums"]["confidence_level"]
          total_value?: number | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "projects_consultant_id_fkey"
            columns: ["consultant_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_main_contractor_id_fkey"
            columns: ["main_contractor_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_owner_company_id_fkey"
            columns: ["owner_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      protenders_imports: {
        Row: {
          created_at: string
          filename: string | null
          format: string | null
          id: string
          notes: string | null
          row_count: number
          source: string
          status: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename?: string | null
          format?: string | null
          id?: string
          notes?: string | null
          row_count?: number
          source?: string
          status?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          filename?: string | null
          format?: string | null
          id?: string
          notes?: string | null
          row_count?: number
          source?: string
          status?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      protenders_projects: {
        Row: {
          created_at: string
          evidence_text: string | null
          evidence_url: string | null
          id: string
          import_id: string | null
          main_contractor: string | null
          package: string | null
          project_name: string | null
          raw: Json | null
          source_date: string | null
          stage: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence_text?: string | null
          evidence_url?: string | null
          id?: string
          import_id?: string | null
          main_contractor?: string | null
          package?: string | null
          project_name?: string | null
          raw?: Json | null
          source_date?: string | null
          stage?: string | null
        }
        Update: {
          created_at?: string
          evidence_text?: string | null
          evidence_url?: string | null
          id?: string
          import_id?: string | null
          main_contractor?: string | null
          package?: string | null
          project_name?: string | null
          raw?: Json | null
          source_date?: string | null
          stage?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "protenders_projects_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "protenders_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_revision_lines: {
        Row: {
          created_at: string
          description: string
          id: string
          line_number: number
          line_total: number
          quantity: number
          revision_id: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          line_number: number
          line_total: number
          quantity: number
          revision_id: string
          unit?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          line_number?: number
          line_total?: number
          quantity?: number
          revision_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotation_revision_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "quotation_current_revision"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "quotation_revision_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "quotation_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_revisions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          boq_revision_id: string | null
          change_reason: string | null
          client_reference: string | null
          created_at: string
          created_by: string | null
          currency: string
          delivery_terms: string | null
          id: string
          internal_price_id: string | null
          is_current: boolean
          issued_at: string | null
          payment_terms: string | null
          pricing_file_id: string | null
          quotation_id: string
          return_reason: string | null
          revision_number: number
          scope_summary: string | null
          status: Database["public"]["Enums"]["quotation_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          subtotal_excl_vat: number
          supersedes_id: string | null
          total_incl_vat: number | null
          updated_at: string
          valid_until: string | null
          vat_amount: number | null
          vat_rate: number
          withdrawn_reason: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          boq_revision_id?: string | null
          change_reason?: string | null
          client_reference?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          delivery_terms?: string | null
          id?: string
          internal_price_id?: string | null
          is_current?: boolean
          issued_at?: string | null
          payment_terms?: string | null
          pricing_file_id?: string | null
          quotation_id: string
          return_reason?: string | null
          revision_number?: number
          scope_summary?: string | null
          status?: Database["public"]["Enums"]["quotation_revision_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          subtotal_excl_vat: number
          supersedes_id?: string | null
          total_incl_vat?: never
          updated_at?: string
          valid_until?: string | null
          vat_amount?: never
          vat_rate?: number
          withdrawn_reason?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          boq_revision_id?: string | null
          change_reason?: string | null
          client_reference?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          delivery_terms?: string | null
          id?: string
          internal_price_id?: string | null
          is_current?: boolean
          issued_at?: string | null
          payment_terms?: string | null
          pricing_file_id?: string | null
          quotation_id?: string
          return_reason?: string | null
          revision_number?: number
          scope_summary?: string | null
          status?: Database["public"]["Enums"]["quotation_revision_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          subtotal_excl_vat?: number
          supersedes_id?: string | null
          total_incl_vat?: never
          updated_at?: string
          valid_until?: string | null
          vat_amount?: never
          vat_rate?: number
          withdrawn_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotation_revisions_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "quotation_revisions_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "commercial_review_queue"
            referencedColumns: ["internal_price_id"]
          },
          {
            foreignKeyName: "quotation_revisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_price_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "quotation_revisions_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "quotation_revisions_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "quotation_revisions_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "quotation_current_revision"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "quotation_revisions_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "quotation_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_updates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          next_action: string | null
          next_action_due: string | null
          opportunity_id: string | null
          quotation_id: string | null
          source_batch_id: string | null
          source_row_id: string | null
          status_after: string | null
          status_before: string | null
          summary: string
          update_date: string
          update_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          next_action?: string | null
          next_action_due?: string | null
          opportunity_id?: string | null
          quotation_id?: string | null
          source_batch_id?: string | null
          source_row_id?: string | null
          status_after?: string | null
          status_before?: string | null
          summary: string
          update_date: string
          update_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          next_action?: string | null
          next_action_due?: string | null
          opportunity_id?: string | null
          quotation_id?: string | null
          source_batch_id?: string | null
          source_row_id?: string | null
          status_after?: string | null
          status_before?: string | null
          summary?: string
          update_date?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotation_updates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_updates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_updates_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_updates_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_updates_source_batch_id_fkey"
            columns: ["source_batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_updates_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          boq_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          extra_data: Json | null
          historical_row_id: string | null
          id: string
          is_historical: boolean
          issued_date: string | null
          last_follow_up_at: string | null
          legacy_sales_code: string | null
          notes: string | null
          owner_id: string | null
          pdf_url: string | null
          quote_number: string
          related_opportunity_id: string
          status: Database["public"]["Enums"]["quotation_status"]
          updated_at: string
          valid_until: string | null
          value: number | null
          version: number
          win_loss_reason: string | null
        }
        ComputedFields: never
        Insert: {
          boq_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          extra_data?: Json | null
          historical_row_id?: string | null
          id?: string
          is_historical?: boolean
          issued_date?: string | null
          last_follow_up_at?: string | null
          legacy_sales_code?: string | null
          notes?: string | null
          owner_id?: string | null
          pdf_url?: string | null
          quote_number: string
          related_opportunity_id: string
          status?: Database["public"]["Enums"]["quotation_status"]
          updated_at?: string
          valid_until?: string | null
          value?: number | null
          version?: number
          win_loss_reason?: string | null
        }
        Update: {
          boq_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          extra_data?: Json | null
          historical_row_id?: string | null
          id?: string
          is_historical?: boolean
          issued_date?: string | null
          last_follow_up_at?: string | null
          legacy_sales_code?: string | null
          notes?: string | null
          owner_id?: string | null
          pdf_url?: string | null
          quote_number?: string
          related_opportunity_id?: string
          status?: Database["public"]["Enums"]["quotation_status"]
          updated_at?: string
          valid_until?: string | null
          value?: number | null
          version?: number
          win_loss_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotations_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_cost_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "quotations_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_sales_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "quotations_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_historical_row_id_fkey"
            columns: ["historical_row_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          agent_module: string
          approval_id: string | null
          confidence_score: number | null
          created_at: string
          created_by: string | null
          data_sources: string | null
          evidence: string | null
          id: string
          reason: string | null
          recommendation: string
          related_company_id: string | null
          related_lead_id: string | null
          related_opportunity_id: string | null
          required_approval_type: string | null
          risk_notes: string | null
          status: Database["public"]["Enums"]["recommendation_status"]
          suggested_owner_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_module: string
          approval_id?: string | null
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          data_sources?: string | null
          evidence?: string | null
          id?: string
          reason?: string | null
          recommendation: string
          related_company_id?: string | null
          related_lead_id?: string | null
          related_opportunity_id?: string | null
          required_approval_type?: string | null
          risk_notes?: string | null
          status?: Database["public"]["Enums"]["recommendation_status"]
          suggested_owner_id?: string | null
          updated_at?: string
        }
        Update: {
          agent_module?: string
          approval_id?: string | null
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          data_sources?: string | null
          evidence?: string | null
          id?: string
          reason?: string | null
          recommendation?: string
          related_company_id?: string | null
          related_lead_id?: string | null
          related_opportunity_id?: string | null
          required_approval_type?: string | null
          risk_notes?: string | null
          status?: Database["public"]["Enums"]["recommendation_status"]
          suggested_owner_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_related_company_id_fkey"
            columns: ["related_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_related_lead_id_fkey"
            columns: ["related_lead_id"]
            isOneToOne: false
            referencedRelation: "lead_review_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_related_lead_id_fkey"
            columns: ["related_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      reference_projects: {
        Row: {
          challenges: string | null
          city: string | null
          client_or_contractor: string | null
          created_at: string
          created_by: string | null
          currency: string
          extra_data: Json | null
          id: string
          images: string | null
          materials: string | null
          name: string
          phc_scope: string | null
          project_type: string | null
          project_value: number | null
          requires_approval_to_share: boolean
          sector: string | null
          shareable_with_client: boolean
          sign_types: string | null
          solutions: string | null
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          challenges?: string | null
          city?: string | null
          client_or_contractor?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          extra_data?: Json | null
          id?: string
          images?: string | null
          materials?: string | null
          name: string
          phc_scope?: string | null
          project_type?: string | null
          project_value?: number | null
          requires_approval_to_share?: boolean
          sector?: string | null
          shareable_with_client?: boolean
          sign_types?: string | null
          solutions?: string | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          challenges?: string | null
          city?: string | null
          client_or_contractor?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          extra_data?: Json | null
          id?: string
          images?: string | null
          materials?: string | null
          name?: string
          phc_scope?: string | null
          project_type?: string | null
          project_value?: number | null
          requires_approval_to_share?: boolean
          sector?: string | null
          shareable_with_client?: boolean
          sign_types?: string | null
          solutions?: string | null
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      research_items: {
        Row: {
          attempts: number
          claimed_at: string | null
          fetched_at: string
          id: string
          lead_id: string | null
          published_at: string | null
          publisher_host: string | null
          query_id: string | null
          reason_code: string | null
          retry_after: string | null
          status: string
          title: string
          title_hash: string
          url: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          fetched_at?: string
          id?: string
          lead_id?: string | null
          published_at?: string | null
          publisher_host?: string | null
          query_id?: string | null
          reason_code?: string | null
          retry_after?: string | null
          status?: string
          title: string
          title_hash: string
          url: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          fetched_at?: string
          id?: string
          lead_id?: string | null
          published_at?: string | null
          publisher_host?: string | null
          query_id?: string | null
          reason_code?: string | null
          retry_after?: string | null
          status?: string
          title?: string
          title_hash?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_items_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_review_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_items_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_items_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "research_queries"
            referencedColumns: ["id"]
          },
        ]
      }
      research_queries: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          lang: string
          last_run_at: string | null
          query: string
          rotation: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind: string
          lang: string
          last_run_at?: string | null
          query: string
          rotation?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          lang?: string
          last_run_at?: string | null
          query?: string
          rotation?: string
        }
        Relationships: []
      }
      research_runs: {
        Row: {
          cost_usd: number | null
          created_at: string
          external_run_id: string | null
          id: string
          items: number | null
          month: string
          provider: string
          query_id: string | null
          reserved_usd: number
          settled_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number | null
          created_at?: string
          external_run_id?: string | null
          id?: string
          items?: number | null
          month?: string
          provider: string
          query_id?: string | null
          reserved_usd: number
          settled_at?: string | null
          status?: string
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          external_run_id?: string | null
          id?: string
          items?: number | null
          month?: string
          provider?: string
          query_id?: string | null
          reserved_usd?: number
          settled_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_runs_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "research_queries"
            referencedColumns: ["id"]
          },
        ]
      }
      research_settings: {
        Row: {
          active: boolean
          ai_call_estimate_usd: number
          apify_run_max_usd: number
          daily_lead_cap: number
          fetch_cap: number
          id: boolean
          monthly_cap_usd: number
          review_backlog_max: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          ai_call_estimate_usd?: number
          apify_run_max_usd?: number
          daily_lead_cap?: number
          fetch_cap?: number
          id?: boolean
          monthly_cap_usd?: number
          review_backlog_max?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          ai_call_estimate_usd?: number
          apify_run_max_usd?: number
          daily_lead_cap?: number
          fetch_cap?: number
          id?: boolean
          monthly_cap_usd?: number
          review_backlog_max?: number
          updated_at?: string
        }
        Relationships: []
      }
      rfqs: {
        Row: {
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          below_300k_exception_approval_id: string | null
          city: string | null
          classification: string | null
          classification_other: string | null
          company_id: string | null
          contact_id: string | null
          contact_plan_ready: boolean
          conversion_reason: string | null
          created_at: string
          created_by: string | null
          document_storage_path: string | null
          document_url: string | null
          estimated_signage_value: number | null
          estimated_value: number | null
          extra_data: Json | null
          id: string
          main_contractor_confirmed: boolean
          notes: string | null
          opportunity_id: string | null
          package_not_closed: boolean
          project_id: string | null
          project_stage_suitable: boolean
          received_date: string
          response_due_date: string | null
          rfq_number: string | null
          sales_owner_id: string | null
          signage_package_confidence: Database["public"]["Enums"]["confidence_level"]
          signage_package_status: Database["public"]["Enums"]["signage_package_status"]
          source_inbox_id: string | null
          source_type: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          below_300k_exception_approval_id?: string | null
          city?: string | null
          classification?: string | null
          classification_other?: string | null
          company_id?: string | null
          contact_id?: string | null
          contact_plan_ready?: boolean
          conversion_reason?: string | null
          created_at?: string
          created_by?: string | null
          document_storage_path?: string | null
          document_url?: string | null
          estimated_signage_value?: number | null
          estimated_value?: number | null
          extra_data?: Json | null
          id?: string
          main_contractor_confirmed?: boolean
          notes?: string | null
          opportunity_id?: string | null
          package_not_closed?: boolean
          project_id?: string | null
          project_stage_suitable?: boolean
          received_date?: string
          response_due_date?: string | null
          rfq_number?: string | null
          sales_owner_id?: string | null
          signage_package_confidence?: Database["public"]["Enums"]["confidence_level"]
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          source_inbox_id?: string | null
          source_type?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          updated_at?: string
        }
        Update: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          below_300k_exception_approval_id?: string | null
          city?: string | null
          classification?: string | null
          classification_other?: string | null
          company_id?: string | null
          contact_id?: string | null
          contact_plan_ready?: boolean
          conversion_reason?: string | null
          created_at?: string
          created_by?: string | null
          document_storage_path?: string | null
          document_url?: string | null
          estimated_signage_value?: number | null
          estimated_value?: number | null
          extra_data?: Json | null
          id?: string
          main_contractor_confirmed?: boolean
          notes?: string | null
          opportunity_id?: string | null
          package_not_closed?: boolean
          project_id?: string | null
          project_stage_suitable?: boolean
          received_date?: string
          response_due_date?: string | null
          rfq_number?: string | null
          sales_owner_id?: string | null
          signage_package_confidence?: Database["public"]["Enums"]["confidence_level"]
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          source_inbox_id?: string | null
          source_type?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rfqs_below_300k_exception_approval_id_fkey"
            columns: ["below_300k_exception_approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_source_inbox_id_fkey"
            columns: ["source_inbox_id"]
            isOneToOne: false
            referencedRelation: "inbox_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_actuals_monthly: {
        Row: {
          actual_value: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          is_legacy_aggregate: boolean
          metric_type: string
          month: number
          notes: string | null
          owner_id: string | null
          source_batch_id: string | null
          source_profile_id: string | null
          source_row_id: string | null
          team_label: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          actual_value?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_legacy_aggregate?: boolean
          metric_type: string
          month: number
          notes?: string | null
          owner_id?: string | null
          source_batch_id?: string | null
          source_profile_id?: string | null
          source_row_id?: string | null
          team_label?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          actual_value?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_legacy_aggregate?: boolean
          metric_type?: string
          month?: number
          notes?: string | null
          owner_id?: string | null
          source_batch_id?: string | null
          source_profile_id?: string | null
          source_row_id?: string | null
          team_label?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_actuals_monthly_source_batch_id_fkey"
            columns: ["source_batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_actuals_monthly_source_profile_id_fkey"
            columns: ["source_profile_id"]
            isOneToOne: false
            referencedRelation: "import_source_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_actuals_monthly_source_row_id_fkey"
            columns: ["source_row_id"]
            isOneToOne: false
            referencedRelation: "import_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_targets: {
        Row: {
          activity_target: number
          conversion_target: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          period_start: string
          period_type: Database["public"]["Enums"]["target_period"]
          pipeline_target: number
          quotation_target: number
          reactivation_target: number
          sales_target: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_target?: number
          conversion_target?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period_start: string
          period_type?: Database["public"]["Enums"]["target_period"]
          pipeline_target?: number
          quotation_target?: number
          reactivation_target?: number
          sales_target?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activity_target?: number
          conversion_target?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period_start?: string
          period_type?: Database["public"]["Enums"]["target_period"]
          pipeline_target?: number
          quotation_target?: number
          reactivation_target?: number
          sales_target?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sla_policies: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          effective_to: string | null
          escalate_to_role: Database["public"]["Enums"]["app_role"] | null
          id: string
          rationale: string | null
          subject: Database["public"]["Enums"]["sla_subject"]
          threshold_days: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          escalate_to_role?: Database["public"]["Enums"]["app_role"] | null
          id?: string
          rationale?: string | null
          subject: Database["public"]["Enums"]["sla_subject"]
          threshold_days: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          escalate_to_role?: Database["public"]["Enums"]["app_role"] | null
          id?: string
          rationale?: string | null
          subject?: Database["public"]["Enums"]["sla_subject"]
          threshold_days?: number
        }
        Relationships: []
      }
      snapshot_versions: {
        Row: {
          agent_name: string
          generated_at: string
          id: string
          records_summary: Json | null
          snapshot_path: string | null
          status: string
          trigger_type: string | null
        }
        ComputedFields: never
        Insert: {
          agent_name: string
          generated_at?: string
          id?: string
          records_summary?: Json | null
          snapshot_path?: string | null
          status?: string
          trigger_type?: string | null
        }
        Update: {
          agent_name?: string
          generated_at?: string
          id?: string
          records_summary?: Json | null
          snapshot_path?: string | null
          status?: string
          trigger_type?: string | null
        }
        Relationships: []
      }
      source_registry: {
        Row: {
          approved_for_agent_use: boolean
          freshness_status: string | null
          id: string
          last_reviewed_at: string | null
          owner: string | null
          source_type: string
          vault_path: string
        }
        ComputedFields: never
        Insert: {
          approved_for_agent_use?: boolean
          freshness_status?: string | null
          id?: string
          last_reviewed_at?: string | null
          owner?: string | null
          source_type: string
          vault_path: string
        }
        Update: {
          approved_for_agent_use?: boolean
          freshness_status?: string | null
          id?: string
          last_reviewed_at?: string | null
          owner?: string | null
          source_type?: string
          vault_path?: string
        }
        Relationships: []
      }
      stage_transition_history: {
        Row: {
          actor_id: string | null
          approval_id: string | null
          created_at: string
          evidence: string | null
          from_stage: string | null
          id: string
          notes: string | null
          record_id: string
          record_type: string
          to_stage: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          approval_id?: string | null
          created_at?: string
          evidence?: string | null
          from_stage?: string | null
          id?: string
          notes?: string | null
          record_id: string
          record_type: string
          to_stage: string
        }
        Update: {
          actor_id?: string | null
          approval_id?: string | null
          created_at?: string
          evidence?: string | null
          from_stage?: string | null
          id?: string
          notes?: string | null
          record_id?: string
          record_type?: string
          to_stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_transition_history_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
        ]
      }
      stakeholders: {
        Row: {
          contact_confidence: Database["public"]["Enums"]["confidence_level"]
          contact_order: number | null
          created_at: string
          email: string | null
          id: string
          last_interaction_at: string | null
          name: string
          notes: string | null
          opportunity_id: string
          organization: string | null
          phone: string | null
          role: string | null
          role_code: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_confidence?: Database["public"]["Enums"]["confidence_level"]
          contact_order?: number | null
          created_at?: string
          email?: string | null
          id?: string
          last_interaction_at?: string | null
          name: string
          notes?: string | null
          opportunity_id: string
          organization?: string | null
          phone?: string | null
          role?: string | null
          role_code?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          contact_confidence?: Database["public"]["Enums"]["confidence_level"]
          contact_order?: number | null
          created_at?: string
          email?: string | null
          id?: string
          last_interaction_at?: string | null
          name?: string
          notes?: string | null
          opportunity_id?: string
          organization?: string | null
          phone?: string | null
          role?: string | null
          role_code?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stakeholders_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stakeholders_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_account_invites: {
        Row: {
          consumed_at: string | null
          created_at: string
          created_by: string | null
          email: string
          expires_at: string
          full_name: string
          id: string
          user_id: string | null
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          created_by?: string | null
          email: string
          expires_at?: string
          full_name: string
          id?: string
          user_id?: string | null
          vendor_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          user_id?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_account_invites_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_account_invites_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invitation_files: {
        Row: {
          checksum: string | null
          display_name: string
          document_id: string
          id: string
          invitation_id: string
          mime_type: string | null
          object_updated_at: string | null
          object_version: string | null
          size_bytes: number | null
          storage_bucket: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          display_name: string
          document_id: string
          id?: string
          invitation_id: string
          mime_type?: string | null
          object_updated_at?: string | null
          object_version?: string | null
          size_bytes?: number | null
          storage_bucket: string
          storage_path: string
        }
        Update: {
          checksum?: string | null
          display_name?: string
          document_id?: string
          id?: string
          invitation_id?: string
          mime_type?: string | null
          object_updated_at?: string | null
          object_version?: string | null
          size_bytes?: number | null
          storage_bucket?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invitation_files_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitation_files_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "supplier_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invitation_lines: {
        Row: {
          boq_line_id: string
          id: string
          invitation_id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          boq_line_id: string
          id?: string
          invitation_id: string
          state?: string
        }
        Update: {
          boq_line_id?: string
          id?: string
          invitation_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invitation_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitation_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitation_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "supplier_invitation_lines_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "supplier_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invitation_submissions: {
        Row: {
          confirmation_lang: string | null
          confirmation_text: string | null
          confirmed_files: Json | null
          id: string
          invitation_id: string
          lines: number
          source: string
          submitted_at: string
          submitted_by: string | null
          supplier_quote_id: string
        }
        ComputedFields: never
        Insert: {
          confirmation_lang?: string | null
          confirmation_text?: string | null
          confirmed_files?: Json | null
          id?: string
          invitation_id: string
          lines: number
          source: string
          submitted_at?: string
          submitted_by?: string | null
          supplier_quote_id: string
        }
        Update: {
          confirmation_lang?: string | null
          confirmation_text?: string | null
          confirmed_files?: Json | null
          id?: string
          invitation_id?: string
          lines?: number
          source?: string
          submitted_at?: string
          submitted_by?: string | null
          supplier_quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invitation_submissions_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "supplier_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitation_submissions_supplier_quote_id_fkey"
            columns: ["supplier_quote_id"]
            isOneToOne: false
            referencedRelation: "supplier_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invitations: {
        Row: {
          boq_revision_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          file_id: string
          id: string
          instructions: string | null
          opened_at: string | null
          project_code: string
          reply_by: string
          return_message: string | null
          sent_at: string
          sent_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          vendor_id: string
          _supplier_invitation_editable: boolean | null
          _supplier_invitation_live: boolean | null
          _supplier_portal_status: string | null
        }
        ComputedFields:
          | "_supplier_invitation_editable"
          | "_supplier_invitation_live"
          | "_supplier_portal_status"
        Insert: {
          boq_revision_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          file_id: string
          id?: string
          instructions?: string | null
          opened_at?: string | null
          project_code: string
          reply_by: string
          return_message?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          vendor_id: string
        }
        Update: {
          boq_revision_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          file_id?: string
          id?: string
          instructions?: string | null
          opened_at?: string | null
          project_code?: string
          reply_by?: string
          return_message?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invitations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "supplier_invitations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitations_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitations_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "supplier_invitations_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "supplier_invitations_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "supplier_invitations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invitations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_link_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          link_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          link_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          link_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_link_sessions_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "supplier_links"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_links: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          failed_attempts: number
          id: string
          invitation_id: string
          last_verified_at: string | null
          locked_at: string | null
          revoked_at: string | null
          revoked_by: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          failed_attempts?: number
          id?: string
          invitation_id: string
          last_verified_at?: string | null
          locked_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          failed_attempts?: number
          id?: string
          invitation_id?: string
          last_verified_at?: string | null
          locked_at?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_links_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "supplier_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_quote_lines: {
        Row: {
          alternate_spec: string | null
          boq_line_id: string
          created_at: string
          id: string
          is_selected: boolean
          lead_time_days: number | null
          line_cost: number | null
          quantity: number | null
          selected_at: string | null
          selected_by: string | null
          selection_note: string | null
          supplier_quote_id: string
          unit_cost: number | null
          unit_cost_with_screen: number | null
        }
        ComputedFields: never
        Insert: {
          alternate_spec?: string | null
          boq_line_id: string
          created_at?: string
          id?: string
          is_selected?: boolean
          lead_time_days?: number | null
          line_cost?: number | null
          quantity?: number | null
          selected_at?: string | null
          selected_by?: string | null
          selection_note?: string | null
          supplier_quote_id: string
          unit_cost?: number | null
          unit_cost_with_screen?: number | null
        }
        Update: {
          alternate_spec?: string | null
          boq_line_id?: string
          created_at?: string
          id?: string
          is_selected?: boolean
          lead_time_days?: number | null
          line_cost?: number | null
          quantity?: number | null
          selected_at?: string | null
          selected_by?: string | null
          selection_note?: string | null
          supplier_quote_id?: string
          unit_cost?: number | null
          unit_cost_with_screen?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_supplier_quote_id_fkey"
            columns: ["supplier_quote_id"]
            isOneToOne: false
            referencedRelation: "supplier_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_quotes: {
        Row: {
          boq_revision_id: string
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          currency: string
          frozen_at: string | null
          frozen_by: string | null
          id: string
          is_current: boolean
          lead_time_days: number | null
          notes: string | null
          payment_terms: string | null
          response_received_at: string | null
          revision_number: number
          rfq_reference: string | null
          sent_at: string | null
          source: string
          source_document_id: string | null
          status: Database["public"]["Enums"]["supplier_quote_status"]
          supersedes_id: string | null
          updated_at: string
          valid_until: string | null
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          boq_revision_id: string
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          frozen_at?: string | null
          frozen_by?: string | null
          id?: string
          is_current?: boolean
          lead_time_days?: number | null
          notes?: string | null
          payment_terms?: string | null
          response_received_at?: string | null
          revision_number?: number
          rfq_reference?: string | null
          sent_at?: string | null
          source?: string
          source_document_id?: string | null
          status?: Database["public"]["Enums"]["supplier_quote_status"]
          supersedes_id?: string | null
          updated_at?: string
          valid_until?: string | null
          vendor_id: string
        }
        Update: {
          boq_revision_id?: string
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          frozen_at?: string | null
          frozen_by?: string | null
          id?: string
          is_current?: boolean
          lead_time_days?: number | null
          notes?: string | null
          payment_terms?: string | null
          response_received_at?: string | null
          revision_number?: number
          rfq_reference?: string | null
          sent_at?: string | null
          source?: string
          source_document_id?: string | null
          status?: Database["public"]["Enums"]["supplier_quote_status"]
          supersedes_id?: string | null
          updated_at?: string
          valid_until?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_quotes_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "supplier_quotes_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "supplier_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
      target_daily_owners: {
        Row: {
          active: boolean
          created_at: string
          daily_count: number
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          daily_count?: number
          owner_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          daily_count?: number
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "target_daily_owners_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      target_daily_picks: {
        Row: {
          activity_id: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          id: string
          lead_id: string
          next_touch_on: string | null
          note: string | null
          outcome: Database["public"]["Enums"]["target_pick_outcome"] | null
          owner_id: string
          pick_date: string
          rank: number
          reason: NonNullable<Json>
          score: number
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          lead_id: string
          next_touch_on?: string | null
          note?: string | null
          outcome?: Database["public"]["Enums"]["target_pick_outcome"] | null
          owner_id: string
          pick_date: string
          rank: number
          reason?: NonNullable<Json>
          score: number
        }
        Update: {
          activity_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          next_touch_on?: string | null
          note?: string | null
          outcome?: Database["public"]["Enums"]["target_pick_outcome"] | null
          owner_id?: string
          pick_date?: string
          rank?: number
          reason?: NonNullable<Json>
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "target_daily_picks_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "target_daily_picks_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "target_daily_picks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_review_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "target_daily_picks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "target_daily_picks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      target_daily_runs: {
        Row: {
          added: number
          created_at: string
          eligible: number
          list_size: number
          owner_id: string
          rolled: number
          run_date: string
        }
        ComputedFields: never
        Insert: {
          added: number
          created_at?: string
          eligible: number
          list_size: number
          owner_id: string
          rolled: number
          run_date: string
        }
        Update: {
          added?: number
          created_at?: string
          eligible?: number
          list_size?: number
          owner_id?: string
          rolled?: number
          run_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "target_daily_runs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          cancel_reason: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          owner_id: string | null
          priority: Database["public"]["Enums"]["priority_tier"]
          related_opportunity_id: string | null
          source: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          priority?: Database["public"]["Enums"]["priority_tier"]
          related_opportunity_id?: string | null
          source?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          priority?: Database["public"]["Enums"]["priority_tier"]
          related_opportunity_id?: string | null
          source?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      tender_contractors: {
        Row: {
          contractor_company_id: string | null
          contractor_status: string | null
          created_at: string
          created_by: string | null
          id: string
          last_verified_at: string | null
          notes: string | null
          source: string | null
          tender_id: string
          win_likelihood: Database["public"]["Enums"]["confidence_level"] | null
        }
        ComputedFields: never
        Insert: {
          contractor_company_id?: string | null
          contractor_status?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_verified_at?: string | null
          notes?: string | null
          source?: string | null
          tender_id: string
          win_likelihood?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
        }
        Update: {
          contractor_company_id?: string | null
          contractor_status?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_verified_at?: string | null
          notes?: string | null
          source?: string | null
          tender_id?: string
          win_likelihood?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "tender_contractors_contractor_company_id_fkey"
            columns: ["contractor_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_contractors_tender_id_fkey"
            columns: ["tender_id"]
            isOneToOne: false
            referencedRelation: "tenders"
            referencedColumns: ["id"]
          },
        ]
      }
      tender_read_chunks: {
        Row: {
          attempts: number
          det_lines: Json | null
          document_id: string
          error_code: string | null
          id: string
          locator: string
          output_id: string | null
          run_id: string
          seq: number
          status: string
          text: string
          text_hash: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          det_lines?: Json | null
          document_id: string
          error_code?: string | null
          id?: string
          locator: string
          output_id?: string | null
          run_id: string
          seq: number
          status?: string
          text: string
          text_hash: string
        }
        Update: {
          attempts?: number
          det_lines?: Json | null
          document_id?: string
          error_code?: string | null
          id?: string
          locator?: string
          output_id?: string | null
          run_id?: string
          seq?: number
          status?: string
          text?: string
          text_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "tender_read_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_read_chunks_output_id_fkey"
            columns: ["output_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_outputs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_read_chunks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "tender_read_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      tender_read_runs: {
        Row: {
          created_at: string
          created_by: string
          files: NonNullable<Json>
          finished_at: string | null
          id: string
          input_hash: string
          mode: string
          pricing_file_id: string
          prompt_version: string
          stats: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          files?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          input_hash: string
          mode: string
          pricing_file_id: string
          prompt_version: string
          stats?: NonNullable<Json>
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          files?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          input_hash?: string
          mode?: string
          pricing_file_id?: string
          prompt_version?: string
          stats?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tender_read_runs_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_read_runs_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "tender_read_runs_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "tender_read_runs_pricing_file_id_fkey"
            columns: ["pricing_file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      tender_reader_settings: {
        Row: {
          id: boolean
          mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      tenders: {
        Row: {
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          award_evidence: string | null
          below_300k_exception_approval_id: string | null
          contact_plan_ready: boolean
          contractor_award_date: string | null
          contractor_award_evidence: string | null
          conversion_reason: string | null
          converted_opportunity_id: string | null
          created_at: string
          created_by: string | null
          estimated_project_value: number | null
          estimated_signage_value: number | null
          expected_award_date: string | null
          extra_data: Json | null
          id: string
          is_watchlisted: boolean
          main_contractor_confirmed: boolean
          main_contractor_id: string | null
          next_follow_up_date: string | null
          package_not_closed: boolean
          project_id: string | null
          project_stage_suitable: boolean
          signage_package_status: Database["public"]["Enums"]["signage_package_status"]
          signage_potential:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source: string | null
          tender_name: string
          tender_owner_id: string | null
          tender_priority_classification:
            | Database["public"]["Enums"]["priority_tier"]
            | null
          tender_stage: Database["public"]["Enums"]["tender_stage"]
          tender_subtype: string | null
          updated_at: string
          winning_contractor_id: string | null
          winning_contractor_name: string | null
        }
        ComputedFields: never
        Insert: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          award_evidence?: string | null
          below_300k_exception_approval_id?: string | null
          contact_plan_ready?: boolean
          contractor_award_date?: string | null
          contractor_award_evidence?: string | null
          conversion_reason?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          estimated_project_value?: number | null
          estimated_signage_value?: number | null
          expected_award_date?: string | null
          extra_data?: Json | null
          id?: string
          is_watchlisted?: boolean
          main_contractor_confirmed?: boolean
          main_contractor_id?: string | null
          next_follow_up_date?: string | null
          package_not_closed?: boolean
          project_id?: string | null
          project_stage_suitable?: boolean
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string | null
          tender_name: string
          tender_owner_id?: string | null
          tender_priority_classification?:
            | Database["public"]["Enums"]["priority_tier"]
            | null
          tender_stage?: Database["public"]["Enums"]["tender_stage"]
          tender_subtype?: string | null
          updated_at?: string
          winning_contractor_id?: string | null
          winning_contractor_name?: string | null
        }
        Update: {
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          award_evidence?: string | null
          below_300k_exception_approval_id?: string | null
          contact_plan_ready?: boolean
          contractor_award_date?: string | null
          contractor_award_evidence?: string | null
          conversion_reason?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          estimated_project_value?: number | null
          estimated_signage_value?: number | null
          expected_award_date?: string | null
          extra_data?: Json | null
          id?: string
          is_watchlisted?: boolean
          main_contractor_confirmed?: boolean
          main_contractor_id?: string | null
          next_follow_up_date?: string | null
          package_not_closed?: boolean
          project_id?: string | null
          project_stage_suitable?: boolean
          signage_package_status?: Database["public"]["Enums"]["signage_package_status"]
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string | null
          tender_name?: string
          tender_owner_id?: string | null
          tender_priority_classification?:
            | Database["public"]["Enums"]["priority_tier"]
            | null
          tender_stage?: Database["public"]["Enums"]["tender_stage"]
          tender_subtype?: string | null
          updated_at?: string
          winning_contractor_id?: string | null
          winning_contractor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenders_below_300k_exception_approval_id_fkey"
            columns: ["below_300k_exception_approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_converted_opportunity_id_fkey"
            columns: ["converted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_converted_opportunity_id_fkey"
            columns: ["converted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_main_contractor_id_fkey"
            columns: ["main_contractor_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_winning_contractor_id_fkey"
            columns: ["winning_contractor_id"]
            isOneToOne: false
            referencedRelation: "companies"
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
      vendors: {
        Row: {
          city: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          id: string
          lead_time: string | null
          materials: string | null
          name: string
          name_normalized: string | null
          portal_url: string | null
          previous_projects: string | null
          qualification_files: string | null
          quality_level: string | null
          scope: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_time?: string | null
          materials?: string | null
          name: string
          name_normalized?: never
          portal_url?: string | null
          previous_projects?: string | null
          qualification_files?: string | null
          quality_level?: string | null
          scope?: string | null
          updated_at?: string
        }
        Update: {
          city?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_time?: string | null
          materials?: string | null
          name?: string
          name_normalized?: never
          portal_url?: string | null
          previous_projects?: string | null
          qualification_files?: string | null
          quality_level?: string | null
          scope?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      vendors_private: {
        Row: {
          id: string
          internal_notes: string | null
          internal_rating: number | null
          reference_prices: string | null
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          internal_notes?: string | null
          internal_rating?: number | null
          reference_prices?: string | null
          vendor_id: string
        }
        Update: {
          id?: string
          internal_notes?: string | null
          internal_rating?: number | null
          reference_prices?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendors_private_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendors_private_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      ai_advice_queue: {
        Row: {
          agent_key: string | null
          confidence: number | null
          created_at: string | null
          days_open: number | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          entity_id: string | null
          entity_type: string | null
          id: string | null
          missing_data: string[] | null
          rationale: string | null
          recommendation: string | null
          severity: string | null
          status: string | null
          suggested_action: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          agent_key?: string | null
          confidence?: number | null
          created_at?: string | null
          days_open?: never
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string | null
          missing_data?: string[] | null
          rationale?: string | null
          recommendation?: string | null
          severity?: string | null
          status?: string | null
          suggested_action?: string | null
          title?: string | null
        }
        Update: {
          agent_key?: string | null
          confidence?: number | null
          created_at?: string | null
          days_open?: never
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string | null
          missing_data?: string[] | null
          rationale?: string | null
          recommendation?: string | null
          severity?: string | null
          status?: string | null
          suggested_action?: string | null
          title?: string | null
        }
        Relationships: []
      }
      ai_knowledge_catalog: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          chunk_count: number | null
          content_hash: string | null
          id: string | null
          indexed_at: string | null
          is_current: boolean | null
          source_id: string | null
          source_type: string | null
          source_updated_at: string | null
          status: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          chunk_count?: number | null
          content_hash?: string | null
          id?: string | null
          indexed_at?: string | null
          is_current?: never
          source_id?: string | null
          source_type?: string | null
          source_updated_at?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          chunk_count?: number | null
          content_hash?: string | null
          id?: string | null
          indexed_at?: string | null
          is_current?: never
          source_id?: string | null
          source_type?: string | null
          source_updated_at?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      analytics_scope_opportunities: {
        Row: {
          action_priority: Database["public"]["Enums"]["priority_tier"] | null
          action_required: boolean | null
          agent_reasoning: string | null
          agent_recommendation:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          client: string | null
          commercial_handoff_at: string | null
          commercial_handoff_by: string | null
          commercial_handoff_note: string | null
          commercial_handoff_status: string | null
          company_id: string | null
          contract_received_date: string | null
          contract_reference_number: string | null
          contract_signed_date: string | null
          contract_value: number | null
          contractor_decision_maker: string | null
          created_at: string | null
          created_by: string | null
          currency: string | null
          estimated_value_max: number | null
          estimated_value_min: number | null
          evidence_count: number | null
          exclusion_reason:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date: string | null
          extra_data: Json | null
          flow_type: Database["public"]["Enums"]["flow_type"] | null
          handover_status: Database["public"]["Enums"]["handover_status"] | null
          hold_reason: string | null
          hold_review_date: string | null
          human_probability_at: string | null
          human_probability_by: string | null
          human_probability_reason: string | null
          human_win_probability: number | null
          id: string | null
          last_activity_at: string | null
          location: string | null
          loss_notes: string | null
          loss_reason: string | null
          lost_at: string | null
          lost_at_stage: string | null
          lost_to_competitor: string | null
          main_contractor: string | null
          main_contractor_confirmed: boolean | null
          main_contractor_id: string | null
          management_review_reason: string | null
          next_action: string | null
          next_action_due: string | null
          owner_id: string | null
          package_budget_confirmed: boolean | null
          person_in_charge_id: string | null
          person_in_charge_note: string | null
          pipeline_step: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status: string | null
          project_id: string | null
          project_name: string | null
          project_stage: Database["public"]["Enums"]["project_stage"] | null
          quotation_value: number | null
          sales_stage: Database["public"]["Enums"]["sales_stage"] | null
          score: number | null
          score_confidence:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override: boolean | null
          score_missing_data: string[] | null
          score_override_reason: string | null
          score_reasons: string[] | null
          score_recommended_action: string | null
          score_risk_flags: string[] | null
          score_tier:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at: string | null
          scored_by: string | null
          sector: string | null
          signage_package_confidence:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          signage_package_status:
            | Database["public"]["Enums"]["signage_package_status"]
            | null
          source_confidence:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source_tender_id: string | null
          stage: Database["public"]["Enums"]["opportunity_stage"] | null
          strategic_value: string | null
          technical_notes: string | null
          tier: Database["public"]["Enums"]["priority_tier"] | null
          updated_at: string | null
          verbal_award_contact_name: string | null
          verbal_award_contact_title: string | null
          verbal_award_date: string | null
          verbal_award_evidence: string | null
          verbal_award_method: string | null
          win_confidence: Database["public"]["Enums"]["win_confidence"] | null
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_priority?: Database["public"]["Enums"]["priority_tier"] | null
          action_required?: boolean | null
          agent_reasoning?: string | null
          agent_recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          client?: string | null
          commercial_handoff_at?: string | null
          commercial_handoff_by?: string | null
          commercial_handoff_note?: string | null
          commercial_handoff_status?: string | null
          company_id?: string | null
          contract_received_date?: string | null
          contract_reference_number?: string | null
          contract_signed_date?: string | null
          contract_value?: number | null
          contractor_decision_maker?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          estimated_value_max?: number | null
          estimated_value_min?: number | null
          evidence_count?: number | null
          exclusion_reason?:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date?: string | null
          extra_data?: Json | null
          flow_type?: Database["public"]["Enums"]["flow_type"] | null
          handover_status?:
            | Database["public"]["Enums"]["handover_status"]
            | null
          hold_reason?: string | null
          hold_review_date?: string | null
          human_probability_at?: string | null
          human_probability_by?: string | null
          human_probability_reason?: string | null
          human_win_probability?: number | null
          id?: string | null
          last_activity_at?: string | null
          location?: string | null
          loss_notes?: string | null
          loss_reason?: string | null
          lost_at?: string | null
          lost_at_stage?: string | null
          lost_to_competitor?: string | null
          main_contractor?: string | null
          main_contractor_confirmed?: boolean | null
          main_contractor_id?: string | null
          management_review_reason?: string | null
          next_action?: string | null
          next_action_due?: string | null
          owner_id?: string | null
          package_budget_confirmed?: boolean | null
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          pipeline_step?: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status?: string | null
          project_id?: string | null
          project_name?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
          quotation_value?: number | null
          sales_stage?: Database["public"]["Enums"]["sales_stage"] | null
          score?: number | null
          score_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override?: boolean | null
          score_missing_data?: string[] | null
          score_override_reason?: string | null
          score_reasons?: string[] | null
          score_recommended_action?: string | null
          score_risk_flags?: string[] | null
          score_tier?:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at?: string | null
          scored_by?: string | null
          sector?: string | null
          signage_package_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          signage_package_status?:
            | Database["public"]["Enums"]["signage_package_status"]
            | null
          source_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source_tender_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"] | null
          strategic_value?: string | null
          technical_notes?: string | null
          tier?: Database["public"]["Enums"]["priority_tier"] | null
          updated_at?: string | null
          verbal_award_contact_name?: string | null
          verbal_award_contact_title?: string | null
          verbal_award_date?: string | null
          verbal_award_evidence?: string | null
          verbal_award_method?: string | null
          win_confidence?: Database["public"]["Enums"]["win_confidence"] | null
          won_at?: string | null
        }
        Update: {
          action_priority?: Database["public"]["Enums"]["priority_tier"] | null
          action_required?: boolean | null
          agent_reasoning?: string | null
          agent_recommendation?:
            | Database["public"]["Enums"]["approval_recommendation"]
            | null
          client?: string | null
          commercial_handoff_at?: string | null
          commercial_handoff_by?: string | null
          commercial_handoff_note?: string | null
          commercial_handoff_status?: string | null
          company_id?: string | null
          contract_received_date?: string | null
          contract_reference_number?: string | null
          contract_signed_date?: string | null
          contract_value?: number | null
          contractor_decision_maker?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          estimated_value_max?: number | null
          estimated_value_min?: number | null
          evidence_count?: number | null
          exclusion_reason?:
            | Database["public"]["Enums"]["exclusion_reason"]
            | null
          expected_contract_date?: string | null
          extra_data?: Json | null
          flow_type?: Database["public"]["Enums"]["flow_type"] | null
          handover_status?:
            | Database["public"]["Enums"]["handover_status"]
            | null
          hold_reason?: string | null
          hold_review_date?: string | null
          human_probability_at?: string | null
          human_probability_by?: string | null
          human_probability_reason?: string | null
          human_win_probability?: number | null
          id?: string | null
          last_activity_at?: string | null
          location?: string | null
          loss_notes?: string | null
          loss_reason?: string | null
          lost_at?: string | null
          lost_at_stage?: string | null
          lost_to_competitor?: string | null
          main_contractor?: string | null
          main_contractor_confirmed?: boolean | null
          main_contractor_id?: string | null
          management_review_reason?: string | null
          next_action?: string | null
          next_action_due?: string | null
          owner_id?: string | null
          package_budget_confirmed?: boolean | null
          person_in_charge_id?: string | null
          person_in_charge_note?: string | null
          pipeline_step?: Database["public"]["Enums"]["pipeline_step"] | null
          prequalification_status?: string | null
          project_id?: string | null
          project_name?: string | null
          project_stage?: Database["public"]["Enums"]["project_stage"] | null
          quotation_value?: number | null
          sales_stage?: Database["public"]["Enums"]["sales_stage"] | null
          score?: number | null
          score_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          score_manual_override?: boolean | null
          score_missing_data?: string[] | null
          score_override_reason?: string | null
          score_reasons?: string[] | null
          score_recommended_action?: string | null
          score_risk_flags?: string[] | null
          score_tier?:
            | Database["public"]["Enums"]["opportunity_score_tier"]
            | null
          scored_at?: string | null
          scored_by?: string | null
          sector?: string | null
          signage_package_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          signage_package_status?:
            | Database["public"]["Enums"]["signage_package_status"]
            | null
          source_confidence?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source_tender_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"] | null
          strategic_value?: string | null
          technical_notes?: string | null
          tier?: Database["public"]["Enums"]["priority_tier"] | null
          updated_at?: string | null
          verbal_award_contact_name?: string | null
          verbal_award_contact_title?: string | null
          verbal_award_date?: string | null
          verbal_award_evidence?: string | null
          verbal_award_method?: string | null
          win_confidence?: Database["public"]["Enums"]["win_confidence"] | null
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_main_contractor_id_fkey"
            columns: ["main_contractor_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_source_tender_id_fkey"
            columns: ["source_tender_id"]
            isOneToOne: false
            referencedRelation: "tenders"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_health: {
        Row: {
          hours_since_last: number | null
          last_error: string | null
          last_finished_at: string | null
          last_started_at: string | null
          looks_stalled: boolean | null
          runs_with_errors: number | null
          trigger: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      board_quotation_pulse: {
        Row: {
          id: string | null
          status: Database["public"]["Enums"]["quotation_status"] | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          status?: Database["public"]["Enums"]["quotation_status"] | null
          valid_until?: string | null
        }
        Update: {
          id?: string | null
          status?: Database["public"]["Enums"]["quotation_status"] | null
          valid_until?: string | null
        }
        Relationships: []
      }
      boq_cost_totals: {
        Row: {
          boq_id: string | null
          cost_total: number | null
          lines_cost_total: number | null
          lines_selling_total: number | null
          related_opportunity_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_item_costs: {
        Row: {
          boq_id: string | null
          cost_estimate: number | null
          id: string | null
          margin_pct: number | null
          margin_value: number | null
          quantity: number | null
          selling_price: number | null
          sign_type: string | null
          sort_order: number | null
          unit_rate: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_cost_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_sales_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_items_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boqs"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_line_costs: {
        Row: {
          id: string | null
          line_number: number | null
          line_total: number | null
          margin_pct: number | null
          margin_value: number | null
          quantity: number | null
          revision_id: string | null
          selling_price: number | null
          sign_type: string | null
          unit: string | null
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          line_number?: number | null
          line_total?: number | null
          margin_pct?: never
          margin_value?: never
          quantity?: number | null
          revision_id?: string | null
          selling_price?: number | null
          sign_type?: string | null
          unit?: string | null
          unit_price?: number | null
        }
        Update: {
          id?: string | null
          line_number?: number | null
          line_total?: number | null
          margin_pct?: never
          margin_value?: never
          quantity?: number | null
          revision_id?: string | null
          selling_price?: number | null
          sign_type?: string | null
          unit?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_revision_sales_totals: {
        Row: {
          boq_id: string | null
          frozen_at: string | null
          is_current: boolean | null
          line_count: number | null
          revision_id: string | null
          revision_number: number | null
          selling_total: number | null
          source_type: Database["public"]["Enums"]["boq_source_type"] | null
          status: Database["public"]["Enums"]["boq_revision_status"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_cost_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boq_sales_totals"
            referencedColumns: ["boq_id"]
          },
          {
            foreignKeyName: "boq_revisions_boq_id_fkey"
            columns: ["boq_id"]
            isOneToOne: false
            referencedRelation: "boqs"
            referencedColumns: ["id"]
          },
        ]
      }
      boq_sales_totals: {
        Row: {
          boq_id: string | null
          currency: string | null
          line_count: number | null
          related_opportunity_id: string | null
          selling_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_review_queue: {
        Row: {
          awaiting: string | null
          boq_revision_id: string | null
          commercial_reviewed_at: string | null
          days_waiting: number | null
          estimation_id: string | null
          finance_reviewed_at: string | null
          internal_price_id: string | null
          proposed_at: string | null
          related_opportunity_id: string | null
          status: Database["public"]["Enums"]["internal_price_status"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boqs_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimation_cost_reconciliation"
            referencedColumns: ["estimation_id"]
          },
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimations"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_log: {
        Row: {
          company_id: string | null
          contact_id: string | null
          created_at: string | null
          created_by: string | null
          id: string | null
          kind: string | null
          occurred_at: string | null
          opportunity_id: string | null
          owner_id: string | null
          source: string | null
          state: string | null
          summary: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      contract_billing_summary: {
        Row: {
          amount_not_invoiced: number | null
          contract_id: string | null
          contract_value: number | null
          dues_not_invoiced: number | null
          invoiced_excl_vat: number | null
          invoiced_incl_vat: number | null
          late_outstanding: number | null
          left_to_invoice: number | null
          opportunity_id: string | null
          outstanding: number | null
          received: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_certification_summary: {
        Row: {
          awaiting_certification: number | null
          certified: number | null
          contract_id: string | null
          cut: number | null
          received: number | null
          submitted: number | null
          to_collect: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_execution_summary: {
        Row: {
          contract_id: string | null
          contract_value: number | null
          executed_recorded: boolean | null
          executed_value: number | null
          opportunity_id: string | null
          shortfall: number | null
          variations_value: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_payment_schedule: {
        Row: {
          amount: number | null
          amount_due: number | null
          contract_id: string | null
          expected_on: string | null
          expected_on_adjusted: string | null
          kind: string | null
          label: string | null
          next_due_on: string | null
          payment_id: string | null
          pct: number | null
          position: number | null
          share_due: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_profit: {
        Row: {
          actual_cost_recorded: number | null
          cash_out_paid: number | null
          cash_out_planned: number | null
          contract_id: string | null
          executed_value: number | null
          expected_cost: number | null
          financing_cost: number | null
          gross_profit_expected: number | null
          gross_profit_planned: number | null
          late_outstanding: number | null
          net_profit: number | null
          opportunity_id: string | null
          outstanding: number | null
          planned_cost: number | null
          project_code: string | null
          project_name: string | null
          received: number | null
          sold: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_receivables: {
        Row: {
          amount_excl_vat: number | null
          contract_id: string | null
          days_late: number | null
          due_on: string | null
          invoice_date: string | null
          invoice_id: string | null
          invoice_number: string | null
          opportunity_id: string | null
          outstanding: number | null
          received: number | null
          tier: number | null
          total_incl_vat: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "contract_invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      conversion_summary: {
        Row: {
          avg_days_to_win: number | null
          lost: number | null
          open_deals: number | null
          owner_id: string | null
          total_deals: number | null
          win_rate_pct: number | null
          won: number | null
          won_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      data_sync_review: {
        Row: {
          action: string | null
          client: string | null
          detail: Json | null
          file_status: string | null
          opportunity_id: string | null
          project: string | null
          reason: string | null
          row_id: number | null
          row_no: number | null
          run_id: string | null
          sales_code: string | null
          sheet: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          client?: never
          detail?: Json | null
          file_status?: never
          opportunity_id?: string | null
          project?: never
          reason?: never
          row_id?: number | null
          row_no?: number | null
          run_id?: string | null
          sales_code?: never
          sheet?: string | null
        }
        Update: {
          action?: string | null
          client?: never
          detail?: Json | null
          file_status?: never
          opportunity_id?: string | null
          project?: never
          reason?: never
          row_id?: number | null
          row_no?: number | null
          run_id?: string | null
          sales_code?: never
          sheet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_sync_rows_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_sync_rows_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_sync_rows_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "data_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      document_backfill_status: {
        Row: {
          active_links: number | null
          derived_path: string | null
          now_registered: boolean | null
          outcome: string | null
          raw_value: string | null
          reason: string | null
          record_id: string | null
          reported_at: string | null
          source_column: string | null
          source_table: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      estimation_cost_reconciliation: {
        Row: {
          boq_revision_id: string | null
          cost_basis: number | null
          estimation_id: string | null
          installation_cost: number | null
          overhead_pct: number | null
          selected_lines: number | null
          supplier_cost: number | null
          typed_cost_total: number | null
          typed_vs_supplier_pct: number | null
          wastage_pct: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_promotion_queue: {
        Row: {
          amount_excl_vat: number | null
          archive_amount: number | null
          client_name_raw: string | null
          company_id: string | null
          missing_mappings: string[] | null
          owner_label: string | null
          owner_prefix: string | null
          owner_user_id: string | null
          project_name: string | null
          project_name_raw: string | null
          promoted_at: string | null
          promoted_opportunity_id: string | null
          request_id: string | null
          requested_at: string | null
          reviewed_at: string | null
          row_id: string | null
          sales_code_raw: string | null
          status:
            | Database["public"]["Enums"]["historical_promotion_status"]
            | null
          status_canonical: string | null
          status_raw: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "historical_promotion_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_followup_conflicts: {
        Row: {
          amount_excl_vat: number | null
          client_name_raw: string | null
          conflict: string | null
          date_submitted: string | null
          follow_up_raw: string | null
          project_name_raw: string | null
          row_id: string | null
          row_number: number | null
          sales_code_raw: string | null
          status_raw: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "historical_sales_mapped_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: true
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_promotion_status: {
        Row: {
          amount_excl_vat: number | null
          client_name_raw: string | null
          collision_class: string | null
          is_live_in_crm: boolean | null
          project_name_raw: string | null
          promoted_at: string | null
          promoted_opportunity_id: string | null
          promoted_quotation_id: string | null
          promotion_request_id: string | null
          promotion_status: string | null
          row_id: string | null
          row_number: number | null
          sales_code_raw: string | null
          status_raw: string | null
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: true
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_quality: {
        Row: {
          amounts_absent: number | null
          amounts_unparsed: number | null
          batch_id: string | null
          codes_placeholder: number | null
          codes_unparsed: number | null
          companies_unmatched: number | null
          owners_legacy_only: number | null
          revisions: number | null
          route_unknown: number | null
          statuses_needing_decision: number | null
          submission_dates_missing: number | null
          total_amount_excl_vat: number | null
          total_rows: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "historical_sales_mapped_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sales_search: {
        Row: {
          amount: number | null
          base_code: string | null
          batch_id: string | null
          client: string | null
          collision_class: string | null
          company_id: string | null
          company_matched: boolean | null
          contact_designation: string | null
          contact_name: string | null
          currency: string | null
          date_received: string | null
          date_submitted: string | null
          email_subject: string | null
          existing_opportunity_ids: string[] | null
          follow_up: string | null
          last_update_note: string | null
          location: string | null
          owner: string | null
          owner_prefix: string | null
          owner_user_id: string | null
          project: string | null
          promoted_opportunity_id: string | null
          promoted_quotation_id: string | null
          promotion_status: string | null
          revision_no: number | null
          route: string | null
          row_id: string | null
          row_number: number | null
          sales_code: string | null
          search_text: string | null
          status: string | null
          status_canonical: string | null
          update_log: string | null
          variant: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_promotion_requests_promoted_quotation_id_fkey"
            columns: ["promoted_quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "historical_sales_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_sales_mapped_row_id_fkey"
            columns: ["row_id"]
            isOneToOne: true
            referencedRelation: "historical_sales_rows"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_price_summary: {
        Row: {
          boq_revision_id: string | null
          commercial_reviewed_at: string | null
          commercial_reviewed_by: string | null
          cost_total: number | null
          estimation_id: string | null
          finance_reviewed_at: string | null
          finance_reviewed_by: string | null
          gm_decided_at: string | null
          gm_decided_by: string | null
          id: string | null
          installation_cost: number | null
          margin_percentage: number | null
          margin_value: number | null
          overhead_pct: number | null
          proposed_at: string | null
          proposed_by: string | null
          proposed_price: number | null
          return_reason: string | null
          status: Database["public"]["Enums"]["internal_price_status"] | null
          wastage_pct: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "estimations_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimation_cost_reconciliation"
            referencedColumns: ["estimation_id"]
          },
          {
            foreignKeyName: "internal_prices_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_duplicate_candidates: {
        Row: {
          already_linked: boolean | null
          dedupe_key: string | null
          lead_count: number | null
          lead_ids: string[] | null
          project_names: string[] | null
          sources: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      lead_review_queue: {
        Row: {
          created_at: string | null
          days_waiting: number | null
          estimated_value: number | null
          has_duplicate_candidates: boolean | null
          id: string | null
          is_marked_duplicate: boolean | null
          lead_score: number | null
          lead_stage: Database["public"]["Enums"]["lead_stage"] | null
          location: string | null
          main_contractor_guess: string | null
          owner_id: string | null
          project_name: string | null
          reviewed: boolean | null
          signage_potential:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source: string | null
          source_approved: boolean | null
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          days_waiting?: never
          estimated_value?: number | null
          has_duplicate_candidates?: never
          id?: string | null
          is_marked_duplicate?: never
          lead_score?: number | null
          lead_stage?: Database["public"]["Enums"]["lead_stage"] | null
          location?: string | null
          main_contractor_guess?: string | null
          owner_id?: string | null
          project_name?: string | null
          reviewed?: never
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string | null
          source_approved?: never
          source_url?: string | null
        }
        Update: {
          created_at?: string | null
          days_waiting?: never
          estimated_value?: number | null
          has_duplicate_candidates?: never
          id?: string | null
          is_marked_duplicate?: never
          lead_score?: number | null
          lead_stage?: Database["public"]["Enums"]["lead_stage"] | null
          location?: string | null
          main_contractor_guess?: string | null
          owner_id?: string | null
          project_name?: string | null
          reviewed?: never
          signage_potential?:
            | Database["public"]["Enums"]["confidence_level"]
            | null
          source?: string | null
          source_approved?: never
          source_url?: string | null
        }
        Relationships: []
      }
      ledger_allocatable: {
        Row: {
          account_code: string | null
          account_name: string | null
          cost_center: string | null
          credit: number | null
          debit: number | null
          doc: string | null
          entry_date: string | null
          entry_no: number | null
          line_key: string | null
          memo: string | null
          mgmt_class: string | null
          needs_review: boolean | null
          party: string | null
          project_code: string | null
          source: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ledger_journal_lines_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
        ]
      }
      ledger_current_lines: {
        Row: {
          account_code: string | null
          credit: number | null
          debit: number | null
          doc: string | null
          entry_date: string | null
          entry_no: number | null
          id: string | null
          is_opening: boolean | null
          line_key: string | null
          memo: string | null
          run_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ledger_journal_lines_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "ledger_journal_lines_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ledger_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_effective_lines: {
        Row: {
          account_code: string | null
          credit: number | null
          debit: number | null
          doc: string | null
          entry_date: string | null
          entry_no: number | null
          id: string | null
          is_opening: boolean | null
          line_key: string | null
          memo: string | null
          run_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ledger_journal_lines_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "ledger_journal_lines_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ledger_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      loss_analysis: {
        Row: {
          deals: number | null
          loss_reason: string | null
          lost_at_stage: string | null
          lost_to_a_named_competitor: number | null
          lost_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      opportunity_next_action: {
        Row: {
          days_until_due: number | null
          description: string | null
          due_date: string | null
          is_overdue: boolean | null
          opportunity_id: string | null
          owner_id: string | null
          source: string | null
          source_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      overdue_commitments: {
        Row: {
          company_id: string | null
          days_overdue: number | null
          description: string | null
          direction: Database["public"]["Enums"]["commitment_direction"] | null
          due_date: string | null
          id: string | null
          opportunity_id: string | null
          owner_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          days_overdue?: never
          description?: string | null
          direction?: Database["public"]["Enums"]["commitment_direction"] | null
          due_date?: string | null
          id?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
        }
        Update: {
          company_id?: string | null
          days_overdue?: never
          description?: string | null
          direction?: Database["public"]["Enums"]["commitment_direction"] | null
          due_date?: string | null
          id?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commitments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_by_stage: {
        Row: {
          average_deal: number | null
          deals: number | null
          my_deals: number | null
          no_engagement_history: number | null
          pipeline_value: number | null
          sales_stage: Database["public"]["Enums"]["sales_stage"] | null
          stalled: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      price_book_vocabulary: {
        Row: {
          word: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      pricing_file_cost_notes: {
        Row: {
          actor_id: string | null
          cost_note: string | null
          created_at: string | null
          file_id: string | null
          from_state: Database["public"]["Enums"]["pricing_file_state"] | null
          id: string | null
          to_state: Database["public"]["Enums"]["pricing_file_state"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_queue"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["file_id"]
          },
          {
            foreignKeyName: "pricing_file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_totals"
            referencedColumns: ["file_id"]
          },
        ]
      }
      pricing_file_transitions: {
        Row: {
          from_state: Database["public"]["Enums"]["pricing_file_state"] | null
          to_state: Database["public"]["Enums"]["pricing_file_state"] | null
          who: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      pricing_queue: {
        Row: {
          boq_revision_id: string | null
          closed_reason: string | null
          contract_value: number | null
          created_at: string | null
          due_at: string | null
          estimated_value_max: number | null
          estimation_id: string | null
          file_id: string | null
          internal_price_id: string | null
          needs_info_due: string | null
          needs_info_items: string[] | null
          opportunity_id: string | null
          owner_id: string | null
          project_code: string | null
          project_name: string | null
          quotation_value: number | null
          state: Database["public"]["Enums"]["pricing_file_state"] | null
          state_changed_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pricing_files_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "pricing_files_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimation_cost_reconciliation"
            referencedColumns: ["estimation_id"]
          },
          {
            foreignKeyName: "pricing_files_estimation_id_fkey"
            columns: ["estimation_id"]
            isOneToOne: false
            referencedRelation: "estimations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "commercial_review_queue"
            referencedColumns: ["internal_price_id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_price_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_internal_price_id_fkey"
            columns: ["internal_price_id"]
            isOneToOne: false
            referencedRelation: "internal_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_billing_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_execution_summary"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contract_profit"
            referencedColumns: ["contract_id"]
          },
          {
            foreignKeyName: "pricing_files_variation_contract_id_fkey"
            columns: ["variation_contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_selling_grid: {
        Row: {
          alternate_spec: string | null
          boq_line_id: string | null
          built_cost: number | null
          built_selling_price: number | null
          currency_mismatch: boolean | null
          default_margin_pct: number | null
          description: string | null
          extras_alloc: number | null
          extras_total: number | null
          file_id: string | null
          has_screen: boolean | null
          install_basis: string | null
          install_type: Database["public"]["Enums"]["install_type"] | null
          installation: number | null
          line_cost: number | null
          line_margin_pct: number | null
          line_number: number | null
          logistics_alloc: number | null
          logistics_total: number | null
          margin_pct: number | null
          materials: number | null
          overhead_pct: number | null
          quantity: number | null
          quotes_count: number | null
          screen_price_missing: boolean | null
          selling_price: number | null
          sign_type: string | null
          supplier_quote_line_id: string | null
          typed_selling_price: number | null
          unit: string | null
          unit_cost: number | null
          unit_cost_with_screen: number | null
          unpriced: boolean | null
          use_screen_price: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      pricing_selling_totals: {
        Row: {
          below_floor: boolean | null
          extras_total: number | null
          file_id: string | null
          floor_pct: number | null
          installation_total: number | null
          line_count: number | null
          logistics_total: number | null
          margin_pct: number | null
          margin_value: number | null
          materials_total: number | null
          multi_quote_lines: number | null
          non_sar_lines: number | null
          overhead_pct: number | null
          screen_price_missing_lines: number | null
          total_cost: number | null
          total_selling: number | null
          unpriced_lines: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      quotation_current_revision: {
        Row: {
          approved_at: string | null
          currency: string | null
          issued_at: string | null
          quotation_id: string | null
          quote_number: string | null
          related_opportunity_id: string | null
          revision_id: string | null
          revision_number: number | null
          status:
            | Database["public"]["Enums"]["quotation_revision_status"]
            | null
          submitted_at: string | null
          subtotal_excl_vat: number | null
          total_incl_vat: number | null
          valid_until: string | null
          vat_amount: number | null
          vat_rate: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "quotation_revisions_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "board_quotation_pulse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_revisions_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "analytics_scope_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_related_opportunity_id_fkey"
            columns: ["related_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_forecast: {
        Row: {
          deals: number | null
          forecast_month: string | null
          gross_value: number | null
          owner_id: string | null
          undated_deals: number | null
          unweighted_deals: number | null
          weighted_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      sla_breaches: {
        Row: {
          days_overdue: number | null
          detail: string | null
          opportunity_id: string | null
          owner_id: string | null
          record_id: string | null
          subject: Database["public"]["Enums"]["sla_subject"] | null
          threshold_days: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      supplier_comparison: {
        Row: {
          average_unit_cost: number | null
          boq_line_id: string | null
          has_selection: boolean | null
          highest_unit_cost: number | null
          lowest_unit_cost: number | null
          quotes_received: number | null
          revision_id: string | null
          selected_unit_cost: number | null
          selected_vendor: string | null
          sign_type: string | null
          spread: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "boq_lines_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
        ]
      }
      supplier_quote_costs: {
        Row: {
          alternate_spec: string | null
          boq_line_id: string | null
          boq_revision_id: string | null
          currency: string | null
          id: string | null
          is_current: boolean | null
          is_selected: boolean | null
          lead_time_days: number | null
          line_cost: number | null
          quantity: number | null
          revision_number: number | null
          selected_at: string | null
          selected_by: string | null
          selection_note: string | null
          status: Database["public"]["Enums"]["supplier_quote_status"] | null
          supplier_quote_id: string | null
          unit_cost: number | null
          unit_cost_with_screen: number | null
          vendor_id: string | null
          vendor_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_line_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "boq_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_boq_line_id_fkey"
            columns: ["boq_line_id"]
            isOneToOne: false
            referencedRelation: "pricing_selling_grid"
            referencedColumns: ["boq_line_id"]
          },
          {
            foreignKeyName: "supplier_quote_lines_supplier_quote_id_fkey"
            columns: ["supplier_quote_id"]
            isOneToOne: false
            referencedRelation: "supplier_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revision_sales_totals"
            referencedColumns: ["revision_id"]
          },
          {
            foreignKeyName: "supplier_quotes_boq_revision_id_fkey"
            columns: ["boq_revision_id"]
            isOneToOne: false
            referencedRelation: "boq_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors_full"
            referencedColumns: ["id"]
          },
        ]
      }
      target_vs_actual: {
        Row: {
          attainment_pct: number | null
          period_end: string | null
          period_start: string | null
          period_type: Database["public"]["Enums"]["target_period"] | null
          pipeline_target: number | null
          quotation_target: number | null
          sales_target: number | null
          target_id: string | null
          user_id: string | null
          won_deals: number | null
          won_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      team_performance: {
        Row: {
          last_activity_at: string | null
          lost_deals: number | null
          open_deals: number | null
          open_value: number | null
          owner_id: string | null
          stalled_deals: number | null
          won_deals: number | null
          won_value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vendor_duplicate_candidates: {
        Row: {
          name_normalized: string | null
          vendor_count: number | null
          vendor_ids: string[] | null
          vendor_names: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      vendors_full: {
        Row: {
          city: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string | null
          created_by: string | null
          id: string | null
          internal_notes: string | null
          internal_rating: number | null
          lead_time: string | null
          materials: string | null
          name: string | null
          portal_url: string | null
          previous_projects: string | null
          quality_level: string | null
          reference_prices: string | null
          scope: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _boq_column_name_ok: {
        Args: { _defs: Json; _except?: string; _name: string }
        Returns: string
      }
      _boq_columns_target: { Args: { _file_id: string }; Returns: string }
      _boq_line_match_key: {
        Args: { _description: string; _dimensions: string; _sign_type: string }
        Returns: string
      }
      _contract_add_due: {
        Args: {
          _approval_id: string
          _event_on: string
          _payment_id: string
          _share: number
        }
        Returns: {
          amount: number
          approval_id: string | null
          contract_id: string
          created_at: string
          due_on: string
          event_on: string
          id: string
          payment_id: string
          share_pct: number
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "contract_dues"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _contract_costs_load: { Args: { _contract_id: string }; Returns: number }
      _contract_terms_writing: {
        Args: { _contract_id: string }
        Returns: boolean
      }
      _data_sync_company: {
        Args: { _name: string; _run_id: string }
        Returns: string
      }
      _data_sync_opp_code: { Args: { _extra: Json }; Returns: string }
      _data_sync_restore_extra: {
        Args: { _before: Json; _cur: Json; _keys: string[] }
        Returns: Json
      }
      _data_sync_target_stage: {
        Args: { _as_of: string; _received: string; _status: string }
        Returns: string
      }
      _is_finance_manager: { Args: { _user_id: string }; Returns: boolean }
      _opportunity_quote_group: {
        Args: { _extra: Json; _id: string }
        Returns: string
      }
      _price_source_agent_open: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      _pricing_boq_line_problem: { Args: { _v: Json }; Returns: string[] }
      _pricing_expected_extras: {
        Args: { _file_id: string }
        Returns: {
          catalog_id: string
          default_rate: number
          line_id: string
        }[]
      }
      _pricing_express_unwind: {
        Args: {
          _actor: string
          _file: Omit<
            Database["public"]["Tables"]["pricing_files"]["Row"],
            Database["public"]["Tables"]["pricing_files"]["ComputedFields"]
          >
          _reason: string
          _to: Database["public"]["Enums"]["pricing_file_state"]
          _why: string
        }
        Returns: {
          boq_revision_id: string | null
          closed_reason: string | null
          created_at: string
          due_at: string | null
          estimation_id: string | null
          express_started_at: string | null
          express_started_by: string | null
          id: string
          internal_price_id: string | null
          lane: string
          needs_info_due: string | null
          needs_info_items: string[]
          opened_by: string | null
          opportunity_id: string
          rfq_id: string | null
          state: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at: string
          state_changed_by: string | null
          updated_at: string
          variation_accepted_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pricing_files"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _pricing_file_apply: {
        Args: {
          _actor: string
          _file: Omit<
            Database["public"]["Tables"]["pricing_files"]["Row"],
            Database["public"]["Tables"]["pricing_files"]["ComputedFields"]
          >
          _note: string
          _to: Database["public"]["Enums"]["pricing_file_state"]
        }
        Returns: {
          boq_revision_id: string | null
          closed_reason: string | null
          created_at: string
          due_at: string | null
          estimation_id: string | null
          express_started_at: string | null
          express_started_by: string | null
          id: string
          internal_price_id: string | null
          lane: string
          needs_info_due: string | null
          needs_info_items: string[]
          opened_by: string | null
          opportunity_id: string
          rfq_id: string | null
          state: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at: string
          state_changed_by: string | null
          updated_at: string
          variation_accepted_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pricing_files"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _pricing_file_assert_link: {
        Args: { _estimation_id: string; _file_id: string; _price_id: string }
        Returns: undefined
      }
      _pricing_file_link_price: {
        Args: { _estimation_id: string; _file_id: string; _price_id: string }
        Returns: {
          boq_revision_id: string | null
          closed_reason: string | null
          created_at: string
          due_at: string | null
          estimation_id: string | null
          express_started_at: string | null
          express_started_by: string | null
          id: string
          internal_price_id: string | null
          lane: string
          needs_info_due: string | null
          needs_info_items: string[]
          opened_by: string | null
          opportunity_id: string
          rfq_id: string | null
          state: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at: string
          state_changed_by: string | null
          updated_at: string
          variation_accepted_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pricing_files"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _pricing_file_open: {
        Args: { _actor: string; _opportunity_id: string; _rfq_id: string }
        Returns: {
          boq_revision_id: string | null
          closed_reason: string | null
          created_at: string
          due_at: string | null
          estimation_id: string | null
          express_started_at: string | null
          express_started_by: string | null
          id: string
          internal_price_id: string | null
          lane: string
          needs_info_due: string | null
          needs_info_items: string[]
          opened_by: string | null
          opportunity_id: string
          rfq_id: string | null
          state: Database["public"]["Enums"]["pricing_file_state"]
          state_changed_at: string
          state_changed_by: string | null
          updated_at: string
          variation_accepted_at: string | null
          variation_contract_id: string | null
          variation_number: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pricing_files"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _pricing_is_finance_manager: {
        Args: { _user_id: string }
        Returns: boolean
      }
      _pricing_price_file_state: {
        Args: { _internal_price_id: string }
        Returns: Database["public"]["Enums"]["pricing_file_state"]
      }
      _pricing_price_has_open_extras: {
        Args: { _internal_price_id: string }
        Returns: boolean
      }
      _pricing_price_has_open_extras_for_file: {
        Args: { _file_id: string }
        Returns: boolean
      }
      _pricing_quote_check_notice: {
        Args: { _file_id: string }
        Returns: string
      }
      _pricing_quote_issues: {
        Args: { _file_id: string }
        Returns: {
          boq_line_id: string
          boq_quantity: number
          issues: string[]
          line_number: number
          quoted_quantity: number
          sign_type: string
          spec_note: string
        }[]
      }
      _pricing_supplier_entry_open: {
        Args: { _revision_id: string }
        Returns: boolean
      }
      _pricing_supplier_num_ok: {
        Args: { _scale: number; _t: string; _whole: number }
        Returns: boolean
      }
      _pricing_today: { Args: Record<PropertyKey, never>; Returns: string }
      _supplier_account_has_verified_mfa: {
        Args: { _user_id: string }
        Returns: boolean
      }
      _supplier_account_manager: {
        Args: { _user_id: string }
        Returns: boolean
      }
      _supplier_account_vendor: { Args: { _user_id: string }; Returns: string }
      _supplier_invitation_editable: {
        Args: {
          _inv: Omit<
            Database["public"]["Tables"]["supplier_invitations"]["Row"],
            Database["public"]["Tables"]["supplier_invitations"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _supplier_invitation_for_session: {
        Args: { _invitation_id: string }
        Returns: {
          boq_revision_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          file_id: string
          id: string
          instructions: string | null
          opened_at: string | null
          project_code: string
          reply_by: string
          return_message: string | null
          sent_at: string
          sent_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          vendor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _supplier_invitation_for_vendor: {
        Args: { _invitation_id: string; _vendor_id: string }
        Returns: {
          boq_revision_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          file_id: string
          id: string
          instructions: string | null
          opened_at: string | null
          project_code: string
          reply_by: string
          return_message: string | null
          sent_at: string
          sent_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          vendor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _supplier_invitation_live: {
        Args: {
          _inv: Omit<
            Database["public"]["Tables"]["supplier_invitations"]["Row"],
            Database["public"]["Tables"]["supplier_invitations"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _supplier_invitation_read: {
        Args: {
          actor: string
          inv: Omit<
            Database["public"]["Tables"]["supplier_invitations"]["Row"],
            Database["public"]["Tables"]["supplier_invitations"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _supplier_link_hash: { Args: { _v: string }; Returns: string }
      _supplier_link_session_invitation: {
        Args: { _session: string }
        Returns: {
          boq_revision_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          file_id: string
          id: string
          instructions: string | null
          opened_at: string | null
          project_code: string
          reply_by: string
          return_message: string | null
          sent_at: string
          sent_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          vendor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _supplier_portal_file_checked: {
        Args: {
          _file_id: string
          _inv: Omit<
            Database["public"]["Tables"]["supplier_invitations"]["Row"],
            Database["public"]["Tables"]["supplier_invitations"]["ComputedFields"]
          >
        }
        Returns: {
          checksum: string | null
          display_name: string
          document_id: string
          id: string
          invitation_id: string
          mime_type: string | null
          object_updated_at: string | null
          object_version: string | null
          size_bytes: number | null
          storage_bucket: string
          storage_path: string
        }
        SetofOptions: {
          from: "*"
          to: "supplier_invitation_files"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _supplier_portal_file_location: {
        Args: {
          _file_id: string
          _invitation_id: string
          _supplier_user: string
        }
        Returns: Json
      }
      _supplier_portal_object_state: {
        Args: { _file_id: string }
        Returns: Json
      }
      _supplier_portal_status: {
        Args: {
          _inv: Omit<
            Database["public"]["Tables"]["supplier_invitations"]["Row"],
            Database["public"]["Tables"]["supplier_invitations"]["ComputedFields"]
          >
        }
        Returns: string
      }
      _supplier_session_vendor: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _supplier_submit_core: {
        Args: {
          _confirm_lang: string
          _invitation_id: string
          _lines: Json
          _terms: Json
          u: string
          v: string
        }
        Returns: Json
      }
      _tender_in_text: {
        Args: { _quote: string; _text_key: string }
        Returns: boolean
      }
      accept_legacy_ai_recommendation: { Args: { _id: string }; Returns: Json }
      add_business_days: {
        Args: { _from: string; _n: number }
        Returns: string
      }
      ai_feedback_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted: number
          agent_key: string
          rejected: number
          total: number
        }[]
      }
      ai_knowledge_source_current: {
        Args: { _at: string; _id: string; _type: string }
        Returns: boolean
      }
      ai_output_decide_own: {
        Args: { _decision: string; _id: string }
        Returns: undefined
      }
      ai_output_entity_still_owned: {
        Args: { _entity_id: string; _entity_type: string; _user_id: string }
        Returns: boolean
      }
      ai_pref_add: { Args: { _note: string }; Returns: string }
      ai_pref_delete: { Args: { _id: string }; Returns: undefined }
      approve_ai_daily_task: {
        Args: {
          _due: string
          _source_id: string
          _source_type: string
          _source_updated_at: string
          _title: string
        }
        Returns: Json
      }
      bind_email_conversation: {
        Args: { _activity_id: string; _opportunity_id: string }
        Returns: Json
      }
      board_sales_reps: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      boq_revision_is_frozen: {
        Args: { _revision_id: string }
        Returns: boolean
      }
      budget_approve: { Args: { _version: string }; Returns: undefined }
      budget_lines_save: {
        Args: { _lines: Json; _version: string }
        Returns: number
      }
      budget_return: {
        Args: { _reason: string; _version: string }
        Returns: undefined
      }
      budget_submit: { Args: { _version: string }; Returns: undefined }
      budget_version_create: {
        Args: { _kind: string; _reason: string; _year: number }
        Returns: string
      }
      budget_version_delete: { Args: { _id: string }; Returns: undefined }
      budget_vs_actual: {
        Args: { _from: string; _to: string; _version: string }
        Returns: {
          actual: number
          budget: number
          category: string
          line_item: string
          variance: number
          variance_pct: number
        }[]
      }
      can_access_import_batch: {
        Args: { _batch_uuid: string }
        Returns: boolean
      }
      can_approve_budget: { Args: { _uid: string }; Returns: boolean }
      can_approve_final_price: { Args: { _user_id: string }; Returns: boolean }
      can_approve_historical_promotion: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_decide_meeting_item: {
        Args: { _item_id: string; _user_id: string }
        Returns: boolean
      }
      can_edit_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      can_edit_project_budget: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      can_edit_rfq_number: { Args: { _user_id: string }; Returns: boolean }
      can_edit_total_value: { Args: { _user_id: string }; Returns: boolean }
      can_issue_quotation: { Args: { _user_id: string }; Returns: boolean }
      can_open_opportunity: {
        Args: { _opportunity_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_activity: {
        Args: {
          _company_id: string
          _created_by: string
          _opportunity_id: string
          _owner_id: string
          _rfq_id: string
          _tender_id: string
          _user_id: string
        }
        Returns: boolean
      }
      can_read_ai_knowledge_source: {
        Args: { _id: string; _type: string; _user: string }
        Returns: boolean
      }
      can_read_ai_recommendation: {
        Args: { _entity_id: string; _entity_type: string; _user_id: string }
        Returns: boolean
      }
      can_read_approval: {
        Args: {
          _assigned_approver: string
          _related_opportunity_id: string
          _requested_by: string
          _user_id: string
        }
        Returns: boolean
      }
      can_read_attachments: { Args: { _user_id: string }; Returns: boolean }
      can_read_boq: {
        Args: { _opportunity_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_boq_revision: {
        Args: { _revision_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_commercial_cost: { Args: { _user_id: string }; Returns: boolean }
      can_read_contract: {
        Args: {
          _created_by: string
          _opportunity_id: string
          _responsible_user_id: string
          _user_id: string
        }
        Returns: boolean
      }
      can_read_document: {
        Args: { _document_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_historical_sales: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_read_ledger: { Args: { _uid: string }; Returns: boolean }
      can_read_meeting: {
        Args: { _meeting_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_note_kind: {
        Args: { _kind: string; _user_id: string }
        Returns: boolean
      }
      can_read_opportunity_flag: {
        Args: {
          _action_owner_id: string
          _linked_record_id: string
          _linked_record_type: string
          _user_id: string
        }
        Returns: boolean
      }
      can_read_opportunity_record: {
        Args: { _opportunity_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_quotation: {
        Args: { _quotation_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_sales_analytics: { Args: { _user_id: string }; Returns: boolean }
      can_record_contract_terms: {
        Args: { _opportunity_id: string; _user_id: string }
        Returns: boolean
      }
      can_reopen_ledger_period: { Args: { _uid: string }; Returns: boolean }
      can_review_intake: { Args: { _user_id: string }; Returns: boolean }
      can_review_meetings: { Args: { _user_id: string }; Returns: boolean }
      can_set_pricing_margins: { Args: { _user_id: string }; Returns: boolean }
      can_use_discussion: { Args: { _user_id: string }; Returns: boolean }
      can_view_all_sales_data: { Args: { _user_id: string }; Returns: boolean }
      can_write_contract: { Args: { _user_id: string }; Returns: boolean }
      can_write_ledger: { Args: { _uid: string }; Returns: boolean }
      claim_ai_agent_request: {
        Args: {
          _agent_key: string
          _client_request_id: string
          _entity_id: string
          _entity_type: string
          _input_fingerprint?: string
          _requested_by: string
          _stale_after_seconds?: number
          _trace_id: string
        }
        Returns: {
          claim_id: string
          claimed: boolean
          request_output_id: string
          request_status: string
          request_trace_id: string
        }[]
      }
      commit_import_batch_atomic: {
        Args: { _actor_id: string; _batch_id: string; _items: Json }
        Returns: Json
      }
      confirm_meeting_opportunity: {
        Args: { _meeting_id: string; _opportunity_id: string }
        Returns: Json
      }
      contract_approval_record: {
        Args: {
          _approved_on: string
          _contract_id: string
          _document_path: string
          _note: string
          _payment_id: string
          _reference: string
          _share_pct: number
          _submitted_on: string
        }
        Returns: string
      }
      contract_approval_void: {
        Args: { _approval_id: string; _reason: string }
        Returns: Json
      }
      contract_claim_record: {
        Args: {
          _channel: string
          _claimed_on: string
          _contract_id: string
          _follow_up_on: string
          _invoice_id: string
          _note: string
        }
        Returns: string
      }
      contract_collections_escalate: {
        Args: { _today?: string }
        Returns: number
      }
      contract_cost_entry_record: {
        Args: {
          _amount: number
          _entry_on: string
          _item_id: string
          _kind: string
          _note: string
          _reference: string
        }
        Returns: string
      }
      contract_cost_entry_void: {
        Args: { _entry_id: string; _reason: string }
        Returns: Json
      }
      contract_cost_item_add: {
        Args: {
          _category: string
          _contract_id: string
          _label: string
          _planned: number
        }
        Returns: string
      }
      contract_costs_load: { Args: { _contract_id: string }; Returns: number }
      contract_executed_record: {
        Args: { _contract_id: string; _lines: Json }
        Returns: Json
      }
      contract_invoice_certify: {
        Args: {
          _amount: number
          _certified_on: string
          _invoice_id: string
          _note: string
        }
        Returns: Json
      }
      contract_invoice_record: {
        Args: {
          _contract_id: string
          _due_ids: string[]
          _invoice_date: string
          _note: string
          _number: string
        }
        Returns: string
      }
      contract_invoice_void: {
        Args: { _invoice_id: string; _reason: string }
        Returns: Json
      }
      contract_legacy_record: {
        Args: { _opportunity_id: string; _terms: Json }
        Returns: string
      }
      contract_receipt_record: {
        Args: {
          _amount: number
          _invoice_id: string
          _note: string
          _received_on: string
          _reference: string
        }
        Returns: string
      }
      contract_receipt_void: {
        Args: { _reason: string; _receipt_id: string }
        Returns: Json
      }
      contract_terms_review: {
        Args: { _contract_id: string; _decision: string; _reason?: string }
        Returns: Json
      }
      contract_terms_save: {
        Args: { _opportunity_id: string; _terms: Json }
        Returns: string
      }
      contract_terms_submit: { Args: { _contract_id: string }; Returns: Json }
      contract_variation_accept: {
        Args: {
          _accepted_on: string
          _client_reference: string
          _document_path: string
          _file_id: string
        }
        Returns: Json
      }
      contract_variation_open: {
        Args: { _contract_id: string; _reason: string }
        Returns: Json
      }
      convert_lead_atomic: { Args: { _lead_id: string }; Returns: Json }
      create_ai_recommendation: {
        Args: { _evidence: Json; _rec: Json }
        Returns: Json
      }
      create_task: {
        Args: {
          _due_date?: string
          _opportunity_id?: string
          _owner_id?: string
          _title: string
        }
        Returns: string
      }
      current_margin_floor: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      current_sla_days: {
        Args: { _subject: Database["public"]["Enums"]["sla_subject"] }
        Returns: number
      }
      daily_completion: {
        Args: { _day: string }
        Returns: {
          buckets: Json
          done: number
          full_name: string
          open_due: number
          overdue: number
          user_id: string
        }[]
      }
      data_sync_apply: { Args: { _run_id: string }; Returns: Json }
      data_sync_norm_code: { Args: { _code: string }; Returns: string }
      data_sync_plan: { Args: { _run_id: string }; Returns: Json }
      data_sync_undo: { Args: { _run_id: string }; Returns: Json }
      day_items: {
        Args: { _day: string; _user_id: string }
        Returns: {
          bucket: string
          done: boolean
          due_date: string
          id: string
          kind: string
          opportunity_id: string
          overdue: boolean
          title: string
        }[]
      }
      decide_ai_recommendation: {
        Args: { _action: string; _id: string; _note?: string }
        Returns: Json
      }
      decide_meeting_action_item: {
        Args: {
          _action: string
          _due_date?: string
          _id: string
          _note?: string
          _opportunity_id?: string
          _owner_id?: string
          _title?: string
        }
        Returns: Json
      }
      delete_fireflies_connection: { Args: { _user: string }; Returns: boolean }
      delete_mail_connection: { Args: { _user: string }; Returns: boolean }
      derive_attachment_path: { Args: { _value: string }; Returns: string }
      dismiss_notification: { Args: { _id: string }; Returns: boolean }
      document_entity_grants: {
        Args: {
          _entity_id: string
          _entity_type: Database["public"]["Enums"]["document_entity_type"]
          _user_id: string
        }
        Returns: boolean
      }
      emit_notification: {
        Args: {
          _body: string
          _dedupe_key: string
          _entity_id: string
          _entity_type: string
          _metadata?: Json
          _recipient: string
          _severity: string
          _source_event: string
          _title: string
          _type: string
        }
        Returns: string
      }
      emit_notification_to_roles: {
        Args: {
          _body: string
          _dedupe_key: string
          _entity_id: string
          _entity_type: string
          _metadata?: Json
          _roles: Database["public"]["Enums"]["app_role"][]
          _severity: string
          _source_event: string
          _title: string
          _type: string
        }
        Returns: number
      }
      estimation_cost_basis: {
        Args: { _estimation_id: string }
        Returns: number
      }
      execute_approved_record_delete: {
        Args: { _actor_id: string; _approval_id: string }
        Returns: Json
      }
      expire_meeting_action_items: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finance_setting_set: {
        Args: { _key: string; _value: number }
        Returns: Json
      }
      fireflies_api_key: { Args: { _user: string }; Returns: string }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_app_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      historical_collision_class: { Args: { _row_id: string }; Returns: string }
      historical_identity_text: { Args: { _value: string }; Returns: string }
      historical_legacy_blockers: {
        Args: { _legacy_id: string }
        Returns: string[]
      }
      historical_legacy_reconciliation_preview: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          blockers: string[]
          canonical_id: string
          fingerprint: string
          legacy_id: string
          row_id: string
          sales_code: string
        }[]
      }
      historical_opportunity_identity: {
        Args: {
          _amount: number
          _client: string
          _code: string
          _currency: string
          _project: string
        }
        Returns: Json
      }
      historical_quote_number: { Args: { _row_id: string }; Returns: string }
      historical_raw_get: {
        Args: { _pattern: string; _raw: Json }
        Returns: string
      }
      info_mail_apply_triage: {
        Args: {
          _category: string
          _confidence: number
          _fields: Json
          _mail_id: string
          _summary: string
        }
        Returns: string
      }
      info_mail_create_intake: {
        Args: { _fields: Json; _mail_id: string }
        Returns: string
      }
      info_mail_dismiss: { Args: { _id: string }; Returns: undefined }
      info_mail_dismiss_spam: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      info_mail_link_conversion: {
        Args: { _inbox_item_id: string }
        Returns: number
      }
      info_mail_owner_for: { Args: { _from_email: string }; Returns: string }
      info_mail_promote: {
        Args: { _body: string; _by: string; _id: string }
        Returns: string
      }
      info_mail_record_forward: {
        Args: { _by: string; _id: string; _to: string }
        Returns: undefined
      }
      info_mail_record_reply: {
        Args: { _mail_id: string; _parent_id: string }
        Returns: undefined
      }
      info_mail_triage_failed: {
        Args: { _mail_id: string }
        Returns: undefined
      }
      ingest_meeting: { Args: { _items: Json; _meeting: Json }; Returns: Json }
      is_active_user: { Args: { _user_id: string }; Returns: boolean }
      is_commercial_manager: { Args: { _user_id: string }; Returns: boolean }
      is_display_account: { Args: { _user_id: string }; Returns: boolean }
      is_free_mail_domain: { Args: { _domain: string }; Returns: boolean }
      is_meeting_attendee: {
        Args: { _meeting_id: string; _user_id: string }
        Returns: boolean
      }
      is_meeting_organizer: {
        Args: { _meeting_id: string; _user_id: string }
        Returns: boolean
      }
      is_pipeline_operator: { Args: { _user_id: string }; Returns: boolean }
      is_platform_admin: { Args: { _user_id: string }; Returns: boolean }
      is_pricer: { Args: { _user_id: string }; Returns: boolean }
      is_sales_contributor: { Args: { _user_id: string }; Returns: boolean }
      is_supplier_account: { Args: { _user_id: string }; Returns: boolean }
      issue_project_number: { Args: { _project_id: string }; Returns: string }
      jsonb_has_money_key: { Args: { _payload: Json }; Returns: boolean }
      last_verified_client_contact: {
        Args: { _opportunity_id: string }
        Returns: string
      }
      lead_priorities: {
        Args: { _ids: string[] }
        Returns: {
          confidence: string
          eligible: boolean
          hold_reason: string
          lead_id: string
          parts: Json
          score: number
        }[]
      }
      ledger_account_delete: { Args: { _code: string }; Returns: undefined }
      ledger_accounts_upsert: { Args: { _rows: Json }; Returns: number }
      ledger_ageing: {
        Args: { _as_of: string; _kind: string }
        Returns: {
          account_code: string
          account_name: string
          b_0_30: number
          b_31_60: number
          b_61_90: number
          b_90_plus: number
          total: number
          unapplied: number
        }[]
      }
      ledger_balance_sheet: {
        Args: { _to: string }
        Returns: {
          account_code: string
          account_name: string
          balance: number
          line_item: string
          mgmt_class: string
        }[]
      }
      ledger_cc_link_set: {
        Args: { _contract_id: string; _cost_center: string }
        Returns: undefined
      }
      ledger_data_quality: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          check_name: string
          n: number
          sample: Json
          severity: string
        }[]
      }
      ledger_dim_clear: { Args: { _line_keys: string[] }; Returns: number }
      ledger_dim_confirm: { Args: { _line_keys: string[] }; Returns: number }
      ledger_dim_set: {
        Args: {
          _cost_center: string
          _line_keys: string[]
          _party: string
          _project_code: string
        }
        Returns: number
      }
      ledger_income_statement: {
        Args: { _from: string; _to: string }
        Returns: {
          amount: number
          line_item: string
          mgmt_class: string
        }[]
      }
      ledger_period_lock: { Args: { _month: string }; Returns: undefined }
      ledger_period_reopen: {
        Args: { _month: string; _reason: string }
        Returns: undefined
      }
      ledger_project_pl: {
        Args: { _from: string; _to: string }
        Returns: {
          contract_id: string
          contract_name: string
          cost_center: string
          direct_cost: number
          line_count: number
          margin: number
          margin_pct: number
          revenue: number
          unreviewed: number
        }[]
      }
      ledger_rule_add: {
        Args: { _cost_center: string; _match_text: string }
        Returns: string
      }
      ledger_rule_delete: { Args: { _id: string }; Returns: undefined }
      ledger_rule_set_active: {
        Args: { _active: boolean; _id: string }
        Returns: undefined
      }
      ledger_rule_update: {
        Args: { _cost_center: string; _id: string; _match_text: string }
        Returns: undefined
      }
      ledger_rules_apply: { Args: Record<PropertyKey, never>; Returns: number }
      ledger_sync_submit: {
        Args: {
          _file_name: string
          _lines: Json
          _period_from: string
          _period_to: string
        }
        Returns: Json
      }
      ledger_tb_load: {
        Args: { _period_end: string; _rows: Json }
        Returns: Json
      }
      ledger_trial_balance: {
        Args: { _from: string; _to: string }
        Returns: {
          account_code: string
          account_name: string
          closing: number
          mgmt_class: string
          opening: number
          period_credit: number
          period_debit: number
        }[]
      }
      link_historical_owner: {
        Args: { _email: string; _label: string; _note: string; _prefix: string }
        Returns: boolean
      }
      log_meeting_to_deal: {
        Args: { _actor: string; _meeting_id: string; _opportunity_id: string }
        Returns: boolean
      }
      mail_category_apply: {
        Args: {
          _category: string
          _confidence: number
          _documents: string[]
          _fields: Json
          _mail_id: string
          _summary: string
        }
        Returns: string
      }
      mail_refresh_token: { Args: { _user: string }; Returns: string }
      mail_request_attach: {
        Args: { _inbox_item_id: string; _mail_id: string }
        Returns: undefined
      }
      mail_scan_get: { Args: Record<PropertyKey, never>; Returns: boolean }
      mail_scan_set: { Args: { _on: boolean }; Returns: undefined }
      mail_scan_store: {
        Args: {
          _category: string
          _confidence: number
          _fields: Json
          _mail_id: string
          _summary: string
        }
        Returns: string
      }
      mail_suggestion_dismiss: {
        Args: { _mail_id: string }
        Returns: undefined
      }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_fireflies_connection: {
        Args: { _error: string; _status: string; _user: string }
        Returns: undefined
      }
      mark_mail_connection: {
        Args: { _error: string; _status: string; _user: string }
        Returns: undefined
      }
      mark_notifications_read: { Args: { _ids: string[] }; Returns: number }
      master_list_import: {
        Args: { _as_of: string; _file_name: string; _items: Json }
        Returns: Json
      }
      match_knowledge: {
        Args: {
          filter_source_type?: string
          match_count?: number
          query_embedding: string
        }
        Returns: {
          content: string
          id: string
          similarity: number
          source_id: string
          source_type: string
          title: string
        }[]
      }
      meeting_review_queue: { Args: Record<PropertyKey, never>; Returns: Json }
      meeting_review_queue_for: { Args: { _user_id: string }; Returns: Json }
      meeting_review_rights: { Args: { _meeting_id: string }; Returns: Json }
      meetings_sync_key_matches: { Args: { _key: string }; Returns: boolean }
      mentionable_colleagues: {
        Args: { _opportunity_id: string }
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      merge_company: { Args: { _from: string; _into: string }; Returns: Json }
      mgmt_account_map_clear: { Args: { _code: string }; Returns: undefined }
      mgmt_account_map_set: {
        Args: { _account_code: string; _class: string; _line_item: string }
        Returns: undefined
      }
      mgmt_account_map_set_many: { Args: { _rows: Json }; Returns: number }
      my_day: {
        Args: { _day: string }
        Returns: {
          bucket: string
          done: boolean
          due_date: string
          id: string
          kind: string
          opportunity_id: string
          opportunity_name: string
          overdue: boolean
          title: string
        }[]
      }
      my_fireflies_connection: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      next_follow_up_date: {
        Args: {
          _after: string
          _anchor: string
          _recurrence: string
          _today: string
        }
        Returns: string
      }
      next_project_number: { Args: { _project_id: string }; Returns: string }
      next_sales_code: {
        Args: { _email: string; _name: string }
        Returns: string
      }
      normalize_lead_key: {
        Args: { _location: string; _project_name: string }
        Returns: string
      }
      normalize_project_key: { Args: { _name: string }; Returns: string }
      normalize_vendor_name: { Args: { _name: string }; Returns: string }
      notify_due_follow_ups: { Args: { _today?: string }; Returns: number }
      notify_meeting_review_digest: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      notify_meeting_reviewers: {
        Args: { _meeting_id: string }
        Returns: number
      }
      notify_mentions: {
        Args: { _activity_id: string; _users: string[] }
        Returns: number
      }
      notify_overdue_items: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      open_pricing_file: {
        Args: { _opportunity_id: string; _rfq_id?: string }
        Returns: Json
      }
      opportunity_value: {
        Args: {
          _contract_value: number
          _estimated_value_max: number
          _quotation_value: number
        }
        Returns: number
      }
      opportunity_win_weight: {
        Args: {
          _confidence: Database["public"]["Enums"]["win_confidence"]
          _human_probability: number
        }
        Returns: number
      }
      outlook_sync_key_matches: { Args: { _key: string }; Returns: boolean }
      parse_historical_amount: { Args: { _v: string }; Returns: number }
      parse_historical_date: { Args: { _v: string }; Returns: string }
      parse_historical_route: { Args: { _v: string }; Returns: string }
      parse_historical_sales_code: {
        Args: { _v: string }
        Returns: {
          base_code: string
          is_placeholder: boolean
          parsed: boolean
          revision_no: number
          variant: string
        }[]
      }
      prepare_ai_knowledge: {
        Args: {
          _actor: string
          _content: string
          _source: string
          _title: string
          _type: string
          _updated: string
        }
        Returns: Json
      }
      price_book_band: {
        Args: {
          _exclude_tender?: string
          _face_area_m2: number
          _family: string
          _illuminated: boolean
          _limit?: number
          _max_age_years?: number
          _mount: string
          _on?: string
          _supplier?: string
          _uom_class?: string
        }
        Returns: {
          cost_high_sar: number
          cost_high_usd: number
          cost_low_sar: number
          cost_low_usd: number
          cost_mid_sar: number
          cost_mid_usd: number
          fx_usd_sar: number
          line_ids: string[]
          newest_year: number
          oldest_year: number
          selling_high_sar: number
          selling_low_sar: number
          selling_mid_sar: number
          selling_tenders: number
          tenders: number
        }[]
      }
      price_book_boq_line_attributes: {
        Args: { _boq_line_id: string }
        Returns: {
          face_area_m2: number
          family: string
          illuminated: boolean
          mount: string
          uom_class: string
        }[]
      }
      price_book_comparables: {
        Args: {
          _exclude_tender?: string
          _face_area_m2: number
          _family: string
          _illuminated: boolean
          _limit?: number
          _max_age_years?: number
          _mount: string
          _on?: string
          _supplier?: string
          _uom_class?: string
        }
        Returns: {
          area_ratio: number
          description: string
          face_area_m2: number
          line_id: string
          median_rate_sar_selling: number
          median_rate_usd: number
          prices: number
          quote_date: string
          quote_year: number
          scaled_rate_sar_selling: number
          scaled_rate_usd: number
          tender_code: string
        }[]
      }
      price_book_family: { Args: { _desc: string }; Returns: string }
      price_book_fx: {
        Args: { _from: string; _on: string; _to: string }
        Returns: number
      }
      price_book_illuminated: { Args: { _desc: string }; Returns: boolean }
      price_book_mount: { Args: { _desc: string }; Returns: string }
      price_book_promotion: {
        Args: { _months?: number }
        Returns: {
          deals: number
          family: string
          lines: number
          median_bias_pct: number
          promoted: boolean
          within_15_pct: number
        }[]
      }
      price_book_redact: { Args: { _texts: string[] }; Returns: string[] }
      price_book_revision_bands: {
        Args: { _on?: string; _revision_id: string }
        Returns: {
          boq_line_id: string
          comparables: Json
          cost_high_sar: number
          cost_low_sar: number
          cost_mid_sar: number
          face_area_m2: number
          family: string
          illuminated: boolean
          line_position: number
          mount: string
          newest_year: number
          selling_high_sar: number
          selling_low_sar: number
          selling_mid_sar: number
          selling_tenders: number
          tenders: number
          uom_class: string
        }[]
      }
      price_book_scoreboard: {
        Args: { _months?: number }
        Returns: {
          banded: number
          cost_inside_pct: number
          family: string
          files: number
          files_lost: number
          files_won: number
          lines: number
          median_bias_pct: number
          median_hours_to_price: number
          month: string
          selling_banded: number
          selling_inside_pct: number
          within_15_pct: number
        }[]
      }
      price_book_size: {
        Args: { _d?: number; _h?: number; _text: string; _w?: number }
        Returns: number[]
      }
      price_book_uom_class: { Args: { _uom: string }; Returns: string }
      pricing_add_extra: {
        Args: {
          _catalog_id: string
          _file_id: string
          _quantity: number
          _rate?: number
        }
        Returns: Json
      }
      pricing_boq_column_add: {
        Args: { _file_id: string; _name: string; _type?: string }
        Returns: Json
      }
      pricing_boq_column_delete: {
        Args: { _file_id: string; _key: string }
        Returns: undefined
      }
      pricing_boq_column_rename: {
        Args: { _file_id: string; _key: string; _name: string }
        Returns: undefined
      }
      pricing_boq_import: {
        Args: { _file_id: string; _lines: Json; _replace?: boolean }
        Returns: Json
      }
      pricing_boq_line_delete: {
        Args: { _file_id: string; _line_id: string }
        Returns: undefined
      }
      pricing_boq_line_update: {
        Args: { _file_id: string; _line_id: string; _patch: Json }
        Returns: undefined
      }
      pricing_cancel_invitation: {
        Args: { _invitation_id: string; _reason: string }
        Returns: Json
      }
      pricing_decide_extra: {
        Args: {
          _accept: boolean
          _extra_id: string
          _quantity?: number
          _rate?: number
          _reason?: string
        }
        Returns: Json
      }
      pricing_enter_supplier_quote: {
        Args: {
          _document_id?: string
          _file_id: string
          _lines: Json
          _terms?: Json
          _vendor_id: string
        }
        Returns: Json
      }
      pricing_express_approve: {
        Args: {
          _expected_cost: number
          _expected_total: number
          _file_id: string
          _justification?: string
        }
        Returns: Json
      }
      pricing_express_leave: {
        Args: { _file_id: string; _reason: string }
        Returns: Json
      }
      pricing_express_set_cost: {
        Args: { _boq_line_id: string; _file_id: string; _unit_cost: number }
        Returns: Json
      }
      pricing_express_start: {
        Args: { _file_id: string; _status?: string }
        Returns: Json
      }
      pricing_extend_invitation: {
        Args: { _invitation_id: string; _reply_by: string }
        Returns: Json
      }
      pricing_file_answer_needs_info: {
        Args: { _file_id: string; _note: string }
        Returns: Json
      }
      pricing_file_attach_revision: {
        Args: { _file_id: string; _revision_id: string }
        Returns: Json
      }
      pricing_file_build_price: { Args: { _file_id: string }; Returns: Json }
      pricing_file_client_round: {
        Args: { _file_id: string; _note: string }
        Returns: Json
      }
      pricing_file_freeze_boq: {
        Args: { _file_id: string; _note?: string; _status?: string }
        Returns: Json
      }
      pricing_file_move: {
        Args: {
          _file_id: string
          _note?: string
          _to: Database["public"]["Enums"]["pricing_file_state"]
        }
        Returns: Json
      }
      pricing_file_open_suggestions: {
        Args: { _file_id: string }
        Returns: number
      }
      pricing_file_propose: {
        Args: {
          _expected_total: number
          _expected_total_cost: number
          _file_id: string
          _justification?: string
        }
        Returns: Json
      }
      pricing_file_review: {
        Args: { _decision: string; _file_id: string; _reason?: string }
        Returns: Json
      }
      pricing_file_set_inputs: {
        Args: { _file_id: string; _inputs: Json }
        Returns: Json
      }
      pricing_file_set_line: {
        Args: { _boq_line_id: string; _choice: Json; _file_id: string }
        Returns: Json
      }
      pricing_file_set_needs_info: {
        Args: { _due: string; _file_id: string; _items: string[] }
        Returns: Json
      }
      pricing_file_variant_lines: {
        Args: { _file_id: string }
        Returns: {
          boq_line_id: string
          currency_mismatch: boolean
          other_file_id: string
          other_line_number: number
          other_opportunity_id: string
          other_project: string
          other_state: string
          selling_unit_sar: number
          supplier_unit_sar: number
        }[]
      }
      pricing_installation_cost: {
        Args: {
          _floor_cut: boolean
          _mount_height_m: number
          _on?: string
          _type: Database["public"]["Enums"]["install_type"]
          _weight_kg: number
        }
        Returns: number
      }
      pricing_issue_quotation: {
        Args: {
          _delivery_terms: string
          _file_id: string
          _payment_terms: string
          _scope_summary: string
          _valid_until: string
        }
        Returns: string
      }
      pricing_mark_quotation_sent: {
        Args: { _change_reason?: string; _revision_id: string }
        Returns: Json
      }
      pricing_my_rights: { Args: Record<PropertyKey, never>; Returns: Json }
      pricing_notify_overdue_suppliers: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pricing_quote_check: {
        Args: { _file_id: string }
        Returns: {
          boq_line_id: string
          boq_quantity: number
          issues: string[]
          line_number: number
          quoted_quantity: number
          sign_type: string
          spec_note: string
        }[]
      }
      pricing_return_lines_to_supplier: {
        Args: {
          _boq_line_ids: string[]
          _file_id: string
          _message?: string
          _note: string
          _reply_by: string
        }
        Returns: Json
      }
      pricing_send_to_supplier: {
        Args: {
          _document_ids: string[]
          _file_id: string
          _instructions?: string
          _replace_earlier?: boolean
          _reply_by: string
          _vendor_id: string
        }
        Returns: Json
      }
      pricing_set_installation_rate: {
        Args: {
          _base_rate: number
          _crane_add?: number
          _floor_cut_add?: number
          _from: string
          _height_threshold_m?: number
          _per_kg_over?: number
          _per_m_over?: number
          _scaffold_add?: number
          _type: Database["public"]["Enums"]["install_type"]
          _weight_threshold_kg?: number
        }
        Returns: Json
      }
      pricing_set_margin_floor: {
        Args: { _min_margin_pct: number; _rationale: string }
        Returns: Json
      }
      pricing_suggest_extras: { Args: { _file_id: string }; Returns: number }
      pricing_supplier_accounts: {
        Args: { _vendor_id: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          status: Database["public"]["Enums"]["user_status"]
          user_id: string
        }[]
      }
      project_has_valid_boq: { Args: { _project_id: string }; Returns: boolean }
      project_number_denied_message: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      promote_historical_row: { Args: { _request_id: string }; Returns: string }
      publish_ai_knowledge: {
        Args: { _chunks: Json; _hash: string; _id: string }
        Returns: number
      }
      reconcile_historical_legacy: {
        Args: { _expected_legacy?: Json; _row_id: string }
        Returns: Json
      }
      refresh_import_duplicate_review: {
        Args: { _batch_id: string; _candidates: Json }
        Returns: undefined
      }
      register_legacy_documents: {
        Args: Record<PropertyKey, never>
        Returns: {
          linked: number
          registered: number
          unlinked_orphans: number
        }[]
      }
      remap_historical_sales: {
        Args: { _batch_id: string }
        Returns: {
          amounts_unparsed: number
          codes_unparsed: number
          companies_unmatched: number
          owners_unmatched: number
          rows_mapped: number
        }[]
      }
      rerun_attachment_backfill: {
        Args: Record<PropertyKey, never>
        Returns: {
          recovered: number
          reported: number
        }[]
      }
      research_accept: {
        Args: {
          _company: string
          _contractor: string
          _lead: string
          _stage: Database["public"]["Enums"]["project_stage"]
        }
        Returns: undefined
      }
      research_archive_stale: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      research_claim: {
        Args: { _limit: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          fetched_at: string
          id: string
          lead_id: string | null
          published_at: string | null
          publisher_host: string | null
          query_id: string | null
          reason_code: string | null
          retry_after: string | null
          status: string
          title: string
          title_hash: string
          url: string
        }[]
        SetofOptions: {
          from: "*"
          to: "research_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      research_due_queries: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          kind: string
          lang: string
          query: string
        }[]
      }
      research_gate: { Args: Record<PropertyKey, never>; Returns: string }
      research_ingest: { Args: { _item: string; _r: Json }; Returns: string }
      research_item_failed: {
        Args: { _item: string; _outage: boolean }
        Returns: undefined
      }
      research_limits: { Args: Record<PropertyKey, never>; Returns: Json }
      research_release: { Args: { _run: string }; Returns: undefined }
      research_reserve: {
        Args: { _provider: string; _query?: string; _usd: number }
        Returns: string
      }
      research_settle: {
        Args: {
          _cost: number
          _external?: string
          _items?: number
          _ok: boolean
          _run: string
        }
        Returns: undefined
      }
      research_spend_month: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      research_store_items: {
        Args: { _items: Json; _query: string }
        Returns: number
      }
      reserve_ai_usage: {
        Args: { _kind: string; _user: string }
        Returns: boolean
      }
      review_ai_knowledge: {
        Args: { _decision: string; _hash: string; _id: string }
        Returns: Json
      }
      review_ai_quality: {
        Args: { _id: string; _note: string; _usefulness: number }
        Returns: undefined
      }
      riyadh_date: { Args: { _ts: string }; Returns: string }
      rollback_import_batch_atomic: {
        Args: { _actor_id: string; _batch_id: string }
        Returns: Json
      }
      rotate_mail_refresh_token: {
        Args: { _refresh_token: string; _user: string }
        Returns: undefined
      }
      run_meetings_daily: { Args: Record<PropertyKey, never>; Returns: Json }
      run_sales_automations: {
        Args: { _trigger?: string }
        Returns: {
          raised: number
          run_id: string
        }[]
      }
      sales_code_for: { Args: { _user_id: string }; Returns: string }
      save_fireflies_connection: {
        Args: { _api_key: string; _email: string; _user: string }
        Returns: undefined
      }
      save_mail_connection: {
        Args: {
          _email: string
          _ms_user_id: string
          _refresh_token: string
          _scopes: string[]
          _user: string
        }
        Returns: undefined
      }
      set_checklist_item: {
        Args: {
          _done: boolean
          _item_key: string
          _note?: string
          _opportunity_id: string
        }
        Returns: Json
      }
      set_contract_tracking: {
        Args: { _field: string; _opportunity_id: string; _value: string }
        Returns: undefined
      }
      set_task_status: {
        Args: { _id: string; _reason?: string; _status: string }
        Returns: string
      }
      source_is_approved_for_agents: {
        Args: { _source: string }
        Returns: boolean
      }
      storage_object_readable: {
        Args: { _bucket: string; _path: string; _user_id: string }
        Returns: boolean
      }
      store_ai_agent_output: { Args: { _row: Json }; Returns: string }
      submittal_next_steps: {
        Args: { _current: string; _kind: string }
        Returns: string[]
      }
      suggest_meeting_opportunity: {
        Args: { _meeting_id: string }
        Returns: string
      }
      supplier_account_activate: {
        Args: { _invite_id: string; _user_id: string }
        Returns: Json
      }
      supplier_account_email: { Args: { _user_id: string }; Returns: string }
      supplier_account_prepare: {
        Args: { _email: string; _full_name: string; _vendor_id: string }
        Returns: string
      }
      supplier_link_file_location: {
        Args: { _file_id: string; _session: string }
        Returns: Json
      }
      supplier_link_issue: { Args: { _invitation_id: string }; Returns: Json }
      supplier_link_read: { Args: { _session: string }; Returns: Json }
      supplier_link_revoke: {
        Args: { _invitation_id: string }
        Returns: undefined
      }
      supplier_link_submit: {
        Args: {
          _confirm_lang: string
          _lines: Json
          _session: string
          _terms: Json
        }
        Returns: Json
      }
      supplier_link_verify: {
        Args: { _code: string; _token: string }
        Returns: Json
      }
      supplier_portal_confirmation: { Args: { _lang: string }; Returns: string }
      supplier_portal_file: {
        Args: { _file_id: string; _invitation_id: string }
        Returns: Json
      }
      supplier_portal_invitation: {
        Args: { _invitation_id: string }
        Returns: Json
      }
      supplier_portal_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          invitation_id: string
          lines: number
          open_lines: number
          project_code: string
          reply_by: string
          sent_at: string
          status: string
          submitted_at: string
        }[]
      }
      supplier_portal_submit: {
        Args: {
          _confirm_lang: string
          _invitation_id: string
          _lines: Json
          _terms: Json
        }
        Returns: Json
      }
      target_daily_build: { Args: { _day?: string }; Returns: number }
      target_daily_list: {
        Args: { _owner_id?: string }
        Returns: {
          built_today: boolean
          closed_at: string
          company_id: string
          company_name: string
          company_phone: string
          company_website: string
          contact_linkedin: string
          contact_name: string
          contact_phone: string
          contact_title: string
          lead_extra: Json
          lead_id: string
          location: string
          main_contractor_guess: string
          outcome: Database["public"]["Enums"]["target_pick_outcome"]
          pick_date: string
          pick_id: string
          project_name: string
          rank: number
          reason: Json
          research_notes: string
          rolled_over: boolean
          score: number
          source_url: string
        }[]
      }
      target_daily_summary: {
        Args: { _from: string; _to: string }
        Returns: {
          closed_that_day: number
          list_size: number
          meetings: number
          owner_id: string
          owner_name: string
          rolled: number
          run_date: string
        }[]
      }
      target_pick_close: {
        Args: {
          _next_touch_on?: string
          _note?: string
          _outcome: Database["public"]["Enums"]["target_pick_outcome"]
          _pick_id: string
        }
        Returns: Json
      }
      target_pick_owner: {
        Args: { _company: string; _contractor_text: string }
        Returns: string
      }
      target_priority: {
        Args: { _lead_id: string }
        Returns: {
          confidence: string
          eligible: boolean
          hold_reason: string
          parts: Json
          score: number
        }[]
      }
      tender_norm_key: { Args: { _t: string }; Returns: string }
      tender_proposals_apply: {
        Args: { _decisions: Json; _file_id: string }
        Returns: Json
      }
      tender_read_chunk_access: {
        Args: { _chunk_id: string; _user_id: string }
        Returns: boolean
      }
      tender_read_chunk_result: {
        Args: { _chunk_id: string; _error_code: string; _output_id: string }
        Returns: undefined
      }
      tender_read_continue: { Args: { _run_id: string }; Returns: number }
      tender_read_finalize: { Args: { _run_id: string }; Returns: Json }
      tender_read_scoreboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          changed: number
          field: string
          kept: number
          proposed: number
          rejected: number
        }[]
      }
      tender_read_shadow_report: { Args: { _file_id: string }; Returns: Json }
      tender_read_start: {
        Args: {
          _chunks: Json
          _file_id: string
          _files: Json
          _prompt_version: string
        }
        Returns: Json
      }
      tender_reader_set_mode: { Args: { _mode: string }; Returns: string }
      void_historical_promotion: {
        Args: { _reason: string; _request_id: string }
        Returns: string
      }
    }
    Enums: {
      account_status: "pending_review" | "active" | "dormant" | "do_not_target"
      action_type:
        | "request_boq"
        | "request_scope_clarification"
        | "follow_up_required"
        | "site_visit_required"
        | "price_approval_required"
        | "discount_approval_required"
        | "technical_review_required"
        | "vendor_quotation_required"
        | "contract_review_required"
        | "contact_verification_required"
        | "tender_decision_required"
        | "project_stage_verification_required"
        | "finance_or_risk_review_required"
      activity_status: "logged" | "draft" | "sent"
      activity_type:
        | "call"
        | "visit"
        | "meeting"
        | "email_draft"
        | "whatsapp_draft"
        | "note"
        | "email_received"
      agent_run_status:
        | "running"
        | "completed"
        | "needs_review"
        | "paused"
        | "error"
      app_role:
        | "ceo"
        | "sales_manager"
        | "bd_manager"
        | "viewer"
        | "salesperson"
        | "system_admin"
        | "managing_director"
        | "general_manager"
        | "sales_ops"
        | "finance_manager"
        | "estimation_manager"
        | "supplier"
      approval_recommendation: "proceed" | "management_review" | "do_not_quote"
      approval_status: "pending" | "approved" | "returned" | "escalated"
      artifact_status: "draft" | "awaiting_review" | "approved" | "rejected"
      artifact_type:
        | "stakeholder_map"
        | "pricing_brief"
        | "outreach_draft"
        | "qualification_brief"
        | "discovery_research_brief"
      boq_revision_status:
        | "draft"
        | "estimated_scope"
        | "partially_verified"
        | "verified"
        | "superseded"
      boq_source_type: "manual" | "ai_extraction" | "historical_import"
      boq_status:
        | "verified"
        | "partially_verified"
        | "estimated_scope"
        | "missing"
      commitment_direction: "we_owe_client" | "client_owes_us"
      commitment_status: "open" | "met" | "missed" | "waived" | "cancelled"
      company_type:
        | "main_contractor"
        | "developer"
        | "owner"
        | "consultant"
        | "existing_client"
        | "previous_client"
        | "target_account"
        | "vendor"
        | "do_not_target"
      confidence_level: "high" | "medium" | "low"
      contact_authority:
        | "decision_maker"
        | "influencer"
        | "technical_contact"
        | "unknown_authority"
      contact_confidence_level: "high" | "medium" | "low"
      contact_location: "site_office" | "head_office" | "unknown"
      document_entity_type:
        | "opportunity"
        | "rfq"
        | "tender"
        | "project"
        | "contract"
        | "boq"
        | "quotation"
        | "inbox_item"
        | "boq_revision"
        | "quotation_revision"
      document_type:
        | "boq"
        | "drawing"
        | "contract"
        | "quotation"
        | "photo"
        | "award_letter"
        | "submission"
        | "correspondence"
        | "report"
        | "other"
      exclusion_reason:
        | "no_signage_package"
        | "low_commercial_value"
        | "no_clear_contractor"
        | "outside_phc_scope"
        | "duplicate_opportunity"
        | "insufficient_evidence"
        | "other"
      flag_kind: "action_required" | "risk"
      flag_status:
        | "open"
        | "resolved"
        | "in_progress"
        | "completed"
        | "dismissed"
        | "escalated"
        | "blocked"
      flow_type: "direct_rfq" | "tender_converted" | "manual"
      follow_up_status:
        | "scheduled"
        | "due"
        | "overdue"
        | "completed"
        | "cancelled"
      handover_status: "pending" | "ready" | "handed_over"
      historical_promotion_status:
        | "draft"
        | "pending_review"
        | "approved"
        | "rejected"
        | "promoted"
        | "voided"
        | "cancelled"
      inbox_classification:
        | "unclassified"
        | "company"
        | "contact"
        | "project"
        | "rfq"
        | "tender"
        | "opportunity_candidate"
        | "signal_watchlist"
        | "duplicate"
        | "incomplete"
      inbox_client_type:
        | "main_client"
        | "contractor_jih"
        | "contractor_tender"
        | "consultant"
        | "main_contractor"
        | "subcontractor"
        | "owner"
        | "other"
      inbox_location:
        | "riyadh"
        | "jeddah"
        | "makkah"
        | "madinah"
        | "dammam"
        | "al_khobar"
        | "dhahran"
        | "jubail"
        | "taif"
        | "tabuk"
        | "abha"
        | "yanbu"
        | "jazan"
        | "buraydah"
        | "hail"
        | "other"
      inbox_project_type: "jih" | "tender"
      inbox_rfq_from:
        | "owner_developer"
        | "main_contractor"
        | "consultant"
        | "other"
      inbox_scope:
        | "supply_and_installation"
        | "supply_only_signage"
        | "supply_installation_others"
        | "supply_only_others"
        | "mockup_sample_request"
        | "installation_only"
        | "other"
      inbox_source_type:
        | "manual_lead"
        | "manual_tender"
        | "manual_rfq"
        | "old_data_candidate"
        | "referral"
        | "market_signal"
        | "email_placeholder"
        | "whatsapp_placeholder"
        | "phone_call"
        | "info_mailbox"
      inbox_status:
        | "new"
        | "in_review"
        | "converted"
        | "sent_to_missing_data"
        | "marked_duplicate"
        | "archived"
      install_type: "double_tape" | "wall_screw" | "pylon" | "ceiling" | "floor"
      internal_price_status:
        | "draft"
        | "cost_complete"
        | "internal_price_proposed"
        | "commercial_review"
        | "finance_review"
        | "gm_pending"
        | "gm_approved"
        | "returned"
      lead_stage:
        | "detected"
        | "duplicate_check"
        | "research"
        | "contractor_identification"
        | "project_stage_check"
        | "signage_assessment"
        | "value_estimate"
        | "scored"
        | "human_review"
        | "converted"
        | "rejected"
      opportunity_milestone:
        | "rfq_received"
        | "quotation_sent"
        | "meeting_with_management"
        | "bafo_request"
        | "discount_sent"
        | "final_negotiation"
        | "received_contract"
        | "verbally_awarded"
      opportunity_score_tier: "A" | "B" | "C" | "not_qualified"
      opportunity_stage:
        | "discovery"
        | "qualification"
        | "preparation"
        | "quotation"
        | "follow_up"
        | "won"
        | "lost"
        | "archived"
      pipeline_step:
        | "new_project_detected"
        | "researching"
        | "needs_verification"
        | "qualified_lead"
        | "assigned"
        | "outreach_awaiting_approval"
        | "first_contact"
        | "discovery_site_validation"
        | "boq_requested"
        | "boq_received"
        | "boq_verified"
        | "proposal_preparation"
        | "proposal_submitted"
        | "negotiation"
        | "contract_review"
        | "won"
        | "lost"
        | "hold"
      pricing_extra_unit: "lump" | "item" | "m2"
      pricing_file_state:
        | "received"
        | "package_review"
        | "needs_info"
        | "boq_frozen"
        | "at_supplier"
        | "supplier_priced"
        | "selling_build"
        | "price_review"
        | "approved"
        | "quoted"
        | "closed"
      priority_tier: "A" | "B" | "C"
      project_stage:
        | "early_planning"
        | "design_development"
        | "tender"
        | "awarded"
        | "under_construction"
        | "excavation"
        | "structure"
        | "mep_finishing"
        | "near_handover"
        | "completed"
        | "unknown"
      queue_action_type:
        | "follow_up_due"
        | "follow_up_overdue"
        | "missing_data"
        | "rfq_review_needed"
        | "tender_review_needed"
        | "approval_needed"
        | "quotation_follow_up"
        | "no_next_action"
        | "inactive_tier_a_opportunity"
        | "contract_evidence_missing"
        | "submission_pending_on"
      quotation_revision_status:
        | "draft"
        | "pending_approval"
        | "approved"
        | "submitted"
        | "superseded"
        | "withdrawn"
      quotation_status:
        | "draft"
        | "under_internal_review"
        | "approved_for_submission"
        | "submitted"
        | "follow_up"
        | "negotiation"
        | "revised"
        | "won"
        | "lost"
        | "expired"
      recommendation_status: "pending" | "accepted" | "dismissed" | "actioned"
      rfq_status: "open" | "converted" | "lost" | "on_hold"
      risk_flag:
        | "boq_missing"
        | "source_unverified"
        | "contact_not_confirmed"
        | "project_stage_unverified"
        | "package_may_be_closed"
        | "payment_risk"
        | "margin_risk"
        | "follow_up_overdue"
        | "contract_pending"
        | "approval_pending"
      sales_stage:
        | "qualified"
        | "rfq_received"
        | "pricing"
        | "jih"
        | "jih_bafo"
        | "under_negotiation"
        | "verbally_awarded"
        | "contract_received"
        | "contract_signed"
        | "won"
        | "lost"
        | "on_hold"
      signage_package_status:
        | "confirmed"
        | "likely"
        | "unknown"
        | "not_applicable"
        | "no_package_identified"
      sla_subject:
        | "stalled_deal"
        | "follow_up"
        | "commitment"
        | "price_review"
        | "lead_review"
        | "quotation_validity"
      supplier_quote_status:
        | "draft"
        | "sent"
        | "responses_received"
        | "evaluation"
        | "selected"
        | "frozen"
        | "cancelled"
        | "superseded"
      target_period: "monthly" | "quarterly" | "annual"
      target_pick_outcome:
        | "spoke"
        | "no_answer"
        | "meeting_booked"
        | "sent_info"
        | "wrong_contact"
        | "not_relevant"
      tender_stage:
        | "tender_identified"
        | "tender_under_process"
        | "tender_bafo"
        | "award_negotiation"
        | "awarded_to_contractor"
        | "converted_to_jih"
        | "tender_lost_or_archived"
      user_status: "pending_approval" | "active" | "suspended" | "deleted"
      verification_status: "pending_verification" | "verified" | "rejected"
      win_confidence: "low" | "possible" | "strong" | "sure_win"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["pending_review", "active", "dormant", "do_not_target"],
      action_type: [
        "request_boq",
        "request_scope_clarification",
        "follow_up_required",
        "site_visit_required",
        "price_approval_required",
        "discount_approval_required",
        "technical_review_required",
        "vendor_quotation_required",
        "contract_review_required",
        "contact_verification_required",
        "tender_decision_required",
        "project_stage_verification_required",
        "finance_or_risk_review_required",
      ],
      activity_status: ["logged", "draft", "sent"],
      activity_type: [
        "call",
        "visit",
        "meeting",
        "email_draft",
        "whatsapp_draft",
        "note",
        "email_received",
      ],
      agent_run_status: [
        "running",
        "completed",
        "needs_review",
        "paused",
        "error",
      ],
      app_role: [
        "ceo",
        "sales_manager",
        "bd_manager",
        "viewer",
        "salesperson",
        "system_admin",
        "managing_director",
        "general_manager",
        "sales_ops",
        "finance_manager",
        "estimation_manager",
        "supplier",
      ],
      approval_recommendation: ["proceed", "management_review", "do_not_quote"],
      approval_status: ["pending", "approved", "returned", "escalated"],
      artifact_status: ["draft", "awaiting_review", "approved", "rejected"],
      artifact_type: [
        "stakeholder_map",
        "pricing_brief",
        "outreach_draft",
        "qualification_brief",
        "discovery_research_brief",
      ],
      boq_revision_status: [
        "draft",
        "estimated_scope",
        "partially_verified",
        "verified",
        "superseded",
      ],
      boq_source_type: ["manual", "ai_extraction", "historical_import"],
      boq_status: [
        "verified",
        "partially_verified",
        "estimated_scope",
        "missing",
      ],
      commitment_direction: ["we_owe_client", "client_owes_us"],
      commitment_status: ["open", "met", "missed", "waived", "cancelled"],
      company_type: [
        "main_contractor",
        "developer",
        "owner",
        "consultant",
        "existing_client",
        "previous_client",
        "target_account",
        "vendor",
        "do_not_target",
      ],
      confidence_level: ["high", "medium", "low"],
      contact_authority: [
        "decision_maker",
        "influencer",
        "technical_contact",
        "unknown_authority",
      ],
      contact_confidence_level: ["high", "medium", "low"],
      contact_location: ["site_office", "head_office", "unknown"],
      document_entity_type: [
        "opportunity",
        "rfq",
        "tender",
        "project",
        "contract",
        "boq",
        "quotation",
        "inbox_item",
        "boq_revision",
        "quotation_revision",
      ],
      document_type: [
        "boq",
        "drawing",
        "contract",
        "quotation",
        "photo",
        "award_letter",
        "submission",
        "correspondence",
        "report",
        "other",
      ],
      exclusion_reason: [
        "no_signage_package",
        "low_commercial_value",
        "no_clear_contractor",
        "outside_phc_scope",
        "duplicate_opportunity",
        "insufficient_evidence",
        "other",
      ],
      flag_kind: ["action_required", "risk"],
      flag_status: [
        "open",
        "resolved",
        "in_progress",
        "completed",
        "dismissed",
        "escalated",
        "blocked",
      ],
      flow_type: ["direct_rfq", "tender_converted", "manual"],
      follow_up_status: [
        "scheduled",
        "due",
        "overdue",
        "completed",
        "cancelled",
      ],
      handover_status: ["pending", "ready", "handed_over"],
      historical_promotion_status: [
        "draft",
        "pending_review",
        "approved",
        "rejected",
        "promoted",
        "voided",
        "cancelled",
      ],
      inbox_classification: [
        "unclassified",
        "company",
        "contact",
        "project",
        "rfq",
        "tender",
        "opportunity_candidate",
        "signal_watchlist",
        "duplicate",
        "incomplete",
      ],
      inbox_client_type: [
        "main_client",
        "contractor_jih",
        "contractor_tender",
        "consultant",
        "main_contractor",
        "subcontractor",
        "owner",
        "other",
      ],
      inbox_location: [
        "riyadh",
        "jeddah",
        "makkah",
        "madinah",
        "dammam",
        "al_khobar",
        "dhahran",
        "jubail",
        "taif",
        "tabuk",
        "abha",
        "yanbu",
        "jazan",
        "buraydah",
        "hail",
        "other",
      ],
      inbox_project_type: ["jih", "tender"],
      inbox_rfq_from: [
        "owner_developer",
        "main_contractor",
        "consultant",
        "other",
      ],
      inbox_scope: [
        "supply_and_installation",
        "supply_only_signage",
        "supply_installation_others",
        "supply_only_others",
        "mockup_sample_request",
        "installation_only",
        "other",
      ],
      inbox_source_type: [
        "manual_lead",
        "manual_tender",
        "manual_rfq",
        "old_data_candidate",
        "referral",
        "market_signal",
        "email_placeholder",
        "whatsapp_placeholder",
        "phone_call",
        "info_mailbox",
      ],
      inbox_status: [
        "new",
        "in_review",
        "converted",
        "sent_to_missing_data",
        "marked_duplicate",
        "archived",
      ],
      install_type: ["double_tape", "wall_screw", "pylon", "ceiling", "floor"],
      internal_price_status: [
        "draft",
        "cost_complete",
        "internal_price_proposed",
        "commercial_review",
        "finance_review",
        "gm_pending",
        "gm_approved",
        "returned",
      ],
      lead_stage: [
        "detected",
        "duplicate_check",
        "research",
        "contractor_identification",
        "project_stage_check",
        "signage_assessment",
        "value_estimate",
        "scored",
        "human_review",
        "converted",
        "rejected",
      ],
      opportunity_milestone: [
        "rfq_received",
        "quotation_sent",
        "meeting_with_management",
        "bafo_request",
        "discount_sent",
        "final_negotiation",
        "received_contract",
        "verbally_awarded",
      ],
      opportunity_score_tier: ["A", "B", "C", "not_qualified"],
      opportunity_stage: [
        "discovery",
        "qualification",
        "preparation",
        "quotation",
        "follow_up",
        "won",
        "lost",
        "archived",
      ],
      pipeline_step: [
        "new_project_detected",
        "researching",
        "needs_verification",
        "qualified_lead",
        "assigned",
        "outreach_awaiting_approval",
        "first_contact",
        "discovery_site_validation",
        "boq_requested",
        "boq_received",
        "boq_verified",
        "proposal_preparation",
        "proposal_submitted",
        "negotiation",
        "contract_review",
        "won",
        "lost",
        "hold",
      ],
      pricing_extra_unit: ["lump", "item", "m2"],
      pricing_file_state: [
        "received",
        "package_review",
        "needs_info",
        "boq_frozen",
        "at_supplier",
        "supplier_priced",
        "selling_build",
        "price_review",
        "approved",
        "quoted",
        "closed",
      ],
      priority_tier: ["A", "B", "C"],
      project_stage: [
        "early_planning",
        "design_development",
        "tender",
        "awarded",
        "under_construction",
        "excavation",
        "structure",
        "mep_finishing",
        "near_handover",
        "completed",
        "unknown",
      ],
      queue_action_type: [
        "follow_up_due",
        "follow_up_overdue",
        "missing_data",
        "rfq_review_needed",
        "tender_review_needed",
        "approval_needed",
        "quotation_follow_up",
        "no_next_action",
        "inactive_tier_a_opportunity",
        "contract_evidence_missing",
        "submission_pending_on",
      ],
      quotation_revision_status: [
        "draft",
        "pending_approval",
        "approved",
        "submitted",
        "superseded",
        "withdrawn",
      ],
      quotation_status: [
        "draft",
        "under_internal_review",
        "approved_for_submission",
        "submitted",
        "follow_up",
        "negotiation",
        "revised",
        "won",
        "lost",
        "expired",
      ],
      recommendation_status: ["pending", "accepted", "dismissed", "actioned"],
      rfq_status: ["open", "converted", "lost", "on_hold"],
      risk_flag: [
        "boq_missing",
        "source_unverified",
        "contact_not_confirmed",
        "project_stage_unverified",
        "package_may_be_closed",
        "payment_risk",
        "margin_risk",
        "follow_up_overdue",
        "contract_pending",
        "approval_pending",
      ],
      sales_stage: [
        "qualified",
        "rfq_received",
        "pricing",
        "jih",
        "jih_bafo",
        "under_negotiation",
        "verbally_awarded",
        "contract_received",
        "contract_signed",
        "won",
        "lost",
        "on_hold",
      ],
      signage_package_status: [
        "confirmed",
        "likely",
        "unknown",
        "not_applicable",
        "no_package_identified",
      ],
      sla_subject: [
        "stalled_deal",
        "follow_up",
        "commitment",
        "price_review",
        "lead_review",
        "quotation_validity",
      ],
      supplier_quote_status: [
        "draft",
        "sent",
        "responses_received",
        "evaluation",
        "selected",
        "frozen",
        "cancelled",
        "superseded",
      ],
      target_period: ["monthly", "quarterly", "annual"],
      target_pick_outcome: [
        "spoke",
        "no_answer",
        "meeting_booked",
        "sent_info",
        "wrong_contact",
        "not_relevant",
      ],
      tender_stage: [
        "tender_identified",
        "tender_under_process",
        "tender_bafo",
        "award_negotiation",
        "awarded_to_contractor",
        "converted_to_jih",
        "tender_lost_or_archived",
      ],
      user_status: ["pending_approval", "active", "suspended", "deleted"],
      verification_status: ["pending_verification", "verified", "rejected"],
      win_confidence: ["low", "possible", "strong", "sure_win"],
    },
  },
} as const

// ─── Hand-written additions ──────────────────────────────────────────────────
// NOT generated. `supabase gen types` overwrites this file wholesale, so these
// must be re-appended after every regeneration — they were silently lost during
// the 2026-08-06 regen and only typecheck caught it.
export type ImportSplitProposal = {
  id: string;
  batch_id: string;
  source_row_id: string;
  entity_type: string;
  proposed_payload: Record<string, unknown>;
  role: string | null;
  ai_output_id: string | null;
  review_status: "pending" | "accepted" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type AiAgentOutput = {
  id: string;
  agent_key: string;
  entity_type: string;
  entity_id: string;
  output_type: string;
  status: string;
  result: Record<string, unknown>;
  created_at: string;
};

export type AiAgentCallResult =
  | { ok: true; outputId: string; traceId: string; result: Record<string, unknown> }
  | { ok: false; code: string; message: string; traceId: string | null };
