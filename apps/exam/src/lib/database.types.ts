export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      attempt_answers: {
        Row: {
          attempt_id: string;
          is_correct: boolean | null;
          marked_for_review: boolean;
          marks_awarded: number | null;
          not_known: boolean;
          numeric_value: number | null;
          saved_at: string;
          selected_option_ids: string[] | null;
          test_item_id: string;
          time_spent_ms: number;
        };
        ComputedFields: never;
        Insert: {
          attempt_id: string;
          is_correct?: boolean | null;
          marked_for_review?: boolean;
          marks_awarded?: number | null;
          not_known?: boolean;
          numeric_value?: number | null;
          saved_at?: string;
          selected_option_ids?: string[] | null;
          test_item_id: string;
          time_spent_ms?: number;
        };
        Update: {
          attempt_id?: string;
          is_correct?: boolean | null;
          marked_for_review?: boolean;
          marks_awarded?: number | null;
          not_known?: boolean;
          numeric_value?: number | null;
          saved_at?: string;
          selected_option_ids?: string[] | null;
          test_item_id?: string;
          time_spent_ms?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'attempt_answers_attempt_id_fkey';
            columns: ['attempt_id'];
            isOneToOne: false;
            referencedRelation: 'attempts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempt_answers_test_item_id_fkey';
            columns: ['test_item_id'];
            isOneToOne: false;
            referencedRelation: 'test_items';
            referencedColumns: ['id'];
          },
        ];
      };
      attempt_events: {
        Row: {
          at: string;
          attempt_id: string;
          id: number;
          kind: string;
          meta: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          attempt_id: string;
          id?: never;
          kind: string;
          meta?: NonNullable<Json>;
        };
        Update: {
          at?: string;
          attempt_id?: string;
          id?: never;
          kind?: string;
          meta?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'attempt_events_attempt_id_fkey';
            columns: ['attempt_id'];
            isOneToOne: false;
            referencedRelation: 'attempts';
            referencedColumns: ['id'];
          },
        ];
      };
      attempts: {
        Row: {
          attempt_no: number;
          deadline_at: string | null;
          graded_at: string | null;
          id: string;
          item_order: string[];
          max_score: number | null;
          n_correct: number | null;
          n_unanswered: number | null;
          n_wrong: number | null;
          option_order: NonNullable<Json>;
          person_id: string;
          score: number | null;
          session_nonce: string;
          source: string;
          started_at: string;
          status: Database['public']['Enums']['attempt_status'];
          submitted_at: string | null;
          test_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_no: number;
          deadline_at?: string | null;
          graded_at?: string | null;
          id?: string;
          item_order: string[];
          max_score?: number | null;
          n_correct?: number | null;
          n_unanswered?: number | null;
          n_wrong?: number | null;
          option_order?: NonNullable<Json>;
          person_id: string;
          score?: number | null;
          session_nonce?: string;
          source?: string;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          submitted_at?: string | null;
          test_id: string;
        };
        Update: {
          attempt_no?: number;
          deadline_at?: string | null;
          graded_at?: string | null;
          id?: string;
          item_order?: string[];
          max_score?: number | null;
          n_correct?: number | null;
          n_unanswered?: number | null;
          n_wrong?: number | null;
          option_order?: NonNullable<Json>;
          person_id?: string;
          score?: number | null;
          session_nonce?: string;
          source?: string;
          started_at?: string;
          status?: Database['public']['Enums']['attempt_status'];
          submitted_at?: string | null;
          test_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attempts_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attempts_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          at: string;
          details: NonNullable<Json>;
          entity: string;
          entity_id: string | null;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          at?: string;
          details?: NonNullable<Json>;
          entity: string;
          entity_id?: string | null;
          id?: never;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          at?: string;
          details?: NonNullable<Json>;
          entity?: string;
          entity_id?: string | null;
          id?: never;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_log_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
        ];
      };
      batch_members: {
        Row: {
          batch_id: string;
          created_at: string;
          person_id: string;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          created_at?: string;
          person_id: string;
        };
        Update: {
          batch_id?: string;
          created_at?: string;
          person_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'batch_members_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'batch_members_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
        ];
      };
      batches: {
        Row: {
          archived_at: string | null;
          category_id: string | null;
          created_at: string;
          ends_on: string | null;
          id: string;
          name: string;
          starts_on: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          category_id?: string | null;
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          name: string;
          starts_on?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          category_id?: string | null;
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          name?: string;
          starts_on?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'batches_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'exam_categories';
            referencedColumns: ['id'];
          },
        ];
      };
      exam_categories: {
        Row: {
          archived_at: string | null;
          created_at: string;
          id: string;
          name: string;
          position: number;
          short_name: string | null;
          updated_at: string;
          vertical: number;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          position?: number;
          short_name?: string | null;
          updated_at?: string;
          vertical: number;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          position?: number;
          short_name?: string | null;
          updated_at?: string;
          vertical?: number;
        };
        Relationships: [];
      };
      import_jobs: {
        Row: {
          committed: boolean;
          created_at: string;
          created_by: string;
          filename: string | null;
          id: string;
          kind: string;
          report: NonNullable<Json>;
          rows_failed: number;
          rows_ok: number;
          rows_skipped: number;
          rows_total: number;
        };
        ComputedFields: never;
        Insert: {
          committed?: boolean;
          created_at?: string;
          created_by: string;
          filename?: string | null;
          id?: string;
          kind: string;
          report?: NonNullable<Json>;
          rows_failed?: number;
          rows_ok?: number;
          rows_skipped?: number;
          rows_total?: number;
        };
        Update: {
          committed?: boolean;
          created_at?: string;
          created_by?: string;
          filename?: string | null;
          id?: string;
          kind?: string;
          report?: NonNullable<Json>;
          rows_failed?: number;
          rows_ok?: number;
          rows_skipped?: number;
          rows_total?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'import_jobs_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
        ];
      };
      people: {
        Row: {
          auth_user_id: string | null;
          created_at: string;
          created_by: string | null;
          email: string;
          full_name: string;
          id: string;
          last_login_at: string | null;
          phone: string | null;
          preferred_language: string;
          role: Database['public']['Enums']['app_role'];
          roll_no: string | null;
          status: Database['public']['Enums']['person_status'];
          status_reason: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          auth_user_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          email: string;
          full_name: string;
          id?: string;
          last_login_at?: string | null;
          phone?: string | null;
          preferred_language?: string;
          role?: Database['public']['Enums']['app_role'];
          roll_no?: string | null;
          status?: Database['public']['Enums']['person_status'];
          status_reason?: string | null;
          updated_at?: string;
        };
        Update: {
          auth_user_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string;
          full_name?: string;
          id?: string;
          last_login_at?: string | null;
          phone?: string | null;
          preferred_language?: string;
          role?: Database['public']['Enums']['app_role'];
          roll_no?: string | null;
          status?: Database['public']['Enums']['person_status'];
          status_reason?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'people_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
        ];
      };
      question_categories: {
        Row: {
          category_id: string;
          question_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          question_id: string;
        };
        Update: {
          category_id?: string;
          question_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'question_categories_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'exam_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'question_categories_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      question_versions: {
        Row: {
          created_at: string;
          created_by: string | null;
          explanation: string | null;
          explanation_ta: string | null;
          fixed_option_order: boolean;
          id: string;
          media: string[];
          options: NonNullable<Json>;
          question_id: string;
          stem: string;
          stem_ta: string | null;
          version_no: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          explanation?: string | null;
          explanation_ta?: string | null;
          fixed_option_order?: boolean;
          id?: string;
          media?: string[];
          options?: NonNullable<Json>;
          question_id: string;
          stem: string;
          stem_ta?: string | null;
          version_no: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          explanation?: string | null;
          explanation_ta?: string | null;
          fixed_option_order?: boolean;
          id?: string;
          media?: string[];
          options?: NonNullable<Json>;
          question_id?: string;
          stem?: string;
          stem_ta?: string | null;
          version_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'question_versions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'question_versions_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      questions: {
        Row: {
          archived_at: string | null;
          content_hash: string | null;
          created_at: string;
          current_version_id: string | null;
          difficulty: number | null;
          id: string;
          number: number;
          owner_id: string;
          source: string | null;
          subject_id: string;
          tags: string[];
          topic_id: string | null;
          type: Database['public']['Enums']['question_type'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          content_hash?: string | null;
          created_at?: string;
          current_version_id?: string | null;
          difficulty?: number | null;
          id?: string;
          number?: never;
          owner_id: string;
          source?: string | null;
          subject_id: string;
          tags?: string[];
          topic_id?: string | null;
          type: Database['public']['Enums']['question_type'];
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          content_hash?: string | null;
          created_at?: string;
          current_version_id?: string | null;
          difficulty?: number | null;
          id?: string;
          number?: never;
          owner_id?: string;
          source?: string | null;
          subject_id?: string;
          tags?: string[];
          topic_id?: string | null;
          type?: Database['public']['Enums']['question_type'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'questions_current_version_fk';
            columns: ['current_version_id'];
            isOneToOne: false;
            referencedRelation: 'question_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'questions_topic_id_fkey';
            columns: ['topic_id'];
            isOneToOne: false;
            referencedRelation: 'topics';
            referencedColumns: ['id'];
          },
        ];
      };
      subjects: {
        Row: {
          archived_at: string | null;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      test_assignments: {
        Row: {
          batch_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          person_id: string | null;
          test_id: string;
        };
        ComputedFields: never;
        Insert: {
          batch_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          person_id?: string | null;
          test_id: string;
        };
        Update: {
          batch_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          person_id?: string | null;
          test_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_assignments_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_assignments_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_assignments_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_assignments_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      test_items: {
        Row: {
          id: string;
          marks: number | null;
          negative_marks: number | null;
          position: number;
          question_id: string;
          question_version_id: string;
          section_id: string;
          status: Database['public']['Enums']['item_status'];
          test_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          marks?: number | null;
          negative_marks?: number | null;
          position: number;
          question_id: string;
          question_version_id: string;
          section_id: string;
          status?: Database['public']['Enums']['item_status'];
          test_id: string;
        };
        Update: {
          id?: string;
          marks?: number | null;
          negative_marks?: number | null;
          position?: number;
          question_id?: string;
          question_version_id?: string;
          section_id?: string;
          status?: Database['public']['Enums']['item_status'];
          test_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_items_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_items_question_version_id_question_id_fkey';
            columns: ['question_version_id', 'question_id'];
            isOneToOne: false;
            referencedRelation: 'question_versions';
            referencedColumns: ['id', 'question_id'];
          },
          {
            foreignKeyName: 'test_items_section_id_test_id_fkey';
            columns: ['section_id', 'test_id'];
            isOneToOne: false;
            referencedRelation: 'test_sections';
            referencedColumns: ['id', 'test_id'];
          },
          {
            foreignKeyName: 'test_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      test_person_overrides: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          closes_at: string | null;
          extra_attempts: number;
          extra_minutes: number;
          opens_at: string | null;
          person_id: string;
          reason: string;
          test_id: string;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          closes_at?: string | null;
          extra_attempts?: number;
          extra_minutes?: number;
          opens_at?: string | null;
          person_id: string;
          reason: string;
          test_id: string;
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          closes_at?: string | null;
          extra_attempts?: number;
          extra_minutes?: number;
          opens_at?: string | null;
          person_id?: string;
          reason?: string;
          test_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_person_overrides_changed_by_fkey';
            columns: ['changed_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_person_overrides_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'test_person_overrides_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      test_sections: {
        Row: {
          id: string;
          instructions: string | null;
          position: number;
          test_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          instructions?: string | null;
          position: number;
          test_id: string;
          title: string;
        };
        Update: {
          id?: string;
          instructions?: string | null;
          position?: number;
          test_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'test_sections_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id'];
          },
        ];
      };
      tests: {
        Row: {
          answer_not_known_option: boolean;
          blank_penalty: number;
          category_id: string | null;
          closes_at: string | null;
          created_at: string;
          default_marks: number;
          default_negative: number;
          description: string | null;
          duration_minutes: number | null;
          evaluated_at: string | null;
          evaluated_by: string | null;
          evaluation_mode: Database['public']['Enums']['evaluation_mode'];
          evaluation_runs: number;
          id: string;
          instructions: string | null;
          late_entry_minutes: number | null;
          marking_preset: string;
          max_attempts: number | null;
          mode: Database['public']['Enums']['test_mode'];
          needs_reevaluation: boolean;
          opens_at: string | null;
          owner_id: string;
          published_at: string | null;
          results_release_at: string | null;
          results_released_at: string | null;
          shuffle_options: boolean;
          shuffle_questions: boolean;
          solutions_visible: boolean;
          status: Database['public']['Enums']['test_status'];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer_not_known_option?: boolean;
          blank_penalty?: number;
          category_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          default_marks?: number;
          default_negative?: number;
          description?: string | null;
          duration_minutes?: number | null;
          evaluated_at?: string | null;
          evaluated_by?: string | null;
          evaluation_mode?: Database['public']['Enums']['evaluation_mode'];
          evaluation_runs?: number;
          id?: string;
          instructions?: string | null;
          late_entry_minutes?: number | null;
          marking_preset?: string;
          max_attempts?: number | null;
          mode?: Database['public']['Enums']['test_mode'];
          needs_reevaluation?: boolean;
          opens_at?: string | null;
          owner_id: string;
          published_at?: string | null;
          results_release_at?: string | null;
          results_released_at?: string | null;
          shuffle_options?: boolean;
          shuffle_questions?: boolean;
          solutions_visible?: boolean;
          status?: Database['public']['Enums']['test_status'];
          title: string;
          updated_at?: string;
        };
        Update: {
          answer_not_known_option?: boolean;
          blank_penalty?: number;
          category_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          default_marks?: number;
          default_negative?: number;
          description?: string | null;
          duration_minutes?: number | null;
          evaluated_at?: string | null;
          evaluated_by?: string | null;
          evaluation_mode?: Database['public']['Enums']['evaluation_mode'];
          evaluation_runs?: number;
          id?: string;
          instructions?: string | null;
          late_entry_minutes?: number | null;
          marking_preset?: string;
          max_attempts?: number | null;
          mode?: Database['public']['Enums']['test_mode'];
          needs_reevaluation?: boolean;
          opens_at?: string | null;
          owner_id?: string;
          published_at?: string | null;
          results_release_at?: string | null;
          results_released_at?: string | null;
          shuffle_options?: boolean;
          shuffle_questions?: boolean;
          solutions_visible?: boolean;
          status?: Database['public']['Enums']['test_status'];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tests_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'exam_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tests_evaluated_by_fkey';
            columns: ['evaluated_by'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tests_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'people';
            referencedColumns: ['id'];
          },
        ];
      };
      topics: {
        Row: {
          archived_at: string | null;
          created_at: string;
          id: string;
          name: string;
          subject_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          subject_id: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          subject_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'topics_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_anonymise: { Args: { p_person_id: string }; Returns: Json };
      admin_approve: {
        Args: {
          p_batch_ids?: string[];
          p_person_id: string;
          p_role: Database['public']['Enums']['app_role'];
        };
        Returns: Json;
      };
      admin_reject: { Args: { p_person_id: string; p_reason: string }; Returns: Json };
      admin_set_role: {
        Args: { p_person_id: string; p_role: Database['public']['Enums']['app_role'] };
        Returns: Json;
      };
      admin_set_status: {
        Args: {
          p_person_id: string;
          p_reason?: string;
          p_status: Database['public']['Enums']['person_status'];
        };
        Returns: Json;
      };
      admin_upsert_people: { Args: { p_dry_run?: boolean; p_rows: Json }; Returns: Json };
      clear_person_override: { Args: { p_person_id: string; p_test_id: string }; Returns: Json };
      correct_item_key: { Args: { p_item_id: string; p_key: Json; p_reason: string }; Returns: Json };
      create_question: { Args: { p_payload: Json }; Returns: Json };
      create_test: { Args: { p_details: Json }; Returns: Json };
      delete_test: { Args: { p_test_id: string }; Returns: Json };
      duplicate_question: { Args: { p_question_id: string }; Returns: Json };
      duplicate_test: { Args: { p_test_id: string }; Returns: Json };
      find_students: { Args: { p_q: string }; Returns: Json };
      get_evaluation: { Args: { p_test_id: string }; Returns: Json };
      get_question_for_edit: { Args: { p_question_id: string }; Returns: Json };
      get_test: { Args: { p_test_id: string }; Returns: Json };
      import_questions: { Args: { p_dry_run?: boolean; p_options?: Json; p_rows: Json }; Returns: Json };
      list_results: { Args: { p_filters?: Json }; Returns: Json };
      list_tests: { Args: { p_filters?: Json }; Returns: Json };
      marking_presets: { Args: Record<PropertyKey, never>; Returns: Json };
      my_status: { Args: Record<PropertyKey, never>; Returns: Json };
      pick_questions: { Args: { p_request: Json }; Returns: Json };
      ping: { Args: Record<PropertyKey, never>; Returns: Json };
      preview_test: { Args: { p_test_id: string }; Returns: Json };
      publish_test: { Args: { p_test_id: string }; Returns: Json };
      release_results: { Args: { p_test_id: string }; Returns: Json };
      reopen_attempt: {
        Args: { p_attempt_id: string; p_extra_minutes: number; p_reason: string };
        Returns: Json;
      };
      report_batch: { Args: { p_batch_id: string }; Returns: Json };
      report_items: { Args: { p_test_id: string }; Returns: Json };
      report_person: { Args: { p_person_id: string }; Returns: Json };
      report_test: { Args: { p_test_id: string }; Returns: Json };
      save_test_draft: { Args: { p_draft: Json; p_test_id: string }; Returns: Json };
      search_assignable_students: { Args: { p_q: string }; Returns: Json };
      search_questions: { Args: { p_filters?: Json; p_page?: number }; Returns: Json };
      set_item_status: { Args: { p_item_id: string; p_reason: string; p_status: string }; Returns: Json };
      set_person_override: {
        Args: { p_override: Json; p_person_id: string; p_test_id: string };
        Returns: Json;
      };
      set_question_archived: { Args: { p_archived: boolean; p_question_id: string }; Returns: Json };
      set_test_archived: { Args: { p_archived: boolean; p_test_id: string }; Returns: Json };
      set_test_assignments: {
        Args: { p_batch_ids: Json; p_person_ids: Json; p_test_id: string };
        Returns: Json;
      };
      staff_dashboard: { Args: Record<PropertyKey, never>; Returns: Json };
      start_evaluation: { Args: { p_test_id: string }; Returns: Json };
      student_dashboard: { Args: Record<PropertyKey, never>; Returns: Json };
      student_get_paper: { Args: { p_attempt_id: string; p_nonce: string }; Returns: Json };
      student_get_result: { Args: { p_attempt_id: string }; Returns: Json };
      student_log_events: { Args: { p_attempt_id: string; p_events: Json; p_nonce: string }; Returns: Json };
      student_resume_attempt: { Args: { p_attempt_id: string }; Returns: Json };
      student_save_answers: {
        Args: { p_answers: Json; p_attempt_id: string; p_nonce: string };
        Returns: Json;
      };
      student_start_or_resume: { Args: { p_test_id: string }; Returns: Json };
      student_submit: { Args: { p_attempt_id: string; p_nonce: string }; Returns: Json };
      student_test_overview: { Args: { p_test_id: string }; Returns: Json };
      test_assignees: { Args: { p_test_id: string }; Returns: Json };
      test_live_status: { Args: { p_test_id: string }; Returns: Json };
      test_publish_checklist: { Args: { p_test_id: string }; Returns: Json };
      unrelease_results: { Args: { p_test_id: string }; Returns: Json };
      update_my_profile: {
        Args: { p_full_name: string; p_phone: string; p_preferred_language: string };
        Returns: Json;
      };
      update_published_test: { Args: { p_patch: Json; p_test_id: string }; Returns: Json };
      update_question: { Args: { p_payload: Json; p_question_id: string }; Returns: Json };
    };
    Enums: {
      app_role: 'admin' | 'teacher' | 'student';
      attempt_status: 'in_progress' | 'submitted' | 'auto_submitted';
      evaluation_mode: 'teacher' | 'instant';
      item_status: 'active' | 'dropped' | 'bonus';
      person_status: 'pending' | 'active' | 'disabled';
      question_type: 'single' | 'multiple' | 'numeric';
      test_mode: 'exam' | 'practice';
      test_status: 'draft' | 'published' | 'archived';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ['admin', 'teacher', 'student'],
      attempt_status: ['in_progress', 'submitted', 'auto_submitted'],
      evaluation_mode: ['teacher', 'instant'],
      item_status: ['active', 'dropped', 'bonus'],
      person_status: ['pending', 'active', 'disabled'],
      question_type: ['single', 'multiple', 'numeric'],
      test_mode: ['exam', 'practice'],
      test_status: ['draft', 'published', 'archived'],
    },
  },
} as const;
