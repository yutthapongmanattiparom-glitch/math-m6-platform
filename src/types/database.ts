export type UserRole = "admin" | "teacher" | "student";
export type MathTrack = "core" | "additional";
export type SkillDimension = "calculation" | "conceptual" | "application";
export type QuestionType = "mcq" | "short" | "subjective";
export type AssessmentMode = "diagnostic" | "practice" | "exam";
export type SubmissionStatus = "in_progress" | "submitted" | "ai_graded" | "verified";
export type EnrollmentStatus = "active" | "dropped";
export type LearningResourceCategory = "study_material" | "enrichment_exam";
export type ResourceFileSourceType = "link" | "drive_upload";
export type ResourceVisibilityScope = "all_school" | "selected_classrooms";

export type LearningResourceRow =
  Database["public"]["Tables"]["learning_resources"]["Row"];
export type LearningResourceClassroomRow =
  Database["public"]["Tables"]["learning_resource_classrooms"]["Row"];

export type AttendanceStatus = "present" | "late" | "excused" | "absent";
export type GamifiedAttendanceStatus = "present" | "late" | "absent" | "leave";
export type PointTransactionSourceType =
  | "attendance"
  | "teacher_award"
  | "shop_purchase"
  | "system_bonus";
export type ShopItemCategory =
  | "bg"
  | "mount"
  | "outfit"
  | "hat"
  | "accessory"
  | "pet";
export type ShopItemRarity = "common" | "rare" | "epic";
export type AvatarBaseCharacter = "male" | "female";

export type AttendanceRecordRow =
  Database["public"]["Tables"]["attendance_records"]["Row"];
export type PointTransactionRow =
  Database["public"]["Tables"]["point_transactions"]["Row"];
export type ShopItemRow = Database["public"]["Tables"]["shop_items"]["Row"];
export type StudentInventoryRow =
  Database["public"]["Tables"]["student_inventory"]["Row"];
export type StudentAvatarRow =
  Database["public"]["Tables"]["student_avatars"]["Row"];
export type StudentPointBalanceRow =
  Database["public"]["Views"]["student_point_balances"]["Row"];
export type GamificationPointSettingsRow =
  Database["public"]["Tables"]["gamification_point_settings"]["Row"];
export type GradeCategoryKey =
  | "pre_midterm"
  | "midterm"
  | "pre_final"
  | "final"
  | "extra";
export type AssignmentSubmissionType =
  | "online_file"
  | "online_link_text"
  | "online_any"
  | "offline_paper";
export type AssignmentSubmissionStatus =
  | "assigned"
  | "submitted"
  | "late"
  | "graded"
  | "returned"
  | "remedial_submitted";
export type StudentScoreSourceType =
  | "manual"
  | "assignment"
  | "assessment_import"
  | "remedial";
export type GradeSpecialStatus = "none" | "ร" | "มส";

export type ClassroomAttendanceSessionRow =
  Database["public"]["Tables"]["classroom_attendance_sessions"]["Row"];
export type ClassroomAttendanceRecordRow =
  Database["public"]["Tables"]["classroom_attendance_records"]["Row"];
export type ClassroomGradeConfigRow =
  Database["public"]["Tables"]["classroom_grade_configs"]["Row"];
export type ClassroomGradeItemRow =
  Database["public"]["Tables"]["classroom_grade_items"]["Row"];
export type ClassroomAssignmentRow =
  Database["public"]["Tables"]["classroom_assignments"]["Row"];
export type ClassroomAssignmentSubmissionRow =
  Database["public"]["Tables"]["classroom_assignment_submissions"]["Row"];
export type ClassroomStudentScoreRow =
  Database["public"]["Tables"]["classroom_student_scores"]["Row"];
export type ClassroomStudentGradeOverrideRow =
  Database["public"]["Tables"]["classroom_student_grade_overrides"]["Row"];

export type TimetableSlotType = "teaching" | "activity" | "duty";
export type CalendarEventCategory =
  | "school_event"
  | "department_event"
  | "personal_note"
  | "substitute_sync";
export type TeacherBoardCategory =
  | "substitute_request"
  | "swap_request"
  | "task_handoff"
  | "general";
export type TeacherBoardStatus = "open" | "claimed" | "closed";
export type MathToolCategory =
  | "graph_geometry"
  | "calculus_stats"
  | "practice_game"
  | "teacher_utility"
  | "general";
export type MathToolStatus = "ready" | "beta" | "coming_soon";
export type MathToolIconName =
  | "wrench"
  | "calculator"
  | "line-chart"
  | "sparkles"
  | "gamepad-2"
  | "compass"
  | "layers";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type SchoolRow = {
  id: string;
  name: string;
  code: string;
  plan_tier: string;
  settings_json: Json;
  created_at: string;
  updated_at: string;
};

export type ProfileRow = {
  id: string;
  school_id: string;
  role: UserRole;
  email: string;
  full_name: string;
  student_no: string | null;
  grade_level: string | null;
  room_no: string | null;
  classroom_seat_no: number | null;
  created_at: string;
  updated_at: string;
};

export type ClassroomRow = {
  id: string;
  school_id: string;
  teacher_id: string;
  name: string;
  academic_year: number;
  semester: number;
  join_code: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
};

export type ClassroomEnrollmentRow = {
  classroom_id: string;
  student_id: string;
  seat_no: number | null;
  status: EnrollmentStatus;
  enrolled_at: string;
};

export type TopicRow = {
  id: string;
  school_id: string | null;
  track: MathTrack;
  chapter_order: number;
  title: string;
  ipst_code: string | null;
  created_at: string;
};

export type SkillRow = {
  id: string;
  topic_id: string;
  name: string;
  dimension: SkillDimension;
  created_at: string;
};

export type LessonRow = {
  id: string;
  topic_id: string;
  author_id: string | null;
  title: string;
  content_md_latex: string;
  interactive_embed_url: string | null;
  interactive_embeds_json: Json;
  video_url: string | null;
  presentation_slides_json: Json;
  order_index: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type QuestionRow = {
  id: string;
  school_id: string | null;
  topic_id: string;
  author_id: string | null;
  type: QuestionType;
  prompt_latex: string;
  choices_json: Json | null;
  rubric_json: Json | null;
  difficulty_level: number;
  is_practice_eligible: boolean;
  is_template: boolean;
  created_at: string;
  updated_at: string;
};

export type QuestionAnswerKeyRow = {
  question_id: string;
  answer_key_json: Json;
  solution_latex: string | null;
  grading_notes: string | null;
  updated_at: string;
};

export type AssessmentRow = {
  id: string;
  classroom_id: string;
  created_by: string;
  title: string;
  description: string | null;
  mode: AssessmentMode;
  time_limit_min: number | null;
  open_at: string | null;
  close_at: string | null;
  is_published: boolean;
  results_released: boolean;
  shuffle_questions: boolean;
  shuffle_choices: boolean;
  track_tab_switches: boolean;
  config_json: Json;
  created_at: string;
  updated_at: string;
};

export type AssessmentQuestionRow = {
  assessment_id: string;
  question_id: string;
  max_score: number;
  order_index: number;
};

export type SubmissionRow = {
  id: string;
  assessment_id: string;
  student_id: string;
  status: SubmissionStatus;
  started_at: string;
  submitted_at: string | null;
  total_score: number | null;
  max_possible_score: number | null;
  tab_switch_count: number;
  tab_switch_logs: Json;
  draft_answers: Json | null;
  created_at: string;
  updated_at: string;
};

export type SubmissionAnswerRow = {
  id: string;
  submission_id: string;
  question_id: string;
  answer_json: Json | null;
  image_keys_json: Json;
  auto_score: number | null;
  final_score: number | null;
  rubric_scores_json: Json | null;
  teacher_feedback: string | null;
  annotation_json: Json | null;
  graded_by: string | null;
  graded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MistakeBankRow = {
  id: string;
  student_id: string;
  question_id: string;
  submission_answer_id: string | null;
  error_tag: string | null;
  is_resolved: boolean;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      schools: {
        Row: SchoolRow;
        Insert: {
          id?: string;
          name: string;
          code: string;
          plan_tier?: string;
          settings_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          plan_tier?: string;
          settings_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          school_id: string;
          role?: UserRole;
          email: string;
          full_name: string;
          student_no?: string | null;
          grade_level?: string | null;
          room_no?: string | null;
          classroom_seat_no?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          role?: UserRole;
          email?: string;
          full_name?: string;
          student_no?: string | null;
          grade_level?: string | null;
          room_no?: string | null;
          classroom_seat_no?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          }
        ];
      };
      classrooms: {
        Row: ClassroomRow;
        Insert: {
          id?: string;
          school_id: string;
          teacher_id: string;
          name: string;
          academic_year: number;
          semester: number;
          join_code: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          teacher_id?: string;
          name?: string;
          academic_year?: number;
          semester?: number;
          join_code?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classrooms_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classrooms_teacher_id_fkey";
            columns: ["teacher_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      classroom_enrollments: {
        Row: ClassroomEnrollmentRow;
        Insert: {
          classroom_id: string;
          student_id: string;
          seat_no?: number | null;
          status?: EnrollmentStatus;
          enrolled_at?: string;
        };
        Update: {
          classroom_id?: string;
          student_id?: string;
          seat_no?: number | null;
          status?: EnrollmentStatus;
          enrolled_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classroom_enrollments_classroom_id_fkey";
            columns: ["classroom_id"];
            referencedRelation: "classrooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classroom_enrollments_student_id_fkey";
            columns: ["student_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      topics: {
        Row: TopicRow;
        Insert: {
          id?: string;
          school_id?: string | null;
          track: MathTrack;
          chapter_order: number;
          title: string;
          ipst_code?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string | null;
          track?: MathTrack;
          chapter_order?: number;
          title?: string;
          ipst_code?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "topics_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          }
        ];
      };
      skills: {
        Row: SkillRow;
        Insert: {
          id?: string;
          topic_id: string;
          name: string;
          dimension: SkillDimension;
          created_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          name?: string;
          dimension?: SkillDimension;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skills_topic_id_fkey";
            columns: ["topic_id"];
            referencedRelation: "topics";
            referencedColumns: ["id"];
          }
        ];
      };
      lessons: {
        Row: LessonRow;
        Insert: {
          id?: string;
          topic_id: string;
          author_id?: string | null;
          title: string;
          content_md_latex?: string;
          interactive_embed_url?: string | null;
          interactive_embeds_json?: Json;
          video_url?: string | null;
          presentation_slides_json?: Json;
          order_index?: number;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          author_id?: string | null;
          title?: string;
          content_md_latex?: string;
          interactive_embed_url?: string | null;
          interactive_embeds_json?: Json;
          video_url?: string | null;
          presentation_slides_json?: Json;
          order_index?: number;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_topic_id_fkey";
            columns: ["topic_id"];
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lessons_author_id_fkey";
            columns: ["author_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      questions: {
        Row: QuestionRow;
        Insert: {
          id?: string;
          school_id?: string | null;
          topic_id: string;
          author_id?: string | null;
          type: QuestionType;
          prompt_latex: string;
          choices_json?: Json | null;
          rubric_json?: Json | null;
          difficulty_level?: number;
          is_practice_eligible?: boolean;
          is_template?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string | null;
          topic_id?: string;
          author_id?: string | null;
          type?: QuestionType;
          prompt_latex?: string;
          choices_json?: Json | null;
          rubric_json?: Json | null;
          difficulty_level?: number;
          is_practice_eligible?: boolean;
          is_template?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_topic_id_fkey";
            columns: ["topic_id"];
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_author_id_fkey";
            columns: ["author_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      question_answer_keys: {
        Row: QuestionAnswerKeyRow;
        Insert: {
          question_id: string;
          answer_key_json: Json;
          solution_latex?: string | null;
          grading_notes?: string | null;
          updated_at?: string;
        };
        Update: {
          question_id?: string;
          answer_key_json?: Json;
          solution_latex?: string | null;
          grading_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_answer_keys_question_id_fkey";
            columns: ["question_id"];
            referencedRelation: "questions";
            referencedColumns: ["id"];
          }
        ];
      };
      assessments: {
        Row: AssessmentRow;
        Insert: {
          id?: string;
          classroom_id: string;
          created_by: string;
          title: string;
          description?: string | null;
          mode?: AssessmentMode;
          time_limit_min?: number | null;
          open_at?: string | null;
          close_at?: string | null;
          is_published?: boolean;
          results_released?: boolean;
          shuffle_questions?: boolean;
          shuffle_choices?: boolean;
          track_tab_switches?: boolean;
          config_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          created_by?: string;
          title?: string;
          description?: string | null;
          mode?: AssessmentMode;
          time_limit_min?: number | null;
          open_at?: string | null;
          close_at?: string | null;
          is_published?: boolean;
          results_released?: boolean;
          shuffle_questions?: boolean;
          shuffle_choices?: boolean;
          track_tab_switches?: boolean;
          config_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessments_classroom_id_fkey";
            columns: ["classroom_id"];
            referencedRelation: "classrooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assessments_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      assessment_questions: {
        Row: AssessmentQuestionRow;
        Insert: {
          assessment_id: string;
          question_id: string;
          max_score?: number;
          order_index?: number;
        };
        Update: {
          assessment_id?: string;
          question_id?: string;
          max_score?: number;
          order_index?: number;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_questions_assessment_id_fkey";
            columns: ["assessment_id"];
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assessment_questions_question_id_fkey";
            columns: ["question_id"];
            referencedRelation: "questions";
            referencedColumns: ["id"];
          }
        ];
      };
      submissions: {
        Row: SubmissionRow;
        Insert: {
          id?: string;
          assessment_id: string;
          student_id: string;
          status?: SubmissionStatus;
          started_at?: string;
          submitted_at?: string | null;
          total_score?: number | null;
          max_possible_score?: number | null;
          tab_switch_count?: number;
          tab_switch_logs?: Json;
          draft_answers?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          assessment_id?: string;
          student_id?: string;
          status?: SubmissionStatus;
          started_at?: string;
          submitted_at?: string | null;
          total_score?: number | null;
          max_possible_score?: number | null;
          tab_switch_count?: number;
          tab_switch_logs?: Json;
          draft_answers?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "submissions_assessment_id_fkey";
            columns: ["assessment_id"];
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submissions_student_id_fkey";
            columns: ["student_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      submission_answers: {
        Row: SubmissionAnswerRow;
        Insert: {
          id?: string;
          submission_id: string;
          question_id: string;
          answer_json?: Json | null;
          image_keys_json?: Json;
          auto_score?: number | null;
          final_score?: number | null;
          rubric_scores_json?: Json | null;
          teacher_feedback?: string | null;
          annotation_json?: Json | null;
          graded_by?: string | null;
          graded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          submission_id?: string;
          question_id?: string;
          answer_json?: Json | null;
          image_keys_json?: Json;
          auto_score?: number | null;
          final_score?: number | null;
          rubric_scores_json?: Json | null;
          teacher_feedback?: string | null;
          annotation_json?: Json | null;
          graded_by?: string | null;
          graded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "submission_answers_submission_id_fkey";
            columns: ["submission_id"];
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submission_answers_question_id_fkey";
            columns: ["question_id"];
            referencedRelation: "questions";
            referencedColumns: ["id"];
          }
        ];
      };
      mistake_bank: {
        Row: MistakeBankRow;
        Insert: {
          id?: string;
          student_id: string;
          question_id: string;
          submission_answer_id?: string | null;
          error_tag?: string | null;
          is_resolved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          question_id?: string;
          submission_answer_id?: string | null;
          error_tag?: string | null;
          is_resolved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mistake_bank_student_id_fkey";
            columns: ["student_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mistake_bank_question_id_fkey";
            columns: ["question_id"];
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mistake_bank_submission_answer_id_fkey";
            columns: ["submission_answer_id"];
            referencedRelation: "submission_answers";
            referencedColumns: ["id"];
          }
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          school_id: string;
          actor_id: string | null;
          action: string;
          target_table: string;
          target_id: string | null;
          metadata_json: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          school_id: string;
          actor_id?: string | null;
          action: string;
          target_table: string;
          target_id?: string | null;
          metadata_json?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          actor_id?: string | null;
          action?: string;
          target_table?: string;
          target_id?: string | null;
          metadata_json?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      practice_sessions: {
        Row: {
          id: string;
          student_id: string;
          topic_ids: string[];
          question_count: number;
          duration_minutes: number | null;
          time_spent_seconds: number;
          score: number;
          max_score: number;
          details_json: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          topic_ids?: string[];
          question_count: number;
          duration_minutes?: number | null;
          time_spent_seconds?: number;
          score?: number;
          max_score?: number;
          details_json?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          topic_ids?: string[];
          question_count?: number;
          duration_minutes?: number | null;
          time_spent_seconds?: number;
          score?: number;
          max_score?: number;
          details_json?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_sessions_student_id_fkey";
            columns: ["student_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      learning_resources: {
        Row: {
          id: string;
          school_id: string;
          created_by: string;
          category: "study_material" | "enrichment_exam";
          title: string;
          description: string | null;
          topic_id: string | null;
          source_tag: string | null;
          file_source_type: "link" | "drive_upload";
          file_url: string | null;
          drive_file_id: string | null;
          file_name: string | null;
          file_mime_type: string | null;
          file_size_bytes: number | null;
          has_solution: boolean;
          show_solution: boolean;
          solution_source_type: "link" | "drive_upload" | null;
          solution_url: string | null;
          solution_drive_file_id: string | null;
          solution_file_name: string | null;
          solution_mime_type: string | null;
          visibility_scope: "all_school" | "selected_classrooms";
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          school_id: string;
          created_by: string;
          category: "study_material" | "enrichment_exam";
          title: string;
          description?: string | null;
          topic_id?: string | null;
          source_tag?: string | null;
          file_source_type: "link" | "drive_upload";
          file_url?: string | null;
          drive_file_id?: string | null;
          file_name?: string | null;
          file_mime_type?: string | null;
          file_size_bytes?: number | null;
          has_solution?: boolean;
          show_solution?: boolean;
          solution_source_type?: "link" | "drive_upload" | null;
          solution_url?: string | null;
          solution_drive_file_id?: string | null;
          solution_file_name?: string | null;
          solution_mime_type?: string | null;
          visibility_scope?: "all_school" | "selected_classrooms";
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          created_by?: string;
          category?: "study_material" | "enrichment_exam";
          title?: string;
          description?: string | null;
          topic_id?: string | null;
          source_tag?: string | null;
          file_source_type?: "link" | "drive_upload";
          file_url?: string | null;
          drive_file_id?: string | null;
          file_name?: string | null;
          file_mime_type?: string | null;
          file_size_bytes?: number | null;
          has_solution?: boolean;
          show_solution?: boolean;
          solution_source_type?: "link" | "drive_upload" | null;
          solution_url?: string | null;
          solution_drive_file_id?: string | null;
          solution_file_name?: string | null;
          solution_mime_type?: string | null;
          visibility_scope?: "all_school" | "selected_classrooms";
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learning_resources_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_resources_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_resources_topic_id_fkey";
            columns: ["topic_id"];
            referencedRelation: "topics";
            referencedColumns: ["id"];
          }
        ];
      };
      learning_resource_classrooms: {
        Row: {
          resource_id: string;
          classroom_id: string;
        };
        Insert: {
          resource_id: string;
          classroom_id: string;
        };
        Update: {
          resource_id?: string;
          classroom_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learning_resource_classrooms_resource_id_fkey";
            columns: ["resource_id"];
            referencedRelation: "learning_resources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_resource_classrooms_classroom_id_fkey";
            columns: ["classroom_id"];
            referencedRelation: "classrooms";
            referencedColumns: ["id"];
          }
        ];
      };
      classroom_attendance_sessions: {
        Row: {
          id: string;
          classroom_id: string;
          session_date: string;
          period_no: number;
          topic: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          session_date: string;
          period_no?: number;
          topic?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          session_date?: string;
          period_no?: number;
          topic?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      classroom_attendance_records: {
        Row: {
          id: string;
          session_id: string;
          classroom_id: string;
          student_id: string;
          status: AttendanceStatus;
          note: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          classroom_id: string;
          student_id: string;
          status: AttendanceStatus;
          note?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          classroom_id?: string;
          student_id?: string;
          status?: AttendanceStatus;
          note?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_grade_configs: {
        Row: {
          classroom_id: string;
          academic_term: number;
          academic_year: number;
          min_attendance_percent: number;
          late_weight: number;
          excused_counts_as_present: boolean;
          categories_json: Json;
          grade_scale_json: Json;
          show_scores_to_students: boolean;
          updated_at: string;
        };
        Insert: {
          classroom_id: string;
          academic_term?: number;
          academic_year?: number;
          min_attendance_percent?: number;
          late_weight?: number;
          excused_counts_as_present?: boolean;
          categories_json?: Json;
          grade_scale_json?: Json;
          show_scores_to_students?: boolean;
          updated_at?: string;
        };
        Update: {
          classroom_id?: string;
          academic_term?: number;
          academic_year?: number;
          min_attendance_percent?: number;
          late_weight?: number;
          excused_counts_as_present?: boolean;
          categories_json?: Json;
          grade_scale_json?: Json;
          show_scores_to_students?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_grade_items: {
        Row: {
          id: string;
          classroom_id: string;
          category_key: GradeCategoryKey;
          title: string;
          max_score: number;
          sort_order: number;
          linked_assessment_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          category_key: GradeCategoryKey;
          title: string;
          max_score?: number;
          sort_order?: number;
          linked_assessment_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          category_key?: GradeCategoryKey;
          title?: string;
          max_score?: number;
          sort_order?: number;
          linked_assessment_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_assignments: {
        Row: {
          id: string;
          classroom_id: string;
          grade_item_id: string | null;
          title: string;
          description_md: string | null;
          due_at: string | null;
          submission_type: AssignmentSubmissionType;
          max_score: number;
          allow_late: boolean;
          allow_resubmit: boolean;
          is_published: boolean;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          grade_item_id?: string | null;
          title: string;
          description_md?: string | null;
          due_at?: string | null;
          submission_type?: AssignmentSubmissionType;
          max_score?: number;
          allow_late?: boolean;
          allow_resubmit?: boolean;
          is_published?: boolean;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          grade_item_id?: string | null;
          title?: string;
          description_md?: string | null;
          due_at?: string | null;
          submission_type?: AssignmentSubmissionType;
          max_score?: number;
          allow_late?: boolean;
          allow_resubmit?: boolean;
          is_published?: boolean;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_assignment_submissions: {
        Row: {
          id: string;
          assignment_id: string;
          classroom_id: string;
          student_id: string;
          status: AssignmentSubmissionStatus;
          submission_text: string | null;
          submission_link: string | null;
          attachments_json: Json;
          score: number | null;
          feedback: string | null;
          is_remedial: boolean;
          submitted_at: string | null;
          graded_at: string | null;
          graded_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          assignment_id: string;
          classroom_id: string;
          student_id: string;
          status?: AssignmentSubmissionStatus;
          submission_text?: string | null;
          submission_link?: string | null;
          attachments_json?: Json;
          score?: number | null;
          feedback?: string | null;
          is_remedial?: boolean;
          submitted_at?: string | null;
          graded_at?: string | null;
          graded_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          assignment_id?: string;
          classroom_id?: string;
          student_id?: string;
          status?: AssignmentSubmissionStatus;
          submission_text?: string | null;
          submission_link?: string | null;
          attachments_json?: Json;
          score?: number | null;
          feedback?: string | null;
          is_remedial?: boolean;
          submitted_at?: string | null;
          graded_at?: string | null;
          graded_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_student_scores: {
        Row: {
          id: string;
          classroom_id: string;
          grade_item_id: string;
          student_id: string;
          score: number | null;
          original_score: number | null;
          is_remedial: boolean;
          source_type: StudentScoreSourceType;
          note: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          grade_item_id: string;
          student_id: string;
          score?: number | null;
          original_score?: number | null;
          is_remedial?: boolean;
          source_type?: StudentScoreSourceType;
          note?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          grade_item_id?: string;
          student_id?: string;
          score?: number | null;
          original_score?: number | null;
          is_remedial?: boolean;
          source_type?: StudentScoreSourceType;
          note?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      classroom_student_grade_overrides: {
        Row: {
          id: string;
          classroom_id: string;
          student_id: string;
          special_status: GradeSpecialStatus;
          remark: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          student_id: string;
          special_status?: GradeSpecialStatus;
          remark?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          student_id?: string;
          special_status?: GradeSpecialStatus;
          remark?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      about_page_settings: {
        Row: {
          key: string;
          department_name: string;
          school_name: string;
          hero_title: string;
          hero_description: string;
          mission_text: string;
          grading_overview_text: string;
          office_location: string | null;
          office_hours: string | null;
          phone: string | null;
          email: string | null;
          website_url: string | null;
          facebook_url: string | null;
          line_id_or_url: string | null;
          google_maps_url: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          key?: string;
          department_name: string;
          school_name: string;
          hero_title: string;
          hero_description: string;
          mission_text: string;
          grading_overview_text: string;
          office_location?: string | null;
          office_hours?: string | null;
          phone?: string | null;
          email?: string | null;
          website_url?: string | null;
          facebook_url?: string | null;
          line_id_or_url?: string | null;
          google_maps_url?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          key?: string;
          department_name?: string;
          school_name?: string;
          hero_title?: string;
          hero_description?: string;
          mission_text?: string;
          grading_overview_text?: string;
          office_location?: string | null;
          office_hours?: string | null;
          phone?: string | null;
          email?: string | null;
          website_url?: string | null;
          facebook_url?: string | null;
          line_id_or_url?: string | null;
          google_maps_url?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      about_teacher_profiles: {
        Row: {
          id: string;
          full_name: string;
          position_title: string | null;
          education_expertise: string | null;
          subjects_taught: string | null;
          office_room: string | null;
          office_hours: string | null;
          contact_email: string | null;
          contact_line: string | null;
          bio: string | null;
          avatar_file_id: string | null;
          avatar_url: string | null;
          display_order: number;
          is_visible: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          position_title?: string | null;
          education_expertise?: string | null;
          subjects_taught?: string | null;
          office_room?: string | null;
          office_hours?: string | null;
          contact_email?: string | null;
          contact_line?: string | null;
          bio?: string | null;
          avatar_file_id?: string | null;
          avatar_url?: string | null;
          display_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          position_title?: string | null;
          education_expertise?: string | null;
          subjects_taught?: string | null;
          office_room?: string | null;
          office_hours?: string | null;
          contact_email?: string | null;
          contact_line?: string | null;
          bio?: string | null;
          avatar_file_id?: string | null;
          avatar_url?: string | null;
          display_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      about_faqs: {
        Row: {
          id: string;
          question: string;
          answer: string;
          display_order: number;
          is_visible: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question: string;
          answer: string;
          display_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          question?: string;
          answer?: string;
          display_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_timetable_slots: {
        Row: {
          id: string;
          teacher_id: string;
          academic_term: string;
          day_of_week: number;
          period_no: number;
          subject_code: string | null;
          subject_name: string;
          room_label: string | null;
          building_room: string | null;
          slot_type: TimetableSlotType;
          classroom_id: string | null;
          color_tag: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          academic_term: string;
          day_of_week: number;
          period_no: number;
          subject_code?: string | null;
          subject_name: string;
          room_label?: string | null;
          building_room?: string | null;
          slot_type?: TimetableSlotType;
          classroom_id?: string | null;
          color_tag?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          teacher_id?: string;
          academic_term?: string;
          day_of_week?: number;
          period_no?: number;
          subject_code?: string | null;
          subject_name?: string;
          room_label?: string | null;
          building_room?: string | null;
          slot_type?: TimetableSlotType;
          classroom_id?: string | null;
          color_tag?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_lesson_pacing_notes: {
        Row: {
          id: string;
          teacher_id: string;
          classroom_id: string | null;
          room_label: string;
          subject_code: string | null;
          academic_term: string;
          last_topic_note: string;
          next_plan_note: string | null;
          taught_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          classroom_id?: string | null;
          room_label: string;
          subject_code?: string | null;
          academic_term: string;
          last_topic_note: string;
          next_plan_note?: string | null;
          taught_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          teacher_id?: string;
          classroom_id?: string | null;
          room_label?: string;
          subject_code?: string | null;
          academic_term?: string;
          last_topic_note?: string;
          next_plan_note?: string | null;
          taught_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teaching_calendar_events: {
        Row: {
          id: string;
          created_by: string;
          updated_by: string | null;
          title: string;
          description: string | null;
          category: CalendarEventCategory;
          start_date: string;
          end_date: string | null;
          start_time: string | null;
          end_time: string | null;
          is_all_day: boolean;
          is_pinned_countdown: boolean;
          publish_to_students: boolean;
          announcement_badge: string | null;
          related_url: string | null;
          related_post_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          created_by: string;
          updated_by?: string | null;
          title: string;
          description?: string | null;
          category: CalendarEventCategory;
          start_date: string;
          end_date?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          is_all_day?: boolean;
          is_pinned_countdown?: boolean;
          publish_to_students?: boolean;
          announcement_badge?: string | null;
          related_url?: string | null;
          related_post_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string;
          updated_by?: string | null;
          title?: string;
          description?: string | null;
          category?: CalendarEventCategory;
          start_date?: string;
          end_date?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          is_all_day?: boolean;
          is_pinned_countdown?: boolean;
          publish_to_students?: boolean;
          announcement_badge?: string | null;
          related_url?: string | null;
          related_post_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_board_posts: {
        Row: {
          id: string;
          author_id: string;
          category: TeacherBoardCategory;
          title: string;
          content: string;
          is_pinned: boolean;
          status: TeacherBoardStatus;
          target_date: string | null;
          day_of_week: number | null;
          period_no: number | null;
          subject_code: string | null;
          room_label: string | null;
          building_room: string | null;
          classroom_id: string | null;
          lesson_id: string | null;
          attachments: Json;
          claimed_by: string | null;
          claimed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          author_id: string;
          category: TeacherBoardCategory;
          title: string;
          content: string;
          is_pinned?: boolean;
          status?: TeacherBoardStatus;
          target_date?: string | null;
          day_of_week?: number | null;
          period_no?: number | null;
          subject_code?: string | null;
          room_label?: string | null;
          building_room?: string | null;
          classroom_id?: string | null;
          lesson_id?: string | null;
          attachments?: Json;
          claimed_by?: string | null;
          claimed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          author_id?: string;
          category?: TeacherBoardCategory;
          title?: string;
          content?: string;
          is_pinned?: boolean;
          status?: TeacherBoardStatus;
          target_date?: string | null;
          day_of_week?: number | null;
          period_no?: number | null;
          subject_code?: string | null;
          room_label?: string | null;
          building_room?: string | null;
          classroom_id?: string | null;
          lesson_id?: string | null;
          attachments?: Json;
          claimed_by?: string | null;
          claimed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_board_comments: {
        Row: {
          id: string;
          post_id: string;
          author_id: string;
          content: string;
          attachments: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          author_id: string;
          content: string;
          attachments?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          post_id?: string;
          author_id?: string;
          content?: string;
          attachments?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      math_additional_tools: {
        Row: {
          id: string;
          title: string;
          subtitle: string | null;
          category: MathToolCategory;
          status: MathToolStatus;
          description: string;
          features: string[];
          tool_url: string | null;
          open_in_new_tab: boolean;
          icon_name: MathToolIconName;
          expected_release: string | null;
          display_order: number;
          is_visible: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          subtitle?: string | null;
          category?: MathToolCategory;
          status?: MathToolStatus;
          description: string;
          features?: string[];
          tool_url?: string | null;
          open_in_new_tab?: boolean;
          icon_name?: MathToolIconName;
          expected_release?: string | null;
          display_order?: number;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          subtitle?: string | null;
          category?: MathToolCategory;
          status?: MathToolStatus;
          description?: string;
          features?: string[];
          tool_url?: string | null;
          open_in_new_tab?: boolean;
          icon_name?: MathToolIconName;
          expected_release?: string | null;
          display_order?: number;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      team_page_content: {
        Row: {
          key: string;
          hero_badge: string;
          hero_title: string;
          hero_subtitle: string;
          video_url: string;
          video_poster_url: string | null;
          message_title: string;
          message_body: string;
          message_signature: string;
          concepts_json: unknown;
          members_json: unknown;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          key?: string;
          hero_badge?: string;
          hero_title?: string;
          hero_subtitle?: string;
          video_url?: string;
          video_poster_url?: string | null;
          message_title?: string;
          message_body?: string;
          message_signature?: string;
          concepts_json?: unknown;
          members_json?: unknown;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          key?: string;
          hero_badge?: string;
          hero_title?: string;
          hero_subtitle?: string;
          video_url?: string;
          video_poster_url?: string | null;
          message_title?: string;
          message_body?: string;
          message_signature?: string;
          concepts_json?: unknown;
          members_json?: unknown;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance_records: {
        Row: {
          id: string;
          classroom_id: string;
          student_id: string;
          attendance_date: string;
          period_no: number;
          status: GamifiedAttendanceStatus;
          note: string | null;
          recorded_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          student_id: string;
          attendance_date: string;
          period_no?: number;
          status: GamifiedAttendanceStatus;
          note?: string | null;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          classroom_id?: string;
          student_id?: string;
          attendance_date?: string;
          period_no?: number;
          status?: GamifiedAttendanceStatus;
          note?: string | null;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      point_transactions: {
        Row: {
          id: string;
          student_id: string;
          classroom_id: string | null;
          amount: number;
          source_type: PointTransactionSourceType;
          reason: string;
          reference_key: string | null;
          awarded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          classroom_id?: string | null;
          amount: number;
          source_type?: PointTransactionSourceType;
          reason: string;
          reference_key?: string | null;
          awarded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          classroom_id?: string | null;
          amount?: number;
          source_type?: PointTransactionSourceType;
          reason?: string;
          reference_key?: string | null;
          awarded_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      shop_items: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          category: ShopItemCategory;
          rarity: ShopItemRarity;
          price: number;
          image_url: string;
          front_image_url: string | null;
          is_active: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          category: ShopItemCategory;
          rarity?: ShopItemRarity;
          price: number;
          image_url: string;
          front_image_url?: string | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          category?: ShopItemCategory;
          rarity?: ShopItemRarity;
          price?: number;
          image_url?: string;
          front_image_url?: string | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      student_inventory: {
        Row: {
          id: string;
          student_id: string;
          item_id: string;
          purchased_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          item_id: string;
          purchased_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          item_id?: string;
          purchased_at?: string;
        };
        Relationships: [];
      };
      student_avatars: {
        Row: {
          student_id: string;
          base_character: AvatarBaseCharacter;
          bg_item_id: string | null;
          mount_item_id: string | null;
          outfit_item_id: string | null;
          hat_item_id: string | null;
          accessory_item_id: string | null;
          pet_item_id: string | null;
          updated_at: string;
        };
        Insert: {
          student_id: string;
          base_character?: AvatarBaseCharacter;
          bg_item_id?: string | null;
          mount_item_id?: string | null;
          outfit_item_id?: string | null;
          hat_item_id?: string | null;
          accessory_item_id?: string | null;
          pet_item_id?: string | null;
          updated_at?: string;
        };
        Update: {
          student_id?: string;
          base_character?: AvatarBaseCharacter;
          bg_item_id?: string | null;
          mount_item_id?: string | null;
          outfit_item_id?: string | null;
          hat_item_id?: string | null;
          accessory_item_id?: string | null;
          pet_item_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      gamification_point_settings: {
        Row: {
          id: string;
          present_points: number;
          late_points: number;
          excused_points: number;
          absent_points: number;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          present_points?: number;
          late_points?: number;
          excused_points?: number;
          absent_points?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          present_points?: number;
          late_points?: number;
          excused_points?: number;
          absent_points?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      student_point_balances: {
        Row: {
          student_id: string;
          balance: number;
          total_earned: number;
          total_spent: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      join_classroom_by_code: {
        Args: {
          p_join_code: string;
        };
        Returns: string;
      };
      purchase_shop_item: {
        Args: {
          p_item_id: string;
        };
        Returns: Json;
      };
      update_avatar_base: {
        Args: {
          p_base_character: string;
        };
        Returns: Json;
      };
      equip_avatar_item: {
        Args: {
          p_category: string;
          p_item_id: string | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      user_role: UserRole;
      math_track: MathTrack;
      skill_dimension: SkillDimension;
      question_type: QuestionType;
      assessment_mode: AssessmentMode;
      submission_status: SubmissionStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
